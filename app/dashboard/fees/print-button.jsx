"use client";

import styles from "./fees.module.css";

export default function PrintButton({ label = "Print" }) {
  return (
    <button type="button" className={styles.secondary} onClick={() => window.print()}>
      {label}
    </button>
  );
}
