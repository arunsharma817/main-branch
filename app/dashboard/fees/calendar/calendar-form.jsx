"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { MONTH_NAMES } from "@/lib/fee-calendar";
import styles from "../fees.module.css";

/** defaults: { academicYear, startMonth, monthlyDueDay, oneTimeDueDate, terms: [{name, due}] } */
export default function CalendarForm({ action, defaults, editing, submitLabel }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [terms, setTerms] = useState(defaults.terms.length ? defaults.terms : [{ name: "Term 1", due: "" }]);

  const update = (i, key, v) => setTerms((t) => t.map((row, j) => (j === i ? { ...row, [key]: v } : row)));

  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor="academicYear">Academic year</label>
      <input id="academicYear" name="academicYear" defaultValue={defaults.academicYear} placeholder="2026-27" readOnly={editing} required />

      <div className={styles.row}>
        <div>
          <label htmlFor="startMonth">Monthly fees start in</label>
          <select id="startMonth" name="startMonth" defaultValue={defaults.startMonth}>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="monthlyDueDay">Monthly due day (1 to 28)</label>
          <input id="monthlyDueDay" name="monthlyDueDay" type="number" min={1} max={28} defaultValue={defaults.monthlyDueDay} required />
        </div>
      </div>

      <label>Terms (for per-term fees)</label>
      <div className={styles.lines}>
        {terms.map((t, i) => (
          <div key={i} className={styles.termLine}>
            <input name="termName" value={t.name} onChange={(e) => update(i, "name", e.target.value)} placeholder="Term 1" aria-label={`Term ${i + 1} name`} />
            <input name="termDue" type="date" value={t.due} onChange={(e) => update(i, "due", e.target.value)} aria-label={`Term ${i + 1} due date`} />
            <button type="button" className={styles.link} onClick={() => setTerms(terms.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
      </div>
      {terms.length < 6 && (
        <div><button type="button" className={styles.secondary} onClick={() => setTerms([...terms, { name: `Term ${terms.length + 1}`, due: "" }])}>Add term</button></div>
      )}

      <label htmlFor="oneTimeDueDate">One-time fees due on (optional)</label>
      <input id="oneTimeDueDate" name="oneTimeDueDate" type="date" defaultValue={defaults.oneTimeDueDate} />

      <p className={styles.note}>Changing dates later does not change fees that were already generated.</p>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        <Link href="/dashboard/fees/calendar" className={styles.link}>Cancel</Link>
      </div>
    </form>
  );
}
