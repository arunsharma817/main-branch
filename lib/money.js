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

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const below100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ""));
const below1000 = (n) => (n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${below100(n % 100)}` : ""}` : below100(n));

/** 125000 paise -> "Rupees One Thousand Two Hundred Fifty Only" (lakh/crore system). */
export function amountInWords(paise) {
  let rupees = Math.floor(paise / 100);
  const ps = paise % 100;
  const parts = [];
  for (const [unit, name] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"]]) {
    if (rupees >= unit) {
      parts.push(`${below1000(Math.floor(rupees / unit))} ${name}`);
      rupees %= unit;
    }
  }
  if (rupees > 0) parts.push(below1000(rupees));
  const r = parts.length ? parts.join(" ") : "Zero";
  return `Rupees ${r}${ps ? ` and ${below100(ps)} Paise` : ""} Only`;
}

/** Plain "Rs. 1,25,000.00" for places that can't show the rupee sign (PDF standard fonts). */
export const formatRs = (paise) =>
  `Rs. ${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((paise ?? 0) / 100)}`;
