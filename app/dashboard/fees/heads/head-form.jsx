"use client";

import Link from "next/link";
import { useActionState } from "react";
import styles from "../fees.module.css";

export default function HeadForm({ action, defaults, submitLabel, editing }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor="name">Fee head</label>
      <input id="name" name="name" defaultValue={defaults.name} placeholder="Tuition Fee" required />
      <label htmlFor="description">Description (optional)</label>
      <input id="description" name="description" defaultValue={defaults.description} />
      <label className={styles.check}>
        <input type="checkbox" name="isActive" defaultChecked={defaults.isActive} />
        Active (can be used in fee structures)
      </label>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        {editing && <Link href="/dashboard/fees/heads" className={styles.link}>Cancel</Link>}
      </div>
    </form>
  );
}
