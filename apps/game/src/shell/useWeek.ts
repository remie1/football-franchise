/** The week the table shows: the one that comes next, or one that was picked. */
import { useEffect, useRef, useState } from "react";
import type { HubView, SeasonWeek, WeekView } from "@ff/contracts";
import { ask, useView, type Send } from "./useView.js";

export const sameWeek = (a: SeasonWeek, b: SeasonWeek): boolean => a.kind === b.kind && a.week === b.week;

export function useWeek(send: Send, hub: HubView, picked: SeasonWeek | undefined): { coming: WeekView | undefined; week: WeekView | undefined } {
  // Kept with the `hub` it was asked for: once the league has moved on, last week's answer is not the coming week.
  const [got, setGot] = useState<{ hub: HubView; view: WeekView }>();
  useEffect(() => {
    let live = true;
    void ask(send, "WEEK").then((view) => { if (live && view !== undefined) setGot({ hub, view }); });
    return () => { live = false; };
  }, [hub]);
  const coming = got?.hub === hub ? got.view : undefined;
  const other = useView(send, "WEEK", hub, { week: picked });
  const fresh = picked === undefined ? coming : other !== undefined && sameWeek(other.week, picked) ? other : undefined;
  // Until the answer is there the table stays as it is.
  const last = useRef<WeekView>();
  if (fresh !== undefined) last.current = fresh;
  return { coming, week: last.current };
}
