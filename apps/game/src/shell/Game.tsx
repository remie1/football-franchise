/**
 * The game once a franchise is running: the frame around every place. It keeps the league's news, what is
 * picked up, the header and the footer, and plays a week. Each place draws what is its own.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { HubView, ScheduleRow, TeamId } from "@ff/contracts";
import { finalWord, nextUp, playedToday, standingWord, weekAhead } from "../scenes/notes.js";
import type { SpotId } from "../scenes/office.js";
import { Building } from "./Building.js";
import { City } from "./City.js";
import { keepTheirs, useKeptFilms } from "./films.js";
import { Final } from "./Final.js";
import { Footer } from "./Footer.js";
import { Header } from "./Header.js";
import { League } from "./League.js";
import { Office } from "./Office.js";
import type { News, Open, Opened, Place, PlaceId, Sky, TableTeams, Today, Views } from "./place.js";
import { downloadSave } from "./saves.js";
import type { Settings } from "./settings.js";
import { lastGameDoor, type StadiumDoor } from "./useStadium.js";
import { ask, type Send } from "./useView.js";
import { atHome, recordWord, whenWord } from "./words.js";
import { You, type YouChoice } from "./You.js";
import { SaidOfYou } from "./you/papers.js";

const VIEWS = ["SCHEDULE", "STANDINGS", "ROSTER", "DEPTH_CHART", "STAFF", "TEAM_LOG", "NEWS", "PUBLIC"] as const;
/** What setting your lineup can have changed. */
const LINEUP_VIEWS = ["DEPTH_CHART", "TEAM_LOG"] as const;

export function Game({ opened, stadium, place, onPlace, onTable, onToday, sky, onSky, hub: latest, send, quiet, error, still, settings, onChange, onWeekPlayed, onSettings, onMainMenu }: {
  opened: Opened;
  stadium: StadiumDoor;
  place: PlaceId;
  onPlace: (place: PlaceId) => void;
  onTable: (table: TableTeams) => void;
  /** Of the league as the screens show it. */
  onToday: (today: Today) => void;
  sky: Sky;
  onSky: (sky: Sky) => void;
  hub: HubView;
  send: Send;
  quiet: Send;
  error: string | null;
  still: boolean;
  settings: Settings;
  onChange: (settings: Settings) => void;
  onWeekPlayed: (hub: HubView) => void;
  /** To the settings' own screen. */
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  // The league as the screens show it. While a week is being played it stays as it was: the score comes first.
  const [{ hub, views }, setNews] = useState<News>({ hub: latest });
  const [open, setOpen] = useState<Open | null>(null);
  const [playing, setPlaying] = useState(false);
  /** While a week's games are on: yours, if you have one. */
  const [onNow, setOnNow] = useState<{ yours: ScheduleRow | undefined } | null>(null);
  /** The weeks begun since you sat down. */
  const weeks = useRef(0);
  // Whether you see the Building from above: where you stand, so it outlasts whatever is picked up.
  const [above, setAbove] = useState(() => opened.building?.where === "above" || opened.building?.where === "rehab");
  const films = useKeptFilms();
  const [final, setFinal] = useState<ScheduleRow | null>(null);
  const endFinal = useRef<(() => void) | null>(null);
  const here = useRef<Place>(null);
  const frame = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  const office = opened.office ?? undefined;
  /** Another place shows once its pictures are there, or once it is known that there are none. */
  const at = place !== "office" && opened[place] === undefined ? "opening" : place;
  /** What it has is on paper then. */
  const onPaper = place !== "office" && opened[place] === null;
  /** In these the menu and the week stay in reach beside a paper. */
  const wide = at === "building" || at === "city" || at === "you";

  const tell = useCallback(async (now: HubView): Promise<void> => {
    const got: Views = {};
    await Promise.all(VIEWS.map(async (window) => {
      const view = await ask(send, window);
      if (view !== undefined) Object.assign(got, { [window]: view });
    }));
    if (!gone.current) setNews({ hub: now, views: got });
    // `send` is another function each time the shell draws, and does the same.
  }, []);
  useEffect(() => { void tell(latest); }, [tell]);

  // The room comes into focus when the desk is yours, and goes out of focus behind the menus again.
  useEffect(() => { office?.menus(false); return () => office?.menus(true); }, [office]);
  useEffect(() => { office?.outside(sky); }, [office, sky]);
  useEffect(() => {
    if (at === "opening" || onPaper) office?.aside(true);
    else if (at === "office") office?.aside(false);
  }, [office, at, onPaper]);
  useEffect(() => {
    if (views !== undefined) void office?.write({ hub, schedule: views.SCHEDULE ?? null, standings: views.STANDINGS ?? null });
  }, [office, hub, views]);
  useEffect(() => {
    const standings = views?.STANDINGS;
    if (place !== "league" || standings === undefined) return;
    onTable({ teams: standings.divisions.flatMap((d) => d.rows.map((r) => r.team)), you: hub.you.team.team });
  }, [place, hub, views, onTable]);

  const todays = onNow === null ? playedToday(hub) : onNow.yours;
  const home = todays !== undefined && atHome(todays);
  useEffect(() => { onToday({ home, over: hub.seasonOver }); }, [home, hub.seasonOver, onToday]);

  const close = useCallback(() => setOpen(null), []);
  const goTo = useCallback((to: PlaceId) => { setOpen(null); onPlace(to); }, [onPlace]);
  const visit = useCallback((team: { team: TeamId }) => { onPlace("league"); setOpen({ in: "league", at: team.team }); }, [onPlace]);
  const openSpot = useCallback((id: SpotId | null) => setOpen(id === null ? null : { in: "office", at: id }), []);
  const openTable = useCallback((id: TeamId | "office" | null) => setOpen(id === null ? null : { in: "league", at: id }), []);
  const openDoor = useCallback((id: string | null) => setOpen(id === null ? null : { in: "building", at: id }), []);
  const openStreet = useCallback((id: string | null) => setOpen(id === null ? null : { in: "city", at: id }), []);
  const openThing = useCallback((id: string | null) => setOpen(id === null ? null : { in: "you", at: id }), []);
  const toOffice = useCallback(() => goTo("office"), [goTo]);
  const toCity = useCallback(() => goTo("city"), [goTo]);

  // When something is put down again, the keyboard goes back to the thing it lay on.
  const held = useRef<string | null>(null);
  useEffect(() => {
    if (open === null && held.current !== null) frame.current?.querySelector<HTMLElement>(`[data-spot="${held.current}"]`)?.focus({ preventScroll: true });
    held.current = open?.at ?? null;
  }, [open]);
  // Through a door to another place: the door is gone, so the keyboard goes to that place's name in the row.
  const stood = useRef(place);
  useEffect(() => {
    if (stood.current === place) return;
    stood.current = place;
    if (document.activeElement === document.body) frame.current?.querySelector<HTMLElement>('.places [aria-current="page"]')?.focus({ preventScroll: true });
  }, [place]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      // In the Stadium the key is the Stadium's, and what lies under it stays as it is.
      if (e.key !== "Escape" || stadium.up) return;
      if (open !== null) close();
      else if (onPaper) toOffice();
      else if (at === "building" && above && !playing) {
        setAbove(false);
        // The names it lay on are going: the keyboard goes to the button that leads up again.
        if (frame.current?.querySelector(".doors")?.contains(document.activeElement)) frame.current.querySelector<HTMLElement>(".from-above")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, onPaper, at, above, playing, stadium.up, close, toOffice]);
  const skip = useCallback(() => endFinal.current?.(), []);

  async function advance(): Promise<void> {
    if (playing || hub.seasonOver) return;
    close();
    const yours = nextUp(hub);
    setPlaying(true);
    setOnNow({ yours });
    weeks.current++;
    if (yours !== undefined) stadium.expect();
    try {
      const [r] = await Promise.all([send({ kind: "ADVANCE" }), here.current?.kickoff(yours)]);
      if (r.kind !== "OK") return;
      const last = r.hub.lastGame !== undefined && r.hub.lastGame.game !== hub.lastGame?.game ? r.hub.lastGame : undefined;
      // Your game comes first, and nothing else says how the week went before you have seen the end of it.
      const seen = last !== undefined && (await stadium.visit(last.game, finalWord(hub.you.team, last, recordWord(r.hub.record)), () => onWeekPlayed(r.hub)));
      await here.current?.whistle();
      await tell(r.hub);
      if (!gone.current) setOnNow(null);
      if (!seen) onWeekPlayed(r.hub);
      // Not waited for: film of the next opponent is nothing a week should wait on.
      if (r.hub.nextGame !== undefined) void keepTheirs(quiet, r.hub.nextGame.opponent.team);
      if (!gone.current && last !== undefined && !seen) {
        setFinal(last);
        await new Promise<void>((ok) => { endFinal.current = ok; setTimeout(ok, 6000); });
        if (!gone.current) setFinal(null);
      }
    } finally {
      here.current?.home();
      if (!gone.current) { setPlaying(false); setOnNow(null); }
    }
  }

  /** One of your choices, sent; the news come with the answer, and nothing on the screen moves otherwise. */
  async function set(choice: YouChoice): Promise<boolean> {
    if (playing) return false;
    const week = weeks.current;
    const r = await send({ kind: "SET", choice });
    if (r.kind !== "OK") return false;
    // A week that has begun in the meantime tells its own news, once its game is over.
    if (week !== weeks.current) return true;
    const got: Views = {};
    if (choice.kind === "DEPTH_CHART") await Promise.all(LINEUP_VIEWS.map(async (window) => {
      const view = await ask(send, window);
      if (view !== undefined) Object.assign(got, { [window]: view });
    }));
    if (!gone.current) setNews((was) => ({ hub: r.hub, views: { ...was.views, ...got } }));
    return true;
  }

  async function saveToFile(): Promise<void> {
    const r = await send({ kind: "SAVE" });
    if (r.kind === "SAVED") downloadSave(r.saveText, `${hub.you.team.name} ${whenWord(hub.calendar)}.json`.replace(/[^\w .-]+/g, ""));
  }

  const standings = views?.STANDINGS ?? null;
  const ahead = weekAhead(hub);
  const record = standingWord(standings, hub.you.team.team) || recordWord(hub.record);
  const pushed = open !== null || playing || onPaper;
  const onStadium = lastGameDoor(stadium, hub, films);
  const onAir = place === "league" && onPaper ? open === null : open?.at === "standings" || (open?.in === "league" && open.at === "office");
  const news = { hub, views: views ?? {} };
  return (
    <div ref={frame} className={`desk-room at-${at} ${pushed ? "pushed" : ""} ${playing ? "playing" : ""} ${onAir ? "on-air" : ""}`}>
      <div className="shade" />
      <Header hub={hub} record={record} ahead={ahead.title} place={place} playing={playing} onPlace={goTo} onStadium={onStadium} />
      {at === "office" && office !== undefined && (
        <Office ref={here} stage={office} {...news} open={open?.in === "office" ? open.at : null} onOpen={openSpot}
          send={send} night={sky.night} still={still} playing={playing} onTeam={visit} />
      )}
      {at === "league" && (
        <League ref={here} stage={opened.league ?? null} hub={hub} standings={standings} open={open?.in === "league" ? open.at : null} onOpen={openTable}
          send={send} still={still} playing={playing} onOffice={toOffice} />
      )}
      {at === "building" && (
        <Building ref={here} stage={opened.building ?? null} {...news} open={open?.in === "building" ? open.at : null} onOpen={openDoor} above={above} onAbove={setAbove}
          send={send} still={still} playing={playing} films={films} onWatch={stadium.watch} onStadium={onStadium} onCity={toCity} onOffice={toOffice} onSet={set} />
      )}
      {at === "city" && (
        <City ref={here} stage={opened.city ?? null} {...news} open={open?.in === "city" ? open.at : null} onOpen={openStreet}
          send={send} still={still} playing={playing} films={films} onWatch={stadium.watch} onStadium={onStadium} onOffice={toOffice} />
      )}
      {at === "you" && (
        <You ref={here} stage={opened.you ?? null} hub={hub} open={open?.in === "you" ? open.at : null} onOpen={openThing} still={still} playing={playing} said={<SaidOfYou news={news} />}
          settings={settings} onSettings={onChange} sky={sky} onSky={onSky} onStadium={onStadium} onOffice={toOffice} onSet={set} />
      )}
      <Footer sky={sky} onSky={onSky} shut={playing || (pushed && !wide)} error={error} playing={playing} over={hub.seasonOver} what={ahead.what}
        view={at === "building" && !onPaper ? { above, onFlip: () => { close(); setAbove(!above); } } : undefined}
        onAdvance={() => void advance()} onSave={() => void saveToFile()} onSettings={onSettings} onMainMenu={onMainMenu} />
      {/* Always on the page: a screen reader reads out what is put into a live region, not one that arrives full. */}
      <div role="status">{final !== null && <Final hub={hub} row={final} record={record} onDone={skip} />}</div>
    </div>
  );
}
