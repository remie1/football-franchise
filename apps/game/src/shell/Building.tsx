/**
 * The building on plain paper, for when there are no pictures (ADR-106 D5): your desk (the hub) and its
 * windows (Spec #8 §2, proposal doc). The Advance button is
 * the one bold thing on the screen (style guide §5). Windows ask the host for their view each time
 * they open, so they always show the league as it stands.
 */
import { useEffect, useRef, useState } from "react";
import type { HostCommand, HostReply, HostWindow, HubView, SeasonWeek, TeamLabel } from "@ff/contracts";
import { downloadSave } from "./saves.js";
import { finalWord, weekAhead } from "../scenes/notes.js";
import { Playoffs } from "./leagueWindows.js";
import { ScoresPage } from "./ScoresPage.js";
import { TeamFolder, TeamTitle } from "./TeamFolder.js";
import { TeamMark } from "./TeamMark.js";
import type { StadiumDoor } from "./useStadium.js";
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

export function Building({ hub: latest, stadium, send, error, onWeekPlayed, onSettings, onMainMenu }: {
  hub: HubView;
  stadium: StadiumDoor;
  send: (c: HostCommand) => Promise<HostReply>;
  error: string | null;
  onWeekPlayed: (hub: HubView) => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  const [win, setWin] = useState<HostWindow>("HUB");
  const [team, setTeam] = useState<TeamLabel | null>(null);
  const [week, setWeek] = useState<SeasonWeek>();
  const [playing, setPlaying] = useState(false);
  // While a week is played the desk keeps the news it had: your own game comes first.
  const [hub, setHub] = useState(latest);
  useEffect(() => { if (!playing) setHub(latest); }, [playing, latest]);
  // The team's name the folder was opened from. Its page stays behind the folder, so it can take the keyboard back.
  const from = useRef<HTMLElement | null>(null);

  function openTeam(t: TeamLabel) {
    from.current = document.activeElement as HTMLElement | null;
    setTeam(t);
  }
  function leaveTeam() {
    setTeam(null);
    // After the page is shown again.
    requestAnimationFrame(() => { if (from.current?.isConnected) from.current.focus(); });
  }
  function open(window: HostWindow) {
    setTeam(null);
    setWin(window);
  }

  async function advance() {
    setPlaying(true);
    const r = await send({ kind: "ADVANCE" });
    if (r.kind === "OK") {
      const last = r.hub.lastGame !== undefined && r.hub.lastGame.game !== hub.lastGame?.game ? r.hub.lastGame : undefined;
      const seen = last !== undefined && (await stadium.visit(last.game, finalWord(hub.you.team, last, recordWord(r.hub.record)), () => onWeekPlayed(r.hub)));
      setWeek(undefined);   // the scores open at the week just played
      if (!seen) onWeekPlayed(r.hub);
    }
    setPlaying(false);
  }

  async function saveToFile() {
    const r = await send({ kind: "SAVE" });
    if (r.kind === "SAVED") downloadSave(r.saveText, `${hub.you.team.name} ${whenWord(hub.calendar)}.json`.replace(/[^\w .-]+/g, ""));
  }

  const ahead = weekAhead(hub).what;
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
          {["This week", "Squad", "League"].map((g) => (
            <div key={g}>
              <h2>{g}</h2>
              {WINDOWS.filter((w) => w.group === g).map((w) => (
                <button key={w.window} aria-current={win === w.window ? "page" : undefined} onClick={() => open(w.window)}>{w.label}</button>
              ))}
              {g === "This week" && stadium.again !== undefined && <button onClick={stadium.again}>Your last game</button>}
            </div>
          ))}
          <div className="rail-foot">
            <button className="quiet" onClick={() => void saveToFile()}>Save to a file</button>
            <button className="quiet" onClick={onSettings}>Settings</button>
            <button className="quiet" onClick={onMainMenu}>Main menu</button>
          </div>
        </nav>
        <section className={`window ${BACK[win] === undefined ? "" : "league"}`} aria-live="polite">
          {error !== null && <p className="error" role="alert">{error}</p>}
          {team !== null && <Folder key={String(team.team)} team={team} back={`Back to ${BACK[win]}`} hub={hub} send={send} onBack={leaveTeam} />}
          <div hidden={team !== null}>
            {win === "HUB" && <Desk hub={hub} />}
            {win === "SCHEDULE" && <ScheduleWindow hub={hub} send={send} />}
            {win === "ROSTER" && <RosterWindow hub={hub} send={send} />}
            {win === "DEPTH_CHART" && <DepthWindow hub={hub} send={send} />}
            {win === "WEEK" && <ScoresWindow hub={hub} send={send} week={week} onWeek={setWeek} onTeam={openTeam} />}
            {win === "STANDINGS" && <StandingsWindow hub={hub} send={send} onTeam={openTeam} />}
            {win === "PLAYOFFS" && <PlayoffsWindow hub={hub} send={send} onTeam={openTeam} />}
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

/** A team's folder in the window, with the way back over it. */
function Folder({ team, back, hub, send, onBack }: Asking & { team: TeamLabel; back: string; onBack: () => void }) {
  const standings = useView(send, "STANDINGS", hub);
  return (
    <>
      <button type="button" className="folder-back" autoFocus onClick={onBack}>{back}</button>
      <TeamTitle team={team} standings={standings ?? null} />
      <TeamFolder team={team} yours={team.team === hub.you.team.team} hub={hub} send={send} />
    </>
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
