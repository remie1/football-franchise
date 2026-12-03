/**
 * The building: your desk (the hub) and its windows (Spec #8 §2, proposal doc). The Advance button is
 * the one bold thing on the screen (style guide §5). Windows ask the host for their view each time
 * they open, so they always show the league as it stands.
 */
import { useEffect, useState } from "react";
import type { HostCommand, HostReply, HostView, HostWindow, HubView } from "@ff/contracts";
import { downloadSave } from "./saves.js";
import { dutyName, dutyWhat, holderWord, kindWord, modeWord, opponentWord, recordWord, resultWord, whenWord } from "./words.js";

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

  return (
    <div className="building">
      <header className="desk-bar">
        <div>
          <div className="team-name">{hub.you.team.name}</div>
          <div className="meta">{recordWord(hub.record)} · {whenWord(hub.calendar)} · Coach {hub.you.coachName}</div>
        </div>
        <button className="advance" disabled={playing || hub.seasonOver} onClick={() => void advance()}>
          {hub.seasonOver ? "Season over" : playing ? "Playing the week…" : "Advance"}
          {!hub.seasonOver && !playing && hub.nextGame && <span className="sub">{opponentWord(hub.nextGame)}</span>}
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
          {win === "HUB" && <Desk hub={hub} />}
          {view?.window === "SCHEDULE" && <Schedule view={view.view} />}
          {view?.window === "STANDINGS" && <Standings view={view.view} mine={hub.you.team.team} />}
          {view?.window === "ROSTER" && <Roster view={view.view} />}
          {view?.window === "DEPTH_CHART" && <DepthChart view={view.view} />}
        </section>
      </div>
    </div>
  );
}

function Desk({ hub }: { hub: HubView }) {
  const training = hub.you.mode !== "HEAD_COACH";
  return (
    <>
      <h1>Your desk</h1>
      <div className="cards">
        <div className="pad">
          <h2>Next game</h2>
          {hub.nextGame
            ? <p className="big">{kindWord(hub.nextGame) && `${kindWord(hub.nextGame)}: `}{opponentWord(hub.nextGame)} <span className="meta">· {whenWord(hub.nextGame.at)}</span></p>
            : <p className="meta">{hub.seasonOver ? "The season is over. The offseason comes in a later build." : "No game left on your schedule."}</p>}
        </div>
        <div className="pad">
          <h2>Last game</h2>
          {hub.lastGame
            ? <p className="big">{resultWord(hub.lastGame)} <span className="meta">{opponentWord(hub.lastGame)}</span></p>
            : <p className="meta">The season hasn't started. Press Advance to play week 1.</p>}
        </div>
      </div>
      <div className="pad">
        <h2>Who does what</h2>
        <p className="meta">{modeWord(hub.you.mode)}{training ? ": the head coach hands you each job when the time comes." : "."}</p>
        <ul className="duties">
          {hub.duties.map((d) => (
            <li key={d.duty} className={d.locked ? "locked" : ""}>
              <span className={`stamp ${d.holder === "YOU" ? "you" : "staff"}`}>{d.holder === "YOU" ? "YOU" : "STAFF"}</span>
              <span>
                <strong>{dutyName(d.duty)}</strong> <span className="meta">{dutyWhat(d.duty)}</span>
                <br />
                <span className="meta">{d.locked ? "The head coach handles this for now." : d.holder === "YOU" ? holderWord(d.holder) : "Opened to you. Taking it on comes in a later build; the staff keep it until then."}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Schedule({ view }: { view: Extract<HostView, { window: "SCHEDULE" }>["view"] }) {
  return (
    <>
      <h1>Schedule</h1>
      {view.byeWeek !== undefined && <p className="meta">Bye in week {view.byeWeek}.</p>}
      <table className="sheet">
        <thead><tr><th>When</th><th>Opponent</th><th>Result</th></tr></thead>
        <tbody>
          {view.games.map((g) => (
            <tr key={String(g.game)}>
              <td>{kindWord(g) || whenWord(g.at).split(", ")[1]}</td>
              <td>{opponentWord(g)}</td>
              <td className={g.result?.outcome === "WIN" ? "win" : ""}>{resultWord(g)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Standings({ view, mine }: { view: Extract<HostView, { window: "STANDINGS" }>["view"]; mine: string }) {
  return (
    <>
      <h1>Standings</h1>
      <div className="cards tables">
        {view.divisions.map((d, i) => (
          <table key={`${d.name}-${i}`} className="sheet">
            <thead><tr><th>{d.name}</th><th>W-L-T</th><th>Div</th><th>PF</th><th>PA</th></tr></thead>
            <tbody>
              {d.rows.map((r) => (
                <tr key={String(r.team.team)} className={String(r.team.team) === mine ? "mine" : ""}>
                  <td>{r.team.name}</td>
                  <td>{recordWord(r.overall)}</td>
                  <td>{recordWord(r.division)}</td>
                  <td>{r.pointsFor}</td>
                  <td>{r.pointsAgainst}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </>
  );
}

function Roster({ view }: { view: Extract<HostView, { window: "ROSTER" }>["view"] }) {
  const word = { ACTIVE: "Active", RESERVE: "Reserve list", PRACTICE_SQUAD: "Practice squad" } as const;
  return (
    <>
      <h1>Roster</h1>
      <p className="meta">{view.players.filter((p) => p.status === "ACTIVE").length} on the active roster. Ratings appear once your scouts and coaches have a read on each man.</p>
      <table className="sheet">
        <thead><tr><th>Name</th><th>Pos</th><th>Age</th><th>Status</th></tr></thead>
        <tbody>
          {view.players.map((p) => (
            <tr key={String(p.player)}><td>{p.name}</td><td>{p.position}</td><td>{p.age}</td><td>{word[p.status]}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function DepthChart({ view }: { view: Extract<HostView, { window: "DEPTH_CHART" }>["view"] }) {
  return (
    <>
      <h1>Depth chart</h1>
      <p className="meta">You can look but not change it yet: changing the lineup comes in a later build.</p>
      <div className="cards">
        {view.positions.map((p) => (
          <div key={p.position} className="pad depth">
            <h2>{p.position}</h2>
            <ol>{p.players.map((x) => <li key={String(x.player)}>{x.name}</li>)}</ol>
          </div>
        ))}
      </div>
    </>
  );
}
