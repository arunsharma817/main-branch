"use client";

import Link from "next/link";
import { useActionState } from "react";
import styles from "./designations.module.css";

/**
 * Props:
 *  action      server action (prev, formData) => { error? }
 *  defaults    { name, category, description, isActive }
 *  categories  { TEACHING: "Teaching", ... }
 *  submitLabel button text
 */
export default function DesignationForm({ action, defaults, categories, submitLabel }) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor="name">Designation</label>
      <input id="name" name="name" defaultValue={defaults.name} placeholder="Vice Principal" required />

      <label htmlFor="category">Category</label>
      <select id="category" name="category" defaultValue={defaults.category} required>
        <option value="" disabled>Choose a category</option>
        {Object.entries(categories).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>

      <label htmlFor="description">Description (optional)</label>
      <input id="description" name="description" defaultValue={defaults.description} placeholder="Supports the principal in daily operations" />

      <label className={styles.check}>
        <input type="checkbox" name="isActive" defaultChecked={defaults.isActive} />
        Active (available when adding new staff)
      </label>

      {state.error && (
        <p role="alert" className={styles.error}>{state.error}</p>
      )}

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/dashboard/designations" className={styles.link}>Cancel</Link>
      </div>
    </form>
  );
}
