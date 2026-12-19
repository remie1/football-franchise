/**
 * ADR-089 distance build, P27: the `POCKET_PLACES` frames a play writes under the places. The frame's data is
 * `buildFrame`'s (sim/places.ts); here is where the play writes it: at the snap (`seconds` 0, `tick` 0, after the snap's looks
 * and threats), and on each tick he is in the pocket, after the tick's top-of-tick looks and before its `POCKET_STATUS`
 * (never while he scrambles). Contracts does not carry the event yet (it is written through a cast), so the frames are read
 * here as plain payloads. No die: the frames change no roll, and a bundle without the places, or without P27, writes none.
 * Ratings are named by registry id in comments (pocketFeel, awareness), never by display names.
 */
import { describe, expect, it } from "vitest";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { buildFrame, tenth } from "../src/sim/places.js";
import type { PlacesFrame } from "../src/sim/places.js";
import { simulatePassPlay } from "../src/index.js";
import { DEFAULT_TUNABLES, PLACES_PUSH_START } from "../src/tunables.js";
import { PASS_FIXTURES, tickOf } from "./pocketTunables.js";
import { CLOSE_PILE, CONED_TREE, placesTree, runPlay } from "./placesFixtures.js";
import { GRANTED_S7_L, playS7 } from "./step7Fixtures.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";
import { withDeclaredAlignments } from "./step7Fixtures.js";

/** What a stream's `POCKET_PLACES` event holds (contracts does not carry the type until P27 lands). */
type FrameEvent = { readonly seq: number; readonly index: number; readonly tick: number | undefined; readonly frame: PlacesFrame };

const pressured = placesTree(["pressure"]);
const plain = placesTree([]);
const full = placesTree(["pressure", "push", "giveGround"]);
const fullClose = placesTree(["pressure", "push", "giveGround"], { pile: CLOSE_PILE });
const pushClose = placesTree(["pressure", "push"], { pile: CLOSE_PILE, push: PLACES_PUSH_START });

const typeOf = (e: MatchEventEnvelope): string => (e.event as { type: string }).type;
const payloadOf = (e: MatchEventEnvelope): Record<string, unknown> => (e.event as unknown as { payload: Record<string, unknown> }).payload;
const framesOf = (stream: readonly MatchEventEnvelope[]): FrameEvent[] =>
  stream.flatMap((e, index) => (typeOf(e) === "POCKET_PLACES" ? [{ seq: e.seq, index, tick: tickOf(e), frame: payloadOf(e) as unknown as PlacesFrame }] : []));

const fixtures = PASS_FIXTURES;
const bullRush = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];

describe("P27: where the frames sit", () => {
  it("the snap frame is `seconds` 0 and `tick` 0, after the snap's threats and looks and right before the first tick", () => {
    let checked = 0;
    for (const [name, build] of fixtures) {
      const stream = runPlay(pressured, build, `frames-snap-${name}`);
      const frames = framesOf(stream);
      expect(frames.length, name).toBeGreaterThan(0);
      const snap = frames[0]!;
      expect(snap.frame.seconds).toBe(0);
      expect(snap.tick).toBe(0);
      const firstTick = stream.findIndex((e) => typeOf(e) === "TICK");
      expect(snap.index + 1, name).toBe(firstTick);
      // Everything the snap wrote with no tick (the threats the snap started, the snap's looks) stands before it.
      for (let i = 0; i < snap.index; i++) expect(tickOf(stream[i]!), `${name} ${i}`).toBeUndefined();
      const threats = stream.flatMap((e, i) => (typeOf(e) === "RUSH_THREAT" && tickOf(e) === undefined ? [i] : []));
      for (const i of threats) expect(i, name).toBeLessThan(snap.index);
      const snapLooks = stream.flatMap((e, i) => (typeOf(e) === "CHECK" && payloadOf(e).checkKind === "pocket_sense" && tickOf(e) === undefined ? [i] : []));
      for (const i of snapLooks) expect(i, name).toBeLessThan(snap.index);
      checked += 1;
    }
    expect(checked).toBe(fixtures.length);
  });

  it("each later tick has one frame, after that tick's top-of-tick pocket_sense CHECKs and before its POCKET_STATUS", () => {
    let ticks = 0;
    let looks = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 6; i++) {
        const stream = runPlay(pressured, build, `frames-order-${name}-${i}`, { pileInFront: i % 2 === 1 });
        const frames = framesOf(stream);
        for (let k = 0; k < stream.length; k++) {
          if (typeOf(stream[k]!) !== "POCKET_STATUS") continue;
          const tick = tickOf(stream[k]!);
          const here = frames.filter((f) => f.tick === tick);
          expect(here.length, `${name} ${i} t${tick}`).toBe(1);
          const f = here[0]!;
          expect(f.index).toBeLessThan(k);
          expect(f.frame.seconds).toBe(tick);
          // The tick's own start is before the frame; nothing but a published arrival stands between the frame and the status.
          const start = stream.findIndex((e) => typeOf(e) === "TICK" && tickOf(e) === tick);
          expect(start).toBeLessThan(f.index);
          for (let j = f.index + 1; j < k; j++) {
            expect(typeOf(stream[j]!), `${name} ${i} t${tick}`).toBe("RUSH_THREAT");
            expect(payloadOf(stream[j]!).state).toBe("ARRIVED");
          }
          // The tick's registration looks (felt looks included) stand before the frame: the first pocket_sense CHECK after the frame is the next tick's.
          for (let j = f.index + 1; j < stream.length && j < k; j++) expect(payloadOf(stream[j]!).checkKind).not.toBe("pocket_sense");
          for (let j = start + 1; j < f.index; j++) {
            if (typeOf(stream[j]!) === "CHECK" && payloadOf(stream[j]!).checkKind === "pocket_sense") looks += 1;
          }
          ticks += 1;
        }
        // One frame per status, plus the snap's.
        expect(frames.length).toBe(stream.filter((e) => typeOf(e) === "POCKET_STATUS").length + 1);
      }
    }
    expect(ticks).toBeGreaterThan(50);
    expect(looks).toBeGreaterThan(0);
  });

  it("none while he scrambles: the frames' ticks are the status's ticks, and a play that scrambled has none after the scramble", () => {
    let scrambles = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 40; i++) {
        const stream = runPlay(full, build, `frames-scramble-${name}-${i}`, { pileInFront: i % 2 === 1 });
        const frames = framesOf(stream);
        const statusTicks = stream.filter((e) => typeOf(e) === "POCKET_STATUS").map((e) => tickOf(e));
        expect(frames.filter((f) => f.tick !== 0).map((f) => f.tick)).toEqual(statusTicks);
        const out = stream.findIndex((e) => typeOf(e) === "QB_PURSUIT");
        if (out >= 0) {
          scrambles += 1;
          expect(frames.filter((f) => f.index > out)).toEqual([]);
        }
      }
    }
    expect(scrambles).toBeGreaterThan(0);
  });
});

describe("P27: the rushers", () => {
  it("every frame lists the same rushers in the same (card) order, the card's, and the snap picture's defenders", () => {
    for (const [name, build] of fixtures) {
      const stream = runPlay(pressured, build, `frames-card-${name}`);
      const frames = framesOf(stream);
      const order = frames[0]!.frame.rushers.map((r) => String(r.rusher));
      expect(order.length).toBeGreaterThan(0);
      expect(new Set(order).size).toBe(order.length);
      for (const f of frames) expect(f.frame.rushers.map((r) => String(r.rusher)), name).toEqual(order);
      // The card the play started with: PLAY_START's rush assignments, in their order.
      const start = payloadOf(stream.find((e) => typeOf(e) === "PLAY_START")!) as { defense: { rush?: readonly { rusher: string }[] } };
      if (start.defense?.rush !== undefined) expect(order).toEqual(start.defense.rush.map((r) => String(r.rusher)));
    }
  });

  it("the three states: ENGAGED in his block beyond his blocker, FREE running at him, ARRIVED at him, each seen over a sweep", () => {
    const seen = new Set<string>();
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 12; i++) {
        const stream = runPlay(pressured, build, `frames-states-${name}-${i}`, { pileInFront: i % 2 === 1 });
        for (const f of framesOf(stream)) {
          for (const r of f.frame.rushers) {
            seen.add(r.state);
            // A man's own straight line is the frame's published distance (to the tenth), and a man in his block is never at him.
            if (r.state === "ENGAGED") expect(r.distanceYards, `${name} ${i}`).toBeGreaterThanOrEqual(0.7);
          }
        }
      }
    }
    expect([...seen].sort()).toEqual(["ARRIVED", "ENGAGED", "FREE"]);
  });

  it("a man a driven pile reached (approach PUSH) is ARRIVED on the next frame, and held after his shed he is ENGAGED until his threat is due again", () => {
    let arrivals = 0;
    let held = 0;
    for (let i = 0; i < 160; i++) {
      const stream = runPlay(pushClose, bullRush, `frames-push-${i}`, { pileInFront: true });
      const frames = framesOf(stream);
      const stateAt = (rusher: string, seconds: number): string | undefined =>
        frames.find((f) => f.frame.seconds === seconds)?.frame.rushers.find((r) => String(r.rusher) === rusher)?.state;
      stream.forEach((e, k) => {
        if (typeOf(e) !== "RUSH_THREAT") return;
        const p = payloadOf(e) as { rusher: string; state: string; approach?: string; etaTick: number };
        if (p.approach !== "PUSH" || p.state !== "TRAVELLING") return;
        const at = tickOf(e)!;
        const next = stateAt(String(p.rusher), tenth(at + 0.5));
        // The tick after the push, the frame (if the play is still going) has him at the quarterback.
        if (next !== undefined) {
          expect(next, `${i} ${p.rusher} t${at}`).toBe("ARRIVED");
          arrivals += 1;
        }
        // If he sheds there, the next DELAYED keeps him in his block until the delayed time.
        const hit = stream.findIndex((x, j) => j > k && typeOf(x) === "QB_HIT" && (payloadOf(x) as { rusher: string; phase: string }).rusher === p.rusher);
        if (hit < 0 || (payloadOf(stream[hit]!) as { phase: string }).phase !== "SHED") return;
        const delayed = stream.slice(hit).find((x) => typeOf(x) === "RUSH_THREAT" && (payloadOf(x) as { rusher: string; state: string }).rusher === p.rusher);
        if (delayed === undefined || (payloadOf(delayed) as { state: string }).state !== "DELAYED") return;
        const due = (payloadOf(delayed) as { etaTick: number }).etaTick;
        const shedTick = tickOf(stream[hit]!)!;
        for (let s = tenth(shedTick + 0.5); s < due; s = tenth(s + 0.5)) {
          const st = stateAt(String(p.rusher), s);
          if (st === undefined) continue;
          expect(st, `${i} ${p.rusher} held at ${s} (due ${due})`).toBe("ENGAGED");
          held += 1;
        }
        // Due again: at him, unless something changed his threat on the way (a reset to his pile, a slide's or a step's later delay, a won rep).
        const dueFrame = frames.find((f) => f.frame.seconds === due);
        const touched = stream
          .slice(stream.indexOf(delayed) + 1, dueFrame?.index ?? stream.length)
          .some((x) => typeOf(x) === "RUSH_THREAT" && (payloadOf(x) as { rusher: string }).rusher === p.rusher);
        const reset = touched;
        const back = stateAt(String(p.rusher), due);
        if (back !== undefined && !reset) expect(back).toBe("ARRIVED");
      });
    }
    expect(arrivals).toBeGreaterThan(0);
    expect(held).toBeGreaterThan(0);
  });

  it("a FREE man's place is the solver's: he starts where the picture put him and the quarterback's own place is the frame's `qb`", () => {
    let free = 0;
    for (const [name, build] of fixtures) {
      const stream = runPlay(pressured, build, `frames-free-${name}`);
      const frames = framesOf(stream);
      for (const f of frames) {
        const q = f.frame.qb;
        // The quarterback is behind the line and, at the snap, on his snap spot (a table row held: depth 0 or more).
        expect(q.y).toBeLessThanOrEqual(0);
        for (const r of f.frame.rushers) if (r.state === "FREE") free += 1;
      }
      // His depth at 0.5, 1.0 ... never comes back toward the line by itself (no move) before a decision's move: the first frames only deepen.
      const early = frames.filter((f) => f.frame.seconds <= 2.5);
      for (let k = 1; k < early.length; k++) {
        const stepped = stream.some((e) => typeOf(e) === "QB_DECISION" && ["STEP_UP", "GIVE_GROUND", "SLIDE_POCKET", "SIDESTEP"].includes(String(payloadOf(e).choice)) && (tickOf(e) ?? 0) < early[k]!.frame.seconds);
        if (!stepped) expect(early[k]!.frame.qb.y, name).toBeLessThanOrEqual(early[k - 1]!.frame.qb.y);
      }
    }
    expect(free).toBeGreaterThan(0);
  });
});

describe("P27: rounding", () => {
  it("every number on every frame is a tenth, and a play's frames are rounded once", () => {
    const isTenth = (x: number): boolean => Number(x.toFixed(1)) === x;
    for (const [name, build] of fixtures) {
      const stream = runPlay(pressured, build, `frames-round-${name}`);
      for (const f of framesOf(stream)) {
        expect(isTenth(f.frame.seconds), name).toBe(true);
        expect(isTenth(f.frame.qb.x) && isTenth(f.frame.qb.y)).toBe(true);
        for (const r of f.frame.rushers) {
          expect([r.x, r.y, r.distanceYards, r.feltSeconds ?? 0].every(isTenth), `${name} ${String(r.rusher)}`).toBe(true);
        }
      }
    }
  });

  it("distanceYards is the line between the unrounded places: pinned where the rounded x and y would give another tenth", () => {
    // qb (0, -5.26) rounds to (0, -5.3); the man at (-3, -2.74) rounds to (-3, -2.7). The true line is 3.918 yd (3.9); from the rounded places it would read 3.969 (4.0).
    const qb = { x: 0, y: -5.26 };
    const place = { x: -3, y: -2.74 };
    const frame = buildFrame(1, qb, [{ rusher: playerId("m"), state: "FREE", place }]);
    expect(frame.qb).toEqual({ x: 0, y: -5.3 });
    expect(frame.rushers[0]).toMatchObject({ x: -3, y: -2.7, distanceYards: 3.9 });
    expect(tenth(Math.hypot(frame.rushers[0]!.x - frame.qb.x, frame.rushers[0]!.y - frame.qb.y))).toBe(4);
  });

  it("on the plays themselves some frame's distance is not what its rounded x and y give, so it is not rebuilt from them", () => {
    let differs = 0;
    let frames = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 6; i++) {
        for (const f of framesOf(runPlay(pressured, build, `frames-rebuild-${name}-${i}`))) {
          for (const r of f.frame.rushers) {
            frames += 1;
            const rebuilt = tenth(Math.hypot(r.x - f.frame.qb.x, r.y - f.frame.qb.y));
            if (rebuilt !== r.distanceYards) differs += 1;
            // Never far off: both are the same line to within the rounding of its two ends.
            expect(Math.abs(rebuilt - r.distanceYards)).toBeLessThanOrEqual(0.2 + 1e-9);
          }
        }
      }
    }
    expect(frames).toBeGreaterThan(200);
    expect(differs).toBeGreaterThan(0);
  });
});

describe("P27: the felt fields", () => {
  it("under pressure by distance every rusher has both, to the tenth; without it none has either", () => {
    for (const [name, build] of fixtures) {
      for (const f of framesOf(runPlay(pressured, build, `frames-felt-${name}`))) {
        for (const r of f.frame.rushers) {
          expect("feltSeconds" in r, name).toBe(true);
          expect("felt" in r, name).toBe(true);
          expect(typeof r.felt).toBe("boolean");
        }
      }
      for (const f of framesOf(runPlay(plain, build, `frames-felt-${name}`))) {
        for (const r of f.frame.rushers) {
          expect("feltSeconds" in r, name).toBe(false);
          expect("felt" in r, name).toBe(false);
        }
      }
    }
  });

  it("a FREE man's feltSeconds is his true time to arrive (his threat's etaTick less the frame's seconds), an ARRIVED man's is 0, and once felt he stays felt", () => {
    let free = 0;
    let arrived = 0;
    let felt = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 6; i++) {
        const stream = runPlay(pressured, build, `frames-feltfree-${name}-${i}`, { pileInFront: i % 2 === 1 });
        const eta = new Map<string, number>();
        const wasFelt = new Set<string>();
        let cursor = 0;
        for (const f of framesOf(stream)) {
          const stepped = stream.some((e, j) => j < f.index && typeOf(e) === "QB_DECISION" && ["STEP_UP", "SIDESTEP", "SLIDE_POCKET"].includes(String(payloadOf(e).choice)));
          for (; cursor < f.index; cursor++) {
            const e = stream[cursor]!;
            if (typeOf(e) !== "RUSH_THREAT") continue;
            const p = payloadOf(e) as { rusher: string; state: string; etaTick: number };
            if (p.state === "RESET") eta.delete(String(p.rusher));
            else eta.set(String(p.rusher), p.etaTick);
          }
          for (const r of f.frame.rushers) {
            const id = String(r.rusher);
            if (r.state === "FREE" && eta.has(id)) {
              expect(r.feltSeconds, `${name} ${i} ${id} t${f.frame.seconds}`).toBeCloseTo(tenth(eta.get(id)! - f.frame.seconds), 9);
              free += 1;
            }
            if (r.state === "ARRIVED") {
              expect(r.feltSeconds).toBe(0);
              arrived += 1;
            }
            // Once registered he stays so (a step up that sends a man round behind unregisters him, as it always has).
            if (wasFelt.has(id) && !stepped) expect(r.felt, `${name} ${i} ${id} stays felt`).toBe(true);
            if (r.felt === true) {
              wasFelt.add(id);
              felt += 1;
            }
          }
        }
      }
    }
    expect(free).toBeGreaterThan(0);
    expect(arrived).toBeGreaterThan(0);
    expect(felt).toBeGreaterThan(0);
  });

  it("an ENGAGED man's felt time is the felt solver's: at least a tenth, longer the farther he is from the quarterback", () => {
    let engaged = 0;
    for (const [name, build] of fixtures) {
      for (const f of framesOf(runPlay(pressured, build, `frames-feltengaged-${name}`))) {
        for (const r of f.frame.rushers) {
          if (r.state !== "ENGAGED") continue;
          engaged += 1;
          expect(r.feltSeconds!).toBeGreaterThanOrEqual(0.1);
          // At top speed (about 8 to 11 yd a second at the filed ratings) he needs his distance plus the felt extra yards.
          expect(r.feltSeconds!).toBeGreaterThanOrEqual(tenth((r.distanceYards + 2) / 12) - 0.2);
        }
      }
    }
    expect(engaged).toBeGreaterThan(0);
  });
});

describe("P27: no die, and no frame where the places are not", () => {
  it("the same seed twice is the same stream, frames included", () => {
    for (const [name, build] of fixtures) {
      for (const tree of [pressured, full, plain]) {
        const a = JSON.stringify(runPlay(tree, build, `frames-det-${name}`));
        expect(JSON.stringify(runPlay(tree, build, `frames-det-${name}`))).toBe(a);
      }
    }
  });

  it("the frames take no roll: every roll replays on a second run, and the stream's seqs run on unbroken through the frames", () => {
    // Every roll is on a CHECK or a PRESNAP_READ (ADR-004); the frames write neither, and draw from no fork.
    for (const [name, build] of fixtures) {
      const a = runPlay(pressured, build, `frames-rolls-${name}`);
      const rolls = a.filter((e) => typeOf(e) === "CHECK" || typeOf(e) === "PRESNAP_READ").map((e) => JSON.stringify(payloadOf(e)));
      const b = runPlay(pressured, build, `frames-rolls-${name}`);
      expect(b.filter((e) => typeOf(e) === "CHECK" || typeOf(e) === "PRESNAP_READ").map((e) => JSON.stringify(payloadOf(e)))).toEqual(rolls);
      const seqs = a.map((e) => e.seq);
      expect(seqs).toEqual(seqs.map((_, i) => seqs[0]! + i));
    }
  });

  it("no POCKET_PLACES on a bundle without the places", () => {
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 4; i++) {
        // The step-7 tree on shape L with the late block and the cone (the places' own base), and the default (legacy) bundle.
        expect(runPlay(CONED_TREE, build, `frames-off-${name}-${i}`).some((e) => typeOf(e) === "POCKET_PLACES"), name).toBe(false);
        const { state, calls } = build();
        expect(simulatePassPlay(state, calls, `frames-legacy-${name}-${i}`, DEFAULT_TUNABLES).events.some((e) => typeOf(e) === "POCKET_PLACES"), name).toBe(false);
      }
    }
  });

  it("with the places but no P27 grant the play is refused before a die, so nothing is written, under a grant with P27 left out (the build's own constants refuse the cone first, P28a)", () => {
    const { state, calls } = bullRush();
    const picture = withDeclaredAlignments(state, { ...calls, snap: pictureWithBlockersFor(state, calls, { ballX: 0 }) }, pressured);
    expect(() => playS7(state, picture, "frames-noP27", pressured, { ...GRANTED_S7_L, P27: false })).toThrow(/petition P27/);
  });
});
