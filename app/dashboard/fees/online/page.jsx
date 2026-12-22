import Link from "next/link";
import { formatDate } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { gatewayConfigured, webhookConfigured } from "@/lib/payment-gateway";
import { requireSession } from "@/lib/session";
import { PaymentOrder } from "@/models/PaymentOrder";
import { WebhookEvent } from "@/models/WebhookEvent";
import "@/models/Student";
import styles from "../fees.module.css";

export const metadata = { title: "Online payments" };
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const ABANDONED_AFTER_MS = 30 * 60 * 1000;

export default async function OnlinePaymentsPage() {
  await requireSession(["ADMIN"]);
  await connectDB();

  const [orders, problems] = await Promise.all([
    PaymentOrder.find({ orderId: { $exists: true } }).sort({ createdAt: -1 }).limit(100).populate("student", "name admissionNo").lean(),
    WebhookEvent.find({ status: { $in: ["FLAGGED", "FAILED"] } }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  const status = (o) =>
    o.status === "PAID" ? ["Paid", "on"]
    : o.status === "PROCESSING" ? ["Processing", "Partial"]
    : Date.now() - new Date(o.createdAt).getTime() > ABANDONED_AFTER_MS ? ["Not completed", "off"]
    : ["Waiting", "Partial"];

  const paid = orders.filter((o) => o.status === "PAID");
  const paidTotal = paid.reduce((n, o) => n + o.amount, 0);

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
      <h1>Online payments</h1>

      <ul className={styles.stats}>
        <li className={styles.stat}><span>Gateway keys</span><strong>{gatewayConfigured() ? "Set" : "Not set"}</strong></li>
        <li className={styles.stat}><span>Webhook secret</span><strong>{webhookConfigured() ? "Set" : "Not set"}</strong></li>
        <li className={styles.stat}><span>Paid (latest 100)</span><strong>{formatINR(paidTotal)}</strong></li>
        <li className={`${styles.stat} ${problems.length ? styles.statBad : ""}`}><span>Needs a look</span><strong>{problems.length}</strong></li>
      </ul>
      {(!gatewayConfigured() || !webhookConfigured()) && (
        <p className={styles.error}>Online payments are not fully set up. Add the Razorpay settings from the README to your .env file. Without the webhook secret, payments can only be confirmed from the parent&apos;s browser, which can miss some.</p>
      )}

      {problems.length > 0 && (
        <>
          <h2>Gateway notifications that need a look</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Received</th><th>Event</th><th>Order</th><th>Payment</th><th>Problem</th></tr></thead>
              <tbody>
                {problems.map((e) => (
                  <tr key={String(e._id)}>
                    <td>{formatDate(iso(e.createdAt))}</td><td>{e.event}</td><td>{e.orderId ?? "-"}</td><td>{e.paymentId ?? "-"}</td><td>{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.note}>If money was taken but the amount or order did not match, check the payment in the Razorpay dashboard and record or refund it by hand.</p>
        </>
      )}

      <h2>Latest online payment attempts</h2>
      {orders.length === 0 ? (
        <p className={styles.empty}>No online payments yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Started</th><th>Student</th><th className={styles.num}>Amount</th><th>Status</th><th>Gateway ids</th><th>Notes</th></tr></thead>
            <tbody>
              {orders.map((o) => {
                const [label, tone] = status(o);
                return (
                  <tr key={String(o._id)}>
                    <td>{formatDate(iso(o.createdAt))}</td>
                    <td>{o.student?.name ?? "-"}<br /><span className={styles.note}>{o.student?.admissionNo}</span></td>
                    <td className={styles.num}>{formatINR(o.amount)}</td>
                    <td><span className={`${styles.chip} ${styles[tone]}`}>{label}</span></td>
                    <td><span className={styles.note}>{o.orderId}{o.paymentId ? ` / ${o.paymentId}` : ""}</span></td>
                    <td>{o.failedAttempts ? `${o.failedAttempts} failed ${o.failedAttempts === 1 ? "try" : "tries"}: ${o.lastFailure}` : o.method ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
