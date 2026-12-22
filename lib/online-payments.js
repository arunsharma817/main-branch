import "server-only";
import { connectDB } from "@/lib/db";
import { recordOnlinePayment } from "@/lib/fee-engine";
import { fetchGatewayPayment } from "@/lib/payment-gateway";
import { PaymentOrder } from "@/models/PaymentOrder";

const STALE_MS = 2 * 60 * 1000;

/**
 * Turns a gateway payment into a ledger payment, once. Used by both the browser callback and the webhook,
 * whichever arrives first. Returns { status }:
 *   paid / already_paid  done
 *   in_progress          another request is handling it right now (try again shortly)
 *   unknown_order        not one of ours
 *   not_captured / mismatch  something is wrong, needs a person to look
 */
export async function settleOrder({ orderId, paymentId }) {
  await connectDB();
  const order = await PaymentOrder.findOne({ orderId });
  if (!order) return { status: "unknown_order" };
  if (order.status === "PAID") return { status: "already_paid", order };

  // Ask the gateway what really happened, in INR, for the amount we asked for
  const payment = await fetchGatewayPayment(paymentId);
  if (payment.order_id !== orderId) return { status: "mismatch", detail: "The payment belongs to a different order." };
  if (payment.status !== "captured") return { status: "not_captured", detail: `Payment status at the gateway is "${payment.status}".` };
  if (payment.currency !== "INR" || payment.amount !== order.amount) {
    return { status: "mismatch", detail: `Expected ${order.amount} paise in INR, the gateway reports ${payment.amount} ${payment.currency}.` };
  }

  // Only one caller gets to record it. A claim left over from a crash is picked up after two minutes.
  const claimed = await PaymentOrder.findOneAndUpdate(
    { _id: order._id, $or: [{ status: "CREATED" }, { status: "PROCESSING", processingAt: { $lt: new Date(Date.now() - STALE_MS) } }] },
    { $set: { status: "PROCESSING", processingAt: new Date(), paymentId } },
    { new: true }
  );
  if (!claimed) {
    const fresh = await PaymentOrder.findById(order._id);
    return fresh?.status === "PAID" ? { status: "already_paid", order: fresh } : { status: "in_progress" };
  }

  const entry = await recordOnlinePayment({ order: claimed, paymentId, method: payment.method });
  claimed.status = "PAID";
  claimed.paidAt = new Date();
  claimed.ledgerEntry = entry._id;
  claimed.method = payment.method;
  await claimed.save();
  return { status: "paid", order: claimed, entry };
}
