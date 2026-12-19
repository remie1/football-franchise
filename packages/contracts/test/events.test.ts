/**
 * ADR-089's petitions, from P2 on: what the edits allow and what they still refuse.
 *
 * The cases are type-level: the `@ts-expect-error` lines fail `pnpm --filter @ff/contracts
 * typecheck` (part of `pnpm verify`) if the edit is loosened or lost. The runtime asserts only
 * show the file ran. Contracts gain types and comments only, so nothing here can change a stream.
 */
import { describe, expect, it } from "vitest";
import { attrId } from "../src/ids.js";
import type { ContactFrom, MatchEvent, PlayerId, PocketPlace, PocketPlacesPayload, PocketPlaceState, QbHitPhase, ResultTier, RollDetail, RunSide, RushApproach, ThreatOrigin, ThrowawayCause } from "../src/index.js";

type CheckPayload = Extract<MatchEvent, { type: "CHECK" }>["payload"];
type ThreatPayload = Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"];
type PresnapPayload = Extract<MatchEvent, { type: "PRESNAP_READ" }>["payload"];
type QbHitPayload = Extract<MatchEvent, { type: "QB_HIT" }>["payload"];
type ThrowPayload = Extract<MatchEvent, { type: "THROW" }>["payload"];
type ThrowawayPayload = Extract<MatchEvent, { type: "THROWAWAY" }>["payload"];
type DecisionPayload = Extract<MatchEvent, { type: "QB_DECISION" }>["payload"];

const p = "p1" as PlayerId;
const tier: ResultTier = "TIE";
const d100: RollDetail = { die: "d100", raw: 50, modifiers: [], total: 50, rngLabel: "g/rush/t0.5/p1:jitter" };

describe("ADR-089 P2: the pass_rush_beat CHECK and its uniform", () => {
  it("records one uniform in (0, 1] as raw and total, with no modifiers", () => {
    const u: RollDetail = { die: "uniform", raw: 0.734, modifiers: [], total: 0.734, rngLabel: "g/rush/beat/g/rush/p1:rep" };
    const beat: CheckPayload = { checkKind: "pass_rush_beat", actors: [p], roll: u, tier, margin: 7, testsAttrs: [], rollRef: "g/rush/p1:rep" };
    expect(beat.checkKind).toBe("pass_rush_beat");
    expect(u.raw).toBe(u.total);
  });
});

describe("ADR-089 P3: CHECK.roll is optional for pass_rush_tick only", () => {
  it("a pass_rush_tick may carry no roll (shape S), and today's tick still carries both", () => {
    const dieless: CheckPayload = { checkKind: "pass_rush_tick", actors: [p], tier, margin: 0, testsAttrs: [], band: "STALEMATE", rollRef: "g/rush/beat/g/rush/p1:rep" };
    const today: CheckPayload = { checkKind: "pass_rush_tick", actors: [p], roll: d100, opposedRoll: d100, tier, margin: 3, testsAttrs: [], band: "RUSHER_GAINING", rollRef: "g/rush/p1:rep" };
    expect("roll" in dieless).toBe(false);
    expect("roll" in today).toBe(true);
  });

  it("every other kind still needs its roll, written or read", () => {
    // @ts-expect-error a blitz_pickup CHECK without a roll does not compile
    const pickup: CheckPayload = { checkKind: "blitz_pickup", actors: [p], tier, margin: 0, testsAttrs: [] };
    // @ts-expect-error nor does a pass_rush_rep without one
    const rep: CheckPayload = { checkKind: "pass_rush_rep", actors: [p], tier, margin: 0, testsAttrs: [] };
    const read = (c: CheckPayload): string => (c.checkKind === "blitz_pickup" ? c.roll.rngLabel : "");
    expect([pickup, rep].length).toBe(2);
    expect(read({ checkKind: "blitz_pickup", actors: [p], roll: d100, tier, margin: 0, testsAttrs: [] })).toBe(d100.rngLabel);
  });

  it("a dieless tick carries no opposedRoll and always names its beat", () => {
    // @ts-expect-error a pass_rush_tick with an opposedRoll but no roll does not compile
    const half: CheckPayload = { checkKind: "pass_rush_tick", actors: [p], opposedRoll: d100, tier, margin: 0, testsAttrs: [], rollRef: "g/rush/beat/g/rush/p1:rep" };
    // @ts-expect-error nor does a dieless tick that names no beat
    const orphan: CheckPayload = { checkKind: "pass_rush_tick", actors: [p], tier, margin: 0, testsAttrs: [] };
    // @ts-expect-error exactOptionalPropertyTypes: roll: undefined is refused, so a legacy tick can never carry the key with no value
    const undef: CheckPayload = { checkKind: "pass_rush_tick", actors: [p], roll: undefined, tier, margin: 0, testsAttrs: [], rollRef: "g/rush/beat/g/rush/p1:rep" };
    const ref = (c: CheckPayload): string => (c.roll === undefined ? c.rollRef : c.roll.rngLabel);
    expect([half, orphan, undef].length).toBe(3);
    expect(ref({ checkKind: "pass_rush_tick", actors: [p], tier, margin: 0, testsAttrs: [], rollRef: "beat" })).toBe("beat");
  });
});

describe("ADR-089 P4: RUSH_THREAT.approach", () => {
  it("a threat may say how he got there; a legacy threat writes no key", () => {
    const approach: RushApproach = "PUSH";
    const legacy: ThreatPayload = { rusher: p, alignment: "INTERIOR", origin: "WON_REP", rollRef: d100.rngLabel, etaTick: 2, state: "TRAVELLING" };
    const withApproach: ThreatPayload = { ...legacy, approach };
    // @ts-expect-error exactOptionalPropertyTypes: approach: undefined is refused, so legacy writes no key
    const undef: ThreatPayload = { ...legacy, approach: undefined };
    expect(Object.keys(legacy)).not.toContain("approach");
    expect(withApproach.approach).toBe("PUSH");
    // @ts-expect-error a threat is never BLOCKED
    const blocked: ThreatPayload = { ...legacy, approach: "BLOCKED" };
    expect(undef).toBeDefined();
    expect(blocked).toBeDefined();
  });
});

describe("ADR-089 P5: RUSH_THREAT.distanceYards and closingSpeed", () => {
  it("a threat may carry the pair; a threat without it writes neither key", () => {
    const plain: ThreatPayload = { rusher: p, alignment: "EDGE", origin: "UNBLOCKED", rollRef: "g/presnap/recognition", etaTick: 2.4, state: "TRAVELLING", approach: "FREE" };
    const withPair: ThreatPayload = { ...plain, distanceYards: 11.25, closingSpeed: 4.69 };
    // @ts-expect-error exactOptionalPropertyTypes: distanceYards: undefined is refused, so a threat without the pair writes no key
    const undefDistance: ThreatPayload = { ...plain, distanceYards: undefined };
    // @ts-expect-error nor closingSpeed: undefined
    const undefSpeed: ThreatPayload = { ...plain, closingSpeed: undefined };
    // @ts-expect-error yards are a number
    const text: ThreatPayload = { ...plain, distanceYards: "11.25" };
    expect(Object.keys(plain)).not.toContain("distanceYards");
    expect(Object.keys(plain)).not.toContain("closingSpeed");
    expect([withPair.distanceYards, withPair.closingSpeed]).toEqual([11.25, 4.69]);
    expect([undefDistance, undefSpeed, text].length).toBe(3);
  });
});

describe("ADR-089 P17: a late block's rolled tick on shape L", () => {
  it("carries both dice and names its touching CHECK by rollRef", () => {
    const rb = "rb1" as PlayerId;
    const late: CheckPayload = {
      checkKind: "pass_rush_tick", actors: [p, rb], tier, margin: 4, testsAttrs: [], band: "STALEMATE",
      roll: { ...d100, rngLabel: "g/rush/t1.0/p1:late" },
      opposedRoll: { ...d100, rngLabel: "g/rush/t1.0/rb1:late:p1" },
      rollRef: "g/presnap/pickup/p1",
    };
    expect(late.rollRef).toBe("g/presnap/pickup/p1");
  });
});

describe("ADR-089 P6: the arrival_contest CHECK", () => {
  const qb = "qb1" as PlayerId;
  it("a rated :contest carries both faces on their own labels; a :contest2 carries one die and no opposedRoll", () => {
    const contest: CheckPayload = {
      checkKind: "arrival_contest", actors: [p, qb], tier, margin: 6, target: 5, band: "RUSHER_SACKS",
      roll: { ...d100, raw: 60, total: 82, rngLabel: "g/pass/t2.4/p1:contest" },
      opposedRoll: { ...d100, raw: 40, total: 76, rngLabel: "g/pass/t2.4/qb1:contest:p1" },
      testsAttrs: ["tackling", "speed", "strength", "agility"].map(attrId),
    };
    const contest2: CheckPayload = {
      checkKind: "arrival_contest", actors: [p, qb], tier, margin: -3, target: 15, band: "QB_SHEDS",
      roll: { ...d100, raw: 12, total: 12, rngLabel: "g/pass/t3.1/p1:contest2" },
      testsAttrs: [],
    };
    expect(contest.roll?.rngLabel).not.toBe(contest.opposedRoll?.rngLabel);
    expect("opposedRoll" in contest2).toBe(false);
  });

  it("a PRESNAP_READ is never an arrival_contest", () => {
    const read: PresnapPayload = { actor: p, kind: "qb_read", roll: d100, target: 50, tier };
    // @ts-expect-error arrival_contest happens only after the snap
    const contest: PresnapPayload = { actor: p, kind: "arrival_contest", roll: d100, target: 50, tier };
    expect([read, contest].length).toBe(2);
  });
});

describe("ADR-089 P7: QB_HIT, QbHitPhase and ContactFrom", () => {
  const qb = "qb1" as PlayerId;
  const base: QbHitPayload = { qb, rusher: p, phase: "THROWING", contactSeconds: 2.731 };
  it("each of the four phases type-checks", () => {
    const phases: QbHitPhase[] = ["ARRIVAL", "THROWING", "SHED", "SACK"];
    const from: ContactFrom = "BEHIND";
    const hits: QbHitPayload[] = phases.map((phase) => ({
      ...base, phase, approach: "ARC", from, seen: true,
      ...(phase === "SHED" || phase === "SACK" ? { rollRef: "g/pass/t2.4/p1:contest" } : {}),
    }));
    expect(hits.map((h) => h.phase)).toEqual(phases);
  });

  it("a phase outside the union is refused", () => {
    // @ts-expect-error STRIP is not a QB_HIT phase
    const strip: QbHitPayload = { ...base, phase: "STRIP" };
    // @ts-expect-error nor is TOP a ContactFrom
    const top: ContactFrom = "TOP";
    expect([strip, top].length).toBe(2);
  });

  it("contactSeconds is required; the rest may be absent and refuse undefined", () => {
    // @ts-expect-error contactSeconds is required
    const noTime: QbHitPayload = { qb, rusher: p, phase: "ARRIVAL" };
    expect(Object.keys(base)).toEqual(["qb", "rusher", "phase", "contactSeconds"]);
    // @ts-expect-error exactOptionalPropertyTypes: rollRef: undefined is refused
    const r: QbHitPayload = { ...base, rollRef: undefined };
    // @ts-expect-error nor approach: undefined
    const a: QbHitPayload = { ...base, approach: undefined };
    // @ts-expect-error nor from: undefined
    const f: QbHitPayload = { ...base, from: undefined };
    // @ts-expect-error nor seen: undefined
    const sn: QbHitPayload = { ...base, seen: undefined };
    const blocked: QbHitPayload = { ...base, phase: "SHED", approach: "BLOCKED", rollRef: "g/pass/t2.4/p1:contest" };
    expect([noTime, r, a, f, sn, blocked].length).toBe(6);
  });
});

describe("ADR-089 P8: THROW.releaseSeconds", () => {
  it("a THROW may carry its release time; a THROW without it writes no key", () => {
    const plain: ThrowPayload = { target: p, throwType: "BULLET", accuracyTier: tier, rollRef: "g/pass/t2.4/qb1:accuracy" };
    const timed: ThrowPayload = { ...plain, releaseSeconds: 2.731 };
    // @ts-expect-error exactOptionalPropertyTypes: releaseSeconds: undefined is refused
    const undef: ThrowPayload = { ...plain, releaseSeconds: undefined };
    // @ts-expect-error seconds are a number
    const text: ThrowPayload = { ...plain, releaseSeconds: "2.731" };
    expect(Object.keys(plain)).not.toContain("releaseSeconds");
    expect(Object.keys(timed).at(-1)).toBe("releaseSeconds");
    expect([undef, text].length).toBe(2);
  });
});

describe("ADR-089 P9: the OUT_OF_POCKET throwaway", () => {
  it("a throwaway after an escape names the deadline pick's CHECK; the two causes before it stand", () => {
    const out: ThrowawayPayload = { cause: "OUT_OF_POCKET", rollRef: "g/movement/t4.5:deadline" };
    const duress: ThrowawayPayload = { cause: "POCKET_DURESS", rollRef: "g/movement/t2.5:movement" };
    const clock: ThrowawayPayload = { cause: "CLOCK_EXPIRED" };
    const causes: ThrowawayCause[] = [out.cause, duress.cause, clock.cause];
    expect(causes).toEqual(["OUT_OF_POCKET", "POCKET_DURESS", "CLOCK_EXPIRED"]);
    expect(Object.keys(clock)).not.toContain("rollRef");
  });

  it("the union is closed at three", () => {
    // @ts-expect-error GROUNDED is not a throwaway cause
    const fourth: ThrowawayCause = "GROUNDED";
    expect(fourth).toBe("GROUNDED");
  });
});

describe("ADR-089 P10: THROWAWAY.outsideTackleBox", () => {
  it("a throwaway may say where he was; one without it writes no key", () => {
    const inPocket: ThrowawayPayload = { cause: "POCKET_DURESS", rollRef: "g/movement/t2.5:movement", outsideTackleBox: false };
    const plain: ThrowawayPayload = { cause: "CLOCK_EXPIRED" };
    // @ts-expect-error exactOptionalPropertyTypes: outsideTackleBox: undefined is refused
    const undef: ThrowawayPayload = { cause: "CLOCK_EXPIRED", outsideTackleBox: undefined };
    // @ts-expect-error a flag, not a distance
    const yards: ThrowawayPayload = { cause: "CLOCK_EXPIRED", outsideTackleBox: 3 };
    expect(Object.keys(plain)).not.toContain("outsideTackleBox");
    expect([inPocket, undef, yards].length).toBe(3);
  });
});

describe("ADR-089 P11: QB_DECISION.direction", () => {
  it("an escape's decision may carry the side he went; every other decision writes no key", () => {
    const left: RunSide = "LEFT";
    const won: DecisionPayload = { choice: "SCRAMBLE", direction: left };
    const contained: DecisionPayload = { choice: "HOLD", direction: "RIGHT" };
    const plain: DecisionPayload = { choice: "THROW", target: p, tier };
    // @ts-expect-error exactOptionalPropertyTypes: direction: undefined is refused
    const undef: DecisionPayload = { choice: "SCRAMBLE", direction: undefined };
    // @ts-expect-error a side is LEFT or RIGHT, as RunSide is on the play cards
    const middle: DecisionPayload = { choice: "SCRAMBLE", direction: "MIDDLE" };
    expect(Object.keys(plain)).not.toContain("direction");
    expect([won, contained, undef, middle].map((d) => d.choice)).toEqual(["SCRAMBLE", "HOLD", "SCRAMBLE", "SCRAMBLE"]);
  });
});

describe("ADR-089 P12: the scramble_drill CHECK", () => {
  const cb = "cb1" as PlayerId;
  it("one d100 for the receiver against the defender's side, banded by position, naming the escape", () => {
    const drill: CheckPayload = {
      checkKind: "scramble_drill", actors: [p, cb], tier, margin: 3.5, target: 66.5, band: "TRAILING",
      roll: { ...d100, raw: 52, total: 70, rngLabel: "g/movement/t3.0:drill:p1" },
      testsAttrs: ["routeRunning", "agility", "manCoverage"].map(attrId),
      rollRef: "g/movement/t3.0:scramble",
    };
    expect(drill.rollRef).toBe("g/movement/t3.0:scramble");
    expect("opposedRoll" in drill).toBe(false);
  });

  it("a PRESNAP_READ is never a scramble_drill", () => {
    // @ts-expect-error scramble_drill happens only after the snap
    const drill: PresnapPayload = { actor: p, kind: "scramble_drill", roll: d100, target: 50, tier };
    expect(drill.tier).toBe(tier);
  });
});

describe("ADR-089 P13: the pocket_sense CHECK", () => {
  const r = "dl1" as PlayerId;
  it("one look: his d100 and its terms against the league's target, banded EARLY, LATE or MISSED", () => {
    const look: CheckPayload = {
      checkKind: "pocket_sense", actors: [p, r], tier, margin: 12, target: 50, band: "EARLY",
      roll: { ...d100, raw: 31, total: 62, rngLabel: "g/sight/t1.5/dl1:sense" },
      testsAttrs: [attrId("awareness")],
    };
    expect("opposedRoll" in look).toBe(false);
    expect("rollRef" in look).toBe(false);
  });

  it("a PRESNAP_READ is never a pocket_sense", () => {
    // @ts-expect-error a look happens only at or after the snap
    const look: PresnapPayload = { actor: p, kind: "pocket_sense", roll: d100, target: 50, tier };
    expect(look.tier).toBe(tier);
  });
});

describe("ADR-089 P14: SLIDE_POCKET", () => {
  it("a slide is his choice (its side, `direction`, is held by the engine's tests, not this type); the play cards' SLIDE is not a choice", () => {
    const slide: DecisionPayload = { choice: "SLIDE_POCKET", direction: "LEFT" };
    // @ts-expect-error SLIDE is the play cards' slide protection, not his choice
    const cards: DecisionPayload = { choice: "SLIDE" };
    expect([slide, cards].map((d) => d.choice)).toEqual(["SLIDE_POCKET", "SLIDE"]);
  });
});

describe("ADR-089 P15: SIDESTEP and the :dodge contest", () => {
  const r = "dl1" as PlayerId;
  it("a sidestep is his choice; FIGHT is not (it is published as HOLD)", () => {
    const dodge: DecisionPayload = { choice: "SIDESTEP" };
    // @ts-expect-error FIGHT is not a choice (ADR-089 §7: published as HOLD)
    const fight: DecisionPayload = { choice: "FIGHT" };
    expect([dodge, fight].map((d) => d.choice)).toEqual(["SIDESTEP", "FIGHT"]);
  });

  it("the dodge is an opposed arrival_contest on :dodge, banded RUSHER_CONNECTS or QB_DODGES", () => {
    const contest: CheckPayload = {
      checkKind: "arrival_contest", actors: [r, p], tier, margin: -3, target: 5, band: "QB_DODGES",
      roll: { ...d100, raw: 40, total: 52, rngLabel: "g/rush/t2.0/dl1:dodge" },
      opposedRoll: { ...d100, raw: 39, total: 55, rngLabel: "g/rush/t2.0/p1:dodge:dl1" },
      testsAttrs: ["agility", "awareness"].map(attrId),
    };
    expect(contest.band).toBe("QB_DODGES");
  });
});

describe("ADR-089 P22: the pocket_feel and box_feel CHECKs", () => {
  const r = "dl1" as PlayerId;
  it("his guess: one d100, margin 100 x his miss, banded LONG, SHORT or EXACT, naming the look", () => {
    const feel: CheckPayload = {
      checkKind: "pocket_feel", actors: [p, r], tier, margin: -17, band: "SHORT",
      roll: { ...d100, raw: 24, total: 24, rngLabel: "g/sight/t1.5/dl1:feel" },
      testsAttrs: [attrId("pocketFeel")],
      rollRef: "g/sight/t1.5/dl1:sense",
    };
    expect("target" in feel).toBe(false);
  });

  it("his feel for the box: its own kind, one d100 against 100 x his wrong-feel chance, banded OUTSIDE or INSIDE", () => {
    const box: CheckPayload = {
      checkKind: "box_feel", actors: [p], tier, margin: -8, target: 25, band: "OUTSIDE",
      roll: { ...d100, raw: 17, total: 17, rngLabel: "g/movement/t4.5:box" },
      testsAttrs: [attrId("pocketFeel")],
    };
    expect([box.band, "rollRef" in box]).toEqual(["OUTSIDE", false]);
  });

  it("a PRESNAP_READ is never a pocket_feel or a box_feel", () => {
    // @ts-expect-error his guess happens only after the snap
    const feel: PresnapPayload = { actor: p, kind: "pocket_feel", roll: d100, target: 50, tier };
    // @ts-expect-error his feel for the box happens only after the snap
    const box: PresnapPayload = { actor: p, kind: "box_feel", roll: d100, target: 50, tier };
    expect([feel.tier, box.tier]).toEqual([tier, tier]);
  });
});

describe("ADR-089 P26: GIVE_GROUND", () => {
  it("giving ground is his choice, with no direction (straight back); GIVE_UP is not a choice", () => {
    const back: DecisionPayload = { choice: "GIVE_GROUND" };
    // @ts-expect-error GIVE_UP is not a choice
    const quit: DecisionPayload = { choice: "GIVE_UP" };
    expect([back, quit].map((d) => d.choice)).toEqual(["GIVE_GROUND", "GIVE_UP"]);
    expect("direction" in back).toBe(false);
  });
});

describe("ADR-089 P27: the POCKET_PLACES frame", () => {
  type PlacesEvent = Extract<MatchEvent, { type: "POCKET_PLACES" }>;
  const r = "dl1" as PlayerId;
  it("a frame: the seconds, his place and each rusher's, in the snap picture's frame", () => {
    const engaged: PocketPlace = { rusher: r, state: "ENGAGED", x: 1.5, y: -2.4, distanceYards: 5.7 };
    const felt: PocketPlace = { rusher: r, state: "ENGAGED", x: 1.5, y: -2.4, distanceYards: 5.7, feltSeconds: 0.7, felt: true };
    const frame: PocketPlacesPayload = { seconds: 1.5, qb: { x: 0, y: -6.4 }, rushers: [engaged, felt] };
    const payload: PlacesEvent["payload"] = frame;
    expect(payload.rushers.map((p) => "feltSeconds" in p)).toEqual([false, true]);
  });

  it("a place's state is ENGAGED, FREE or ARRIVED; BLOCKED is the approach card's word, not a place's", () => {
    const states: PocketPlaceState[] = ["ENGAGED", "FREE", "ARRIVED"];
    // @ts-expect-error BLOCKED is not a place state
    const blocked: PocketPlaceState = "BLOCKED";
    expect([...states, blocked]).toHaveLength(4);
  });

  it("the frame's numbers are plain numbers; a rusher needs his distance", () => {
    // @ts-expect-error a place without its distance is not a place
    const bare: PocketPlace = { rusher: r, state: "FREE", x: 0, y: -1 };
    expect(bare.state).toBe("FREE");
  });
});

describe("ADR-089 P28: the cone, pressure by distance and the push are docs on existing types", () => {
  it("a look that carries the cone's term lists both ratings it reads; a PUSH threat is a WON_REP", () => {
    const look: CheckPayload = {
      checkKind: "pocket_sense", actors: [p, "dl1" as PlayerId], tier, margin: -4, target: 50, band: "MISSED",
      roll: { ...d100, raw: 40, total: 46, rngLabel: "g/sight/t1.0/dl1:felt" },
      testsAttrs: ["awareness", "pocketFeel"].map(attrId),
    };
    const origin: ThreatOrigin = "WON_REP";
    const approach: RushApproach = "PUSH";
    expect([look.testsAttrs.length, origin, approach]).toEqual([2, "WON_REP", "PUSH"]);
  });
});
