"use client";

import { useActionState } from "react";
import styles from "../fees.module.css";

export default function RevokeButton({ action, label }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <div>
      <form
        action={formAction}
        onSubmit={(e) => {
          if (!confirm(`Revoke ${label}? The discount is added back to the student's dues.`)) e.preventDefault();
        }}
      >
        <button type="submit" className={styles.danger} disabled={pending}>Revoke</button>
      </form>
      {state?.error && <p role="alert" className={styles.rowError}>{state.error}</p>}
    </div>
  );
}
