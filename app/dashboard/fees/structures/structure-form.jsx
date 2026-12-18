"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { FREQUENCIES, installmentCount } from "@/lib/fee-calendar";
import { formatINR, toPaise } from "@/lib/money";
import styles from "../fees.module.css";

/**
 * Props: action, heads [{id,name}], classes [{id,label,academicYear}] (create only, else null),
 * fixedClassLabel (edit only), termCounts {year: n}, defaults {classId, lines:[{headId,amount,frequency}]}
 */
export default function StructureForm({ action, heads, classes, fixedClassLabel, fixedYear, termCounts, defaults, submitLabel }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [classId, setClassId] = useState(defaults.classId);
  const [lines, setLines] = useState(defaults.lines.length ? defaults.lines : [{ headId: "", amount: "", frequency: "MONTHLY" }]);

  const year = fixedYear ?? classes?.find((c) => c.id === classId)?.academicYear;
  const terms = termCounts[year] ?? 0;
  const total = useMemo(
    () => lines.reduce((n, l) => n + (toPaise(l.amount) ?? 0) * installmentCount(l.frequency, terms), 0),
    [lines, terms]
  );
  const update = (i, key, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [key]: v } : l)));

  return (
    <form action={formAction} className={styles.form}>
      {classes ? (
        <>
          <label htmlFor="classId">Class</label>
          <select id="classId" name="classId" value={classId} onChange={(e) => setClassId(e.target.value)} required>
            <option value="" disabled>Choose a class</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </>
      ) : (
        <p><strong>{fixedClassLabel}</strong></p>
      )}

      <label>Fee lines (amount is per instalment)</label>
      <div className={styles.lines}>
        {lines.map((l, i) => (
          <div key={i} className={styles.line}>
            <select name="headId" value={l.headId} onChange={(e) => update(i, "headId", e.target.value)} aria-label={`Fee head, line ${i + 1}`}>
              <option value="">Fee head</option>
              {heads.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
            <input name="amount" inputMode="decimal" value={l.amount} onChange={(e) => update(i, "amount", e.target.value)} placeholder="Amount (₹)" aria-label={`Amount, line ${i + 1}`} />
            <select name="frequency" value={l.frequency} onChange={(e) => update(i, "frequency", e.target.value)} aria-label={`Frequency, line ${i + 1}`}>
              {Object.entries(FREQUENCIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button type="button" className={styles.link} onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
      </div>
      <div><button type="button" className={styles.secondary} onClick={() => setLines([...lines, { headId: "", amount: "", frequency: "MONTHLY" }])}>Add fee line</button></div>

      <p className={styles.total} aria-live="polite">
        Total per student for the year: {formatINR(total)}
        {year && <span className={styles.note}> (monthly x 12, per-term x {terms} term{terms === 1 ? "" : "s"} in the {year} calendar)</span>}
      </p>

      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        <Link href="/dashboard/fees/structures" className={styles.link}>Cancel</Link>
      </div>
    </form>
  );
}
