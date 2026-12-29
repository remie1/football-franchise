/**
 * The sudden block clock (shape S, `passRush.beatClock`) is deleted (ADR-089 M.12). No calibration path
 * plays it: its builds are refused by name, the lanes that play its arms refuse before anything plays, and a
 * tree naming the clock is refused. Their names, overlay digests and pins stay as records, and they replay
 * at `LAST_COMMIT_WITH_SHAPE_S`. What stands on shape L plays no sudden-clock check, die or tick.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { parseExportArgs } from "../src/export/cli.js";
import { pass2Command } from "../src/pocket/step5bPass2.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { parsePocketArgs, pocketCommand } from "../src/pocket/step0.js";
import {
  checkStamp,
  ENGINE_RULES,
  engineRulesDigestOf,
  engineRulesNamed,
  LAST_COMMIT_WITH_SHAPE_S,
  POCKET_1_S5B_RULES,
  rulesOfSave,
  rulesTunables,
  SHAPE_S_RULES,
  step5OverlayAt,
} from "../src/pocket/rules.js";
import { buildT6Arm } from "../src/pocket/t6Arms.js";
import { seasonRules } from "../src/season/stamp.js";

const WORDS = new RegExp(`runs shape S \\(the sudden block clock\\), which was deleted under ADR-089 M\\.12 and replays at commit ${LAST_COMMIT_WITH_SHAPE_S}\\. Nothing has played`);

describe("the builds on the sudden clock, by name", () => {
  it("are pocket-1.s1 to s4, s5a, s6 and s7; this build has legacy, pocket-1.s5b, s6l, s7l, s7j, s8a, s8b, s9, s9w, s9t, s9h and s9c", () => {
    expect(LAST_COMMIT_WITH_SHAPE_S).toBe("29f847ef");
    expect([...SHAPE_S_RULES]).toEqual(["pocket-1.s1", "pocket-1.s2", "pocket-1.s3", "pocket-1.s4", "pocket-1.s5a", "pocket-1.s6", "pocket-1.s7"]);
    expect([...ENGINE_RULES]).toEqual(["legacy", "pocket-1.s5b", "pocket-1.s6l", "pocket-1.s7l", "pocket-1.s7j", "pocket-1.s8a", "pocket-1.s8b", "pocket-1.s9", "pocket-1.s9w", "pocket-1.s9t", "pocket-1.s9h", "pocket-1.s9c"]);
  });

  it("keep their recorded overlay digests", () => {
    expect(SHAPE_S_RULES.map((n) => engineRulesDigestOf(n))).toEqual([
      "fnv1a:69a7cc48",
      "fnv1a:03754f60",
      "fnv1a:c4462712",
      "fnv1a:8edb4bad",
      "fnv1a:972b8b3b",
      "fnv1a:63141794",
      "fnv1a:d2ad1a66",
    ]);
  });

  it.each([...SHAPE_S_RULES])("%s is refused by the rules, a save, a season and an export, with the commit that replays it", (name) => {
    expect(() => engineRulesNamed(name, "season --engine-rules")).toThrow(WORDS);
    expect(() => rulesTunables(name)).toThrow(WORDS);
    expect(() => seasonRules(undefined, name)).toThrow(WORDS);
    expect(() => parseExportArgs(["--seed", "a", "--engine-rules", name])).toThrow(WORDS);
    const stamp = `${name}@${String(engineRulesDigestOf(name))}`;
    for (const engineRules of [stamp, name]) {
      expect(() => rulesOfSave({ engineRules })).toThrow(/runs shape S .* replays at commit 29f847ef/);
      expect(() => seasonRules({ playedWith: { engineRules } })).toThrow(/runs shape S/);
    }
  });

  it("legacy and pocket-1.s5b are named as before", () => {
    expect(rulesTunables("legacy")).toBe(DEFAULT_TUNABLES);
    expect(engineRulesNamed(POCKET_1_S5B_RULES, "w")).toBe(POCKET_1_S5B_RULES);
    expect(rulesTunables(POCKET_1_S5B_RULES).engineRules).toEqual({ name: "pocket-1.s5b", overlayDigest: "fnv1a:3ccab513" });
  });

  it("a tree naming passRush.beatClock is refused, stamped or not", () => {
    const tree = { ...DEFAULT_TUNABLES, passRush: { ...DEFAULT_TUNABLES.passRush, beatClock: {} } } as unknown as Tunables;
    expect(() => checkStamp(tree, "legacy", "w")).toThrow(WORDS);
    expect(() => step5OverlayAt({ beatClock: {} } as never)).toThrow(WORDS);
  });
});

describe("the lanes that play the sudden clock's arms refuse before anything plays", () => {
  const out = "/nonexistent/shape-s/x.json";
  const report = "/nonexistent/shape-s/x.md";

  it.each([
    ["--step", "1"],
    ["--step", "1", "--digests", "--out", out],
    ["--step", "2"],
    ["--step", "3"],
    ["--step", "3", "--part1"],
    ["--step", "4"],
    ["--step", "4", "--probes"],
    ["--step", "5a"],
    ["--step", "5a", "--fit", "--out", out],
    ["--step", "6"],
    ["--step", "6", "--digests", "--out", out],
    ["--step", "7"],
    ["--step", "5b", "--pass", "1"],
    ["--step", "5b", "--digests", "--out", out],
    ["--step", "5b", "--pass", "2", "--report", report, "--out", out],
  ])("pocket %s %s %s %s %s %s %s", async (...argv: string[]) => {
    expect(() => parsePocketArgs(argv, "/")).not.toThrow();
    await expect(pocketCommand(argv)).rejects.toThrow(WORDS);
  });

  it("the second pass's plays refuse a plan that holds an interim replay, the default plan among them", () => {
    expect(() => pass2Command({ step: "5b", pass: 2 }, () => undefined)).toThrow(/interim replays D1, F5, H0, J0, JF .* runs shape S/);
    expect(() => pass2Command({ step: "5b", pass: 2, arms: ["F0", "H0"] }, () => undefined)).toThrow(/interim replay H0 .* runs shape S/);
  });
});

describe("shape L's arms write nothing of the sudden clock's", () => {
  it.each(["F0", "H0W", "JFW"])("%s: no pass_rush_beat CHECK, no die but a d100 or d20, every pass_rush_tick with its rolls", (id) => {
    let ticks = 0;
    const bad: string[] = [];
    for (const league of ["flat", "gen"] as const) {
      goldenGames(
        league,
        (o) => {
          for (const { event } of o.events) {
            if (event.type !== "CHECK") continue;
            const c = event.payload as unknown as { readonly checkKind: string; readonly roll?: { readonly die: string }; readonly opposedRoll?: { readonly die: string } };
            if (c.checkKind === "pass_rush_beat") bad.push("pass_rush_beat");
            for (const r of [c.roll, c.opposedRoll]) if (r !== undefined && r.die !== "d100" && r.die !== "d20") bad.push(`die ${r.die}`);
            if (c.checkKind === "pass_rush_tick") {
              ticks += 1;
              if (c.roll === undefined) bad.push("a tick with no roll");
            }
          }
        },
        { tunables: buildT6Arm(id).tunables, callerVersion: "v7", first: 2 },
      );
    }
    expect(ticks).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  }, 300_000);
});
