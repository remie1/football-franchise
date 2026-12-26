/**
 * Your office: the hub of the game (Spec #8 §2) as a room. Each thing in it opens a window: the whiteboard
 * the next game, the page on the desk the schedule, the television the league's public pages, and so on.
 * While a week is played you look out at the field, or at the television when the game is away. The plain
 * desk (PlainOffice.tsx) shows the same windows without the pictures.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode, type RefObject } from "react";
import type { HubView, TeamLabel } from "@ff/contracts";
import { Labels } from "../scenes/labels.js";
import { roundWord, standingWord } from "../scenes/notes.js";
import { SPOTS, type Spot, type SpotId } from "../scenes/office.js";
import type { OfficeStage } from "../scenes/OfficeStage.js";
import { LeagueOffice } from "./LeagueOffice.js";
import { pause, type Place, type Views } from "./place.js";
import { Sheet } from "./Sheet.js";
import type { Send } from "./useView.js";
import { DepthChart, Duties, NextGame, Roster, Schedule, nextGameTitle } from "./windows.js";
import { isNeutral, opponentWord, recordWord, whenWord } from "./words.js";

const spotOf = (id: SpotId): Spot => SPOTS.find((s) => s.id === id)!;

export const Office = forwardRef<Place, {
  stage: OfficeStage;
  hub: HubView;
  views: Views;
  open: SpotId | null;
  onOpen: (id: SpotId | null) => void;
  send: Send;
  night: boolean;
  still: boolean;
  playing: boolean;
  onTeam: (team: TeamLabel) => void;
}>(function Office({ stage, hub, views, open, onOpen, send, night, still, playing, onTeam }, ref) {
  useImperativeHandle(ref, () => ({
    kickoff(yours) {
      if (yours !== undefined) {
        const field = yours.home && !isNeutral(yours) && !night;
        if (field) stage.outside({ field: "gameday" });
        void stage.showing(true);
        stage.goTo(spotOf(field ? "field" : "standings"));
      }
      return pause(yours === undefined || still ? 0 : 2800);
    },
    whistle: () => Promise.resolve(),
    home() {
      stage.outside({ field: "practice" });
      void stage.showing(false);
      stage.goTo(null);
    },
  }), [stage, night, still]);

  const close = (): void => onOpen(null);
  const record = standingWord(views.STANDINGS ?? null, hub.you.team.team) || recordWord(hub.record);
  const active = views.ROSTER?.players.filter((p) => p.status === "ACTIVE").length;
  const said: Record<SpotId, { name: string; say: string }> = {
    next: { name: "Next game", say: hub.nextGame === undefined ? nextGameTitle(hub) : `${opponentWord(hub.nextGame)}, ${roundWord(hub.nextGame).toLowerCase()}` },
    field: { name: "The field", say: "Look outside" },
    standings: { name: "Standings", say: record },
    duties: { name: "Who does what", say: "Your jobs and your staff's" },
    depth: { name: "Depth chart", say: "Who starts, and who is behind them" },
    roster: { name: "Roster", say: active === undefined ? "" : `${active} on the active roster` },
    schedule: { name: "Schedule", say: views.SCHEDULE?.byeWeek === undefined ? "Your season on one page" : `Bye in week ${views.SCHEDULE.byeWeek}` },
  };

  const windows: Record<Exclude<SpotId, "field" | "standings">, { title: string; sub?: string; wide?: boolean; body: ReactNode }> = {
    next: { title: "Next game", sub: nextGameTitle(hub), body: <NextGame hub={hub} schedule={views.SCHEDULE ?? null} standings={views.STANDINGS ?? null} /> },
    duties: { title: "Who does what", body: <Duties hub={hub} /> },
    depth: { title: "Depth chart", sub: whenWord(hub.calendar), wide: true, body: views.DEPTH_CHART && <DepthChart view={views.DEPTH_CHART} /> },
    roster: { title: "Roster", body: views.ROSTER && <Roster view={views.ROSTER} /> },
    schedule: { title: "Schedule", sub: `${hub.calendar.season} season`, wide: true, body: views.SCHEDULE && <Schedule view={views.SCHEDULE} {...(hub.nextGame === undefined ? {} : { next: hub.nextGame.game })} /> },
  };

  const names = useRef<HTMLDivElement>(null);
  const spot = open === null ? undefined : spotOf(open);
  return (
    <>
      <Names box={names} stage={stage} said={said} onOpen={onOpen} />
      {open === "field" && <button className="step-back" autoFocus onClick={close}>Back to the office</button>}
      <div className="step-out" hidden={open === null || playing} onClick={close} />
      {spot !== undefined && spot.id !== "field" && spot.id !== "standings" && (
        <Sheet key={spot.id} title={windows[spot.id].title} sub={windows[spot.id].sub} wide={windows[spot.id].wide ?? false} left={spot.at[0] > 0.62}
          back="Back to the office" go={(to) => (to === null ? stage.goTo(null) : stage.goTo(spot, to))} onClose={close}>
          {windows[spot.id].body}
        </Sheet>
      )}
      {spot?.id === "field" && <Walk stage={stage} spot={spot} />}
      {spot?.id === "standings" && (
        <>
          <Walk stage={stage} spot={spot} zoom={5.4} />
          <LeagueOffice title="Around the league" first="STANDINGS" hub={hub} send={send} standings={views.STANDINGS ?? null}
            back="Back to the office" onClose={close} onTeam={onTeam} />
        </>
      )}
    </>
  );
});

/** The rings on the things, and what each one opens. */
function Names({ box, stage, said, onOpen }: { box: RefObject<HTMLDivElement>; stage: OfficeStage; said: Record<SpotId, { name: string; say: string }>; onOpen: (id: SpotId) => void }) {
  useEffect(() => {
    const labels = new Labels(stage.scene, () => Array.from(document.querySelectorAll("[data-keep-clear]")));
    const buttons = Array.from(box.current!.children) as HTMLElement[];
    labels.set(SPOTS.map((s, i) => ({ el: buttons[i]!, at: s.at, left: s.left ?? false, ...(s.on === undefined ? {} : { on: s.on }) })));
    return () => labels.free();
  }, [stage, box]);
  return (
    <div className="spots" data-drags-room>
      <div ref={box}>
        {SPOTS.map((s) => (
          <button key={s.id} data-spot={s.id} className="spot" onClick={() => onOpen(s.id)} onFocus={(e) => { if (e.currentTarget.classList.contains("off")) stage.scene.face(s.at); }}>
            <i /><span><b>{said[s.id].name}</b><em>{said[s.id].say}</em></span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Walk up to something that needs no paper. */
function Walk({ stage, spot, zoom }: { stage: OfficeStage; spot: Spot; zoom?: number }) {
  useEffect(() => { stage.goTo(zoom === undefined ? spot : { ...spot, zoom }); return () => stage.goTo(null); }, [stage, spot, zoom]);
  return null;
}
