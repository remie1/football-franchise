/**
 * Starting a new franchise, five steps (proposal doc): how to start, your team, your coach, your
 * seats, confirm. The host lists the league's teams (H5) and starts the franchise; this only asks.
 */
import { useEffect, useState } from "react";
import type { Authority, FranchiseMode, HostCommand111 as HostCommand, HostReply, HubView, TeamId } from "@ff/contracts";   // TRIAL (pending111.d.ts)
import { lookOf, type Look } from "../scenes/you.js";
import { groupTeams, type ListedTeam } from "./teams.js";
import { TeamMark } from "./TeamMark.js";
import { modeWord } from "./words.js";
import { LookPicker } from "./you/LookPicker.js";

type Seats = Exclude<Authority, "PRESIDENT">[];
const STEPS = ["How to start", "Your team", "Your coach", "Your job", "Confirm"] as const;

const MODES: { mode: FranchiseMode; blurb: string; recommended?: boolean }[] = [
  { mode: "TRAINING", recommended: true, blurb: "Join the staff as the new assistant to a head coach in his last season. He hands you one job at a time; when he retires, the team is yours." },
  { mode: "TRAINING_OPEN", blurb: "The same story, but you can take on any job early." },
  { mode: "HEAD_COACH", blurb: "Every job is yours from day one." },
];

export function NewFranchiseFlow({ send, pictures, onCancel, onTeam, onStarted }: {
  send: (c: HostCommand) => Promise<HostReply>;
  /** The places have their pictures, you among them. */
  pictures: boolean;
  onCancel: () => void;
  /** Which team is picked, so that the room behind can wear its color. */
  onTeam: (team: ListedTeam | undefined) => void;
  onStarted: (hub: HubView) => void;
}) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<FranchiseMode>("TRAINING");
  const [seed, setSeed] = useState(() => `league-${Date.now().toString(36)}`);
  const [teams, setTeams] = useState<ListedTeam[]>([]);
  const [team, setTeam] = useState<TeamId | null>(null);
  const [coachName, setCoachName] = useState("");
  const [look, setLook] = useState<Look>(() => lookOf(undefined));
  const [seats, setSeats] = useState<Seats>(["COACH", "GM"]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void send({ kind: "LIST_TEAMS", seed }).then((r) => {
      if (!live || r.kind !== "TEAMS") return;
      setTeams(r.teams);
      setTeam((t) => (t !== null && r.teams.some((x) => x.team === t) ? t : null));
    });
    return () => { live = false; };
  }, [seed]);

  const chosen = teams.find((t) => t.team === team);
  useEffect(() => { onTeam(chosen); return () => onTeam(undefined); }, [chosen, onTeam]);
  const canNext = step === 1 ? chosen !== undefined : step === 2 ? coachName.trim() !== "" : true;
  const training = mode !== "HEAD_COACH";

  async function start() {
    if (team === null) return;
    setBusy(true);
    const r = await send({ kind: "NEW_FRANCHISE", franchise: { seed, mode, team, coachName: coachName.trim(), seats, ...(pictures ? { look } : {}) } });
    setBusy(false);
    if (r.kind === "OK") onStarted(r.hub);
  }

  return (
    <main className="page new-franchise">
      <ol className="steps" aria-label="Steps">
        {STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={i < step ? "done" : ""}>{s}</li>)}
      </ol>

      {step === 0 && (
        <section>
          <h1>How do you want to start?</h1>
          <div className="cards">
            {MODES.map((m) => (
              <button key={m.mode} className={`card ${mode === m.mode ? "picked" : ""}`} aria-pressed={mode === m.mode} onClick={() => setMode(m.mode)}>
                <strong>{modeWord(m.mode)}</strong>
                {m.recommended && <span className="stamp staff">Recommended the first time</span>}
                <span>{m.blurb}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section>
          <h1>Pick your team</h1>
          <p className="meta">A brand-new league: nobody has a record yet.</p>
          {groupTeams(teams).map((c) => (
            <div key={c.conference} className="conference">
              <h2>{c.conference}</h2>
              <div className="divisions">
                {c.divisions.map((d) => (
                  <div key={d.division} className="division">
                    <h3>{d.division}</h3>
                    {d.teams.map((t) => (
                      <button key={t.team} className={`team-pick ${team === t.team ? "picked" : ""}`} aria-pressed={team === t.team} onClick={() => setTeam(t.team)}>
                        <TeamMark team={t} size={48} />
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <details className="pad">
            <summary>Advanced: league seed</summary>
            <p className="meta">The same seed always makes the same league. Share it to give a friend your world.</p>
            <input value={seed} onChange={(e) => setSeed(e.target.value)} aria-label="League seed" />
          </details>
        </section>
      )}

      {step === 2 && (
        <section>
          <h1>Your coach</h1>
          <label className="choice">
            Name
            <input autoFocus value={coachName} onChange={(e) => setCoachName(e.target.value)} placeholder="Your coach's name" />
          </label>
          {pictures && <LookPicker value={look} onChange={setLook} color={chosen?.colors?.primary} second={chosen?.colors?.secondary} />}
          <p className="meta">Age, background and a starting personality come in a later build.</p>
        </section>
      )}

      {step === 3 && (
        <section>
          <h1>{training ? "What job do you want when the old coach retires?" : "Your job"}</h1>
          <div className="cards">
            <button className={`card ${seats.length === 2 ? "picked" : ""}`} aria-pressed={seats.length === 2} onClick={() => setSeats(["COACH", "GM"])}>
              <strong>Head coach and general manager</strong>
              <span>You run the team on the field and build the roster: contracts, trades, the draft. Most players pick this.</span>
            </button>
            <button className={`card ${seats.length === 1 ? "picked" : ""}`} aria-pressed={seats.length === 1} onClick={() => setSeats(["COACH"])}>
              <strong>Head coach only</strong>
              <span>You run the team on the field. A general manager builds the roster and asks your opinion.</span>
            </button>
          </div>
        </section>
      )}

      {step === 4 && (
        <section>
          <h1>Ready?</h1>
          <dl className="summary pad">
            <dt>Start</dt><dd>{modeWord(mode)}</dd>
            <dt>Team</dt><dd>{chosen && <span className="team"><TeamMark team={chosen} size={40} />{chosen.name}</span>}</dd>
            <dt>Coach</dt><dd>{coachName.trim()}</dd>
            <dt>Job</dt><dd>{seats.length === 2 ? "Head coach and general manager" : "Head coach"}</dd>
          </dl>
        </section>
      )}

      <div className="flow-buttons">
        <button className="quiet" onClick={step === 0 ? onCancel : () => setStep(step - 1)}>{step === 0 ? "Cancel" : "Back"}</button>
        {step < STEPS.length - 1
          ? <button className="primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>
          : <button className="primary" disabled={busy} onClick={() => void start()}>{busy ? "Building the league…" : "Start the franchise"}</button>}
      </div>
    </main>
  );
}
