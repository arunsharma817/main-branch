import "server-only";
import crypto from "node:crypto";

// Razorpay. Everything that talks to the gateway or checks its signatures lives here.
const API = "https://api.razorpay.com/v1";

export const gatewayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const webhookConfigured = () => Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);

const authHeader = () =>
  `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}`;

async function call(path, init) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.description || `Razorpay error ${res.status}`);
  return json;
}

/** amount in paise. receipt is our own reference (max 40 characters). */
export const createGatewayOrder = ({ amount, receipt, notes }) =>
  call("/orders", { method: "POST", body: JSON.stringify({ amount, currency: "INR", receipt, notes }) });

/** Always re-check a payment with the gateway before recording it, never trust a notification alone. */
export const fetchGatewayPayment = (paymentId) => call(`/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });

function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** After checkout: HMAC-SHA256 of "order_id|payment_id" with the API key secret. */
export function verifyCheckoutSignature(orderId, paymentId, signature) {
  if (!process.env.RAZORPAY_KEY_SECRET) return false;
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhooks: HMAC-SHA256 of the RAW request body with the webhook secret (a different secret). */
export function verifyWebhookSignature(rawBody, signature) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
