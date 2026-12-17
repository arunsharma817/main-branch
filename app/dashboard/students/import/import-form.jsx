"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { importStudents } from "./actions";
import styles from "../students.module.css";

const TEMPLATE = [
  "admissionNo,name,gender,dateOfBirth,class,academicYear,rollNo,bloodGroup,address,email,parent1Name,parent1Relation,parent1Phone,parent2Name,parent2Relation,parent2Phone",
  'A1001,Aarav Mehta,Male,2015-04-12,5-A,2026-27,12,B+,"12 MG Road, Indore",,Rakesh Mehta,Father,9876543210,Sunita Mehta,Mother,9876500000',
  'A1002,Anaya Mehta,Female,2017-08-03,3-B,2026-27,7,,"12 MG Road, Indore",,Rakesh Mehta,Father,9876543210,Sunita Mehta,Mother,9876500000',
].join("\n");

const MAX_BYTES = 900 * 1024;

export default function ImportForm() {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [result, setResult] = useState(null);
  const [pending, start] = useTransition();

  async function onFile(e) {
    const file = e.target.files?.[0];
    setResult(null);
    setFileError("");
    setCsv("");
    setFileName("");
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setFileError("This file is over 900 KB. Split it into smaller files.");
      return;
    }
    setCsv(await file.text());
    setFileName(file.name);
  }

  function run(commit) {
    start(async () => {
      setResult(await importStudents(csv, commit));
    });
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const done = result?.imported > 0;
  const canImport = result?.ok && !done;

  return (
    <div className={styles.form}>
      <div>
        <button type="button" className={styles.link} onClick={downloadTemplate}>
          Download CSV template
        </button>
      </div>

      <label htmlFor="file">CSV file</label>
      <input id="file" type="file" accept=".csv,text/csv" onChange={onFile} />
      {fileError && <p role="alert" className={styles.error}>{fileError}</p>}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={!csv || pending || done} onClick={() => run(false)}>
          {pending ? "Working…" : "Check file"}
        </button>
        {canImport && (
          <button type="button" className={styles.primary} disabled={pending} onClick={() => run(true)}>
            Import {result.summary.valid} students
          </button>
        )}
        <Link href="/dashboard/students" className={styles.link}>Back to students</Link>
      </div>

      <div aria-live="polite">
        {result?.error && <p role="alert" className={styles.error}>{result.error}</p>}

        {result?.summary && !result.error && (
          <div className={styles.report}>
            {done ? (
              <p>
                <strong>Imported {result.imported} students.</strong>{" "}
                <Link href="/dashboard/students" className={styles.link}>View students</Link>
              </p>
            ) : result.ok ? (
              <p><strong>The file looks good.</strong> Nothing is saved until you choose Import.</p>
            ) : (
              <p><strong>{result.errorCount} {result.errorCount === 1 ? "row has" : "rows have"} problems.</strong> Nothing was saved. Fix the file and check it again.</p>
            )}
            <p className={styles.note}>
              {result.summary.total} rows, {result.summary.valid} ready, {result.summary.newParents} new parents to create, {result.summary.linkedParents} existing parents to link.
            </p>
          </div>
        )}

        {result?.errors?.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Row</th><th>Problem</th></tr>
              </thead>
              <tbody>
                {result.errors.map((e) => (
                  <tr key={e.row}><td>{e.row}</td><td>{e.message}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result?.errorCount > result?.errors?.length && (
          <p className={styles.note}>Showing the first {result.errors.length} of {result.errorCount} problem rows.</p>
        )}
      </div>
    </div>
  );
}
