"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import styles from "./parents.module.css";

/**
 * Props:
 *  action      server action (prev, formData) => { error? }
 *  defaults    { name, relation, phone, email, occupation, address, isActive }
 *  relations   { FATHER: "Father", ... }
 *  hasLogin    true when this parent already has a login account
 *  submitLabel button text
 */
export default function ParentForm({ action, defaults, relations, hasLogin, submitLabel }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [createLogin, setCreateLogin] = useState(false);
  const showPassword = hasLogin || createLogin;

  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor="name">Full name</label>
      <input id="name" name="name" defaultValue={defaults.name} required />

      <div className={styles.row}>
        <div>
          <label htmlFor="relation">Relation</label>
          <select id="relation" name="relation" defaultValue={defaults.relation} required>
            <option value="" disabled>Choose</option>
            {Object.entries(relations).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" defaultValue={defaults.phone} placeholder="9876543210" required />
        </div>
      </div>

      <label htmlFor="email">Email{showPassword ? " (login email)" : " (optional)"}</label>
      <input id="email" name="email" type="email" defaultValue={defaults.email} autoComplete="off" />

      <div className={styles.row}>
        <div>
          <label htmlFor="occupation">Occupation (optional)</label>
          <input id="occupation" name="occupation" defaultValue={defaults.occupation} />
        </div>
      </div>

      <label htmlFor="address">Address (optional)</label>
      <input id="address" name="address" defaultValue={defaults.address} />

      {!hasLogin && (
        <label className={styles.check}>
          <input type="checkbox" name="createLogin" checked={createLogin} onChange={(e) => setCreateLogin(e.target.checked)} />
          Create a login so this parent can sign in
        </label>
      )}

      {showPassword && (
        <>
          <label htmlFor="password">{hasLogin ? "New password (leave blank to keep the current one)" : "Temporary password"}</label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={8}
            autoComplete="new-password"
            required={!hasLogin && createLogin}
          />
          <p className={styles.note}>At least 8 characters. Share it with the parent securely.</p>
        </>
      )}

      <label className={styles.check}>
        <input type="checkbox" name="isActive" defaultChecked={defaults.isActive} />
        Active{hasLogin ? " (turning this off also blocks their login)" : ""}
      </label>

      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/dashboard/parents" className={styles.link}>Cancel</Link>
      </div>
    </form>
  );
}
