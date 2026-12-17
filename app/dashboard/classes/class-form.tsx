"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { ClassFormState } from "./actions";
import styles from "./classes.module.css";

export type ClassFormValues = {
  name: string;
  section: string;
  academicYear: string;
  classTeacher: string;
  room: string;
  capacity: number;
};

type Props = {
  action: (prev: ClassFormState, formData: FormData) => Promise<ClassFormState>;
  defaults: ClassFormValues;
  teachers: { id: string; name: string }[];
  submitLabel: string;
};

export default function ClassForm({ action, defaults, teachers, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState<ClassFormState, FormData>(action, {});

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.row}>
        <div>
          <label htmlFor="name">Class</label>
          <input id="name" name="name" defaultValue={defaults.name} placeholder="5" required />
        </div>
        <div>
          <label htmlFor="section">Section</label>
          <input id="section" name="section" defaultValue={defaults.section} placeholder="A" required />
        </div>
      </div>

      <div className={styles.row}>
        <div>
          <label htmlFor="academicYear">Academic year</label>
          <input id="academicYear" name="academicYear" defaultValue={defaults.academicYear} placeholder="2026-27" required />
        </div>
        <div>
          <label htmlFor="capacity">Capacity</label>
          <input id="capacity" name="capacity" type="number" min={1} max={200} defaultValue={defaults.capacity} required />
        </div>
      </div>

      <label htmlFor="classTeacher">Class teacher</label>
      <select id="classTeacher" name="classTeacher" defaultValue={defaults.classTeacher}>
        <option value="">Not assigned</option>
        {teachers.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>

      <label htmlFor="room">Room</label>
      <input id="room" name="room" defaultValue={defaults.room} placeholder="Room 12" />

      {state.error && (
        <p role="alert" className={styles.error}>
          {state.error}
        </p>
      )}

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/dashboard/classes" className={styles.link}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
