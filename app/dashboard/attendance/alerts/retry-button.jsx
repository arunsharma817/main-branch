"use client";

import { useActionState } from "react";
import styles from "../attendance.module.css";

export default function RetryButton({ action }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction}>
      <button type="submit" className={styles.secondary} disabled={pending}>{pending ? "Retrying…" : "Retry"}</button>
      {state?.error && <p role="alert" className={styles.error}>{state.error}</p>}
    </form>
  );
}
