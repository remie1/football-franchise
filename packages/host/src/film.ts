/**
 * ADR-108 H9: a game as the screens are told it, read off its event stream (Iron Rule 3). The stream carries every
 * die, target and rating id; what leaves here is only what contracts' `GamePlay` lists, in football's words. Where the
 * stream has no event for a fact (a sack, a tackle, an interception), it is read as the box score reads it
 * (the engine's `stats/statline.ts`), so film and box score tell the same game.
 *
 * `playsOf` also serves a call prompt's `played` (H9b): give it the game's events so far.
 */
import type {
  BlockWord,
  CoverageAssignment,
  DefensiveTag,
  GameDrive,
  GameMan,
  GamePlay,
  GameScore,
  GameView,
  LeagueGame,
  MatchEvent,
  PlayBeat,
  PlayerGameLine,
  PlayerId,
  PlayJob,
  PlayStartSnap,
  ProtectionAssignment,
  RouteAssignment,
  RunBlockAssignment,
  RunGap,
  RunSide,
  RushAssignment,
  RushThreatState,
  SpaceBlockAssignment,
  StuntCall,
  TeamId,
  ThreatOrigin,
  WindowWord,
} from "@ff/contracts";

type Of<T extends MatchEvent["type"]> = Extract<MatchEvent, { type: T }>;
type Check = Of<"CHECK">["payload"];
type Stream = readonly { readonly event: MatchEvent }[];

/** What is read of `PLAY_START`: the engine's own shape (ADR-013), `unknown` in contracts but for its snap picture. */
interface PlayCalled extends PlayStartSnap {
  readonly offense: { readonly team: TeamId; readonly call: string; readonly formation: string };
  readonly defense: {
    readonly call: string;
    readonly front: string;
    readonly personnel: string;
    readonly tags: readonly DefensiveTag[];
    readonly assignments: readonly CoverageAssignment[];
    readonly rush: readonly RushAssignment[];
    readonly stunts?: readonly StuntCall[];
  };
  readonly situation: { readonly down: number; readonly distance: number; readonly ballOn: number; readonly clockSeconds: number };
  /** ADR-089 step 6: under rules that say so, a scramble run down at or behind the line is a sack. */
  readonly scoring?: { readonly failedScramble?: string };
}
interface PassCalled extends PlayCalled {
  readonly kind: "PASS_PLAY_V1";
  readonly offense: PlayCalled["offense"] & {
    readonly quarterback: PlayerId;
    readonly routes: readonly RouteAssignment[];
    readonly readOrder: readonly PlayerId[];
    readonly protection: readonly ProtectionAssignment[];
    readonly availableBlockers: readonly PlayerId[];
  };
}
interface RunCalled extends PlayCalled {
  readonly kind: "RUN_PLAY_V1";
  readonly offense: PlayCalled["offense"] & {
    readonly carrier: PlayerId;
    readonly designedGap: string;
    readonly blocking: readonly RunBlockAssignment[];
    readonly perimeter: readonly SpaceBlockAssignment[];
  };
}
type Called = PassCalled | RunCalled;

function calledOf(payload: unknown): Called {
  const kind = (payload as { kind?: unknown }).kind;
  if (kind !== "PASS_PLAY_V1" && kind !== "RUN_PLAY_V1") throw new Error(`a play of a kind this film does not know: ${String(kind)}`);
  return payload as Called;
}

/** "RIGHT-C", as the stream names a hole. */
function holeOf(gap: string): { side: RunSide; gap: RunGap } {
  const [side, letter] = gap.split("-");
  return { side: side as RunSide, gap: letter as RunGap };
}

// --- the words -----------------------------------------------------------------------------------

/** match-engine.md §8.4: 70 and up wide open, 50 open, 30 a tight window, 15 covered, less no window. */
export function windowWord(openness: number): WindowWord {
  return openness >= 70 ? "WIDE_OPEN" : openness >= 50 ? "OPEN" : openness >= 30 ? "TIGHT_WINDOW" : openness >= 15 ? "COVERED" : "NO_WINDOW";
}

const LINE_BLOCKS: Readonly<Record<string, BlockWord>> = {
  DRIVEN_BACK: "DRIVEN_BACK", SEALED: "SEALED", STALEMATE: "STANDOFF", PENETRATION: "SHED", TFL_OPPORTUNITY: "IN_THE_BACKFIELD",
};
const SPACE_BLOCKS: Readonly<Record<string, BlockWord>> = { PANCAKED: "PANCAKED", SEALED: "SEALED", SHED: "SHED" };
/** A blitzer picked up; one who is not is a `RUSHER`. */
const PICKUPS: Readonly<Record<string, BlockWord>> = { PICKED_UP_CLEAN: "SEALED", PICKED_UP: "STANDOFF" };
const AIMS: Readonly<Record<string, Extract<PlayBeat, { kind: "THROW" }>["aim"]>> = {
  PERFECT: "ON_THE_MONEY", EXCELLENT: "ON_THE_MONEY", GOOD: "ON_THE_MONEY", ADEQUATE: "CATCHABLE", POOR: "CATCHABLE", BAD: "CATCHABLE", MISS: "OFF",
};
type RusherBeat = Extract<PlayBeat, { kind: "RUSHER" }>;
const LOOSE: Readonly<Record<ThreatOrigin, RusherBeat["how"]>> = {
  WON_REP: "BEAT_HIS_MAN", PICKUP_LOST: "BEAT_THE_PICKUP", STUNT_LOOPER: "LOOPED_AROUND", UNBLOCKED: "UNBLOCKED",
};
const COMING: Readonly<Record<RushThreatState, RusherBeat["now"]>> = {
  TRAVELLING: "FREE", DELAYED: "SLOWED", RESET: "SHAKEN_OFF", ARRIVED: "THERE",
};
/** The bands of a tackle he gets out of; every other one brings him down. */
const MISSED: ReadonlySet<string> = new Set(["DEFENDER_MISSED", "BROKEN_TACKLE", "EVADED", "FELL_FORWARD"]);
/** A corner who holds a receiver up at the line. */
const FREE_RELEASE: ReadonlySet<string> = new Set(["CLEAN_RELEASE_CB_BEAT", "CLEAN_RELEASE"]);

/** The word for a band; a band nobody has put into words yet stops the film, so a test finds it. */
function wordFor<T>(words: Readonly<Record<string, T>>, band: string | undefined, what: string): T {
  const word = band === undefined ? undefined : words[band];
  if (word === undefined) throw new Error(`the film has no word for ${what} ${String(band)}`);
  return word;
}

// --- what everybody was sent to do ----------------------------------------------------------------

function jobsOf(called: Called): PlayJob[] {
  const jobs: PlayJob[] = [];
  const { rush, assignments, stunts } = called.defense;
  if (called.kind === "PASS_PLAY_V1") {
    const { quarterback, routes, protection, availableBlockers } = called.offense;
    jobs.push({ player: quarterback, kind: "QUARTERBACK" });
    for (const r of routes) {
      jobs.push({ player: r.receiver, kind: "ROUTE", route: r.routeName, yards: r.airYards, ...(r.breakZone === undefined ? {} : { to: r.breakZone }) });
    }
    const coming = new Set(rush.map((r) => r.rusher));
    for (const p of protection) jobs.push({ player: p.blocker, kind: "PROTECT", ...(coming.has(p.rusher) ? { man: p.rusher } : {}) });
    const paired = new Set(protection.map((p) => p.blocker));
    for (const player of availableBlockers) if (!paired.has(player)) jobs.push({ player, kind: "PROTECT" });
  } else {
    const { carrier, designedGap, blocking, perimeter } = called.offense;
    const under = called.snap?.offense[0]?.player;   // the picture's first man is the quarterback (ADR-090 S1)
    if (under !== undefined) jobs.push({ player: under, kind: "QUARTERBACK" });
    jobs.push({ player: carrier, kind: "CARRY", ...holeOf(designedGap) });
    for (const b of blocking) {
      const block = { kind: "BLOCK", man: b.defender, side: b.side, gap: b.gap } as const;
      jobs.push({ player: b.blocker, ...block, pulls: b.pulling === true, ...(b.doubleTeamWith === undefined ? {} : { with: b.doubleTeamWith }) });
      if (b.doubleTeamWith !== undefined) jobs.push({ player: b.doubleTeamWith, ...block, pulls: false, with: b.blocker });
    }
    for (const b of perimeter) jobs.push({ player: b.blocker, kind: "LEAD_BLOCK", man: b.defender, how: b.blockType });
  }
  for (const r of rush) {
    const behind = stunts?.find((s) => s.looper === r.rusher)?.penetrator;
    jobs.push({
      player: r.rusher, kind: "RUSH", from: r.alignment ?? "INTERIOR",
      ...(r.side === undefined ? {} : { side: r.side }), ...(r.gap === undefined ? {} : { gap: r.gap }), ...(behind === undefined ? {} : { behind }),
    });
  }
  for (const a of assignments) {
    const fit = a.runFit === undefined ? {} : { fit: a.runFit };
    jobs.push(a.kind === "MAN"
      ? { player: a.defender, kind: "MAN", man: a.covers, technique: a.technique, ...fit }
      : { player: a.defender, kind: "ZONE", zone: a.zone, lanes: a.laneSpan ?? 0, depths: a.depthSpan ?? 0, ...fit });
  }
  return jobs;
}

// --- what happened ---------------------------------------------------------------------------------

/** The scrimmage play's events between its `PLAY_START` and its `PLAY_RESULT`, told in order. `gained`: its yards on the field. */
function beatsOf(called: Called, events: readonly MatchEvent[], result: Of<"PLAY_RESULT">["payload"], gained: number, yours: boolean): PlayBeat[] {
  const beats: PlayBeat[] = [];
  const checks = new Map<string, Check>();
  for (const e of events) if (e.type === "CHECK") checks.set(e.payload.roll.rngLabel, e.payload);
  const of = <T extends MatchEvent["type"]>(type: T): Of<T>[] => events.filter((e): e is Of<T> => e.type === type);
  const run = of("RUN_RESOLUTION")[0]?.payload;
  /** The quarterback who breaks out and is run down behind the line: a sack in the box score, no carry. */
  const runDown = called.scoring?.failedScramble === "SACK" && run?.carryType === "SCRAMBLE" && run.yards <= 0;
  const lastTick = events.reduce((last, e, i) => (e.type === "TICK" ? i : last), -1);
  const airYards = (id: PlayerId): number => (called.kind === "PASS_PLAY_V1" ? called.offense.routes.find((r) => r.receiver === id)?.airYards : undefined) ?? 0;

  // Where the runner is, yards past the line. The stream gives his way in zones; how a runner's zones add up to the
  // play's yards is `advanceCarrier`'s (the engine's `resolve/ballCarrier.ts`), a catch cut short by a bad ball included.
  const zones = [...of("RUSH_ZONE"), ...of("YAC_ZONE")].reduce((sum, z) => sum + z.payload.yardsInZone, 0);
  const scored = result.score !== undefined;
  let place = 0;
  let share = 1;
  const runsFrom = (start: number): void => {
    place = start;
    if (!scored && zones > 0) share = Math.min(1, Math.max(0, (gained - start) / zones));
  };
  /** Never past the spot where the play ends. */
  const here = (): number => Math.min(Math.round(place), Math.max(0, gained));

  /** From here on nothing has a time of its own. */
  let timed = true;
  const say = (beat: PlayBeat, tick: number | undefined): void => {
    beats.push(timed && tick !== undefined ? { at: tick, ...beat } : beat);
  };

  let looking: PlayerId | undefined;
  let pocket = "CLEAN";
  let carried = false;
  let loose = false;
  let broken: PlayerId | undefined;
  let there: PlayerId | undefined;
  let sacker: PlayerId | undefined;
  let ended = false;
  const windows = new Map<PlayerId, WindowWord>();
  const beaten = new Map<PlayerId, PlayerId>();

  const caught = (by: PlayerId, contested: boolean): void => {
    runsFrom(airYards(by));
    say({ kind: "CATCH", by, yards: airYards(by), contested }, undefined);
    carried = true;
  };

  const toGo = 100 - called.situation.ballOn;
  for (const [i, e] of events.entries()) {
    if (carried && place >= toGo) break;   // he is in: a man who gets to him there changes nothing
    const tick = "tick" in e ? e.tick : undefined;
    switch (e.type) {
      case "ROUTE_STATUS": {
        const { receiver, phase, openness } = e.payload;
        if (phase === "DEVELOPING" || phase === "JAMMED") break;   // not into his break yet: the stream says 0 for everybody
        const window = windowWord(openness);
        if (windows.get(receiver) === window) break;
        windows.set(receiver, window);
        say({ kind: "WINDOW", receiver, window }, tick);
        break;
      }
      case "QB_READ":
        if (!yours || e.payload.target === looking) break;
        looking = e.payload.target;
        say({ kind: "LOOK", receiver: looking }, tick);
        break;
      case "POCKET_STATUS":
        if (e.payload.status === pocket) break;
        pocket = e.payload.status;
        say({ kind: "POCKET", now: e.payload.status }, tick);
        break;
      case "RUSH_THREAT": {
        const { rusher, origin, state, etaTick } = e.payload;
        if (state === "ARRIVED") there = rusher;
        const past = origin === "WON_REP" || origin === "PICKUP_LOST" ? beaten.get(rusher) : undefined;
        say({ kind: "RUSHER", rusher, ...(past === undefined ? {} : { past }), how: LOOSE[origin], now: COMING[state], due: etaTick }, tick);
        break;
      }
      case "QB_DECISION": {
        const { choice, direction } = e.payload;
        const side = direction === undefined ? {} : { side: direction };
        if (choice === "STEP_UP") say({ kind: "PASSER", does: "STEPS_UP" }, tick);
        else if (choice === "SLIDE_POCKET") say({ kind: "PASSER", does: "SLIDES", ...side }, tick);
        else if (choice === "SIDESTEP") say({ kind: "PASSER", does: "SIDESTEPS" }, tick);
        else if (choice === "GIVE_GROUND") say({ kind: "PASSER", does: "GIVES_GROUND" }, tick);
        else if (choice === "SCRAMBLE") {
          if (loose) say({ kind: "PASSER", does: "BREAKS_OUT", ...side }, tick);
          loose = false;
          // The last one is the run itself; an earlier one is only his way out of the pocket.
          if (run === undefined || i < lastTick) break;
          if (!runDown) say({ kind: "CARRY", by: run.carrier }, tick);
          timed = false;
          carried = true;
          runsFrom(gained - zones);
        }
        break;
      }
      case "QB_HIT": {
        const { rusher, phase } = e.payload;
        if (phase === "SACK") sacker = rusher;
        else if (phase !== "ARRIVAL") say({ kind: "HIT", by: rusher, when: phase === "THROWING" ? "THROWING" : "SHAKEN_OFF" }, tick);
        break;
      }
      case "THROW": {
        const { target, throwType, rollRef, releaseSeconds } = e.payload;
        const aim = wordFor(AIMS, rollRef === undefined ? undefined : checks.get(rollRef)?.band, "a throw placed");
        say({ kind: "THROW", to: target, touch: throwType, aim }, releaseSeconds ?? tick);
        timed = false;
        // The stream ends on an uncatchable ball: nobody's hands, no roll.
        if (aim === "OFF") say({ kind: "OUT_OF_REACH" }, undefined);
        break;
      }
      case "THROWAWAY":
        say({ kind: "THROWN_AWAY", why: e.payload.cause }, tick);
        timed = false;
        break;
      case "CATCH_RESOLUTION":
        if (e.payload.caught) caught(e.payload.receiver, e.payload.catchType === "CONTESTED");
        break;
      case "TIPPED_BALL": {
        const { deflector, recoveredBy } = e.payload;
        if (deflector !== broken) say({ kind: "TIPPED", by: deflector }, undefined);
        if (recoveredBy === undefined) break;
        if (result.turnover) say({ kind: "PICKED_OFF", by: recoveredBy }, undefined);
        else caught(recoveredBy, false);
        break;
      }
      case "RUSH_ZONE":
      case "YAC_ZONE":
        place += e.payload.yardsInZone * share;
        break;
      case "CHECK": {
        const { checkKind, band, margin, actors: [one, other] } = e.payload;
        if (one === undefined) break;
        if (checkKind === "scramble") {
          loose = band === "CLEAN_ESCAPE" || band === "ESCAPED";   // which way he goes comes with his decision
          if (!loose) say({ kind: "PASSER", does: "HEMMED_IN" }, tick);
        } else if (checkKind === "catch") {
          if (band?.startsWith("DROPPED") === true) {
            say({ kind: "DROP", by: one }, undefined);
            broken = one;   // the ball in the air is off his hands: no tip of its own
          } else if (band === "NOT_CLOSE") say({ kind: "OUT_OF_REACH" }, undefined);
        }
        if (other !== undefined) contest(checkKind, one, other, band, margin, tick);
        break;
      }
      default:
        break;
    }
    // A back has the ball as soon as the line has done its work: before the first man reaches him, or his first yard.
    if (run !== undefined && called.kind === "RUN_PLAY_V1" && !carried && e.type === "TICK" && tick !== undefined && tick >= HANDOFF_AT) takesIt(tick);
  }

  /** A roll between two men, as the stands saw it. */
  function contest(kind: Check["checkKind"], one: PlayerId, other: PlayerId, band: string | undefined, margin: number, tick: number | undefined): void {
    switch (kind) {
      case "pass_rush_rep":
      case "pass_rush_tick":
        beaten.set(one, other);
        return;
      case "blitz_pickup": {
        const went = PICKUPS[band ?? ""];
        if (went === undefined) beaten.set(other, one);
        else say({ kind: "BLOCK", by: one, on: other, went }, tick);
        return;
      }
      case "release_vs_press":
        if (!FREE_RELEASE.has(band ?? "")) say({ kind: "JAMMED", receiver: one, by: other }, tick);
        return;
      case "run_block":
        return say({ kind: "BLOCK", by: one, on: other, went: wordFor(LINE_BLOCKS, band, "a block at the line") }, tick);
      case "second_level_climb":
        return say({ kind: "BLOCK", by: one, on: other, went: margin >= 0 ? "SEALED" : "NOT_REACHED" }, tick);
      case "downfield_block":
        return say({ kind: "BLOCK", by: one, on: other, went: wordFor(SPACE_BLOCKS, band, "a block downfield") }, undefined);
      case "contested_catch":
        if (band === "INTERCEPTION") say({ kind: "PICKED_OFF", by: other }, undefined);
        else if (band === "PBU_TIP" || band === "CLEAN_PBU") {
          say({ kind: "BROKEN_UP", by: other }, undefined);
          broken = other;
        }
        return;
      case "pursuit_angle":
        if (margin < 0) say({ kind: "OUTRUN", by: one, yards: here() }, undefined);
        return;
      case "breakaway":
        if (band === "TOUCHDOWN_POTENTIAL") say({ kind: "BREAKAWAY", yards: here() }, undefined);
        return;
      case "tackle":
      case "yac_tackle":
      case "break_tackle":
        if (!carried) takesIt(tick);
        if (MISSED.has(band ?? "")) return say({ kind: "MISSED_TACKLE", by: other, yards: here() }, undefined);
        ended = true;
        return say(runDown ? { kind: "SACK", by: other, yards: gained } : { kind: "TACKLE", by: other, hit: here(), yards: gained }, undefined);
      default:
        return;
    }
  }

  function takesIt(tick: number | undefined): void {
    if (run === undefined) return;
    say({ kind: "CARRY", by: run.carrier, ...(run.gap === undefined ? {} : holeOf(run.gap)) }, tick);
    timed = false;
    carried = true;
    // A loss is made behind the line, before any zone; what he falls forward for is in his first zone's start.
    runsFrom(zones > 0 && !scored ? gained - zones : run.yardsBeforeContact);
  }

  if (result.score !== undefined || result.turnover) return beats;
  if (carried) {
    // Past everybody, and stopped by nobody the league names.
    if (!ended) say(runDown ? { kind: "SACK", yards: gained } : { kind: "TACKLE", hit: gained, yards: gained }, undefined);
  } else if (of("THROW").length === 0 && of("THROWAWAY").length === 0) {
    const by = sacker ?? there;
    say({ kind: "SACK", ...(by === undefined ? {} : { by }), yards: gained }, of("TICK").at(-1)?.tick);
  }
  return beats;
}

/** The tick a designed run's back has the ball and looks for his hole (match-engine.md §14.2). */
const HANDOFF_AT = 1.5;

// --- a game ------------------------------------------------------------------------------------------

type End = GamePlay["end"];

/** Every play of a game, kicks included, from its events in order: a whole game's, or a game's so far. */
export function playsOf(stream: Stream, yours?: TeamId): GamePlay[] {
  const plays: GamePlay[] = [];
  let period = 1;
  let clock = 0;
  let drive: number | undefined;
  let score: GameScore = { away: 0, home: 0 };
  /** The ball between plays, and the down a kick is made on. */
  let spot = 0;
  let next: { down: number; distance: number } = { down: 1, distance: 10 };
  /** The kick last made: when it is over is known only from what comes after it. */
  let kicked: End | undefined;
  let scrimmage = 0;
  let play: { called: Called; events: MatchEvent[] } | undefined;

  const clockIs = (seconds: number): void => {
    clock = seconds;
    if (kicked !== undefined) kicked.clockSeconds = seconds;
    kicked = undefined;
  };
  const kick = (kind: GamePlay["kind"], ball: TeamId, yardsToGo: number, beats: PlayBeat[], by: End["by"], after: number | undefined): void => {
    const end: End = { by, ...(after === undefined ? {} : { yardsToGo: after }), clockSeconds: clock, score };
    plays.push({
      kind, ...(kind === "KICKOFF" || kind === "EXTRA_POINT" || drive === undefined ? {} : { drive }),
      start: { period, clockSeconds: clock, ball, yardsToGo, ...(kind === "PUNT" || kind === "FIELD_GOAL" ? next : {}), score },
      jobs: [], beats, end,
    });
    kicked = end;
  };

  for (const { event } of stream) {
    if (play !== undefined && event.type !== "PLAY_RESULT") {
      play.events.push(event);
      continue;
    }
    switch (event.type) {
      case "PERIOD_START":
        period = event.payload.period;
        clock = event.payload.clockSeconds;
        break;
      case "PERIOD_END":
        clockIs(0);
        break;
      case "DRIVE_START":
        drive = event.payload.driveNumber;
        spot = 100 - event.payload.startYardLine;
        next = { down: 1, distance: 10 };
        clockIs(event.payload.clockSeconds);
        break;
      case "DRIVE_END":
        drive = undefined;
        break;
      case "PLAY_START": {
        const called = calledOf(event.payload);
        clockIs(called.situation.clockSeconds);
        play = { called, events: [] };
        break;
      }
      case "PLAY_RESULT": {
        if (play === undefined) break;
        const { called, events } = play;
        play = undefined;
        plays.push(scrimmagePlay(called, events, event.payload));
        break;
      }
      case "KICKOFF": {
        const { kicker, team, fromYardLine, touchback, returner, returnYards, resultYardLine } = event.payload;
        const caught = resultYardLine - returnYards;
        const beats: PlayBeat[] = [{ kind: "KICK", by: kicker, ...(touchback ? {} : { yards: 100 - fromYardLine - caught }) }];
        if (returner !== undefined) beats.push({ kind: "RETURN", by: returner, yards: returnYards });
        kick("KICKOFF", team, 100 - fromYardLine, beats, touchback ? "TOUCHBACK" : "TACKLE", resultYardLine);
        break;
      }
      case "PUNT": {
        const { punter, team, fromYardLine, grossYards, touchback, downed, returner, returnYards, resultYardLine } = event.payload;
        const beats: PlayBeat[] = [{ kind: "KICK", by: punter, yards: grossYards }];
        if (returner !== undefined) beats.push({ kind: "RETURN", by: returner, yards: returnYards });
        kick("PUNT", team, 100 - fromYardLine, beats, touchback ? "TOUCHBACK" : downed ? "DOWNED" : "TACKLE", resultYardLine);
        break;
      }
      case "PLACEKICK": {
        const { kind, kicker, team, distanceYards, made } = event.payload;
        kick(kind, team, kind === "FIELD_GOAL" ? spot : distanceYards - TRY_BACK, [{ kind: "KICK", by: kicker, yards: distanceYards }], made ? "GOOD" : "NO_GOOD", undefined);
        break;
      }
      case "POSSESSION_CHANGE": {
        const last = plays.at(-1);
        const { cause, ballOn } = event.payload;
        if (last === undefined) break;
        if (cause === "DOWNS" || cause === "INTERCEPTION") last.end.lost = cause;
        // The new side's own yard line is the distance to the goal line the old side was driving at.
        if (cause === "INTERCEPTION" || cause === "MISSED_FIELD_GOAL") last.end.yardsToGo = ballOn;
        break;
      }
      case "SCORE": {
        const last = plays.at(-1);
        const { team, kind: how, points, home, away } = event.payload;
        score = { away, home };
        if (last === undefined) break;
        last.end.points = { team, how, points };
        last.end.score = score;
        if (how === "TOUCHDOWN" || how === "SAFETY") last.end.by = how;
        delete last.end.yardsToGo;
        break;
      }
      default:
        break;
    }
  }
  return plays;

  function scrimmagePlay(called: Called, events: readonly MatchEvent[], result: Of<"PLAY_RESULT">["payload"]): GamePlay {
    const { offense, defense, situation } = called;
    const start = { period, clockSeconds: situation.clockSeconds, ball: offense.team, yardsToGo: 100 - situation.ballOn, down: situation.down, distance: situation.distance, score };
    const mine = offense.team === yours;
    // A play gains or loses no more than the field has left, as the drive counts it (a catch deep in the end zone, a safety).
    const yards = Math.max(-situation.ballOn, Math.min(start.yardsToGo, result.yards));
    const beats = beatsOf(called, events, result, yards, mine);
    const last = beats.at(-1)?.kind;
    const by: End["by"] = result.turnover ? "INTERCEPTION" : last === "SACK" ? "SACK" : last === "TACKLE" ? "TACKLE" : result.score !== undefined ? "TOUCHDOWN" : "INCOMPLETE";
    clock = Math.max(0, situation.clockSeconds - result.clockRunoff);
    spot = start.yardsToGo - yards;
    next = yards >= situation.distance ? { down: 1, distance: 10 } : { down: situation.down + 1, distance: situation.distance - yards };
    scrimmage += 1;
    return {
      kind: called.kind === "PASS_PLAY_V1" ? "PASS" : "RUN",
      play: scrimmage,
      ...(drive === undefined ? {} : { drive }),
      start,
      calls: {
        offense: { call: offense.call, formation: offense.formation },
        defense: { call: defense.call, front: defense.front, personnel: defense.personnel, tags: defense.tags.map((t) => t.name) },
      },
      ...(called.snap === undefined ? {} : { snap: called.snap }),
      jobs: jobsOf(called),
      ...(mine && called.kind === "PASS_PLAY_V1" ? { reads: [...called.offense.readOrder] } : {}),
      beats,
      end: { by, yards, ...(result.score === undefined ? { yardsToGo: spot } : {}), clockSeconds: clock, score },
    };
  }
}

/** An extra point is snapped at the 15 and counts as a 33-yard kick. */
const TRY_BACK = 18;

/** Every drive that is over. */
export function drivesOf(stream: Stream): GameDrive[] {
  const drives: GameDrive[] = [];
  let start: Of<"DRIVE_START">["payload"] | undefined;
  for (const { event } of stream) {
    if (event.type === "DRIVE_START") start = event.payload;
    else if (event.type === "DRIVE_END" && start !== undefined) {
      const { result, plays, yards, elapsedSeconds, points } = event.payload;
      drives.push({
        drive: start.driveNumber, team: start.offense,
        start: { period: start.period, clockSeconds: start.clockSeconds, yardsToGo: 100 - start.startYardLine, after: start.cause },
        result, plays, yards, seconds: elapsedSeconds, points,
      });
      start = undefined;
    }
  }
  return drives;
}

/** The points of each period, off the plays. */
export function periodsOf(plays: readonly GamePlay[]): (GameScore & { period: number })[] {
  const periods: (GameScore & { period: number })[] = [];
  let before: GameScore = { away: 0, home: 0 };
  for (const p of plays) {
    let row = periods.at(-1);
    if (row?.period !== p.start.period) periods.push(row = { period: p.start.period, away: 0, home: 0 });
    row.away += p.end.score.away - before.away;
    row.home += p.end.score.home - before.home;
    before = p.end.score;
  }
  return periods;
}

const saysSomething = (l: PlayerGameLine): boolean =>
  [l.passing, l.rushing, l.receiving, l.defense, l.kicking, l.returns].some((part) => Object.values(part).some((n) => n !== 0));

/** A played game, as the screens are told it. */
export function gameView(played: { game: LeagueGame; men: GameMan[]; events: Stream; lines: readonly PlayerGameLine[]; yours?: TeamId }): GameView {
  const { game, men, events, lines, yours } = played;
  const plays = playsOf(events, yours);
  return {
    game, ...(yours === undefined ? {} : { yours }), men, plays, drives: drivesOf(events), periods: periodsOf(plays), lines: lines.filter(saysSomething),
  };
}
