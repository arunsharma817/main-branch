export const PAYMENT_MODES = { CASH: "Cash", UPI: "UPI", CHEQUE: "Cheque", BANK: "Bank transfer", ONLINE: "Online", OTHER: "Other" };
export const FREQUENCIES = { MONTHLY: "Monthly", TERM: "Per term", ONE_TIME: "One-time" };
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-27" is valid, "2026-28" is not. */
export function isValidAcademicYear(y) {
  return /^\d{4}-\d{2}$/.test(y) && (Number(y.slice(0, 4)) + 1) % 100 === Number(y.slice(5));
}

/**
 * The installments a fee line produces for an academic year.
 *  MONTHLY: 12 installments from calendar.startMonth, due on calendar.monthlyDueDay.
 *  TERM:    one per term in the calendar, due on each term's date.
 *  ONE_TIME: a single installment due on calendar.oneTimeDueDate.
 */
export function installmentsFor(frequency, calendar, academicYear) {
  if (frequency === "MONTHLY") {
    const startYear = Number(academicYear.slice(0, 4));
    const out = [];
    for (let i = 0; i < 12; i++) {
      const m0 = calendar.startMonth - 1 + i;
      const year = startYear + Math.floor(m0 / 12);
      const month = m0 % 12;
      out.push({
        periodKey: `${year}-${String(month + 1).padStart(2, "0")}`,
        periodLabel: `${MONTH_NAMES[month]} ${year}`,
        dueDate: new Date(Date.UTC(year, month, calendar.monthlyDueDay)),
      });
    }
    return out;
  }
  if (frequency === "TERM") {
    return calendar.terms.map((t, i) => ({ periodKey: `T${i + 1}`, periodLabel: t.name, dueDate: new Date(t.dueDate) }));
  }
  return [{ periodKey: "ONCE", periodLabel: "One-time", dueDate: new Date(calendar.oneTimeDueDate) }];
}

/** How many installments a line has in a year (for showing the annual total). */
export const installmentCount = (frequency, termCount) => (frequency === "MONTHLY" ? 12 : frequency === "TERM" ? termCount : 1);

/** The academic year a school-local date ("YYYY-MM-DD") falls in, with an April start: 2026-12-18 -> "2026-27". */
export function academicYearFor(iso) {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
