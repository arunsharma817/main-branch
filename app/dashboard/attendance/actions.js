"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { sendAbsentAlerts } from "@/lib/alerts";
import { EDIT_WINDOW_MINUTES, STATUSES, formatTime, getEditState, isValidISODate, isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { AttendanceSheet } from "@/models/AttendanceSheet";
import { Class } from "@/models/Class";
import { Student } from "@/models/Student";

/**
 * records: [{ studentId, status, note }] covering every active student in the class.
 * reason: required when an admin corrects an already-locked sheet.
 */
export async function saveAttendance({ classId, dateISO, records, reason }) {
  const session = await requireSession(["TEACHER", "ADMIN"]);
  if (!isValidObjectId(classId) || !isValidISODate(dateISO) || !Array.isArray(records)) {
    return { error: "Invalid request." };
  }

  await connectDB();
  const cls = await Class.findById(classId).lean();
  if (!cls) return { error: "Class not found." };
  if (session.role === "TEACHER" && String(cls.classTeacher) !== session.userId) {
    return { error: "You can only take attendance for your own class." };
  }

  const date = isoToDate(dateISO);
  const sheet = await AttendanceSheet.findOne({ classId, date }).lean();

  // Locking rules are enforced here, on the server, not just in the screen
  const state = getEditState({ role: session.role, dateISO, sheet });
  if (!state.canEdit) return { error: state.message };
  const cleanReason = String(reason ?? "").trim().slice(0, 200);
  if (state.needsReason && cleanReason.length < 5) {
    return { error: "Enter a reason for this correction (at least 5 characters)." };
  }

  // The posted list must match the class's active students exactly
  const students = await Student.find({ currentClass: classId, isActive: true }).select("_id").lean();
  if (students.length === 0) return { error: "This class has no active students." };
  const activeIds = new Set(students.map((s) => String(s._id)));

  const posted = new Map();
  for (const r of records) {
    if (!r || !isValidObjectId(r.studentId) || !Object.hasOwn(STATUSES, r.status)) {
      return { error: "Invalid attendance data." };
    }
    posted.set(String(r.studentId), {
      student: r.studentId,
      status: r.status,
      note: String(r.note ?? "").trim().slice(0, 100),
    });
  }
  if (posted.size !== activeIds.size || ![...activeIds].every((id) => posted.has(id))) {
    return { error: "The class list changed. Refresh the page and try again." };
  }

  // Keep old records of students who have since left the class
  const kept = (sheet?.records ?? []).filter((r) => !activeIds.has(String(r.student)));
  const newRecords = [...posted.values(), ...kept];

  const prevAbsent = new Set((sheet?.records ?? []).filter((r) => r.status === "ABSENT").map((r) => String(r.student)));
  const newlyAbsent = [...posted.values()].filter((r) => r.status === "ABSENT" && !prevAbsent.has(String(r.student))).map((r) => String(r.student));

  const now = new Date();
  const action = !sheet
    ? state.adminOverride ? "ADMIN_BACKFILL" : "SUBMITTED"
    : state.adminOverride ? "ADMIN_CORRECTION" : "EDITED";

  let saved;
  try {
    saved = await AttendanceSheet.findOneAndUpdate(
      { classId, date },
      {
        $set: { records: newRecords, lastEditedBy: session.userId },
        $setOnInsert: { submittedBy: session.userId, submittedAt: now },
        $push: { history: { $each: [{ by: session.userId, at: now, action, reason: cleanReason }], $slice: -50 } },
      },
      { upsert: true, new: true }
    );
  } catch (e) {
    if (e?.code === 11000) return { error: "Someone else just submitted this sheet. Refresh the page and check it." };
    throw e;
  }

  // Instant alerts: only for today, and only for students who were not already absent.
  // after() sends them once the response is back, so the teacher isn't kept waiting.
  const alertsQueued = dateISO === todayISO() ? newlyAbsent.length : 0;
  if (alertsQueued > 0) {
    after(() => sendAbsentAlerts({ classId, dateISO, studentIds: newlyAbsent }).catch((e) => console.error("Absent alerts failed", e)));
  }

  revalidatePath("/dashboard/attendance");
  revalidatePath(`/dashboard/attendance/${classId}`);

  const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
  for (const r of posted.values()) counts[r.status]++;

  return {
    ok: true,
    counts,
    alertsQueued,
    editableUntil: state.adminOverride ? null : formatTime(new Date(saved.submittedAt.getTime() + EDIT_WINDOW_MINUTES * 60000)),
  };
}
