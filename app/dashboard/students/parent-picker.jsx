"use client";

import { useMemo, useState } from "react";
import styles from "./students.module.css";

const MAX = 4;

/** Search-and-add picker. Submits the chosen ids as repeated `parentIds` fields. */
export default function ParentPicker({ parents, defaultSelected }) {
  const [selected, setSelected] = useState(defaultSelected);
  const [q, setQ] = useState("");

  const byId = useMemo(() => new Map(parents.map((p) => [p.id, p])), [parents]);
  const term = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!term) return [];
    return parents
      .filter((p) => !selected.includes(p.id) && (p.name.toLowerCase().includes(term) || p.phone.includes(term)))
      .slice(0, 6);
  }, [parents, selected, term]);

  const full = selected.length >= MAX;

  return (
    <div>
      <label htmlFor="parentSearch">Parents or guardians</label>
      <input
        id="parentSearch"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={full ? `Maximum ${MAX} linked` : "Search by name or phone to add"}
        disabled={full}
        autoComplete="off"
      />

      {matches.length > 0 && (
        <ul className={styles.matches}>
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setSelected([...selected, p.id]);
                  setQ("");
                }}
              >
                {p.name}, {p.relation}, {p.phone}
              </button>
            </li>
          ))}
        </ul>
      )}
      {term && matches.length === 0 && !full && (
        <p className={styles.note}>No matching parent. Add them from the Parents page first.</p>
      )}

      {selected.length > 0 && (
        <ul className={styles.chips}>
          {selected.map((id) => {
            const p = byId.get(id);
            const name = p ? p.name : "Unknown parent";
            return (
              <li key={id}>
                {name}
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={() => setSelected(selected.filter((s) => s !== id))}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected.map((id) => (
        <input key={id} type="hidden" name="parentIds" value={id} />
      ))}
    </div>
  );
}
