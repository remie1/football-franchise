/** What can be pressed on the table: a button on every disc, and the League Office's ring. */
import { useEffect, useRef } from "react";
import type { StandingsView, TeamId, WeekView } from "@ff/contracts";
import { Discs } from "../scenes/discs.js";
import { Labels } from "../scenes/labels.js";
import { OFFICE } from "../scenes/league.js";
import type { LeagueStage } from "../scenes/LeagueStage.js";
import { standingWord } from "../scenes/notes.js";
import { teamWeek } from "./words.js";

export function TableButtons({ stage, standings, week, open, onOpen }: {
  stage: LeagueStage;
  standings: StandingsView;
  week: WeekView | undefined;
  open: TeamId | "office" | null;
  onOpen: (at: TeamId | "office") => void;
}) {
  const discs = useRef<HTMLDivElement>(null);
  const office = useRef<HTMLButtonElement>(null);
  const teams = standings.divisions.flatMap((d) => d.rows.map((r) => r.team));

  useEffect(() => {
    const follow = new Discs(stage.scene, discs.current!);
    const buttons = Array.from(discs.current!.children) as HTMLElement[];
    // A name may have grown or shrunk with the week, so each is placed afresh.
    for (const b of buttons) (b.lastElementChild as HTMLElement).style.marginLeft = "";
    follow.set(teams.flatMap((t, i) => {
      const at = stage.at(t.team);
      return at === undefined ? [] : [{ el: buttons[i]!, at }];
    }));
    return () => follow.free();
  }, [stage, standings, week]);
  useEffect(() => {
    const labels = new Labels(stage.scene, () => Array.from(document.querySelectorAll("[data-keep-clear]")));
    labels.set([{ el: office.current!, at: OFFICE.at }]);
    return () => labels.free();
  }, [stage]);

  // What is picked up stays lit.
  useEffect(() => { stage.point(open); return () => stage.point(null); }, [stage, open]);
  const point = (at: TeamId | "office"): void => stage.point(at);
  const letGo = (): void => stage.point(open);

  return (
    <div className="spots" data-drags-room>
      <div ref={discs} className="discs">
        {teams.map((t) => (
          <button key={t.team} data-spot={t.team} className="disc" onClick={() => onOpen(t.team)}
            onPointerEnter={() => point(t.team)} onPointerLeave={letGo} onBlur={letGo}
            onFocus={(e) => {
              point(t.team);
              const at = stage.at(t.team);
              if (at !== undefined && e.currentTarget.classList.contains("off")) stage.scene.face(at);
            }}>
            <span><b>{t.name}</b><em>{standingWord(standings, t.team)}</em>{week !== undefined && <em>{teamWeek(week, t.team)}</em>}</span>
          </button>
        ))}
      </div>
      <button ref={office} data-spot="office" className="spot" onClick={() => onOpen("office")}
        onPointerEnter={() => point("office")} onPointerLeave={letGo} onBlur={letGo}
        onFocus={(e) => { point("office"); if (e.currentTarget.classList.contains("off")) stage.scene.face(OFFICE.at); }}>
        <i /><span><b>The League Office</b><em>Scores, standings and playoffs</em></span>
      </button>
    </div>
  );
}
