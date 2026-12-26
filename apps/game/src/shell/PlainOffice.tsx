/**
 * The building on plain paper, for when there are no pictures (ADR-106 D5): your desk (the hub) and its
 * windows (Spec #8 §2, proposal doc). The Advance button is
 * the one bold thing on the screen (style guide §5). Windows ask the host for their view each time
 * they open, so they always show the league as it stands.
 */
import { useEffect, useRef, useState } from "react";
import type { HostChoice, HostWindow, HubView, SeasonWeek, TeamLabel } from "@ff/contracts";
import type { Inside } from "../scenes/building.js";
import { RoomPage, useRoomViews } from "./Building.js";
import { CityPage, doorName, useCityViews } from "./City.js";
import { CITY_IDS, CITY_ROOMS } from "./city/index.js";
import type { CityId, CityLook } from "./city/room.js";
import { keepTheirs, useKeptFilms } from "./films.js";
import { Folder } from "./Folder.js";
import { ROOM_IDS, ROOMS } from "./rooms/index.js";
import type { Look } from "./rooms/room.js";
import { downloadSave } from "./saves.js";
import { finalWord, weekAhead } from "../scenes/notes.js";
import { Playoffs } from "./leagueWindows.js";
import { ScoresPage } from "./ScoresPage.js";
import { TeamMark } from "./TeamMark.js";
import { lastGameDoor, type StadiumDoor } from "./useStadium.js";
import { useView, type Send } from "./useView.js";
import { DepthChart, Duties, Roster, Schedule, Standings, nextGameTitle, noGameWord } from "./windows.js";
import { opponentWord, recordWord, resultWord, whenWord } from "./words.js";

const WINDOWS: { window: HostWindow; label: string; group: string }[] = [
  { window: "HUB", label: "Your desk", group: "This week" },
  { window: "SCHEDULE", label: "Schedule", group: "This week" },
  { window: "ROSTER", label: "Roster", group: "Squad" },
  { window: "DEPTH_CHART", label: "Depth chart", group: "Squad" },
  { window: "WEEK", label: "Scores", group: "League" },
  { window: "STANDINGS", label: "Standings", group: "League" },
  { window: "PLAYOFFS", label: "Playoffs", group: "League" },
];
/** Where a team's folder was opened from, in the words of the button back. */
const BACK: Partial<Record<HostWindow, string>> = { WEEK: "the scores", STANDINGS: "the standings", PLAYOFFS: "the playoffs" };

export function PlainOffice({ hub: latest, stadium, send, quiet, error, onWeekPlayed, onSettings, onMainMenu }: {
  hub: HubView;
  stadium: StadiumDoor;
  send: Send;
  quiet: Send;
  error: string | null;
  onWeekPlayed: (hub: HubView) => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  const [win, setWin] = useState<HostWindow | Inside | CityId>("HUB");
  const films = useKeptFilms();
  const [team, setTeam] = useState<TeamLabel | null>(null);
  const [week, setWeek] = useState<SeasonWeek>();
  const [playing, setPlaying] = useState(false);
  // While a week is played the desk keeps the news it had: your own game comes first.
  const [hub, setHub] = useState(latest);
  useEffect(() => { if (!playing) setHub(latest); }, [playing, latest]);
  // The team's name the folder was opened from. Its page stays behind the folder, so it can take the keyboard back.
  const from = useRef<HTMLElement | null>(null);
  const page = useRef<HTMLElement>(null);

  function openTeam(t: TeamLabel) {
    from.current = document.activeElement as HTMLElement | null;
    setTeam(t);
  }
  function leaveTeam() {
    setTeam(null);
    // After the page is shown again.
    requestAnimationFrame(() => { if (from.current?.isConnected) from.current.focus(); });
  }
  function open(window: HostWindow | Inside | CityId) {
    setTeam(null);
    setWin(window);
    // On a phone the list of windows fills the screen: go down to what was picked.
    if (matchMedia("(max-width: 640px)").matches) requestAnimationFrame(() => page.current?.scrollIntoView());
  }

  async function advance() {
    setPlaying(true);
    const r = await send({ kind: "ADVANCE" });
    if (r.kind === "OK") {
      const last = r.hub.lastGame !== undefined && r.hub.lastGame.game !== hub.lastGame?.game ? r.hub.lastGame : undefined;
      const seen = last !== undefined && (await stadium.visit(last.game, finalWord(hub.you.team, last, recordWord(r.hub.record)), () => onWeekPlayed(r.hub)));
      setWeek(undefined);   // the scores open at the week just played
      if (!seen) onWeekPlayed(r.hub);
      if (r.hub.nextGame !== undefined) void keepTheirs(quiet, r.hub.nextGame.opponent.team);
    }
    setPlaying(false);
  }

  /** One of your choices; the windows ask again by themselves when the league has moved. */
  async function set(choice: HostChoice): Promise<boolean> {
    return !playing && (await send({ kind: "SET", choice })).kind === "OK";
  }

  async function saveToFile() {
    const r = await send({ kind: "SAVE" });
    if (r.kind === "SAVED") downloadSave(r.saveText, `${hub.you.team.name} ${whenWord(hub.calendar)}.json`.replace(/[^\w .-]+/g, ""));
  }

  const ahead = weekAhead(hub).what;
  const lastGame = lastGameDoor(stadium, hub, films);
  const room = ROOM_IDS.find((id) => id === win);
  const onStreet = CITY_IDS.find((id) => id === win);
  const back = BACK[win as HostWindow];
  return (
    <div className="building">
      <header className="desk-bar">
        <div>
          <div className="team-name team"><TeamMark team={hub.you.team} size={40} />{hub.you.team.name}</div>
          <div className="meta">{recordWord(hub.record)} · {whenWord(hub.calendar)} · Coach {hub.you.coachName}</div>
        </div>
        <button className="advance" disabled={playing || hub.seasonOver} onClick={() => void advance()}>
          {hub.seasonOver ? "Season over" : playing ? "Playing the week…" : "Advance"}
          {!playing && ahead !== "" && <span className="sub">{ahead}</span>}
        </button>
      </header>
      <div className="desk">
        <nav className="rail" aria-label="Windows">
          {["This week", "Squad", "The Building", "The City", "League"].map((g) => (
            <div key={g}>
              <h2>{g}</h2>
              {WINDOWS.filter((w) => w.group === g).map((w) => (
                <button key={w.window} aria-current={win === w.window ? "page" : undefined} disabled={playing} onClick={() => open(w.window)}>{w.label}</button>
              ))}
              {g === "The Building" && ROOM_IDS.map((id) => (
                <button key={id} aria-current={win === id ? "page" : undefined} disabled={playing} onClick={() => open(id)}>{ROOMS[id].name}</button>
              ))}
              {g === "The City" && CITY_IDS.map((id) => (
                <button key={id} aria-current={win === id ? "page" : undefined} disabled={playing} onClick={() => open(id)}>{doorName(id, hub)}</button>
              ))}
              {g === "This week" && lastGame !== undefined && <button disabled={playing} onClick={lastGame}>Your last game</button>}
            </div>
          ))}
          <div className="rail-foot">
            <button className="quiet" onClick={() => void saveToFile()}>Save to a file</button>
            <button className="quiet" onClick={onSettings}>Settings</button>
            <button className="quiet" onClick={onMainMenu}>Main menu</button>
          </div>
        </nav>
        <section ref={page} className={`window ${back === undefined ? "" : "league"}`} aria-live="polite">
          {error !== null && <p className="error" role="alert">{error}</p>}
          {team !== null && <Folder key={String(team.team)} team={team} back={`Back to ${back}`} hub={hub} send={send} onBack={leaveTeam} />}
          <div hidden={team !== null}>
            {win === "HUB" && <Desk hub={hub} />}
            {win === "SCHEDULE" && <ScheduleWindow hub={hub} send={send} />}
            {win === "ROSTER" && <RosterWindow hub={hub} send={send} />}
            {win === "DEPTH_CHART" && <DepthWindow hub={hub} send={send} />}
            {win === "WEEK" && <ScoresWindow hub={hub} send={send} week={week} onWeek={setWeek} onTeam={openTeam} />}
            {win === "STANDINGS" && <StandingsWindow hub={hub} send={send} onTeam={openTeam} />}
            {win === "PLAYOFFS" && <PlayoffsWindow hub={hub} send={send} onTeam={openTeam} />}
            {room !== undefined && <RoomWindow key={room} id={room} hub={hub} send={send} films={films} onWatch={stadium.watch} onSet={set} />}
            {onStreet !== undefined && <CityWindow key={onStreet} id={onStreet} hub={hub} send={send} films={films} onWatch={stadium.watch} />}
          </div>
        </section>
      </div>
    </div>
  );
}

type Asking = { hub: HubView; send: Send };
type Linked = Asking & { onTeam: (team: TeamLabel) => void };

function ScheduleWindow({ hub, send }: Asking) {
  const view = useView(send, "SCHEDULE", hub);
  return view === undefined ? null : <><h1>Schedule</h1><Schedule view={view} {...(hub.nextGame === undefined ? {} : { next: hub.nextGame.game })} /></>;
}
function RosterWindow({ hub, send }: Asking) {
  const view = useView(send, "ROSTER", hub);
  return view === undefined ? null : <><h1>Roster</h1><Roster view={view} /></>;
}
function DepthWindow({ hub, send }: Asking) {
  const view = useView(send, "DEPTH_CHART", hub);
  return view === undefined ? null : <><h1>Depth chart</h1><DepthChart view={view} /></>;
}
function ScoresWindow({ hub, send, week, onWeek, onTeam }: Linked & { week: SeasonWeek | undefined; onWeek: (week: SeasonWeek) => void }) {
  const standings = useView(send, "STANDINGS", hub);
  return <><h1>Scores</h1><ScoresPage send={send} hub={hub} week={week} onWeek={onWeek} standings={standings} onTeam={onTeam} /></>;
}
function StandingsWindow({ hub, send, onTeam }: Linked) {
  const view = useView(send, "STANDINGS", hub);
  return view === undefined ? null : <><h1>Standings</h1><Standings view={view} mine={hub.you.team.team} onTeam={onTeam} /></>;
}
function PlayoffsWindow({ hub, send, onTeam }: Linked) {
  const view = useView(send, "PLAYOFFS", hub);
  return view === undefined ? null : <><h1>Playoffs</h1><Playoffs view={view} mine={hub.you.team.team} onTeam={onTeam} /></>;
}

/** A room of the Building: its paper, without the wall beside it. */
function RoomWindow({ id, hub, send, films, onWatch, onSet }: Asking & { id: Inside; films: ReadonlySet<string>; onWatch: (film: string) => void; onSet: (choice: HostChoice) => Promise<boolean> }) {
  const views = useRoomViews(send, hub);
  const [look, onLook] = useState<Look>({});
  const sub = ROOMS[id].sub({ hub, views });
  return (
    <div className="room-page">
      <h1>{ROOMS[id].name}</h1>
      {sub !== "" && <p className="sub">{sub}</p>}
      <RoomPage id={id} hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} onSet={onSet} />
    </div>
  );
}

/** A place on your city's street, likewise. */
function CityWindow({ id, hub, send, films, onWatch }: Asking & { id: CityId; films: ReadonlySet<string>; onWatch: (film: string) => void }) {
  const views = useCityViews(send, hub);
  const [look, onLook] = useState<CityLook>({});
  const sub = CITY_ROOMS[id].sub({ hub, views });
  return (
    <div className="room-page">
      <h1>{doorName(id, hub)}</h1>
      {sub !== "" && <p className="sub">{sub}</p>}
      <CityPage id={id} hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} />
    </div>
  );
}

function Desk({ hub }: { hub: HubView }) {
  return (
    <>
      <h1>Your desk</h1>
      <div className="cards">
        <div className="pad">
          <h2>Next game</h2>
          {hub.nextGame
            ? <><p className="big team"><TeamMark team={hub.nextGame.opponent} size={40} />{opponentWord(hub.nextGame)}</p><p className="meta">{nextGameTitle(hub)}</p></>
            : <p className="meta">{noGameWord(hub)}</p>}
        </div>
        <div className="pad">
          <h2>Last game</h2>
          {hub.lastGame
            ? <><p className="big team"><TeamMark team={hub.lastGame.opponent} size={40} />{resultWord(hub.lastGame)}</p><p className="meta">{opponentWord(hub.lastGame)}</p></>
            : <p className="meta">The season hasn't started. Press Advance to play week 1.</p>}
        </div>
      </div>
      <div className="pad"><h2>Who does what</h2><Duties hub={hub} /></div>
    </>
  );
}
