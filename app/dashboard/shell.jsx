"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import styles from "./shell.module.css";

/** sections: [{ title | null, items: [{ href, label }] }] */
export default function Shell({ sections, name, roleLabel, logoutAction, children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // The most specific matching link is the active one (so /dashboard/fees/heads doesn't also light up Fees overview)
  const activeHref = useMemo(() => {
    let best = "";
    for (const s of sections) {
      for (const i of s.items) {
        const match = pathname === i.href || pathname.startsWith(`${i.href}/`);
        if (match && i.href.length > best.length) best = i.href;
      }
    }
    return best;
  }, [sections, pathname]);

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skip}>Skip to content</a>

      <header className={styles.topbar}>
        <button type="button" className={styles.menuBtn} aria-expanded={open} aria-controls="side-nav" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Menu"}
        </button>
        <span className={styles.brandSmall}>School ERP</span>
      </header>

      <aside id="side-nav" className={`${styles.side} ${open ? styles.sideOpen : ""}`}>
        <div className={styles.brand}>School ERP</div>
        <nav aria-label="Main menu" className={styles.nav}>
          {sections.map((sec) => (
            <div key={sec.title ?? "top"} className={styles.group}>
              {sec.title && <p className={styles.groupTitle}>{sec.title}</p>}
              <ul className={styles.list}>
                {sec.items.map((i) => {
                  const active = i.href === activeHref;
                  return (
                    <li key={i.href}>
                      <Link href={i.href} className={`${styles.link} ${active ? styles.active : ""}`} aria-current={active ? "page" : undefined}>
                        {i.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className={styles.user}>
          <p className={styles.userName}>{name}</p>
          <p className={styles.userRole}>{roleLabel}</p>
          <form action={logoutAction}>
            <button type="submit" className={styles.signout}>Sign out</button>
          </form>
        </div>
      </aside>

      {open && <button type="button" className={styles.scrim} aria-label="Close menu" onClick={() => setOpen(false)} />}

      <div id="main-content" tabIndex={-1} className={styles.content}>{children}</div>
    </div>
  );
}
