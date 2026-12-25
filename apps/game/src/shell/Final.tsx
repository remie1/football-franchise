/** The final score comes up over the place you are in. A click, or any key, goes on. */
import { useEffect } from "react";
import type { HubView, ScheduleRow } from "@ff/contracts";
import { finalWord } from "../scenes/notes.js";
import { ScoreLine } from "./ScoreLine.js";

export function Final({ hub, row, record, onDone }: { hub: HubView; row: ScheduleRow; record: string; onDone: () => void }) {
  useEffect(() => {
    // The key only puts the score away: it must not also press the button that has the keyboard, Advance.
    const key = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;   // the browser's own shortcuts stay the browser's
      e.preventDefault();
      onDone();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onDone]);
  return (
    <div className="final-score" onClick={onDone}>
      <div>
        <ScoreLine hub={hub} row={row} tag="Final" />
        <p>{finalWord(hub.you.team, row, record)}</p>
      </div>
    </div>
  );
}
