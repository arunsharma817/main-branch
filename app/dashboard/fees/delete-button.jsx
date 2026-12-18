"use client";

import { useActionState } from "react";
import styles from "./fees.module.css";

export default function DeleteButton({ action, label }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <div>
      <form
        action={formAction}
        onSubmit={(e) => {
          if (!confirm(`Delete ${label}? This can't be undone.`)) e.preventDefault();
        }}
      >
        <button type="submit" className={styles.danger} disabled={pending}>Delete</button>
      </form>
      {state?.error && <p role="alert" className={styles.rowError}>{state.error}</p>}
    </div>
  );
}
