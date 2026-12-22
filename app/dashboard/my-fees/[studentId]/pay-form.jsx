"use client";

import { useState, useTransition } from "react";
import { formatINR, toPaise } from "@/lib/money";
import { confirmOnlinePayment, createPaymentOrder } from "./actions";
import styles from "../../fees/fees.module.css";

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load the payment window."));
    document.body.appendChild(s);
  });
}

/** dueNow and balance are in paise. */
export default function PayForm({ studentId, dueNow, balance }) {
  const [choice, setChoice] = useState(dueNow > 0 ? "due" : "full");
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState(null); // { type: "error" | "ok" | "wait", text, entryId? }
  const [pending, start] = useTransition();

  const amount = choice === "due" ? dueNow : choice === "full" ? balance : toPaise(custom);

  function pay() {
    setMessage(null);
    if (!amount) return setMessage({ type: "error", text: "Enter a valid amount, like 2500 or 2500.50." });
    start(async () => {
      try {
        const order = await createPaymentOrder(studentId, amount);
        if (order.error) return setMessage({ type: "error", text: order.error });
        await loadCheckout();
        const rz = new window.Razorpay({
          key: order.keyId,
          order_id: order.orderId,
          amount: order.amount,
          currency: "INR",
          name: order.schoolName,
          description: order.description,
          prefill: order.prefill,
          theme: { color: "#1f3a5f" },
          handler: async (response) => {
            setMessage({ type: "wait", text: "Payment received. Confirming…" });
            const r = await confirmOnlinePayment({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            if (r.ok) setMessage({ type: "ok", text: "Payment successful. Thank you.", entryId: r.entryId });
            else if (r.pending) setMessage({ type: "wait", text: "Your payment is being confirmed. If money was deducted, it will show here within a few minutes. You do not need to pay again." });
            else setMessage({ type: "error", text: r.error });
          },
          modal: { ondismiss: () => setMessage({ type: "error", text: "The payment window was closed. No money was taken unless you completed the payment." }) },
        });
        rz.on("payment.failed", (resp) => setMessage({ type: "error", text: resp?.error?.description || "The payment failed. You can try again." }));
        rz.open();
      } catch {
        setMessage({ type: "error", text: "Something went wrong. Please try again." });
      }
    });
  }

  return (
    <div className={styles.form}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 600, fontSize: ".9rem" }}>How much would you like to pay?</legend>
        <div className={styles.boxes} style={{ flexDirection: "column", gap: ".5rem", marginTop: ".5rem" }}>
          {dueNow > 0 && (
            <label><input type="radio" name="amt" checked={choice === "due"} onChange={() => setChoice("due")} /> Amount due now: {formatINR(dueNow)}</label>
          )}
          <label><input type="radio" name="amt" checked={choice === "full"} onChange={() => setChoice("full")} /> Full balance: {formatINR(balance)}</label>
          <label><input type="radio" name="amt" checked={choice === "other"} onChange={() => setChoice("other")} /> Another amount</label>
        </div>
      </fieldset>
      {choice === "other" && (
        <>
          <label htmlFor="custom">Amount (₹)</label>
          <input id="custom" inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="2500" />
        </>
      )}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={pay} disabled={pending || !amount}>
          {pending ? "Please wait…" : `Pay ${amount ? formatINR(amount) : ""} online`}
        </button>
      </div>

      <div aria-live="polite">
        {message?.type === "error" && <p role="alert" className={styles.error}>{message.text}</p>}
        {message?.type === "wait" && <p className={styles.report}>{message.text}</p>}
        {message?.type === "ok" && (
          <p className={styles.success}>
            {message.text}{" "}
            {message.entryId && <a href={`/api/fees/receipts/${message.entryId}`} target="_blank" rel="noopener noreferrer" className={styles.link}>Open receipt (PDF)</a>}
          </p>
        )}
      </div>
      <p className={styles.note}>Payments are processed securely by Razorpay. The school never sees your card or UPI details.</p>
    </div>
  );
}
