/**
 * The game's screens and how you move between them (proposal doc, "Screens and how you move between
 * them"; ADR-098 step S2): the start screen, settings, the new-franchise steps, the building (your
 * desk and its windows, in the places or on plain paper) and the game viewer as a side door. The places'
 * pictures stay behind the screens while those change. Every number shown comes from the host.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HostCommand111 as HostCommand, HostReply, HubView, TeamLabel, You111 } from "@ff/contracts";   // TRIAL (pending111.d.ts)
import { Backdrop } from "../scenes/Backdrop.js";
import { FIRST_BYTES as BUILDING_BYTES } from "../scenes/building.js";
import { BuildingStage } from "../scenes/BuildingStage.js";
import { CityStage } from "../scenes/CityStage.js";
import { FIRST_BYTES as TABLE_BYTES, placed } from "../scenes/league.js";
import { LeagueStage } from "../scenes/LeagueStage.js";
import { FIRST_BYTES as OFFICE_BYTES } from "../scenes/office.js";
import { OfficeStage } from "../scenes/OfficeStage.js";
import type { SceneOptions } from "../scenes/Scene.js";
import { FIRST_BYTES as CITY_BYTES } from "../scenes/street.js";
import { FIRST_BYTES as YOU_BYTES, lookOf } from "../scenes/you.js";
import { YouStage } from "../scenes/YouStage.js";
import { ViewerApp } from "../ViewerApp.js";
import { Game } from "./Game.js";
import { NewFranchiseFlow } from "./NewFranchiseFlow.js";
import type { Opened, PlaceId, Sky, Stages, TableTeams, Today } from "./place.js";
import { PlainOffice } from "./PlainOffice.js";
import { roomColor } from "./roomColor.js";
import { SettingsScreen } from "./SettingsScreen.js";
import { StartScreen } from "./StartScreen.js";
import { startHost, type HostClient } from "./hostClient.js";
import { AUTOSAVE, readSlot, writeSlot, type SavedSlot } from "./saves.js";
import { loadSettings, storeSettings, type Settings } from "./settings.js";
import type { ListedTeam } from "./teams.js";
import { useSoon } from "./useSoon.js";
import { useStadium } from "./useStadium.js";

type Screen = "start" | "settings" | "new" | "game" | "viewer";
type Heard = (bytes: number) => void;
/** The places that lie over the office. */
type OverPlace = Exclude<PlaceId, "office">;

/** Where a place's pictures lie. They are not in the repository (assets/scenes/). */
const filesOf = (place: PlaceId): string => `${import.meta.env.BASE_URL}scenes/${place}/`;
/** How long after your last change the franchise is kept (ms). */
const SAVE_AFTER = 2000;
/** How many of the places over the office stay open: each holds its pictures in the graphics card, and a phone's has room for less. */
const MOST_OPEN = window.matchMedia("(hover: none)").matches ? 2 : 3;
const makeOffice = (canvas: HTMLCanvasElement, options: SceneOptions): OfficeStage => new OfficeStage(canvas, options);
const makeBuilding = (canvas: HTMLCanvasElement, options: SceneOptions): BuildingStage => new BuildingStage(canvas, options);
const makeCity = (canvas: HTMLCanvasElement, options: SceneOptions): CityStage => new CityStage(canvas, options);
const makeLeague = (canvas: HTMLCanvasElement, options: SceneOptions): LeagueStage => new LeagueStage(canvas, options);
const makeYou = (canvas: HTMLCanvasElement, options: SceneOptions): YouStage => new YouStage(canvas, options);
const openOffice = (stage: OfficeStage, heard: Heard): Promise<void> => stage.open(filesOf("office"), heard);

export function Shell() {
  const host = useMemo<HostClient>(() => startHost(), []);
  const [screen, setScreen] = useState<Screen>("start");
  const [back, setBack] = useState<Screen>("start");
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [hub, setHub] = useState<HubView | null>(null);
  const [autosave, setAutosave] = useState<SavedSlot | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  // The team picked in the new-franchise steps.
  const [picked, setPicked] = useState<ListedTeam | undefined>(undefined);
  // The places behind the screens.
  const [stages, setStages] = useState<Opened>({});
  const [place, setPlace] = useState<PlaceId>("office");
  /** Those over the office you have been to, the last one first. A place is opened by the first visit. */
  const [been, setBeen] = useState<readonly OverPlace[]>([]);
  const [sky, setSky] = useState<Sky>({ night: false, rain: false });
  const [today, setToday] = useState<Today>({ home: false, over: false });
  /** Whose places they are, and whose discs lie on the League's table (set by the first visit). */
  const [yours, setYours] = useState<TeamLabel | null>(null);
  const [table, setTable] = useState<TableTeams | null>(null);
  const pictures = settings.pictures;
  const still = settings.reducedMotion || pictures === "STILL" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const plain = pictures === "OFF" || stages.office === null;
  // A backdrop with another key opens again, from the start.
  const opening = `${pictures} ${settings.reducedMotion}`;
  const hasTable = table !== null && placed(table.teams);
  const opened: Opened = table !== null && !hasTable ? { ...stages, league: null } : stages;

  const staged = useMemo(() => {
    const hears = <P extends PlaceId>(id: P) => (stage: Stages[P] | null | undefined) => setStages((was) => ({ ...was, [id]: stage }));
    return { office: hears("office"), building: hears("building"), city: hears("city"), league: hears("league"), you: hears("you") };
  }, []);
  const visit = useCallback((to: PlaceId) => {
    setPlace(to);
    if (to !== "office") setBeen((was) => [to, ...was.filter((id) => id !== to)].slice(0, MOST_OPEN));
  }, []);
  const laid = useCallback((t: TableTeams) => setTable((was) => was ?? t), []);
  const now = useRef(hub);
  now.current = hub;
  const openBuilding = useCallback((s: BuildingStage, heard: Heard) => s.open(filesOf("building"), yours!, heard), [yours]);
  const openCity = useCallback((s: CityStage, heard: Heard) => s.open(filesOf("city"), yours!, heard), [yours]);
  const openLeague = useCallback((s: LeagueStage, heard: Heard) => s.open(filesOf("league"), table!.teams, table!.you, heard), [table]);
  const openYou = useCallback((s: YouStage, heard: Heard) => s.open(filesOf("you"), yours!, lookOf((now.current?.you as You111 | undefined)?.look), heard), [yours]);
  const color = roomColor(screen === "settings" ? back : screen, hub, picked, autosave);
  const wear = useCallback((s: OfficeStage) => s.wear(color), [color]);
  const weather = useCallback((s: LeagueStage) => s.outside(sky), [sky]);
  const hours = useCallback((s: BuildingStage) => s.outside({ ...sky, people: !today.over }), [sky, today.over]);
  const crowds = useCallback((s: CityStage | YouStage) => s.outside({ ...sky, crowd: today.home }), [sky, today.home]);

  // The place that lies over the office now; and the one it came over, which stays there until the new one has faded in.
  const covering: PlaceId | null = place !== "office" && opened[place] ? place : null;
  const [layers, setLayers] = useState<{ top: PlaceId | null; under: PlaceId | null }>({ top: null, under: null });
  if (layers.top !== covering) setLayers({ top: covering, under: covering === null ? null : layers.top });
  useEffect(() => {
    if (layers.under === null) return;
    const faded = setTimeout(() => setLayers((was) => ({ ...was, under: null })), 900);
    return () => clearTimeout(faded);
  }, [layers]);
  const shows = (id: PlaceId): boolean => place === id || layers.under === id;

  // The office is drawn until another place lies over it.
  const onTop = covering !== null;
  const [buried, setBuried] = useState(false);
  useEffect(() => {
    if (!onTop) { setBuried(false); return; }
    const faded = setTimeout(() => setBuried(true), 900);
    return () => clearTimeout(faded);
  }, [onTop]);

  /** Another franchise has other places, and other games. */
  const moveIn = (team: TeamLabel) => {
    setStages(({ office }) => ({ office }));
    setBeen([]);
    setTable(null);
    setYours(team);
    setPlace("office");
    stadium.clear();
  };

  useEffect(() => { void readSlot(AUTOSAVE).then(setAutosave); }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = settings.textSize.toLowerCase();
    root.dataset.theme = settings.theme === "SYSTEM" ? "" : settings.theme.toLowerCase();
    root.dataset.reducedMotion = settings.reducedMotion ? "true" : "";
  }, [settings]);

  const changeSettings = (s: Settings) => {
    // The places open again as they now should be.
    if (s.pictures !== settings.pictures || s.reducedMotion !== settings.reducedMotion) setStages({});
    setSettings(s);
    storeSettings(s);
  };
  const openSettings = () => { setBack(screen); setScreen("settings"); };

  // A save is large: after your choices it is kept once, when you have stopped for a moment.
  const later = useSoon(SAVE_AFTER);

  /** The weeks begun and the franchises opened so far. */
  const turns = useRef(0);

  /** Send a command; an OK reply brings the desk up to date. Errors show in plain words. */
  async function send(command: HostCommand): Promise<HostReply> {
    if (command.kind === "ADVANCE" || command.kind === "LOAD" || command.kind === "NEW_FRANCHISE") {
      turns.current++;
      // What still waits to be kept is part of the week that is kept when it is over, or of a franchise you have left.
      later.drop();
    }
    const turn = turns.current;
    const reply = await host.send(command);
    // An answer that a week or another franchise has overtaken says how things were.
    if (turn !== turns.current) return reply;
    if (command.kind === "SET" && reply.kind === "OK" && settings.autosave) later.do(() => keep(reply.hub));
    if (reply.kind === "OK") { setHub(reply.hub); setError(null); }
    if (reply.kind === "ERROR") setError(reply.message);
    return reply;
  }

  /** Keep the franchise in the autosave slot (after each week, when the setting is on). */
  async function keep(h: HubView) {
    const r = await host.send({ kind: "SAVE" });
    if (r.kind !== "SAVED") return;
    const entry: SavedSlot = { slot: AUTOSAVE, saveText: r.saveText, hub: h, savedAt: new Date().toISOString() };
    if (await writeSlot(entry)) setAutosave(entry);
  }

  async function load(saveText: string) {
    const r = await send({ kind: "LOAD", saveText });
    if (r.kind === "OK") { moveIn(r.hub.you.team); setScreen("game"); }
  }

  /** A send that shows nothing, for what nobody asked for and nobody need miss. */
  const quiet = useCallback((command: HostCommand) => host.send(command), [host]);

  const stadium = useStadium(send, { field: plain ? "NO" : still ? "ASKED" : "YES", small: pictures === "LIGHT" || window.matchMedia("(hover: none)").matches });

  const inGame = {
    send, quiet, error, stadium: stadium.door,
    onWeekPlayed: (h: HubView) => { if (settings.autosave) void keep(h); },
    onSettings: openSettings,
    // What you changed a moment ago is kept first: the start screen carries on from what was kept.
    onMainMenu: () => void later.now().finally(() => { setPlace("office"); setScreen("start"); }),
  };
  /** Whether a place over the office is there, or on its way. */
  const kept = (id: OverPlace): boolean => !plain && yours !== null && been.includes(id) && opened[id] !== null;
  const over = (id: OverPlace) => ({ still, over: true, top: place === id, hidden: !shows(id) || screen === "viewer" || stadium.covers, behind: screen !== "game" });
  return (
    <>
    {pictures !== "OFF" && stages.office !== null && (
      <Backdrop key={`office ${opening}`} says="Opening the office" make={makeOffice} open={openOffice} tune={wear} bytes={OFFICE_BYTES} pictures={pictures} still={still}
        hidden={screen === "viewer" || (onTop && buried) || stadium.covers} onStage={staged.office} />
    )}
    {pictures !== "OFF" && (
      <div className="places-over">
        {kept("building") && <Backdrop key={`building ${opening}`} says="Opening the Building" make={makeBuilding} open={openBuilding} tune={hours} bytes={BUILDING_BYTES} pictures={pictures} {...over("building")} onStage={staged.building} />}
        {kept("city") && <Backdrop key={`city ${opening}`} says="Opening the City" make={makeCity} open={openCity} tune={crowds} bytes={CITY_BYTES} pictures={pictures} {...over("city")} onStage={staged.city} />}
        {kept("league") && hasTable && <Backdrop key={`league ${opening}`} says="Opening the League" make={makeLeague} open={openLeague} tune={weather} bytes={TABLE_BYTES} pictures={pictures} {...over("league")} onStage={staged.league} />}
        {kept("you") && <Backdrop key={`you ${opening}`} says="Opening your dressing room" make={makeYou} open={openYou} tune={crowds} bytes={YOU_BYTES} pictures={pictures} {...over("you")} onStage={staged.you} />}
      </div>
    )}
    {screen === "viewer" && <ViewerApp onExit={() => setScreen("start")} />}
    <div className={`office ${plain ? "" : "over-room"}`} hidden={screen === "viewer" || stadium.covers || (!plain && stages.office === undefined && screen !== "settings" && place === "office")}>
      {error !== null && screen !== "game" && <p className="error" role="alert">{error}</p>}
      {screen === "start" && (
        <StartScreen
          autosave={autosave}
          onContinue={() => autosave && void load(autosave.saveText)}
          onNew={() => { setError(null); setScreen("new"); }}
          onLoadFile={(text) => void load(text)}
          onSettings={openSettings}
          onViewer={() => setScreen("viewer")}
        />
      )}
      {screen === "settings" && <SettingsScreen settings={settings} onChange={changeSettings} onDone={() => setScreen(back)} />}
      {screen === "new" && (
        <NewFranchiseFlow
          send={send}
          onCancel={() => setScreen("start")}
          onTeam={setPicked}
          pictures={!plain}
          onStarted={(h) => { moveIn(h.you.team); setScreen("game"); if (settings.autosave) void keep(h); }}
        />
      )}
      {screen === "game" && hub !== null && (plain
        ? <PlainOffice hub={hub} {...inGame} />
        : <Game opened={opened} place={place} onPlace={visit} onTable={laid} onToday={setToday} sky={sky} onSky={setSky} hub={hub} still={still}
            settings={settings} onChange={changeSettings} {...inGame} />)}
    </div>
    {screen === "game" && stadium.stadium}
    </>
  );
}
