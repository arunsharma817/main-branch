"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import ParentPicker from "./parent-picker";
import styles from "./students.module.css";

/**
 * Props:
 *  action      server action (prev, formData) => { error? }
 *  defaults    { admissionNo, name, gender, dateOfBirth, admissionDate, classId, rollNo,
 *                bloodGroup, email, address, isActive, parentIds }
 *  classes     [{ id, label }]
 *  parents     [{ id, name, phone, relation }]
 *  genders     { MALE: "Male", ... }
 *  bloodGroups ["A+", ...]
 *  hasLogin    true when this student already has a login account
 */
export default function StudentForm({ action, defaults, classes, parents, genders, bloodGroups, hasLogin, submitLabel }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [createLogin, setCreateLogin] = useState(false);
  const showPassword = hasLogin || createLogin;

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.row}>
        <div>
          <label htmlFor="admissionNo">Admission number</label>
          <input id="admissionNo" name="admissionNo" defaultValue={defaults.admissionNo} required />
        </div>
        <div>
          <label htmlFor="admissionDate">Admission date</label>
          <input id="admissionDate" name="admissionDate" type="date" defaultValue={defaults.admissionDate} required />
        </div>
      </div>

      <label htmlFor="name">Full name</label>
      <input id="name" name="name" defaultValue={defaults.name} required />

      <div className={styles.row}>
        <div>
          <label htmlFor="gender">Gender</label>
          <select id="gender" name="gender" defaultValue={defaults.gender} required>
            <option value="" disabled>Choose</option>
            {Object.entries(genders).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dateOfBirth">Date of birth</label>
          <input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={defaults.dateOfBirth} required />
        </div>
      </div>

      <div className={styles.row}>
        <div>
          <label htmlFor="classId">Class</label>
          <select id="classId" name="classId" defaultValue={defaults.classId} required>
            <option value="" disabled>Choose a class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rollNo">Roll number (optional)</label>
          <input id="rollNo" name="rollNo" defaultValue={defaults.rollNo} />
        </div>
      </div>

      <div className={styles.row}>
        <div>
          <label htmlFor="bloodGroup">Blood group (optional)</label>
          <select id="bloodGroup" name="bloodGroup" defaultValue={defaults.bloodGroup}>
            <option value="">Not recorded</option>
            {bloodGroups.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      <label htmlFor="address">Address (optional)</label>
      <input id="address" name="address" defaultValue={defaults.address} />

      <ParentPicker parents={parents} defaultSelected={defaults.parentIds} />

      <label htmlFor="email">Email{showPassword ? " (login email)" : " (optional)"}</label>
      <input id="email" name="email" type="email" defaultValue={defaults.email} autoComplete="off" />

      {!hasLogin && (
        <label className={styles.check}>
          <input type="checkbox" name="createLogin" checked={createLogin} onChange={(e) => setCreateLogin(e.target.checked)} />
          Create a login so this student can sign in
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
          <p className={styles.note}>At least 8 characters. Share it with the student securely.</p>
        </>
      )}

      <label className={styles.check}>
        <input type="checkbox" name="isActive" defaultChecked={defaults.isActive} />
        Active (counts toward class capacity){hasLogin ? ". Turning this off also blocks their login" : ""}
      </label>

      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/dashboard/students" className={styles.link}>Cancel</Link>
      </div>
    </form>
  );
}
