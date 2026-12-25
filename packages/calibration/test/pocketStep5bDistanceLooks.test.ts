/**
 * The readers of steps 6 and 7 on a distance-build tree (ADR-089 AM-23 and AM-25; P28b): a `:felt` look at a man still
 * in his block, the cone's penalty on a look, and a scramble that starts at the quarterback's real depth.
 */
import { describe, expect, it } from "vitest";
import { dropOfCall } from "../src/pocket/freeRun.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { playersOfSnapshot } from "../src/pocket/m6Contact.js";
import { emptyM7LooksFold, foldM7LooksGame } from "../src/pocket/m7Sight.js";
import { scrambleDropOf } from "../src/pocket/s6Checks.js";
import { rollAuditProblems } from "../src/pocket/s7Checks.js";
import { playsOf } from "../src/pocket/throwClass.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { emptyX3Fold, foldX3Game, x3VerdictOf } from "../src/pocket/s7X3.js";
import { step7ArmDef } from "../src/pocket/arms.js";
import { buildT6Arm } from "../src/pocket/t6Arms.js";

describe("the step-7 readers on a distance-build tree (J0W)", () => {
  it("reads felt looks and the cone: the roll audit, the X3 guard and M7's restatement find nothing", () => {
    const tunables = buildT6Arm("J0W").tunables;
    const x3 = emptyX3Fold(step7ArmDef("J0")!, tunables);
    const m7 = emptyM7LooksFold();
    const problems: string[] = [];
    let felt = 0;
    let cone = 0;
    goldenGames(
      "gen",
      (o, snapshot) => {
        foldX3Game(x3, o.events, playersOfSnapshot(snapshot), tunables);
        foldM7LooksGame(m7, o.events, snapshot, tunables);
        for (const play of playsOf(o.events)) {
          const s7 = readS7Play(play.events, tunables);
          if (s7 === undefined) continue;
          problems.push(...rollAuditProblems(s7, tunables));
          felt += s7.looks.filter((l) => l.label === "felt").length;
          cone += s7.looks.filter((l) => l.cone !== undefined).length;
          for (const l of s7.looks) if (l.label === "felt") expect(l.feltSeconds, `${s7.playId} ${l.rusher}`).toBeDefined();
        }
      },
      { tunables, callerVersion: "v7", first: 2 },
    );
    expect(felt).toBeGreaterThan(0);
    expect(cone).toBeGreaterThan(0);
    expect(problems.slice(0, 5)).toEqual([]);
    expect(x3VerdictOf(x3)).toEqual({ verdict: "PASS", problems: [] });
    expect(x3.byLabel.felt).toBe(felt);
    expect(m7.realized?.restatementMismatches).toBe(0);
  }, 120_000);

  it("S-13 reads the start from the frame of the tick he left the pocket, and the card's drop with no frame", () => {
    const frame = (seconds: number, y: number): { type: string; payload: Record<string, unknown> } => ({ type: "POCKET_PLACES", payload: { seconds, qb: { x: 0, y }, rushers: [] } });
    const call = { offense: {} } as never;
    expect(scrambleDropOf([frame(0, -5), frame(0.5, -6.4), frame(1, -7.6), frame(1.5, -9)], 1, call)).toBe(8);
    expect(scrambleDropOf([frame(0.5, -6.4)], 0, call)).toBeUndefined();
    expect(scrambleDropOf([], 1, call)).toBe((() => {
      try {
        return dropOfCall(call);
      } catch {
        return undefined;
      }
    })());
  });
});
