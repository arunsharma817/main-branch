import "server-only";
import { formatDate, isoToDate } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { AlertLog } from "@/models/AlertLog";
import { Class } from "@/models/Class";
import "@/models/Parent"; // registers Parent for populate()
import { Parent } from "@/models/Parent";
import { PushSubscription } from "@/models/PushSubscription";
import { Student } from "@/models/Student";

/** Which channels are set up in .env. */
export function alertChannels() {
  return {
    whatsapp: Boolean(
      process.env.WHATSAPP_TOKEN &&
        process.env.WHATSAPP_PHONE_NUMBER_ID &&
        process.env.WHATSAPP_TEMPLATE_ABSENT &&
        process.env.WHATSAPP_API_VERSION
    ),
    push: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT),
  };
}

/** WhatsApp wants digits only, with country code (no +). 10-digit numbers get DEFAULT_COUNTRY_CODE. */
export function toWhatsAppNumber(phone) {
  let d = String(phone ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = `${process.env.DEFAULT_COUNTRY_CODE || "91"}${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/** Sends the approved template. Template body variables, in order:
 *  {{1}} parent name, {{2}} student name, {{3}} class, {{4}} date, {{5}} school name */
async function sendWhatsApp(to, p) {
  const url = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE_ABSENT,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
        components: [
          {
            type: "body",
            parameters: [p.parentName, p.studentName, p.className, p.dateLabel, p.schoolName].map((text) => ({
              type: "text",
              text: String(text),
            })),
          },
        ],
      },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message || `WhatsApp API error ${res.status}`);
  return json?.messages?.[0]?.id ?? "";
}

// web-push is a CommonJS package, so it is loaded on first use instead of with a top-level
// default import. That avoids the "Export default doesn't exist in target module" error and
// means the package isn't loaded at all when push alerts are switched off.
let webpush = null;
async function getWebPush() {
  if (!webpush) {
    const mod = await import("web-push");
    webpush = mod.default ?? mod;
    webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  }
  return webpush;
}

async function sendPush(userId, p) {
  const wp = await getWebPush();
  const subs = await PushSubscription.find({ user: userId });
  if (!subs.length) throw new Error("No device has alerts turned on.");

  const body = JSON.stringify({
    title: "Absent alert",
    body: `${p.studentName} was marked absent on ${p.dateLabel} (Class ${p.className}).`,
    url: "/dashboard/children",
    tag: `absent-${p.studentName}-${p.dateLabel}`,
  });

  let delivered = 0;
  let lastError = null;
  for (const sub of subs) {
    try {
      await wp.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, body, { TTL: 6 * 3600 });
      delivered++;
    } catch (e) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await sub.deleteOne(); // device unsubscribed
      else lastError = e;
    }
  }
  if (!delivered) throw lastError ?? new Error("The device is no longer subscribed.");
}

/** Performs one send for a log row and records the outcome. Never throws. */
async function attempt(log) {
  try {
    const parent = log.parent ? await Parent.findById(log.parent).lean() : null;
    if (log.channel === "WHATSAPP") {
      const to = toWhatsAppNumber(parent?.phone);
      if (!to) throw new Error("The parent has no valid phone number.");
      log.providerId = await sendWhatsApp(to, log.payload);
    } else if (log.channel === "PUSH") {
      await sendPush(parent?.user, log.payload);
    }
    log.status = "SENT";
    log.error = "";
    log.sentAt = new Date();
  } catch (e) {
    log.status = "FAILED";
    log.error = String(e?.message ?? e).slice(0, 300);
  }
  log.attempts += 1;
  await log.save();
}

async function deliver(fields) {
  let log;
  try {
    log = await AlertLog.create({ ...fields, type: "ABSENT", status: "PENDING" });
  } catch (e) {
    if (e?.code === 11000) return; // already alerted for this student, parent, day and channel
    throw e;
  }
  await attempt(log);
}

/** Alerts the parents of students newly marked absent. Safe to call twice: duplicates are skipped. */
export async function sendAbsentAlerts({ classId, dateISO, studentIds }) {
  await connectDB();
  const channels = alertChannels();
  const cls = await Class.findById(classId).lean();
  if (!cls) return;

  const date = isoToDate(dateISO);
  const base = {
    className: `${cls.name}-${cls.section}`,
    dateLabel: formatDate(dateISO),
    schoolName: process.env.SCHOOL_NAME || "School",
  };
  const students = await Student.find({ _id: { $in: studentIds } })
    .populate("parents", "name phone user isActive")
    .lean();

  for (const s of students) {
    let reachable = false;
    for (const p of s.parents ?? []) {
      if (!p.isActive) continue;
      const payload = { ...base, studentName: s.name, parentName: p.name };
      if (channels.whatsapp && toWhatsAppNumber(p.phone)) {
        reachable = true;
        await deliver({ student: s._id, parent: p._id, date, channel: "WHATSAPP", payload });
      }
      if (channels.push && p.user && (await PushSubscription.exists({ user: p.user }))) {
        reachable = true;
        await deliver({ student: s._id, parent: p._id, date, channel: "PUSH", payload });
      }
    }
    if (!reachable) {
      try {
        await AlertLog.create({
          student: s._id,
          parent: null,
          date,
          channel: "NONE",
          type: "ABSENT",
          status: "SKIPPED",
          error:
            !channels.whatsapp && !channels.push
              ? "Parent alerts are not set up yet."
              : "No linked parent has a phone number or an app login with alerts on.",
          payload: { ...base, studentName: s.name },
        });
      } catch (e) {
        if (e?.code !== 11000) throw e;
      }
    }
  }
}

/** Retry one FAILED alert (admin action). */
export async function retryLog(id) {
  await connectDB();
  const log = await AlertLog.findById(id);
  if (!log || log.status !== "FAILED") return;
  await attempt(log);
}
