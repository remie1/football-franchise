/**
 * ADR-089 step 7: THE STREAM'S STEP-7 FACTS, READ ONCE, RUSHER BY RUSHER, FOR EVERY READER (step-7
 * plan §3.2 K2, the first half; AM-4's looks, AM-20's alarm, sidestep, slide and contact choice).
 *
 * Step 7's first half (`pocket.sight`) puts on the stream what no earlier stamp carries: his looks
 * (`pocket_sense` CHECKs, P13, on `sight/t<tick>/<rusherId>:sense` or `:return`, banded EARLY, LATE or
 * MISSED), the alarm's picks (`pocket_movement` on `movement/t<tick>/<rusherId>:alarm`), SIDESTEP (a
 * `QB_DECISION` SIDESTEP, P15, then one `arrival_contest` on `rush/t<tick>/<rusherId>:dodge`, won
 * QB_DODGES with his threat published DELAYED naming the `:dodge` CHECK, lost RUSHER_CONNECTS with his
 * contest after it), SLIDE_POCKET (a `QB_DECISION` with its side, P14), and the contact choice (a
 * `pocket_movement` on `movement/t<tick>/<rusherId>:contact`, then HOLD for FIGHT and his contest,
 * THROWAWAY with a `QB_HIT` ARRIVAL and the POCKET_DURESS throwaway naming the pick, or SIDESTEP). A
 * caught escape's contest (step 6, 2.8) is drawn on the catcher's own `:contest` or `:contest2` fork,
 * as a contact's is, so it is read by its place: the first contest after an escape roll on its tick
 * whose band the arm's table reads as a catch (as `s6Stream.ts` reads it). This
 * module reads them from one play's events in stream order, so every step-7 reader asks the same
 * questions the same way (the engine's shapes: `engine/src/sim/sight.ts`, `sim/passPlay.ts`'s
 * `sidestepAgainst` and `contactSite`). Until P13, P14 and P15 are in contracts no stream carries
 * them, so every step-7 record is read structurally and only constructed streams reach this module
 * before the lift (`pocketStep7Readers.test.ts`; the played readings wait in `pocketStep7Lifted.test.ts`).
 *
 * **Whether he had registered a man at a moment** (FOR CAL-2 (4)(b), rulings F and G) is one reader,
 * `registeredAt`, keyed on the arm's own registration kind (its tunables, K14; never the stamp, never
 * the stream), restated from the stream's `pocket_sense` CHECKs as `engine/src/sim/sight.ts`'s
 * `SightBook` says:
 *
 *  - **LOOKS** (2.1): a look EARLY or LATE registers him at the look; MISSED leaves him as he was. A
 *    `:return` look follows a move that brought him round behind (a step-up under an ARC man, a won
 *    dodge), which unregistered him first. A `:sense` look on a man the reader holds registered says
 *    he came round behind on a move that drew no `:return` (he had a look on that tick already, AM-4
 *    `rule.looks.return`): he is read unregistered from that move (the tick's STEP_UP decision or his
 *    DELAYED naming a `:dodge`), else from just before the look.
 *  - **ONE_ROLL** (2.9, revision 2): a roll EARLY registers him at the roll; LATE registers him at the
 *    roll when it comes within half a second (r10 at most 5, read from his threat as published on the
 *    roll's tick before it: a creation's, a DELAYED after a won dodge or a step-up), else right after
 *    the TICK of his first later tick on which his threat as last published before that TICK is within
 *    half a second (an arrived one included; the engine's `topOfTickLooks`, before the tick's ARRIVED
 *    publications and its status; none while he scrambles); MISSED leaves him unregistered unless a
 *    later roll of his registers him. Under ONE_ROLL a registration after a return sets his grade anew
 *    (late-1); under LOOKS his first registering band is kept.
 *  - **A bull rusher** (AM-4 `noLook.PUSH`): his push window registers him EARLY with no look and no
 *    CHECK, at or before his threat's creation, under both kinds (and under ONE_ROLL his `:sense` on a
 *    PUSH threat draws no roll). Read here: a man whose threat is first published PUSH with no
 *    `pocket_sense` CHECK of his before it is registered EARLY from that publication (no reader asks of
 *    a man before his threat is on the list).
 *  - **FIRST_LOOK** (J2) and a sight block with no registration (J3 to J7 alone, P-18c's tree): every
 *    man counts registered, with no die and no CHECK; the reader draws no grade there.
 *
 * Registration moments are event positions (`index`, a fractional one standing just before an
 * event), so a reader asks "had he registered him just before this event" with the event's own index:
 * a `QB_HIT`, a contest, a pick.
 *
 * No die is drawn and nothing here is graded. On a play whose `PLAY_START.rules` does not read step
 * 7's facts (`readsStep7Facts`: every `legacy` and s1 to s6 play) `readS7Play` returns `undefined`, so
 * a reader that asks it reads every earlier stream as before.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { readsStep7Facts, rulesOnPlayStart } from "./rules.js";
import { escapeBandOutcomeOf } from "./s6Stream.js";
import { playsOf } from "./throwClass.js";

/** P13's CHECK kind (the engine's `POCKET_SENSE_KIND`; not in contracts' `CheckKind` until the lift). */
export const POCKET_SENSE_KIND = "pocket_sense";
/** Restated from `engine/src/sim/sight.ts`'s `LATE_WITHIN_TENTHS`: EARLY is more than half a second left, in whole tenths. */
export const S7_LATE_WITHIN_TENTHS = 5;
/** P13's bands. NEVER is no band: it is a contact with no registration (`gradeAt`). */
export const SENSE_BANDS = ["EARLY", "LATE", "MISSED"] as const;
export type SenseBand = (typeof SENSE_BANDS)[number];
export type SenseLabel = "sense" | "return";
/** A registered man's grade, or NEVER where he was not registered at that moment (AM-4 `rule.grade.NEVER`). */
export type S7Grade = "EARLY" | "LATE" | "NEVER";

/** His remaining time in whole tenths (`engine/src/sim/sight.ts`'s `remainingTenths`, restated). */
export function remainingTenthsOf(etaTick: number, tick: number): number {
  return Math.round((etaTick - tick) * 10);
}

/**
 * The arm's registration kind, from its own tunables (K14): LOOKS (J1, J0), ONE_ROLL (J10), FIRST_LOOK
 * (J2), NONE (a sight block with no registration), or `undefined` with no sight block at all.
 */
export type RegistrationKind = "LOOKS" | "ONE_ROLL" | "FIRST_LOOK" | "NONE";
export function registrationKindOf(tunables: Tunables): RegistrationKind | undefined {
  const sight = tunables.pocket.sight;
  if (sight === undefined) return undefined;
  const kind = sight.registration?.kind;
  return kind === undefined ? "NONE" : kind;
}

/** Whether the arm's registration rolls a die (LOOKS or ONE_ROLL): only then can a man be unregistered (ruling G). */
export function registrationRolls(tunables: Tunables): boolean {
  const kind = registrationKindOf(tunables);
  return kind === "LOOKS" || kind === "ONE_ROLL";
}

// --- one play's step-7 facts ------------------------------------------------------------------------

/** One look (a `pocket_sense` CHECK). */
export interface S7Look {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly label: SenseLabel;
  readonly band: SenseBand;
  readonly margin: number;
  readonly target: number | undefined;
  readonly rngLabel: string;
  /** The die's face (`roll.raw`). */
  readonly face: number | undefined;
  /** The from term the look carried, read off its roll's named modifier (`from FRONT (look)`, `from BEHIND (one roll)`). */
  readonly from: "FRONT" | "SIDE" | "BEHIND" | undefined;
}

/** The from-class a look's or a roll's named modifier states (`from SIDE (look)`), or `undefined`. */
export function lookFromOf(roll: unknown): "FRONT" | "SIDE" | "BEHIND" | undefined {
  const mods = obj(roll)?.["modifiers"];
  if (!Array.isArray(mods)) return undefined;
  for (const m of mods as readonly unknown[]) {
    const hit = /^from (FRONT|SIDE|BEHIND) \(/.exec(str(obj(m)?.["source"]) ?? "");
    if (hit !== null) return hit[1] as "FRONT" | "SIDE" | "BEHIND";
  }
  return undefined;
}

/** A per-rusher pick (`:alarm` or `:contact`), with its response on its tick. */
export interface S7Pick {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly kind: "alarm" | "contact";
  readonly band: string | undefined;
  readonly rngLabel: string;
  /**
   * Its response (`pickResponseAt`): the first `QB_DECISION` after it on its tick (HOLD is FIGHT at a
   * contact), or ESCAPE when its escape roll (a `scramble` CHECK) comes first, as the engine writes an
   * escape (the roll, then QB_PURSUIT, a catch, or HOLD when contained); `undefined` if neither comes
   * before the next pick or the next TICK.
   */
  readonly choice: string | undefined;
}

/** A SIDESTEP's dodge (`arrival_contest` on `:dodge`). */
export interface S7Dodge {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly rngLabel: string;
  readonly band: string | undefined;
  readonly won: boolean;
  /** The pick that chose it: the last `pocket_movement` CHECK before it on its tick (`:alarm`, `:contact`, or must act's own). */
  readonly pickLabel: string | undefined;
  /** A won dodge's delay: the threat's etaTick before it and as published DELAYED naming the dodge. */
  readonly etaBefore: number | undefined;
  readonly etaAfter: number | undefined;
  /** A lost dodge's contest (his `:contest` or `:contest2` after it on its tick): its band. */
  readonly lostContestBand: string | undefined;
}

/** A contact contest (`arrival_contest` on `:contest` or `:contest2`). */
export interface S7Contest {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly rngLabel: string;
  readonly band: string | undefined;
  readonly second: boolean;
  /**
   * The caught escape's contest (step 6, 2.8): the first contest after an escape roll on its tick whose
   * band the arm's table reads as a catch. The engine draws it on the catcher's own `:contest` or
   * `:contest2` fork (`rush/t<tick>/<rusherId>:contest`), so only its place tells it from a contact.
   */
  readonly caughtEscape: boolean;
}

/** An escape roll (a `scramble` CHECK on `movement/t<tick>:scramble`), its band read by the arm's table. */
export interface S7Escape {
  readonly index: number;
  readonly tick: number;
  readonly rngLabel: string;
  readonly band: string | undefined;
  /** The band is a catch by the arm's own table (`escapeBandOutcomeOf`). */
  readonly caught: boolean;
}

/** A `QB_HIT`. */
export interface S7Hit {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly phase: string;
  readonly rollRef: string | undefined;
  readonly seen: boolean | undefined;
  readonly approach: string | undefined;
  readonly from: string | undefined;
}

/** One `RUSH_THREAT` publication. */
export interface S7Threat {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly state: string;
  readonly etaTick: number;
  readonly approach: string | undefined;
  readonly rollRef: string;
  /** `RUSH_THREAT.origin` (WON_REP, UNBLOCKED, PICKUP_LOST, STUNT_LOOPER). */
  readonly origin: string;
}

/** A `QB_DECISION`. */
export interface S7Decision {
  readonly index: number;
  readonly tick: number;
  readonly choice: string;
  readonly direction: string | undefined;
}

/** How a registration step came about. */
export type RegistrationCause = "LOOK" | "ROLL" | "PENDING_LATE" | "PUSH" | "MOVE";

/** One change of his registration: registered (with a grade) or not, from `index` on. */
export interface RegistrationStep {
  readonly index: number;
  readonly tick: number;
  readonly registered: boolean;
  readonly grade: "EARLY" | "LATE" | undefined;
  readonly cause: RegistrationCause;
  /** The look or roll behind it (its index), if any. */
  readonly look: number | undefined;
}

export interface S7Play {
  readonly playId: string;
  readonly rules: string;
  readonly quarterback: string;
  /** The arm's registration kind (K14). */
  readonly registration: RegistrationKind | undefined;
  readonly looks: readonly S7Look[];
  readonly picks: readonly S7Pick[];
  readonly dodges: readonly S7Dodge[];
  readonly contests: readonly S7Contest[];
  readonly hits: readonly S7Hit[];
  readonly threats: readonly S7Threat[];
  readonly decisions: readonly S7Decision[];
  /** Every escape roll, in stream order. */
  readonly escapes: readonly S7Escape[];
  /** Every `pocket_movement` CHECK: its index, tick, label and band (must act's own, the clean pick, the deadline pick, the per-rusher picks). */
  readonly movements: readonly { readonly index: number; readonly tick: number; readonly rngLabel: string; readonly band: string | undefined }[];
  readonly throwaway: { readonly index: number; readonly tick: number; readonly cause: string; readonly rollRef: string | undefined } | undefined;
  /** Each rusher's registration steps, in stream order (empty where every man counts registered). */
  readonly steps: ReadonlyMap<string, readonly RegistrationStep[]>;
  /** The tick of every event (`ticks[i]` is event `i`'s). */
  readonly ticks: readonly number[];
  readonly endTick: number;
}

type Rec = Readonly<Record<string, unknown>>;
const obj = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null ? (v as Rec) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : v === undefined || v === null ? undefined : String(v));
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);
const TOL = 1e-9;

/** The last path segment of a roll label (`.../t1.5/de1:alarm` gives `de1:alarm`). */
function lastSegment(rngLabel: string): string {
  const i = rngLabel.lastIndexOf("/");
  return i < 0 ? rngLabel : rngLabel.slice(i + 1);
}

/** The rusher a per-rusher label names (`<rusherId>:<suffix>`), or `undefined` when it does not end so. */
export function rusherOfLabel(rngLabel: string, suffix: string): string | undefined {
  const seg = lastSegment(rngLabel);
  const tail = `:${suffix}`;
  return seg.endsWith(tail) && seg.length > tail.length ? seg.slice(0, -tail.length) : undefined;
}

/** A step-7 per-rusher pick: the alarm's (`:alarm`) or the contact choice's (`:contact`). */
export type PerRusherPick = "alarm" | "contact";

/**
 * Which per-rusher pick a `pocket_movement` roll label names (`movement/t<tick>/<rusherId>:alarm` or
 * `:contact`), or `undefined` for every other label: must act's own, the clean pick, the deadline
 * pick, and every label of steps 1 to 6.
 */
export function perRusherPickOf(rngLabel: string): PerRusherPick | undefined {
  if (rusherOfLabel(rngLabel, "alarm") !== undefined) return "alarm";
  if (rusherOfLabel(rngLabel, "contact") !== undefined) return "contact";
  return undefined;
}

/**
 * One play's step-7 facts, read with the arm's own tunables (K14), or `undefined` when its
 * `PLAY_START.rules` does not read step 7's facts. `events` is one play's slice, PLAY_START first.
 */
export function readS7Play(events: readonly MatchEventEnvelope[], tunables: Tunables): S7Play | undefined {
  const start = events.find((e) => e.event.type === "PLAY_START");
  const payload = obj(start === undefined ? undefined : (start.event as { readonly payload?: unknown }).payload);
  const rules = rulesOnPlayStart(payload)?.name;
  if (!readsStep7Facts(rules) || payload?.["kind"] !== "PASS_PLAY_V1") return undefined;
  const quarterback = str(obj(payload["offense"])?.["quarterback"]) ?? "";
  const playId = String((start?.event as { readonly playId?: unknown } | undefined)?.playId ?? "");
  const ticks: number[] = [];
  let tick = 0;
  for (const { event } of events) {
    if (event.type === "TICK") tick = event.payload.tick;
    ticks.push(tick);
  }
  const looks: S7Look[] = [];
  const picks: S7Pick[] = [];
  const dodges: S7Dodge[] = [];
  const contests: S7Contest[] = [];
  const hits: S7Hit[] = [];
  const threats: S7Threat[] = [];
  const decisions: S7Decision[] = [];
  const escapes: S7Escape[] = [];
  const movements: { index: number; tick: number; rngLabel: string; band: string | undefined }[] = [];
  let throwaway: S7Play["throwaway"];
  const sameTick = (i: number, j: number): boolean => Math.abs((ticks[i] ?? 0) - (ticks[j] ?? 0)) < TOL;
  events.forEach(({ event }, index) => {
    const t = ticks[index] ?? 0;
    const e = event as { readonly type: string; readonly payload?: unknown };
    const p = obj(e.payload) ?? {};
    switch (e.type) {
      case "CHECK": {
        const kind = str(p["checkKind"]);
        const label = str(obj(p["roll"])?.["rngLabel"]) ?? "";
        const band = str(p["band"]);
        const actors = Array.isArray(p["actors"]) ? (p["actors"] as readonly unknown[]).map(String) : [];
        if (kind === POCKET_SENSE_KIND) {
          const seg = lastSegment(label);
          const look: SenseLabel = seg.endsWith(":return") ? "return" : "sense";
          if (band !== "EARLY" && band !== "LATE" && band !== "MISSED") throw new Error(`readS7Play: ${playId} t${String(t)}: a pocket_sense CHECK with band ${String(band)}`);
          looks.push({
            index,
            tick: t,
            rusher: actors[1] ?? rusherOfLabel(label, look) ?? "",
            label: look,
            band,
            margin: num(p["margin"]) ?? 0,
            target: num(p["target"]),
            rngLabel: label,
            face: num(obj(p["roll"])?.["raw"]),
            from: lookFromOf(p["roll"]),
          });
        } else if (kind === "pocket_movement") {
          movements.push({ index, tick: t, rngLabel: label, band });
          for (const k of ["alarm", "contact"] as const) {
            const rusher = rusherOfLabel(label, k);
            if (rusher !== undefined) picks.push({ index, tick: t, rusher, kind: k, band, rngLabel: label, choice: pickResponseAt(events, index) });
          }
        } else if (kind === "arrival_contest") {
          const dodger = rusherOfLabel(label, "dodge");
          if (dodger !== undefined) {
            const pick = [...movements].reverse().find((m) => m.index < index && sameTick(m.index, index));
            const before = [...threats].reverse().find((x) => x.rusher === dodger);
            let etaAfter: number | undefined;
            let lostContestBand: string | undefined;
            for (let j = index + 1; j < events.length && events[j]!.event.type !== "TICK"; j++) {
              const x = events[j]!.event as { readonly type: string; readonly payload?: unknown };
              const xp = obj(x.payload) ?? {};
              if (x.type === "RUSH_THREAT" && str(xp["rusher"]) === dodger && xp["state"] === "DELAYED" && xp["rollRef"] === label) etaAfter ??= num(xp["etaTick"]);
              if (x.type === "CHECK" && xp["checkKind"] === "arrival_contest" && lostContestBand === undefined) {
                const l = str(obj(xp["roll"])?.["rngLabel"]) ?? "";
                if (rusherOfLabel(l, "contest") === dodger || rusherOfLabel(l, "contest2") === dodger) lostContestBand = str(xp["band"]) ?? "NONE";
              }
            }
            const won = band === "QB_DODGES";
            dodges.push({ index, tick: t, rusher: dodger, rngLabel: label, band, won, pickLabel: pick?.rngLabel, etaBefore: before?.etaTick, etaAfter: won ? etaAfter : undefined, lostContestBand: won ? undefined : lostContestBand });
          } else {
            const first = rusherOfLabel(label, "contest");
            const second = rusherOfLabel(label, "contest2");
            const roll = [...escapes].reverse().find((r) => r.index < index && sameTick(r.index, index));
            const caughtEscape = roll?.caught === true && !contests.some((c) => c.index > roll.index);
            contests.push({ index, tick: t, rusher: actors[0] ?? first ?? second ?? "", rngLabel: label, band, second: second !== undefined, caughtEscape });
          }
        } else if (kind === "scramble") {
          escapes.push({ index, tick: t, rngLabel: label, band, caught: escapeBandOutcomeOf(tunables, band) === "CAUGHT" });
        }
        return;
      }
      case "QB_HIT":
        hits.push({
          index,
          tick: t,
          rusher: str(p["rusher"]) ?? "",
          phase: str(p["phase"]) ?? "",
          rollRef: str(p["rollRef"]),
          seen: typeof p["seen"] === "boolean" ? p["seen"] : undefined,
          approach: str(p["approach"]),
          from: str(p["from"]),
        });
        return;
      case "RUSH_THREAT":
        threats.push({ index, tick: t, rusher: str(p["rusher"]) ?? "", state: str(p["state"]) ?? "", etaTick: num(p["etaTick"]) ?? Number.NaN, approach: str(p["approach"]), rollRef: str(p["rollRef"]) ?? "", origin: str(p["origin"]) ?? "" });
        return;
      case "QB_DECISION":
        decisions.push({ index, tick: t, choice: str(p["choice"]) ?? "", direction: str(p["direction"]) });
        return;
      case "THROWAWAY":
        throwaway = { index, tick: t, cause: str(p["cause"]) ?? "", rollRef: str(p["rollRef"]) };
        return;
      default:
        return;
    }
  });
  const kind = registrationKindOf(tunables);
  const base = { playId, rules: rules ?? "", quarterback, registration: kind, looks, picks, dodges, contests, hits, threats, decisions, escapes, movements, throwaway, ticks, endTick: ticks[ticks.length - 1] ?? 0 };
  return { ...base, steps: kind === "LOOKS" || kind === "ONE_ROLL" ? registrationSteps(events, base, kind) : new Map() };
}

/**
 * The response to the `pocket_movement` pick at `index` in one play's `events`: the first `QB_DECISION`
 * after it on its tick (its choice), or ESCAPE when a `scramble` CHECK (the escape roll) comes first;
 * `undefined` when neither comes before the next `pocket_movement` CHECK or the next TICK. Every
 * response the engine plays writes one or the other first (`sim/passPlay.ts`'s `respond`, the contact
 * site and the sidestep): STEP_UP, SLIDE_POCKET, SIDESTEP, THROWAWAY and HOLD (STAND_IN, or FIGHT at a
 * contact) as a decision, ESCAPE as its roll. It reads any stamp's stream.
 */
export function pickResponseAt(events: readonly MatchEventEnvelope[], index: number): string | undefined {
  for (let j = index + 1; j < events.length; j++) {
    const e = events[j]!.event as { readonly type: string; readonly payload?: unknown };
    if (e.type === "TICK") return undefined;
    if (e.type === "QB_DECISION") return str(obj(e.payload)?.["choice"]);
    if (e.type === "CHECK") {
      const kind = obj(e.payload)?.["checkKind"];
      if (kind === "scramble") return "ESCAPE";
      if (kind === "pocket_movement") return undefined;
    }
  }
  return undefined;
}

/** Every step-7 play of a game, each read with the arm's tunables (plays under an earlier stamp left out). */
export function s7PlaysOf(events: readonly MatchEventEnvelope[], tunables: Tunables): readonly S7Play[] {
  return playsOf(events).flatMap((slice) => {
    const p = readS7Play(slice.events, tunables);
    return p === undefined ? [] : [p];
  });
}

// --- registration, restated (FOR CAL-2 (4)(b)) -------------------------------------------------------

type PlayFacts = Omit<S7Play, "steps">;

function registrationSteps(events: readonly MatchEventEnvelope[], play: PlayFacts, kind: "LOOKS" | "ONE_ROLL"): ReadonlyMap<string, readonly RegistrationStep[]> {
  const steps = new Map<string, RegistrationStep[]>();
  const pending = new Set<string>();
  const latest = new Map<string, S7Threat>();
  const looked = new Set<string>();
  const stepsOf = (r: string): RegistrationStep[] => {
    let s = steps.get(r);
    if (s === undefined) {
      s = [];
      steps.set(r, s);
    }
    return s;
  };
  const isRegistered = (r: string): boolean => steps.get(r)?.at(-1)?.registered === true;
  const push = (r: string, step: RegistrationStep): void => {
    stepsOf(r).push(step);
  };
  const lookAt = new Map(play.looks.map((l) => [l.index, l]));
  const threatAt = new Map(play.threats.map((x) => [x.index, x]));
  /** The move that brought him round behind with no `:return` (a STEP_UP decision, or his DELAYED naming a `:dodge`) after `from`, before `to`. */
  const moveBetween = (r: string, from: number, to: number): number | undefined => {
    const d = play.decisions.find((x) => x.index > from && x.index < to && x.choice === "STEP_UP");
    const w = play.dodges.find((x) => x.rusher === r && x.won && x.index > from && x.index < to);
    const at = [d?.index, w?.index].filter((x): x is number => x !== undefined);
    return at.length === 0 ? undefined : Math.min(...at) + 0.25;
  };
  /**
   * Under ONE_ROLL: each man a LATE roll left pending is registered LATE at the top of the first tick
   * on which his threat on the tick's list is within half a second (an arrived one included), right
   * after its TICK and before anything else on it (the engine's `topOfTickLooks`, which runs on the
   * list built from the publications before the TICK; none while he scrambles, when the list is empty).
   */
  let pursued = false;
  const topOfTick = (index: number, t: number): void => {
    if (kind !== "ONE_ROLL" || pursued) return;
    for (const r of [...pending].sort()) {
      const threat = latest.get(r);
      if (threat === undefined || threat.state === "RESET" || remainingTenthsOf(threat.etaTick, t) > S7_LATE_WITHIN_TENTHS) continue;
      pending.delete(r);
      push(r, { index, tick: t, registered: true, grade: "LATE", cause: "PENDING_LATE", look: undefined });
    }
  };
  events.forEach(({ event }, index) => {
    const t = play.ticks[index] ?? 0;
    const type = event.type as string;
    if (type === "QB_PURSUIT") pursued = true;
    if (type === "TICK") {
      topOfTick(index + 0.5, t);
      return;
    }
    const threat = threatAt.get(index);
    if (threat !== undefined) {
      latest.set(threat.rusher, threat);
      // A bull rusher (AM-4 `noLook.PUSH`): registered EARLY with no CHECK by his push window, at or before his PUSH threat's creation.
      if (threat.approach === "PUSH" && !looked.has(threat.rusher) && steps.get(threat.rusher) === undefined) {
        push(threat.rusher, { index: index - 0.5, tick: t, registered: true, grade: "EARLY", cause: "PUSH", look: undefined });
      }
      return;
    }
    const look = lookAt.get(index);
    if (look === undefined) return;
    const r = look.rusher;
    looked.add(r);
    const was = stepsOf(r).at(-1);
    if (look.label === "return" || was?.registered === true) {
      // He came round behind: unregistered at the move (a `:return` follows its move at once).
      const moved = look.label === "return" ? undefined : moveBetween(r, was?.look ?? was?.index ?? -1, index);
      if (isRegistered(r) || look.label === "return") push(r, { index: moved ?? index - 0.5, tick: t, registered: false, grade: undefined, cause: "MOVE", look: undefined });
      pending.delete(r);
    }
    if (look.band === "MISSED") {
      if (kind === "ONE_ROLL") pending.delete(r);
      return;
    }
    if (kind === "ONE_ROLL") pending.delete(r);
    if (look.band === "EARLY") {
      push(r, { index, tick: t, registered: true, grade: "EARLY", cause: kind === "LOOKS" ? "LOOK" : "ROLL", look: index });
      return;
    }
    if (kind === "LOOKS") {
      push(r, { index, tick: t, registered: true, grade: "LATE", cause: "LOOK", look: index });
      return;
    }
    // ONE_ROLL, LATE: now if within half a second on his threat as published on this tick before the roll, else pending.
    const pub = latest.get(r);
    const now = pub !== undefined && Math.abs(pub.tick - t) < TOL && pub.state !== "RESET" && remainingTenthsOf(pub.etaTick, t) <= S7_LATE_WITHIN_TENTHS;
    if (now) push(r, { index, tick: t, registered: true, grade: "LATE", cause: "ROLL", look: index });
    else pending.add(r);
  });
  return steps;
}

/** His registration steps on the play (empty where every man counts registered, or he was never registered). */
export function registrationOf(play: S7Play, rusher: string): readonly RegistrationStep[] {
  return play.steps.get(rusher) ?? [];
}

/** The step in force just before event `index`, if any. */
function stepBefore(play: S7Play, rusher: string, index: number): RegistrationStep | undefined {
  let found: RegistrationStep | undefined;
  for (const s of registrationOf(play, rusher)) {
    if (s.index < index) found = s;
    else break;
  }
  return found;
}

/**
 * Whether he had registered `rusher` just before event `index` (FOR CAL-2 (4)(b)): under LOOKS and
 * ONE_ROLL as the stream's looks and rolls say; under FIRST_LOOK, a block with no registration, and
 * no sight block, every man (ruling G).
 */
export function registeredAt(play: S7Play, rusher: string, index: number): boolean {
  if (play.registration !== "LOOKS" && play.registration !== "ONE_ROLL") return true;
  return stepBefore(play, rusher, index)?.registered === true;
}

/**
 * His grade just before event `index`, as a contact reads it: NEVER when he was not registered then;
 * under LOOKS the first registering band, kept after a return (AM-4's first-look grade); under
 * ONE_ROLL the band of his latest registration (late-1). `undefined` where the registration draws no
 * grade on the stream (FIRST_LOOK, none, no sight block).
 */
export function gradeAt(play: S7Play, rusher: string, index: number): S7Grade | undefined {
  if (play.registration !== "LOOKS" && play.registration !== "ONE_ROLL") return undefined;
  const now = stepBefore(play, rusher, index);
  if (now?.registered !== true) return "NEVER";
  if (play.registration === "ONE_ROLL") return now.grade;
  return registrationOf(play, rusher).find((s) => s.registered && s.index < index)?.grade;
}

/** The look or roll that registered him for the registration in force just before `index` (PUSH and a pending LATE name their cause). */
export function registeredBy(play: S7Play, rusher: string, index: number): { readonly cause: RegistrationCause; readonly look: S7Look | undefined } | undefined {
  const now = stepBefore(play, rusher, index);
  if (now?.registered !== true) return undefined;
  if (now.cause === "PENDING_LATE") {
    const roll = [...play.looks].reverse().find((l) => l.rusher === rusher && l.index < now.index && l.band === "LATE");
    return { cause: now.cause, look: roll };
  }
  return { cause: now.cause, look: now.look === undefined ? undefined : play.looks.find((l) => l.index === now.look) };
}
