/**
 * The building on plain paper, for when there are no pictures (ADR-106 D5): your desk (the hub) and its
 * windows (Spec #8 §2, proposal doc). The Advance button is
 * the one bold thing on the screen (style guide §5). Windows ask the host for their view each time
 * they open, so they always show the league as it stands.
 */
import { useEffect, useState } from "react";
import type { HostCommand, HostReply, HostView, HostWindow, HubView, StandingsView } from "@ff/contracts";
import { downloadSave } from "./saves.js";
import { weekAhead } from "../scenes/notes.js";
import { TeamMark } from "./TeamMark.js";
import { DepthChart, Duties, Roster, Schedule, Standings, nextGameTitle, noGameWord } from "./windows.js";
import { opponentWord, recordWord, resultWord, whenWord } from "./words.js";

const WINDOWS: { window: HostWindow; label: string; group: string }[] = [
  { window: "HUB", label: "Your desk", group: "This week" },
  { window: "SCHEDULE", label: "Schedule", group: "This week" },
  { window: "ROSTER", label: "Roster", group: "Squad" },
  { window: "DEPTH_CHART", label: "Depth chart", group: "Squad" },
  { window: "STANDINGS", label: "Standings", group: "League" },
];

export function Building({ hub, send, error, onWeekPlayed, onSettings, onMainMenu }: {
  hub: HubView;
  send: (c: HostCommand) => Promise<HostReply>;
  error: string | null;
  onWeekPlayed: (hub: HubView) => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  const [win, setWin] = useState<HostWindow>("HUB");
  const [view, setView] = useState<HostView | null>(null);
  const [playing, setPlaying] = useState(false);
  // The desk's words need the standings, as the office's do. Last week's are not used for this week's desk.
  const [table, setTable] = useState<{ of: HubView; view: StandingsView } | null>(null);
  const standings = table?.of === hub ? table.view : null;

  useEffect(() => {
    void send({ kind: "VIEW", window: "STANDINGS" }).then((r) => { if (r.kind === "VIEW" && r.view.window === "STANDINGS") setTable({ of: hub, view: r.view.view }); });
  }, [hub]);

  useEffect(() => {
    if (win === "HUB") { setView(null); return; }
    let live = true;
    void send({ kind: "VIEW", window: win }).then((r) => { if (live && r.kind === "VIEW") setView(r.view); });
    return () => { live = false; };
  }, [win, hub]);

  async function advance() {
    setPlaying(true);
    const r = await send({ kind: "ADVANCE" });
    setPlaying(false);
    if (r.kind === "OK") onWeekPlayed(r.hub);
  }

  async function saveToFile() {
    const r = await send({ kind: "SAVE" });
    if (r.kind === "SAVED") downloadSave(r.saveText, `${hub.you.team.name} ${whenWord(hub.calendar)}.json`.replace(/[^\w .-]+/g, ""));
  }

  const ahead = weekAhead(hub, standings).what;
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
                <button key={w.window} aria-current={win === w.window ? "page" : undefined} onClick={() => setWin(w.window)}>{w.label}</button>
              ))}
            </div>
          ))}
          <div className="rail-foot">
            <button className="quiet" onClick={() => void saveToFile()}>Save to a file</button>
            <button className="quiet" onClick={onSettings}>Settings</button>
            <button className="quiet" onClick={onMainMenu}>Main menu</button>
          </div>
        </nav>
        <section className="window" aria-live="polite">
          {error !== null && <p className="error" role="alert">{error}</p>}
          {win === "HUB" && <Desk hub={hub} standings={standings} />}
          {view?.window === "SCHEDULE" && <><h1>Schedule</h1><Schedule view={view.view} {...(hub.nextGame === undefined ? {} : { next: hub.nextGame.game })} /></>}
          {view?.window === "STANDINGS" && <><h1>Standings</h1><Standings view={view.view} mine={hub.you.team.team} /></>}
          {view?.window === "ROSTER" && <><h1>Roster</h1><Roster view={view.view} /></>}
          {view?.window === "DEPTH_CHART" && <><h1>Depth chart</h1><DepthChart view={view.view} /></>}
        </section>
      </div>
    </div>
  );
}

function Desk({ hub, standings }: { hub: HubView; standings: StandingsView | null }) {
  return (
    <>
      <h1>Your desk</h1>
      <div className="cards">
        <div className="pad">
          <h2>Next game</h2>
          {hub.nextGame
            ? <><p className="big team"><TeamMark team={hub.nextGame.opponent} size={40} />{opponentWord(hub.nextGame)}</p><p className="meta">{nextGameTitle(hub, standings)}</p></>
            : <p className="meta">{noGameWord(hub, standings)}</p>}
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
