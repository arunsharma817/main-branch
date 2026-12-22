import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { settleOrder } from "@/lib/online-payments";
import { verifyWebhookSignature } from "@/lib/payment-gateway";
import { PaymentOrder } from "@/models/PaymentOrder";
import { WebhookEvent } from "@/models/WebhookEvent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ok = (extra = {}) => NextResponse.json({ ok: true, ...extra });

export async function POST(request) {
  // 1. Verify the signature on the raw body, before anything else
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature") ?? "")) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const eventName = body.event;
  const eventId = request.headers.get("x-razorpay-event-id") || crypto.createHash("sha256").update(raw).digest("hex");
  await connectDB();

  // 2. Already handled this exact event? (the gateway can deliver the same event more than once)
  const prior = await WebhookEvent.findOneAndUpdate(
    { provider: "RAZORPAY", eventId },
    { $setOnInsert: { event: eventName, status: "RECEIVED" } },
    { upsert: true, new: false }
  );
  if (prior && ["PROCESSED", "IGNORED", "FLAGGED"].includes(prior.status)) return ok({ duplicate: true });

  const finish = (status, detail = "", extra = {}) =>
    WebhookEvent.updateOne({ provider: "RAZORPAY", eventId }, { $set: { status, detail, event: eventName, ...extra } });

  try {
    const payment = body.payload?.payment?.entity;
    const ids = { orderId: payment?.order_id, paymentId: payment?.id };

    if ((eventName === "payment.captured" || eventName === "order.paid") && ids.orderId && ids.paymentId) {
      const r = await settleOrder(ids);
      if (r.status === "paid" || r.status === "already_paid") {
        await finish("PROCESSED", r.status, ids);
        return ok();
      }
      if (r.status === "unknown_order") {
        await finish("IGNORED", "Not an order created by this system.", ids);
        return ok();
      }
      if (r.status === "in_progress") {
        await finish("RECEIVED", "Being processed by another request, will be retried.", ids);
        return NextResponse.json({ ok: false, retry: true }, { status: 503 }); // the gateway retries later
      }
      await finish("FLAGGED", r.detail ?? r.status, ids); // needs a person; shown on the Online payments page
      return ok();
    }

    if (eventName === "payment.failed" && ids.orderId) {
      await PaymentOrder.updateOne(
        { orderId: ids.orderId, status: { $ne: "PAID" } },
        { $inc: { failedAttempts: 1 }, $set: { lastFailure: String(payment.error_description || payment.error_reason || "Payment failed").slice(0, 200) } }
      );
      await finish("PROCESSED", "Failure noted.", ids);
      return ok();
    }

    await finish("IGNORED", `Event "${eventName}" is not used.`);
    return ok();
  } catch (e) {
    console.error("Razorpay webhook error", e);
    await finish("FAILED", String(e?.message ?? e).slice(0, 200)).catch(() => {});
    return NextResponse.json({ ok: false }, { status: 500 }); // the gateway retries
  }
}
