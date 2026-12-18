// Money is stored as whole paise (integers) so there are no floating-point rounding errors.

/** "1234.5" or "1,234.50" -> 123450. Returns null if it isn't a valid amount. */
export function toPaise(input) {
  const s = String(input ?? "").trim().replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
  const [rupees, paise = ""] = s.split(".");
  return Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
}

/** "10" or "7.5" (percent) -> basis points (1000 or 750). Returns null unless 0.01 to 100. */
export function toBps(input) {
  const s = String(input ?? "").trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null;
  const bps = Math.round(Number(s) * 100);
  return bps >= 1 && bps <= 10000 ? bps : null;
}

export const formatINR = (paise) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format((paise ?? 0) / 100);
export const paiseToInput = (paise) => (paise / 100).toFixed(2);
export const bpsToInput = (bps) => String(bps / 100);
