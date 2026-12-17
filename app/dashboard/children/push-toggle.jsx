"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription } from "./actions";
import styles from "./children.module.css";

function urlBase64ToUint8Array(b64) {
  const padded = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export default function PushToggle({ publicKey }) {
  const [state, setState] = useState("checking"); // checking | unsupported | denied | off | on | working
  const [error, setError] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }
    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setState(sub ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  async function enable() {
    setError("");
    setState("working");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const res = await savePushSubscription(JSON.parse(JSON.stringify(sub)));
      if (res?.error) {
        await sub.unsubscribe();
        setError(res.error);
        setState("off");
      } else setState("on");
    } catch {
      setError("Couldn't turn on alerts on this device.");
      setState("off");
    }
  }

  async function disable() {
    setState("working");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
    } finally {
      setState("off");
    }
  }

  if (state === "checking") return null;

  return (
    <section className={styles.alertBox} aria-labelledby="alerts-h">
      <h2 id="alerts-h">Absence alerts on this device</h2>
      {state === "unsupported" && (
        <p>This browser can&apos;t show alerts. On iPhone, add this site to your Home Screen first, then open it from there.</p>
      )}
      {state === "denied" && <p>Notifications are blocked for this site. Allow them in your browser settings, then reload this page.</p>}
      {(state === "off" || state === "working") && (
        <>
          <p>Get a notification as soon as the school marks your child absent.</p>
          <button type="button" className={styles.btn} onClick={enable} disabled={state === "working"}>
            {state === "working" ? "Working…" : "Turn on alerts"}
          </button>
        </>
      )}
      {state === "on" && (
        <>
          <p>Alerts are on for this device.</p>
          <button type="button" className={styles.btn} onClick={disable}>Turn off alerts</button>
        </>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}
