"use client";

import { useMemo, useState, useTransition } from "react";
import { saveAttendance } from "../actions";
import styles from "../attendance.module.css";

const ORDER = ["PRESENT", "ABSENT", "LATE", "LEAVE"];

/**
 * Props: classId, dateISO, students [{id,name,rollNo,admissionNo}], initial {id:{status,note}},
 * statuses {PRESENT:"Present",...}, canEdit, needsReason, adminOverride, message,
 * hasSheet, submittedLabel, closesLabel, alertsOn
 */
export default function AttendanceForm({
  classId, dateISO, students, initial, statuses, canEdit, needsReason, adminOverride,
  message, hasSheet, submittedLabel, closesLabel, alertsOn,
}) {
  const [rows, setRows] = useState(() =>
    Object.fromEntries(students.map((s) => [s.id, { status: initial[s.id]?.status ?? "PRESENT", note: initial[s.id]?.note ?? "" }]))
  );
  const [reason, setReason] = useState("");
  const [result, setResult] = useState(null);
  const [pending, start] = useTransition();

  const counts = useMemo(() => {
    const c = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
    for (const r of Object.values(rows)) c[r.status]++;
    return c;
  }, [rows]);

  const setStatus = (id, status) => setRows((r) => ({ ...r, [id]: { ...r[id], status } }));
  const setNote = (id, note) => setRows((r) => ({ ...r, [id]: { ...r[id], note } }));
  const markAllPresent = () =>
    setRows((r) => Object.fromEntries(Object.entries(r).map(([id, v]) => [id, { ...v, status: "PRESENT", note: "" }])));

  function submit() {
    setResult(null);
    start(async () => {
      setResult(
        await saveAttendance({
          classId,
          dateISO,
          reason,
          records: students.map((s) => ({ studentId: s.id, status: rows[s.id].status, note: rows[s.id].note })),
        })
      );
    });
  }

  const summary = (
    <p className={styles.summary} aria-live="polite">
      Present {counts.PRESENT}, Absent {counts.ABSENT}, Late {counts.LATE}, Leave {counts.LEAVE}
    </p>
  );

  // Locked or read-only view
  if (!canEdit) {
    return (
      <div>
        {message && <p className={styles.lockBanner} role="status">{message}</p>}
        {hasSheet ? (
          <>
            {summary}
            <p className={styles.note}>Submitted at {submittedLabel}.</p>
            <ul className={styles.rows}>
              {students.map((s) => (
                <li key={s.id} className={styles.row}>
                  <span className={styles.roll}>{s.rollNo || "-"}</span>
                  <span className={styles.name}>{s.name}</span>
                  <span className={`${styles.chip} ${styles["st" + rows[s.id].status]}`}>{statuses[rows[s.id].status]}</span>
                  {rows[s.id].note && <span className={styles.note}>{rows[s.id].note}</span>}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className={styles.empty}>No attendance was recorded for this day.</p>
        )}
      </div>
    );
  }

  return (
    <div>
      {adminOverride && (
        <p className={styles.lockBanner} role="status">
          {hasSheet
            ? "This sheet is locked for teachers. You are making an admin correction, which is saved in its history."
            : "No attendance was taken for this day. You are filling it in as admin."}
        </p>
      )}
      {!adminOverride && hasSheet && closesLabel && (
        <p className={styles.note}>Submitted at {submittedLabel}. You can edit until {closesLabel}, then it locks.</p>
      )}

      <div className={styles.toolbar}>
        {summary}
        <button type="button" className={styles.secondary} onClick={markAllPresent}>Mark all present</button>
      </div>

      <ul className={styles.rows}>
        {students.map((s) => {
          const r = rows[s.id];
          return (
            <li key={s.id} className={styles.row}>
              <span className={styles.roll}>{s.rollNo || "-"}</span>
              <span className={styles.name}>{s.name}</span>
              <div role="radiogroup" aria-label={`Attendance for ${s.name}`} className={styles.seg}>
                {ORDER.map((k) => (
                  <label key={k} className={`${styles.opt} ${r.status === k ? styles["sel" + k] : ""}`}>
                    <input type="radio" name={`st-${s.id}`} value={k} checked={r.status === k} onChange={() => setStatus(s.id, k)} />
                    {statuses[k]}
                  </label>
                ))}
              </div>
              {r.status !== "PRESENT" && (
                <input
                  className={styles.noteInput}
                  value={r.note}
                  onChange={(e) => setNote(s.id, e.target.value)}
                  maxLength={100}
                  placeholder="Note (optional)"
                  aria-label={`Note for ${s.name}`}
                />
              )}
            </li>
          );
        })}
      </ul>

      {needsReason && (
        <div className={styles.reason}>
          <label htmlFor="reason">Reason for correction</label>
          <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="For example: marked absent by mistake" />
        </div>
      )}

      <div className={styles.submitBar}>
        <button type="button" className={styles.primary} disabled={pending} onClick={submit}>
          {pending ? "Saving…" : hasSheet ? "Save changes" : "Submit attendance"}
        </button>
        {alertsOn && counts.ABSENT > 0 && (
          <span className={styles.note}>Parents of newly absent students are alerted as soon as you save.</span>
        )}
      </div>

      <div aria-live="polite">
        {result?.error && <p role="alert" className={styles.error}>{result.error}</p>}
        {result?.ok && (
          <p className={styles.success}>
            Saved. {result.counts.ABSENT} absent.
            {result.alertsQueued > 0 && ` Alerts are going out to the parents of ${result.alertsQueued} ${result.alertsQueued === 1 ? "student" : "students"}.`}
            {result.editableUntil && ` You can edit until ${result.editableUntil}.`}
          </p>
        )}
      </div>
    </div>
  );
}
