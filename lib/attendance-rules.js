// Attendance rules and school-calendar helpers. All dates are school-local calendar days ("YYYY-MM-DD").

export const SCHOOL_TZ = process.env.SCHOOL_TIMEZONE || "Asia/Kolkata";
/** Teachers can edit a sheet for this long after FIRST submitting it. */
export const EDIT_WINDOW_MINUTES = Number(process.env.ATTENDANCE_EDIT_WINDOW_MINUTES || 60);
/** 0 = Sunday ... 6 = Saturday. Comma separated, e.g. "0" or "0,6". */
const WEEKLY_OFF = (process.env.WEEKLY_OFF_DAYS ?? "0").split(",").map((s) => s.trim()).filter(Boolean).map(Number);

export const STATUSES = { PRESENT: "Present", ABSENT: "Absent", LATE: "Late", LEAVE: "Leave" };

export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SCHOOL_TZ }).format(now); // 2026-12-17
}
export const isoToDate = (iso) => new Date(`${iso}T00:00:00Z`);

export function isValidISODate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = isoToDate(s);
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}
export const isWeeklyOff = (iso) => WEEKLY_OFF.includes(isoToDate(iso).getUTCDay());

export function formatDate(iso) {
  return isoToDate(iso).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
}
export function formatTime(date) {
  return new Date(date).toLocaleTimeString("en-IN", { timeZone: SCHOOL_TZ, hour: "numeric", minute: "2-digit" });
}

/**
 * The locking rules. Lock state is worked out from timestamps, so no scheduled job is needed.
 *
 *  - Nobody can take attendance for a future date or on a weekly off day.
 *  - Teachers: today only. They can edit for EDIT_WINDOW_MINUTES after the first submission,
 *    then the sheet is locked. Past days are always locked for teachers.
 *  - Admins: can fill a missed day or correct a locked sheet. Correcting an existing locked
 *    sheet needs a written reason, which is saved in the sheet's history.
 */
export function getEditState({ role, dateISO, sheet, now = new Date() }) {
  const today = todayISO(now);
  if (dateISO > today) return { canEdit: false, message: "You can't take attendance for a future date." };
  if (isWeeklyOff(dateISO)) return { canEdit: false, message: "This is a weekly off day. Attendance isn't taken." };

  const closesAt = sheet ? new Date(new Date(sheet.submittedAt).getTime() + EDIT_WINDOW_MINUTES * 60000) : null;
  const open = dateISO === today && (!closesAt || now <= closesAt);
  if (open) return { canEdit: true, needsReason: false, adminOverride: false, closesAt };

  if (role === "ADMIN") return { canEdit: true, needsReason: Boolean(sheet), adminOverride: true, closesAt };

  return {
    canEdit: false,
    closesAt,
    message:
      dateISO < today
        ? "This day is locked. Ask the admin to correct it."
        : `Editing closed ${EDIT_WINDOW_MINUTES} minutes after you submitted. Ask the admin to correct it.`,
  };
}
