import Link from "next/link";
import styles from "./dashboard.module.css";

/** tone: "good" | "warn" | "bad" | undefined. Pass href to make the whole card a link. */
export default function StatCard({ label, value, sub, href, tone }) {
  const body = (
    <>
      <span className={styles.statLabel}>{label}</span>
      <strong className={styles.statValue}>{value}</strong>
      {sub && <span className={styles.statSub}>{sub}</span>}
    </>
  );
  const cls = `${styles.stat} ${tone ? styles[tone] : ""}`;
  return href ? <Link href={href} className={`${cls} ${styles.statLink}`}>{body}</Link> : <div className={cls}>{body}</div>;
}
