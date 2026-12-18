/**
 * ADR-089 step 7 on shape L (E6): the event vocabulary. The L build adds no event, type, field or channel
 * (`l-design.md` 2.4): under J0 and JF on L every word of the stream is its base's or one of the first half's
 * (the dodge's two bands, a live hit unseen), and the registration leaves no event of its own (its `pocket_feel`
 * and `pocket_sense` records reach the recorder only).
 */
import { describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { withOuts } from "./step6Fixtures.js";
import { J0L_TUNABLES, JFL_TUNABLES, OUTS_UNSEEN, S7LW_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import type { Tunables } from "../src/tunables.js";

const words = (events: readonly MatchEventEnvelope[], into: Set<string>): void => {
  for (const { event } of events) {
    into.add(`type:${event.type}`);
    into.add(`keys:${event.type}:${Object.keys(event.payload as object).join(",")}`);
    if (event.type === "CHECK") into.add(`check:${event.payload.checkKind}`);
    if (event.type === "CHECK" && event.payload.band !== undefined) into.add(`band:${event.payload.checkKind}:${event.payload.band}`);
    if (event.type === "QB_DECISION") into.add(`choice:${event.payload.choice}`);
    if (event.type === "THROWAWAY") into.add(`cause:${event.payload.cause}`);
    if (event.type === "POCKET_STATUS") into.add(`status:${event.payload.status}`);
    if (event.type === "RUSH_THREAT") into.add(`threat:${event.payload.state}`).add(`origin:${event.payload.origin}`).add(`approach:${event.payload.approach}`);
    if (event.type === "QB_HIT" && event.payload.seen !== undefined) into.add(`seen:${event.payload.seen}:${event.payload.approach === "BLOCKED" ? "blocked" : "live"}`);
  }
};
const FIRST_HALF = ["band:arrival_contest:QB_DODGES", "band:arrival_contest:RUSHER_CONNECTS", "seen:false:live"] as const;

describe("ADR-089 step 7 on shape L: the stream's words", () => {
  it("under J0 and JF on L, every word of the stream is its base's or one of the first half's; records reach the recorder only", () => {
    const trees: readonly (readonly [string, Tunables, Tunables, readonly string[]])[] = [
      ["J0", J0L_TUNABLES, withOuts(S7LW_TUNABLES, OUTS_UNSEEN), FIRST_HALF],
      ["JF at rest", JFL_TUNABLES, J0L_TUNABLES, FIRST_HALF],
    ];
    const recorded = new Set<string>();
    for (const [name, tunables, base, allowed] of trees) {
      const arm = new Set<string>();
      const baseWords = new Set<string>();
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 20; i++) {
          const { state, calls } = build();
          const play = playS7L(state, withDeclaredAlignments(state, calls, tunables), `l-vocabulary-${fixture}-${i}`, tunables);
          words(play.events, arm);
          for (const r of play.records) recorded.add(r.kind === "decision" ? `choice:${r.payload.choice}` : `check:${r.payload.checkKind}`);
        }
        for (let i = 0; i < 60; i++) {
          const { state, calls } = build();
          words(playS7L(state, withDeclaredAlignments(state, calls, base), `l-vocabulary-${fixture}-${i}`, base).events, baseWords);
        }
      }
      for (const w of [...arm].filter((x) => !baseWords.has(x))) expect(allowed as readonly string[], `${name}: ${w}`).toContain(w);
      for (const w of ["check:pocket_sense", "check:pocket_feel", "check:box_feel", "choice:SIDESTEP", "choice:SLIDE_POCKET"]) expect(arm.has(w), `${name}: ${w}`).toBe(false);
    }
    // The stand-ins' words reach the recorder: the looks' (and the bull rusher's registration's `:feel`) and the slide's.
    expect(recorded.has("check:pocket_sense")).toBe(true);
    expect(recorded.has("check:pocket_feel")).toBe(true);
  });
});
