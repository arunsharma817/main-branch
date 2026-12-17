import Link from "next/link";
import { alertChannels } from "@/lib/alerts";
import { formatDate, formatTime } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { AlertLog } from "@/models/AlertLog";
import "@/models/Parent";
import "@/models/Student";
import { retryAlert } from "./actions";
import RetryButton from "./retry-button";
import styles from "../attendance.module.css";

export const metadata = { title: "Parent alerts log" };

const CHANNEL = { WHATSAPP: "WhatsApp", PUSH: "App notification", NONE: "None" };
const TONE = { SENT: "ok", FAILED: "bad", SKIPPED: "muted", PENDING: "warn" };

export default async function AlertsPage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const channels = alertChannels();

  const logs = await AlertLog.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("student", "name admissionNo")
    .populate("parent", "name")
    .lean();

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard/attendance" className={styles.link}>Attendance</Link>
      <h1>Parent alerts log</h1>

      <p className={styles.note}>
        WhatsApp: {channels.whatsapp ? "set up" : "not set up"}. App notifications: {channels.push ? "set up" : "not set up"}.
        {!channels.whatsapp && !channels.push && " Add the settings from the README to your .env file to start sending alerts."}
      </p>
      <p className={styles.note}>&quot;Sent&quot; for WhatsApp means WhatsApp accepted the message. It does not confirm the parent received or read it.</p>

      {logs.length === 0 ? (
        <p className={styles.empty}>No alerts yet. They appear here when a student is marked absent.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Day</th><th>Student</th><th>Parent</th><th>Channel</th><th>Status</th><th>Details</th><th><span className={styles.sr}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={String(l._id)}>
                  <td>{formatDate(new Date(l.date).toISOString().slice(0, 10))}</td>
                  <td>{l.student?.name ?? "-"}</td>
                  <td>{l.parent?.name ?? "-"}</td>
                  <td>{CHANNEL[l.channel]}</td>
                  <td><span className={`${styles.chip} ${styles[TONE[l.status]]}`}>{l.status.charAt(0) + l.status.slice(1).toLowerCase()}</span></td>
                  <td>
                    {l.error || (l.sentAt ? `Sent at ${formatTime(l.sentAt)}` : "")}
                    {l.attempts > 1 ? ` (${l.attempts} tries)` : ""}
                  </td>
                  <td>{l.status === "FAILED" && <RetryButton action={retryAlert.bind(null, String(l._id))} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
