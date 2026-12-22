"use client";

import { useActionState } from "react";
import styles from "../../fees.module.css";

export default function ReverseForm({ action, online }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <details className={styles.reverse}>
      <summary>Reverse</summary>
      {online && <p className={styles.rowError}>This was paid online. Refund the money in the Razorpay dashboard first, then reverse it here.</p>}
      <form action={formAction}>
        <input name="reason" placeholder="Reason" maxLength={100} aria-label="Reason for reversing this payment" required />
        <button type="submit" className={styles.secondary} disabled={pending}>{pending ? "Reversing…" : "Confirm reversal"}</button>
      </form>
      {state?.error && <p role="alert" className={styles.rowError}>{state.error}</p>}
    </details>
  );
}
