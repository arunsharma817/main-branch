"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { formatINR } from "@/lib/money";
import { generateFees } from "./actions";
import styles from "../fees.module.css";

export default function GenerateForm({ classes }) {
  const [classId, setClassId] = useState("");
  const [result, setResult] = useState(null);
  const [pending, start] = useTransition();

  const run = (commit) => start(async () => setResult(await generateFees(classId, commit)));
  const s = result?.summary;
  const done = result?.created !== undefined;

  return (
    <div className={styles.form}>
      <label htmlFor="classId">Class</label>
      <select id="classId" value={classId} onChange={(e) => { setClassId(e.target.value); setResult(null); }}>
        <option value="">Choose a class</option>
        {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>

      <div className={styles.actions}>
        <button type="button" className={styles.secondary} disabled={!classId || pending} onClick={() => run(false)}>{pending ? "Working…" : "Preview"}</button>
        {s && !done && s.toCreate > 0 && (
          <button type="button" className={styles.primary} disabled={pending} onClick={() => run(true)}>Generate {s.toCreate} charges</button>
        )}
        <Link href="/dashboard/fees" className={styles.link}>Back to fees</Link>
      </div>

      <div aria-live="polite">
        {result?.error && <p role="alert" className={styles.error}>{result.error}</p>}
        {s && (
          <div className={styles.report}>
            {done ? (
              <p><strong>Done.</strong> Created {result.created} charges{result.concessionEntries > 0 && ` and ${result.concessionEntries} concession entries`} for Class {s.className}.</p>
            ) : s.toCreate === 0 ? (
              <p><strong>Nothing to create.</strong> Every charge for Class {s.className} already exists.</p>
            ) : (
              <p><strong>Preview.</strong> Nothing is saved until you choose Generate.</p>
            )}
            <p className={styles.note}>
              Class {s.className} ({s.academicYear}): {s.students} active students, {s.toCreate} new charges worth {formatINR(s.amount)} before concessions, {s.alreadyThere} already there.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
