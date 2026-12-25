/**
 * Your office: the hub of the game (Spec #8 §2) as a room. Each thing in it opens a window: the whiteboard
 * the next game, the page on the desk the schedule, the television the standings, and so on. Advance is
 * the one bold button; it plays the week while you look out at the field, or at the television when the
 * game is away, and the final score comes up over it. The plain desk (Building.tsx) shows the same
 * windows without the pictures.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { HostCommand, HostReply, HostView, HostWindow, HubView, ScheduleRow } from "@ff/contracts";
import { Labels } from "../scenes/labels.js";
import { comesNext, finalWord, matchup, nickname, roundWord, standingWord, weekAhead } from "../scenes/notes.js";
import { SPOTS, type Spot, type SpotId } from "../scenes/office.js";
import type { OfficeStage } from "../scenes/OfficeStage.js";
import { TeamMark } from "./TeamMark.js";
import { downloadSave } from "./saves.js";
import { DepthChart, Duties, NextGame, Roster, Schedule, Standings, nextGameTitle } from "./windows.js";
import { isNeutral, opponentWord, recordWord, whenWord } from "./words.js";

type Views = { [W in Exclude<HostWindow, "HUB">]?: Extract<HostView, { window: W }>["view"] };
const VIEWS = ["SCHEDULE", "STANDINGS", "ROSTER", "DEPTH_CHART"] as const;

const pause = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

export function Office({ stage, hub: latest, send, error, still, onWeekPlayed, onSettings, onMainMenu }: {
  stage: OfficeStage;
  hub: HubView;
  send: (c: HostCommand) => Promise<HostReply>;
  error: string | null;
  still: boolean;
  onWeekPlayed: (hub: HubView) => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  // The league as the office shows it. While a week is being played it stays as it was: the score comes first.
  const [{ hub, views }, setNews] = useState<{ hub: HubView; views: Views }>({ hub: latest, views: {} });
  const [open, setOpen] = useState<SpotId | null>(null);
  const [menu, setMenu] = useState(false);
  const [night, setNight] = useState(stage.outsideNow.night);
  const [rain, setRain] = useState(stage.outsideNow.rain);
  const [playing, setPlaying] = useState(false);
  const [final, setFinal] = useState<ScheduleRow | null>(null);
  const endFinal = useRef<(() => void) | null>(null);
  const names = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  // The room comes into focus when the desk is yours, and goes out of focus behind the menus again.
  useEffect(() => { stage.menus(false); return () => stage.menus(true); }, [stage]);
  useEffect(() => { stage.outside({ night, rain }); }, [stage, night, rain]);

  /** Ask the host how the league stands, and put it on the things in the room and in the windows. */
  const tell = useCallback(async (now: HubView): Promise<void> => {
    const views: Views = {};
    for (const r of await Promise.all(VIEWS.map((window) => send({ kind: "VIEW", window })))) {
      if (r.kind === "VIEW" && r.view.window !== "HUB") Object.assign(views, { [r.view.window]: r.view.view });
    }
    await stage.write({ hub: now, schedule: views.SCHEDULE ?? null, standings: views.STANDINGS ?? null });
    setNews({ hub: now, views });
  }, [stage]);
  useEffect(() => { void tell(latest); }, [tell]);

  /** Shut the menu; if the keyboard was in it, it goes back to the button that opened it. */
  const shutMenu = useCallback(() => {
    if (menuButton.current?.parentElement?.contains(document.activeElement)) menuButton.current.focus();
    setMenu(false);
  }, []);
  const close = useCallback(() => { setOpen(null); shutMenu(); }, [shutMenu]);
  // When something is put down again, the keyboard goes back to the thing it lay on.
  const picked = useRef<SpotId | null>(null);
  useEffect(() => {
    if (open === null && picked.current !== null) names.current?.querySelector<HTMLElement>(`[data-spot="${picked.current}"]`)?.focus({ preventScroll: true });
    picked.current = open;
  }, [open]);
  const skip = useCallback(() => endFinal.current?.(), []);
  // A press anywhere else puts the menu away, and still does what it was meant for.
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent): void => {
      if (!menuButton.current?.parentElement?.contains(e.target as Node)) shutMenu();
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [menu, shutMenu]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);

  async function advance(): Promise<void> {
    if (playing || hub.seasonOver) return;
    close();
    setPlaying(true);
    const game = hub.nextGame !== undefined && comesNext(hub.calendar, hub.nextGame.at) ? hub.nextGame : undefined;
    if (game !== undefined) {
      const field = game.home && !isNeutral(game) && !night;
      if (field) stage.outside({ field: "gameday" });
      void stage.showing(true);
      stage.goTo(SPOTS.find((s) => s.id === (field ? "field" : "standings"))!);
    }
    const [r] = await Promise.all([send({ kind: "ADVANCE" }), pause(game === undefined || still ? 0 : 2800)]);
    if (r.kind === "OK") {
      await tell(r.hub);
      onWeekPlayed(r.hub);
      const last = r.hub.lastGame;
      if (last !== undefined && last.game !== hub.lastGame?.game) {
        setFinal(last);
        await new Promise<void>((ok) => { endFinal.current = ok; setTimeout(ok, 6000); });
        setFinal(null);
      }
    } else void stage.showing(false);
    stage.outside({ field: "practice" });
    stage.goTo(null);
    setPlaying(false);
  }

  async function saveToFile(): Promise<void> {
    shutMenu();
    const r = await send({ kind: "SAVE" });
    if (r.kind === "SAVED") downloadSave(r.saveText, `${hub.you.team.name} ${whenWord(hub.calendar)}.json`.replace(/[^\w .-]+/g, ""));
  }

  const us = hub.you.team;
  const ahead = weekAhead(hub, views.STANDINGS ?? null);
  const record = standingWord(views.STANDINGS ?? null, us.team) || recordWord(hub.record);
  const active = views.ROSTER?.players.filter((p) => p.status === "ACTIVE").length;
  const said: Record<SpotId, { name: string; say: string }> = {
    next: { name: "Next game", say: hub.nextGame === undefined ? nextGameTitle(hub, views.STANDINGS ?? null) : `${opponentWord(hub.nextGame)}, ${roundWord(hub.nextGame).toLowerCase()}` },
    field: { name: "The field", say: "Look outside" },
    standings: { name: "Standings", say: record },
    duties: { name: "Who does what", say: "Your jobs and your staff's" },
    depth: { name: "Depth chart", say: "Who starts, and who is behind them" },
    roster: { name: "Roster", say: active === undefined ? "" : `${active} on the active roster` },
    schedule: { name: "Schedule", say: views.SCHEDULE?.byeWeek === undefined ? "Your season on one page" : `Bye in week ${views.SCHEDULE.byeWeek}` },
  };

  const windows: Record<Exclude<SpotId, "field" | "standings">, { title: string; sub?: string; wide?: boolean; body: ReactNode }> = {
    next: { title: "Next game", sub: nextGameTitle(hub, views.STANDINGS ?? null), body: <NextGame hub={hub} schedule={views.SCHEDULE ?? null} standings={views.STANDINGS ?? null} /> },
    duties: { title: "Who does what", body: <Duties hub={hub} /> },
    depth: { title: "Depth chart", sub: whenWord(hub.calendar), wide: true, body: views.DEPTH_CHART && <DepthChart view={views.DEPTH_CHART} /> },
    roster: { title: "Roster", body: views.ROSTER && <Roster view={views.ROSTER} /> },
    schedule: { title: "Schedule", sub: `${hub.calendar.season} season`, wide: true, body: views.SCHEDULE && <Schedule view={views.SCHEDULE} {...(hub.nextGame === undefined ? {} : { next: hub.nextGame.game })} /> },
  };

  const spot = SPOTS.find((s) => s.id === open);
  const away = open !== null || playing;
  return (
    <div className={`desk-room ${away ? "pushed" : ""} ${playing ? "playing" : ""} ${open === "standings" ? "on-air" : ""}`}>
      <Names box={names} stage={stage} said={said} onOpen={(id) => { setMenu(false); setOpen(id); }} />
      {open === "field" && <button className="step-back" autoFocus onClick={close}>Back to the office</button>}
      <div className="step-out" hidden={open === null} onClick={close} />

      <header className="room-top">
        <div className="club" data-keep-clear>
          <TeamMark team={us} size={52} />
          <div><b>{us.name}</b><span>{record}</span></div>
        </div>
        <div className="week-ahead" data-keep-clear><b>{ahead.title}</b><span>{hub.calendar.season} season</span></div>
      </header>
      <footer className="room-foot">
        <div className="quiet-row" data-keep-clear>
          <button onClick={() => setNight(!night)} aria-label={night ? "See it by day" : "See it at night"}>{night ? "Day" : "Night"}</button>
          <button onClick={() => setRain(!rain)} aria-label={rain ? "Clear the sky" : "Make it rain"}>{rain ? "Clear" : "Rain"}</button>
          <span className="menu-box">
            <button ref={menuButton} aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu</button>
            {menu && (
              <span className="menu" role="group" aria-label="Menu">
                <button onClick={() => void saveToFile()}>Save to a file</button>
                <button onClick={onSettings}>Settings</button>
                <button onClick={onMainMenu}>Main menu</button>
              </span>
            )}
          </span>
        </div>
        {error !== null && <p className="room-error" role="alert">{error}</p>}
        <button className="go" data-keep-clear aria-disabled={playing || hub.seasonOver} onClick={() => void advance()}>
          {hub.seasonOver ? "Season over" : playing ? "Playing the week" : "Advance"}
          <small>{hub.seasonOver ? "The offseason comes in a later build" : ahead.what}</small>
        </button>
      </footer>

      {spot !== undefined && spot.id !== "field" && spot.id !== "standings" && (
        <Sheet key={spot.id} stage={stage} spot={spot} {...windows[spot.id]} onClose={close} />
      )}
      {spot?.id === "field" && <Walk stage={stage} spot={spot} />}
      {spot?.id === "standings" && <Broadcast stage={stage} spot={spot} hub={hub} views={views} onClose={close} />}
      {/* Always on the page: a screen reader reads out what is put into a live region, not one that arrives full. */}
      <div role="status">{final !== null && <Final hub={hub} row={final} record={record} onDone={skip} />}</div>
    </div>
  );
}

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
function Walk({ stage, spot }: { stage: OfficeStage; spot: Spot }) {
  useEffect(() => { stage.goTo(spot); return () => stage.goTo(null); }, [stage, spot]);
  return null;
}

const UPRIGHT = "(max-width: 640px), (max-width: 900px) and (orientation: portrait)";
/** A sheet of paper beside the thing it belongs to, or below it on a narrow screen. */
function Sheet({ stage, spot, title, sub, wide = false, body, onClose }: { stage: OfficeStage; spot: Spot; title: string; sub?: string; wide?: boolean; body: ReactNode; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  const left = spot.at[0] > 0.62;
  useLayoutEffect(() => {
    const upright = window.matchMedia(UPRIGHT);
    const go = (): void => {
      const top = document.querySelector(".room-top")!.getBoundingClientRect().bottom / window.innerHeight;
      stage.goTo(spot, upright.matches ? { clear: [Math.min(0.2, top), 1 - box.current!.offsetHeight / window.innerHeight] } : { side: (left ? 1 : -1) * (wide ? 0.22 : 0.17) });
    };
    go();
    const paper = box.current!;
    paper.focus({ preventScroll: true });
    // A long page opens where the season stands.
    const now = paper.querySelector<HTMLElement>("tr.mine");
    if (now !== null) paper.scrollTop = now.getBoundingClientRect().top - paper.getBoundingClientRect().top - paper.clientHeight / 2;
    upright.addEventListener("change", go);
    return () => { upright.removeEventListener("change", go); stage.goTo(null); };
  }, [stage, spot, wide, left]);
  return (
    <section ref={box} className={`paper ${left ? "left" : ""} ${wide ? "wide" : ""}`} role="dialog" aria-labelledby="paper-title" tabIndex={-1}>
      <h1 id="paper-title">{title}</h1>
      {sub !== undefined && <p className="sub">{sub}</p>}
      {body}
      <button className="back" onClick={onClose}>Back to the office</button>
    </section>
  );
}

/** The television fills the screen: what everybody can see is in the broadcast's look (style guide §1). */
function Broadcast({ stage, spot, hub, views, onClose }: { stage: OfficeStage; spot: Spot; hub: HubView; views: Views; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    stage.goTo({ ...spot, zoom: 5.4 });
    box.current!.focus({ preventScroll: true });
    return () => stage.goTo(null);
  }, [stage, spot]);
  return (
    <section ref={box} className="air" role="dialog" aria-label="Standings" tabIndex={-1}>
      <header><h1>Standings</h1><span>{whenWord(hub.calendar)}</span><button onClick={onClose}>Back to the office</button></header>
      {hub.lastGame !== undefined && <ScoreLine hub={hub} row={hub.lastGame} tag={`${roundWord(hub.lastGame)}, final`} />}
      {views.STANDINGS && <Standings view={views.STANDINGS} mine={hub.you.team.team} />}
    </section>
  );
}

function ScoreLine({ hub, row, tag }: { hub: HubView; row: ScheduleRow; tag: string }) {
  const { away, home, winner } = matchup(hub.you.team, row);
  return (
    <div className="scoreline">
      {/* Each mark has its own cell, so a team without one leaves the line in order. */}
      <div><TeamMark team={away.team} size={72} /></div><b>{nickname(away.team)}</b><strong className={winner === "away" ? "won" : ""}>{away.score}</strong>
      <span>{tag}</span>
      <strong className={winner === "home" ? "won" : ""}>{home.score}</strong><b>{nickname(home.team)}</b><div><TeamMark team={home.team} size={72} /></div>
    </div>
  );
}

/** The final score comes up over the field. A click, or any key, goes on. */
function Final({ hub, row, record, onDone }: { hub: HubView; row: ScheduleRow; record: string; onDone: () => void }) {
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
