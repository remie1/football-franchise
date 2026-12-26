/**
 * The game once a franchise is running: the frame around every place. It keeps the league's news, what is
 * picked up, the header and the footer, and plays a week. Each place draws what is its own.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { HostChoice, HubView, ScheduleRow, TeamId, TeamLabel } from "@ff/contracts";
import { comesNext, finalWord, standingWord, weekAhead } from "../scenes/notes.js";
import type { BuildingStage } from "../scenes/BuildingStage.js";
import type { LeagueStage } from "../scenes/LeagueStage.js";
import type { OfficeStage } from "../scenes/OfficeStage.js";
import type { SpotId } from "../scenes/office.js";
import { Building } from "./Building.js";
import { keepTheirs, useKeptFilms } from "./films.js";
import { Final } from "./Final.js";
import { Footer } from "./Footer.js";
import { Header } from "./Header.js";
import { League } from "./League.js";
import { Office } from "./Office.js";
import type { News, Open, Place, PlaceId, Sky, TableTeams, Views } from "./place.js";
import { downloadSave } from "./saves.js";
import { lastGameDoor, type StadiumDoor } from "./useStadium.js";
import { ask, type Send } from "./useView.js";
import { recordWord, whenWord } from "./words.js";

const VIEWS = ["SCHEDULE", "STANDINGS", "ROSTER", "DEPTH_CHART", "STAFF", "TEAM_LOG"] as const;
/** What setting your lineup can have changed. */
const LINEUP_VIEWS = ["DEPTH_CHART", "TEAM_LOG"] as const;

export function Game({ office, league, building, stadium, place, onPlace, onTable, onBuilding, onSeasonOver, sky, onSky, hub: latest, send, quiet, error, still, onWeekPlayed, onSettings, onMainMenu }: {
  office: OfficeStage | undefined;
  league: LeagueStage | null | undefined;
  building: BuildingStage | null | undefined;
  stadium: StadiumDoor;
  place: PlaceId;
  onPlace: (place: PlaceId) => void;
  onTable: (table: TableTeams) => void;
  /** The Building is wanted: whose it is. */
  onBuilding: (team: TeamLabel) => void;
  /** Of the league as the screens show it. */
  onSeasonOver: (over: boolean) => void;
  sky: Sky;
  onSky: (sky: Sky) => void;
  hub: HubView;
  send: Send;
  quiet: Send;
  error: string | null;
  still: boolean;
  onWeekPlayed: (hub: HubView) => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  // The league as the screens show it. While a week is being played it stays as it was: the score comes first.
  const [{ hub, views }, setNews] = useState<News>({ hub: latest });
  const [open, setOpen] = useState<Open | null>(null);
  const [playing, setPlaying] = useState(false);
  /** The weeks begun since you sat down. */
  const weeks = useRef(0);
  // Whether you see the Building from above: where you stand, so it outlasts whatever is picked up.
  const [above, setAbove] = useState(() => building?.where === "above" || building?.where === "rehab");
  const films = useKeptFilms();
  const [final, setFinal] = useState<ScheduleRow | null>(null);
  const endFinal = useRef<(() => void) | null>(null);
  const here = useRef<Place>(null);
  const frame = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  /** The League shows once its table is there, or once it is known that there is none; the Building likewise with its pictures. */
  const at = (place === "league" && league === undefined) || (place === "building" && building === undefined) ? "opening" : place;
  const noTable = at === "league" && league === null;
  /** The Building as a list on paper, without its pictures. */
  const onPaper = at === "building" && building === null;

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
    if (at === "opening" || noTable || onPaper) office?.aside(true);
    else if (at === "office") office?.aside(false);
  }, [office, at, noTable, onPaper]);
  useEffect(() => {
    if (views !== undefined) void office?.write({ hub, schedule: views.SCHEDULE ?? null, standings: views.STANDINGS ?? null });
  }, [office, hub, views]);
  useEffect(() => {
    const standings = views?.STANDINGS;
    if (place !== "league" || standings === undefined) return;
    onTable({ teams: standings.divisions.flatMap((d) => d.rows.map((r) => r.team)), you: hub.you.team.team });
  }, [place, hub, views, onTable]);

  useEffect(() => { onSeasonOver(hub.seasonOver); }, [hub, onSeasonOver]);
  useEffect(() => { if (place === "building") onBuilding(hub.you.team); }, [place, hub, onBuilding]);

  const close = useCallback(() => setOpen(null), []);
  const goTo = useCallback((to: PlaceId) => { setOpen(null); onPlace(to); }, [onPlace]);
  const visit = useCallback((team: { team: TeamId }) => { onPlace("league"); setOpen({ in: "league", at: team.team }); }, [onPlace]);
  const openSpot = useCallback((id: SpotId | null) => setOpen(id === null ? null : { in: "office", at: id }), []);
  const openTable = useCallback((id: TeamId | "office" | null) => setOpen(id === null ? null : { in: "league", at: id }), []);
  const openDoor = useCallback((id: string | null) => setOpen(id === null ? null : { in: "building", at: id }), []);
  const toOffice = useCallback(() => goTo("office"), [goTo]);

  // When something is put down again, the keyboard goes back to the thing it lay on.
  const held = useRef<string | null>(null);
  useEffect(() => {
    if (open === null && held.current !== null) frame.current?.querySelector<HTMLElement>(`[data-spot="${held.current}"]`)?.focus({ preventScroll: true });
    held.current = open?.at ?? null;
  }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      // In the Stadium the key is the Stadium's, and what lies under it stays as it is.
      if (e.key !== "Escape" || stadium.up) return;
      if (open !== null) close();
      else if (noTable || onPaper) toOffice();
      else if (at === "building" && above && !playing) {
        setAbove(false);
        // The names it lay on are going: the keyboard goes to the button that leads up again.
        if (frame.current?.querySelector(".doors")?.contains(document.activeElement)) frame.current.querySelector<HTMLElement>(".from-above")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, noTable, onPaper, at, above, playing, stadium.up, close, toOffice]);
  const skip = useCallback(() => endFinal.current?.(), []);

  async function advance(): Promise<void> {
    if (playing || hub.seasonOver) return;
    close();
    setPlaying(true);
    weeks.current++;
    const yours = hub.nextGame !== undefined && comesNext(hub.calendar, hub.nextGame.at) ? hub.nextGame : undefined;
    if (yours !== undefined) stadium.expect();
    try {
      const [r] = await Promise.all([send({ kind: "ADVANCE" }), here.current?.kickoff(yours)]);
      if (r.kind !== "OK") return;
      const last = r.hub.lastGame !== undefined && r.hub.lastGame.game !== hub.lastGame?.game ? r.hub.lastGame : undefined;
      // Your game comes first, and nothing else says how the week went before you have seen the end of it.
      const seen = last !== undefined && (await stadium.visit(last.game, finalWord(hub.you.team, last, recordWord(r.hub.record)), () => onWeekPlayed(r.hub)));
      await here.current?.whistle();
      await tell(r.hub);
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
      if (!gone.current) setPlaying(false);
    }
  }

  /** One of your choices, sent; the news come with the answer, and nothing on the screen moves otherwise. */
  async function set(choice: HostChoice): Promise<boolean> {
    if (playing) return false;
    const week = weeks.current;
    const r = await send({ kind: "SET", choice });
    if (r.kind !== "OK") return false;
    // A week that has begun in the meantime tells its own news, once its game is over.
    if (week !== weeks.current) return true;
    const got: Views = {};
    await Promise.all(LINEUP_VIEWS.map(async (window) => {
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
  const pushed = open !== null || playing || noTable || onPaper;
  const onStadium = lastGameDoor(stadium, hub, films);
  const onAir = noTable ? open === null : open?.at === "standings" || (open?.in === "league" && open.at === "office");
  return (
    <div ref={frame} className={`desk-room ${at === "league" ? "at-league" : ""} ${at === "building" ? "at-building" : ""} ${pushed ? "pushed" : ""} ${playing ? "playing" : ""} ${onAir ? "on-air" : ""}`}>
      <div className="shade" />
      <Header hub={hub} record={record} ahead={ahead.title} place={place} playing={playing} onPlace={goTo} onStadium={onStadium} />
      {at === "office" && office !== undefined && (
        <Office ref={here} stage={office} hub={hub} views={views ?? {}} open={open?.in === "office" ? open.at : null} onOpen={openSpot}
          send={send} night={sky.night} still={still} playing={playing} onTeam={visit} />
      )}
      {at === "league" && (
        <League ref={here} stage={league ?? null} hub={hub} standings={standings} open={open?.in === "league" ? open.at : null} onOpen={openTable}
          send={send} still={still} playing={playing} onOffice={toOffice} />
      )}
      {at === "building" && (
        <Building ref={here} stage={building ?? null} hub={hub} views={views ?? {}} open={open?.in === "building" ? open.at : null} onOpen={openDoor}
          above={above} onAbove={setAbove} send={send} still={still} playing={playing} films={films} onWatch={stadium.watch} onStadium={onStadium} onOffice={toOffice} onSet={set} />
      )}
      {/* In the Building the menu stays in reach beside a paper. */}
      <Footer sky={sky} onSky={onSky} shut={playing || (pushed && at !== "building")} error={error} playing={playing} over={hub.seasonOver} what={ahead.what}
        view={at === "building" && building ? { above, onFlip: () => { close(); setAbove(!above); } } : undefined}
        onAdvance={() => void advance()} onSave={() => void saveToFile()} onSettings={onSettings} onMainMenu={onMainMenu} />
      {/* Always on the page: a screen reader reads out what is put into a live region, not one that arrives full. */}
      <div role="status">{final !== null && <Final hub={hub} row={final} record={record} onDone={skip} />}</div>
    </div>
  );
}
