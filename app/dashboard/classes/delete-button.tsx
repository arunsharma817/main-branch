"use client";

import styles from "./classes.module.css";

export default function DeleteButton({ action, label }: { action: () => Promise<void>; label: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Delete ${label}? This can't be undone.`)) e.preventDefault();
      }}
    >
      <button type="submit" className={styles.danger}>
        Delete
      </button>
    </form>
  );
}
