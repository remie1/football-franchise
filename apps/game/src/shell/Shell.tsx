/**
 * The game's screens and how you move between them (proposal doc, "Screens and how you move between
 * them"; ADR-098 step S2): the start screen, settings, the new-franchise steps, the building (your
 * desk and its windows, in the places or on plain paper) and the game viewer as a side door. The places'
 * pictures stay behind the screens while those change. Every number shown comes from the host.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HostCommand109 as HostCommand, HostReply, HubView, TeamLabel } from "@ff/contracts";   // TRIAL (pending109.d.ts)
import { Backdrop } from "../scenes/Backdrop.js";
import { FIRST_BYTES as BUILDING_BYTES } from "../scenes/building.js";
import { BuildingStage } from "../scenes/BuildingStage.js";
import { FIRST_BYTES as TABLE_BYTES, placed } from "../scenes/league.js";
import { LeagueStage } from "../scenes/LeagueStage.js";
import { FIRST_BYTES as OFFICE_BYTES } from "../scenes/office.js";
import { OfficeStage } from "../scenes/OfficeStage.js";
import type { SceneOptions } from "../scenes/Scene.js";
import { ViewerApp } from "../ViewerApp.js";
import { Game } from "./Game.js";
import { NewFranchiseFlow } from "./NewFranchiseFlow.js";
import type { PlaceId, Sky, TableTeams } from "./place.js";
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

/** Where the places' pictures lie. They are not in the repository (assets/scenes/). */
const OFFICE_FILES = `${import.meta.env.BASE_URL}scenes/office/`;
const LEAGUE_FILES = `${import.meta.env.BASE_URL}scenes/league/`;
const BUILDING_FILES = `${import.meta.env.BASE_URL}scenes/building/`;
/** How long after your last change the franchise is kept (ms). */
const SAVE_AFTER = 2000;
const makeBuilding = (canvas: HTMLCanvasElement, options: SceneOptions): BuildingStage => new BuildingStage(canvas, options);
const makeOffice = (canvas: HTMLCanvasElement, options: SceneOptions): OfficeStage => new OfficeStage(canvas, options);
const openOffice = (stage: OfficeStage, heard: (bytes: number) => void): Promise<void> => stage.open(OFFICE_FILES, heard);
const makeLeague = (canvas: HTMLCanvasElement, options: SceneOptions): LeagueStage => new LeagueStage(canvas, options);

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
  // The office behind the screens: undefined while it opens, null when there is none to show.
  const [stage, setStage] = useState<OfficeStage | null | undefined>(undefined);
  const [place, setPlace] = useState<PlaceId>("office");
  const [sky, setSky] = useState<Sky>({ night: false, rain: false });
  // Whose discs lie on the table, set by the first visit; and the League behind the screens, as `stage` is the office.
  const [table, setTable] = useState<TableTeams | null>(null);
  const [leagueStage, setLeague] = useState<LeagueStage | null | undefined>(undefined);
  // Whose Building it is, set by the first visit; it, behind the screens; and whether anybody is still about there.
  const [built, setBuilt] = useState<TeamLabel | null>(null);
  const [building, setBuilding] = useState<BuildingStage | null | undefined>(undefined);
  const [seasonOver, setSeasonOver] = useState(false);
  const pictures = settings.pictures;
  const still = settings.reducedMotion || pictures === "STILL" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const staged = useCallback((s: OfficeStage | null | undefined) => setStage(s), []);
  const plain = pictures === "OFF" || stage === null;
  // A backdrop with another key opens again, from the start.
  const opening = `${pictures} ${settings.reducedMotion}`;
  const hasTable = table !== null && placed(table.teams);
  const league = table !== null && !hasTable ? null : leagueStage;

  const laid = useCallback((t: TableTeams) => setTable((was) => was ?? t), []);
  const leagued = useCallback((s: LeagueStage | null | undefined) => setLeague(s), []);
  const openLeague = useCallback((s: LeagueStage, heard: (bytes: number) => void) => s.open(LEAGUE_FILES, table!.teams, table!.you, heard), [table]);
  const color = roomColor(screen === "settings" ? back : screen, hub, picked, autosave);
  const wear = useCallback((s: OfficeStage) => s.wear(color), [color]);
  const weather = useCallback((s: LeagueStage) => s.outside(sky), [sky]);

  const visited = useCallback((team: TeamLabel) => setBuilt((was) => was ?? team), []);
  const housed = useCallback((s: BuildingStage | null | undefined) => setBuilding(s), []);
  const openBuilding = useCallback((s: BuildingStage, heard: (bytes: number) => void) => s.open(BUILDING_FILES, built!, heard), [built]);
  const hours = useCallback((s: BuildingStage) => s.outside({ ...sky, people: !seasonOver }), [sky, seasonOver]);

  // The place that lies over the office now; and the one it came over, which stays there until the new one has faded in.
  const covering: PlaceId | null = (place === "league" && league) || (place === "building" && building) ? place : null;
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

  /** Another franchise has another table, and other games. */
  const clearPlaces = () => { setTable(null); setLeague(undefined); setBuilt(null); setBuilding(undefined); setPlace("office"); stadium.clear(); };

  useEffect(() => { void readSlot(AUTOSAVE).then(setAutosave); }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = settings.textSize.toLowerCase();
    root.dataset.theme = settings.theme === "SYSTEM" ? "" : settings.theme.toLowerCase();
    root.dataset.reducedMotion = settings.reducedMotion ? "true" : "";
  }, [settings]);

  const changeSettings = (s: Settings) => {
    // The places open again as they now should be.
    if (s.pictures !== settings.pictures || s.reducedMotion !== settings.reducedMotion) { setStage(undefined); setLeague(undefined); setBuilding(undefined); }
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
    if (r.kind === "OK") { clearPlaces(); setScreen("game"); }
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
  return (
    <>
    {pictures !== "OFF" && stage !== null && (
      <Backdrop key={`office ${opening}`} says="Opening the office" make={makeOffice} open={openOffice} tune={wear} bytes={OFFICE_BYTES} pictures={pictures} still={still}
        hidden={screen === "viewer" || (onTop && buried) || stadium.covers} onStage={staged} />
    )}
    <div className="places-over">
      {pictures !== "OFF" && stage !== null && built !== null && building !== null && (
        <Backdrop key={`building ${opening}`} says="Opening the Building" make={makeBuilding} open={openBuilding} tune={hours} bytes={BUILDING_BYTES} pictures={pictures} still={still}
          over top={place === "building"} hidden={!shows("building") || screen === "viewer" || stadium.covers} behind={screen !== "game"} onStage={housed} />
      )}
      {pictures !== "OFF" && stage !== null && hasTable && league !== null && (
        <Backdrop key={`league ${opening}`} says="Opening the League" make={makeLeague} open={openLeague} tune={weather} bytes={TABLE_BYTES} pictures={pictures} still={still}
          over top={place === "league"} hidden={!shows("league") || screen === "viewer" || stadium.covers} behind={screen !== "game"} onStage={leagued} />
      )}
    </div>
    {screen === "viewer" && <ViewerApp onExit={() => setScreen("start")} />}
    <div className={`office ${plain ? "" : "over-room"}`} hidden={screen === "viewer" || stadium.covers || (!plain && stage === undefined && screen !== "settings" && place === "office")}>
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
          onStarted={(h) => { clearPlaces(); setScreen("game"); if (settings.autosave) void keep(h); }}
        />
      )}
      {screen === "game" && hub !== null && (plain
        ? <PlainOffice hub={hub} {...inGame} />
        : <Game office={stage ?? undefined} league={league} building={building} place={place} onPlace={setPlace} onTable={laid} onBuilding={visited} onSeasonOver={setSeasonOver}
            sky={sky} onSky={setSky} hub={hub} still={still} {...inGame} />)}
    </div>
    {screen === "game" && stadium.stadium}
    </>
  );
}
