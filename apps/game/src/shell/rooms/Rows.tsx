/** Lines on a room's paper: what each is about, sometimes a stamp at its right, and a sentence under them. */
import type { ReactNode } from "react";

export interface Row {
  id: string;
  what: ReactNode;
  /** Whose decision it was. */
  stamp?: "YOU" | "STAFF";
  say?: ReactNode;
}

export function Rows({ title, rows }: { title?: string; rows: readonly Row[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="room-rows">
      {title !== undefined && <h3>{title}</h3>}
      <ul>
        {rows.map(({ id, what, stamp, say }) => (
          <li key={id}>
            <b>{what}</b>
            {stamp !== undefined && <span className={`stamp ${stamp.toLowerCase()}`}>{stamp}</span>}
            {say !== undefined && <p>{say}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
