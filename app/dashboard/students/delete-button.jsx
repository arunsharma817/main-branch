"use client";

import { useActionState } from "react";
import styles from "./students.module.css";

export default function DeleteButton({ action, label, hasLogin }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <div>
      <form
        action={formAction}
        onSubmit={(e) => {
          const extra = hasLogin ? " Their login will be deleted too." : "";
          if (!confirm(`Delete ${label}?${extra} This can't be undone.`)) e.preventDefault();
        }}
      >
        <button type="submit" className={styles.danger} disabled={pending}>Delete</button>
      </form>
      {state?.error && <p role="alert" className={styles.rowError}>{state.error}</p>}
    </div>
  );
}
