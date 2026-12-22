"use client";

import { useActionState } from "react";
import { PAYMENT_MODES } from "@/lib/fee-calendar";
import styles from "../../fees.module.css";

export default function PaymentForm({ action, today, balanceLabel }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.row}>
        <div>
          <label htmlFor="amount">Amount received (₹)</label>
          <input id="amount" name="amount" inputMode="decimal" required />
        </div>
        <div>
          <label htmlFor="mode">Mode</label>
          <select id="mode" name="mode" defaultValue="CASH">
            {Object.entries(PAYMENT_MODES).filter(([k]) => k !== "ONLINE").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className={styles.row}>
        <div>
          <label htmlFor="receivedOn">Received on</label>
          <input id="receivedOn" name="receivedOn" type="date" max={today} defaultValue={today} required />
        </div>
        <div>
          <label htmlFor="reference">Reference (cheque no., UPI id...)</label>
          <input id="reference" name="reference" maxLength={50} />
        </div>
      </div>
      <label htmlFor="note">Note (optional)</label>
      <input id="note" name="note" maxLength={100} />
      <p className={styles.note}>Outstanding balance: {balanceLabel}. Payments go to the oldest due instalment first.</p>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      {state.ok && (
        <p className={styles.success} role="status">
          Payment recorded. Receipt number {state.receiptNo}.{" "}
          <a href={`/api/fees/receipts/${state.entryId}`} target="_blank" rel="noopener noreferrer" className={styles.link}>Open receipt (PDF)</a>
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>{pending ? "Saving…" : "Record payment"}</button>
      </div>
    </form>
  );
}
