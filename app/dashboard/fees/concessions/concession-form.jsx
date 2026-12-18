"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import styles from "../fees.module.css";

/** students: [{id,name,admissionNo,className}], heads: [{id,name}] */
export default function ConcessionForm({ action, students, heads }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(null);
  const [type, setType] = useState("PERCENT");

  const term = q.trim().toLowerCase();
  const matches = useMemo(
    () => (term ? students.filter((s) => s.name.toLowerCase().includes(term) || s.admissionNo.toLowerCase().includes(term)).slice(0, 6) : []),
    [students, term]
  );

  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor="studentSearch">Student</label>
      {picked ? (
        <div className={styles.picked}>
          {picked.name} ({picked.className})
          <button type="button" aria-label="Choose a different student" onClick={() => setPicked(null)}>×</button>
        </div>
      ) : (
        <>
          <input id="studentSearch" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or admission number" autoComplete="off" />
          {matches.length > 0 && (
            <ul className={styles.matches}>
              {matches.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => { setPicked(s); setQ(""); }}>{s.name}, {s.admissionNo}, Class {s.className}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {picked && <input type="hidden" name="studentId" value={picked.id} />}

      <label htmlFor="name">Concession name</label>
      <input id="name" name="name" placeholder="Sibling discount" required />

      <div className={styles.row}>
        <div>
          <label htmlFor="type">Type</label>
          <select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="PERCENT">Percentage of each instalment</option>
            <option value="FLAT">Flat amount off each instalment</option>
          </select>
        </div>
        <div>
          <label htmlFor="value">{type === "PERCENT" ? "Percentage (%)" : "Amount (₹)"}</label>
          <input id="value" name="value" inputMode="decimal" placeholder={type === "PERCENT" ? "10" : "500"} required />
        </div>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: ".6rem 0 0" }}>
        <legend style={{ fontWeight: 600, fontSize: ".9rem" }}>Applies to (leave all unticked for every fee head)</legend>
        <div className={styles.boxes}>
          {heads.map((h) => (
            <label key={h.id}><input type="checkbox" name="heads" value={h.id} /> {h.name}</label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="note">Note (optional)</label>
      <input id="note" name="note" placeholder="Approved by the principal on..." />

      <p className={styles.note}>
        Percentages are taken from the full fee. Percentage concessions apply first, then flat ones, and the total discount never goes above the fee. Applied to existing charges straight away and to any generated later.
      </p>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending || !picked}>{pending ? "Saving…" : "Add concession"}</button>
        <Link href="/dashboard/fees/concessions" className={styles.link}>Cancel</Link>
      </div>
    </form>
  );
}
