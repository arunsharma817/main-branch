/**
 * Ledger rules (all amounts are integer paise):
 *
 *  Entries are never edited. Each has a signed amount: CHARGE (+), CONCESSION (-),
 *  CONCESSION_REVERSAL (+), PAYMENT (-), PAYMENT_REVERSAL (+). The student owes the sum of all entries.
 *
 *  Concessions: PERCENT is a share of the gross installment. FLAT is a fixed amount taken off EACH
 *  installment of the heads it covers. Percent concessions are applied first, then flat ones, oldest
 *  first. Total discount on an installment never goes above its gross amount.
 *
 *  Payments are applied to the oldest due installment first (FIFO).
 */

export const sortConcessions = (list) =>
  [...list].sort(
    (a, b) => (a.type === b.type ? 0 : a.type === "PERCENT" ? -1 : 1) || new Date(a.createdAt) - new Date(b.createdAt)
  );

export const appliesToHead = (concession, headId) =>
  !concession.heads?.length || concession.heads.some((h) => String(h) === String(headId));

/** Discount (positive paise) this concession gives on a charge that already has `alreadyDiscounted`. */
export function discountFor(chargeAmount, concession, alreadyDiscounted) {
  const remaining = chargeAmount - alreadyDiscounted;
  if (remaining <= 0) return 0;
  const wanted = concession.type === "PERCENT" ? Math.round((chargeAmount * concession.value) / 10000) : concession.value;
  return Math.min(wanted, remaining);
}

const day = (d) => new Date(d).toISOString().slice(0, 10);

/** entries: ledger entries for one student and one academic year. todayISO: "YYYY-MM-DD". */
export function buildLedger(entries, todayISO) {
  const inst = new Map();
  let paymentSum = 0; // PAYMENT entries are negative, reversals positive

  for (const e of entries) {
    if (e.type === "PAYMENT" || e.type === "PAYMENT_REVERSAL") {
      paymentSum += e.amount;
      continue;
    }
    const key = `${e.head}|${e.periodKey}`;
    if (!inst.has(key)) {
      inst.set(key, { head: String(e.head), headName: e.headName, periodKey: e.periodKey, periodLabel: e.periodLabel, dueDate: e.dueDate, gross: 0, discount: 0 });
    }
    const row = inst.get(key);
    if (e.type === "CHARGE") row.gross += e.amount;
    else row.discount -= e.amount; // CONCESSION is negative, its reversal positive
  }

  const installments = [...inst.values()].sort(
    (a, b) => new Date(a.dueDate) - new Date(b.dueDate) || a.headName.localeCompare(b.headName)
  );

  let pool = -paymentSum; // money received and not yet reversed
  const totalPaid = pool;
  let overdue = 0, dueNow = 0, upcoming = 0, net = 0, gross = 0, discount = 0;

  for (const r of installments) {
    r.net = r.gross - r.discount;
    r.paid = Math.max(0, Math.min(r.net, pool));
    pool -= r.paid;
    r.balance = r.net - r.paid;
    const due = day(r.dueDate);
    if (r.balance === 0) r.status = r.net === 0 ? "Waived" : "Paid";
    else if (due < todayISO) r.status = "Overdue";
    else if (due === todayISO) r.status = "Due today";
    else r.status = "Upcoming";
    if (r.balance > 0 && due < todayISO) overdue += r.balance;
    if (r.balance > 0 && due <= todayISO) dueNow += r.balance;
    if (r.balance > 0 && due > todayISO) upcoming += r.balance;
    net += r.net; gross += r.gross; discount += r.discount;
  }

  const reversed = new Set(entries.filter((e) => e.reverses).map((e) => String(e.reverses)));
  let running = 0;
  const statement = entries.map((e) => {
    running += e.amount;
    return { ...e, running, reversed: reversed.has(String(e._id)) };
  });

  return {
    installments,
    statement,
    summary: {
      gross, discount, net, paid: totalPaid,
      balance: net - totalPaid, // negative = paid in advance
      dueNow, // unpaid amount on installments due today or earlier
      overdue, // unpaid amount on installments past their due date
      upcoming,
      advance: Math.max(0, pool),
    },
  };
}
