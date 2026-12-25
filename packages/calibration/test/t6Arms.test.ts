/**
 * ADR-089 THE SECOND GRADING AT T6, the arms' trees (M.12 R30, R31; AM-25): JFW is T6; F0 is `pocket-1.s5a`'s blocks on
 * T6's clock with the places and the push; H0W is `pocket-1.s6`'s with giving ground too; every base passes the engine's
 * closed sets and a refused variant is refused in the engine's words. And the selection commit's R-1 command.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { applyTunablePatch, DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { placesOf, TUNE_GRID_IDS } from "../src/pocket/distanceArms.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import {
  checkStamp,
  overlayDigestOf,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S5B_DIGEST,
  POCKET_1_S5B_OVERLAY,
  POCKET_1_S5B_R,
  POCKET_1_S6_OUTS,
  rulesTunables,
  step5Bundle,
  step5OverlayAt,
  step6OverlayAt,
  withOverlay,
  POCKET_1_S2_LEAVES,
  POCKET_1_S2_FORCING,
} from "../src/pocket/rules.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import { runSelectionDigests, SELECTION_DIGEST_IDS, SELECTION_DIGESTS_FORMAT, SELECTION_DIRTY_REFUSAL, selectionDigestsCommand } from "../src/pocket/step5bSecond.js";
import { TUNE_CONE_FREE_BASE, TUNE_F0_FILE, TUNE_F2_FILE, TUNE_RECORDS } from "../src/pocket/step5bTune.js";
import { buildT6Arm, buildT6Arms, onF0, SECOND_TWIN_IDS, t6Arm, t6Dials, T6_ARM_ID, T6_ARM_IDS } from "../src/pocket/t6Arms.js";
import { windowDefs } from "../src/pocket/step5bArms.js";

const PKG = join(import.meta.dirname, "..");
const json = (file: string): any => JSON.parse(readFileSync(join(PKG, file), "utf8"));
const tmp = mkdtempSync(join(tmpdir(), "adr089-t6-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const dials = (t: Tunables): Omit<Tunables, "engineRules"> => {
  const { engineRules: _s, ...rest } = t;
  return rest;
};
/** A tree without `pocket`'s sight, feel and (for F0) outs blocks, and without the named places leaves. */
function without(t: Tunables, blocks: readonly ("sight" | "feel" | "outs")[], leaves: readonly ("pressure" | "giveGround")[]): unknown {
  const tree = JSON.parse(JSON.stringify(dials(t))) as { pocket: Record<string, any> };
  for (const b of blocks) delete tree.pocket[b];
  for (const l of leaves) delete tree.pocket["places"][l];
  return tree;
}

describe("T6 (M.11 R28) and its dials", () => {
  it("is the tune record's winner, at the recorded fits and F1's cone", () => {
    const record = json(TUNE_RECORDS[1]);
    expect(record.pick.winner).toBe(T6_ARM_ID);
    expect(t6Dials()).toEqual({ R: 6, coneFreeBase: TUNE_CONE_FREE_BASE, extraYards: json(TUNE_F0_FILE).fitted.extraYards, pressureFeltSeconds: json(TUNE_F2_FILE).fitted.pressureFeltSeconds });
    expect(t6Dials()).toMatchObject({ extraYards: -0.53125, pressureFeltSeconds: 0.9, coneFreeBase: 87.5 });
    expect(POCKET_1_S5B_R).toBe(t6Dials().R);
  });

  it("R-9's twin is T3 to T10 again", () => expect([...SECOND_TWIN_IDS]).toEqual([...TUNE_GRID_IDS]));
});

const ON_F0: readonly string[] = ["H7W", "H8W", "H9W", "H10W", "H11W", "H12W"];

describe("T6 on each base (M.12 R30, R34)", () => {
  const t6 = t6Arm();

  it("JFW is T6's own tree: the same tunables and overlay digest", () => {
    const jfw = buildT6Arm("JFW");
    expect(jfw.tunables).toEqual(t6.tunables);
    expect(jfw.overlayDigest).toBe(t6.overlayDigest);
    expect(jfw.tunablesDigest).toBe(t6.tunablesDigest);
  });

  it("F0 is pocket-1.s5a's blocks on R = 6 with the places and the push, and is pocket-1.s5b's bundle", () => {
    const f0 = buildT6Arm("F0");
    expect(f0.tunables).toEqual(rulesTunables("pocket-1.s5b"));
    expect(f0.rules).toBe("pocket-1.s5b");
    expect(f0.overlayDigest).toBe(POCKET_1_S5B_DIGEST);
    expect(overlayDigestOf(f0.tunables)).toBe(POCKET_1_S5B_DIGEST);
    const { places, ...pocket } = f0.tunables.pocket;
    expect(Object.keys(places!)).toEqual(["qb", "pile", "run", "push"]);
    // Less the places, it is s5a's overlay on the clock and nothing else.
    const clockOnly = step5Bundle("pocket-1.s5a", POCKET_1_S5A_LEAVES!, step5OverlayAt({ repClock: { fullExpressionSeconds: 6 } }));
    expect(dials({ ...f0.tunables, pocket } as Tunables)).toEqual(dials(clockOnly));
    expect("beatClock" in POCKET_1_S5B_OVERLAY!).toBe(false);
    expect({ ...POCKET_1_S5B_OVERLAY, repClock: undefined, pocket: undefined }).toEqual({ ...step5OverlayAt({ repClock: { fullExpressionSeconds: 6 } }), repClock: undefined, pocket: undefined });
  });

  it("H0W is pocket-1.s6's blocks on the same clock with the same places and giving ground", () => {
    const h0 = buildT6Arm("H0W");
    expect(h0.rules).toBe("pocket-1.s6");
    const { places, ...pocket } = h0.tunables.pocket;
    expect(Object.keys(places!).sort()).toEqual(["giveGround", "pile", "push", "qb", "run"]);
    expect(h0.tunables.pocket.outs).toEqual(POCKET_1_S6_OUTS);
    const clockOnly = withOverlay([...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES!].reduce(applyTunablePatch, DEFAULT_TUNABLES), "pocket-1.s6", step6OverlayAt({ repClock: { fullExpressionSeconds: 6 } }), POCKET_1_S2_FORCING);
    expect(dials({ ...h0.tunables, pocket } as Tunables)).toEqual(dials(clockOnly));
    const { giveGround: _g, ...rest } = places!;
    expect(rest).toEqual(buildT6Arm("F0").tunables.pocket.places);
  });

  it("subtracting step 7's and step 6's pieces from T6 gives F0 and H0W", () => {
    // H0W's outs are step 6's own (its SEEN); T6's are step 7's, so the outs block is taken from both.
    expect(without(t6.tunables, ["sight", "feel", "outs"], ["pressure"])).toEqual(without(buildT6Arm("H0W").tunables, ["outs"], []));
    expect(without(t6.tunables, ["sight", "feel", "outs"], ["pressure", "giveGround"])).toEqual(without(buildT6Arm("F0").tunables, [], []));
  });

  it("H7W to H12W are built on F0 with no giving ground, H13W to H15W and H0MW on H0W (M.12 R34)", () => {
    const f0 = buildT6Arm("F0").tunables.pocket.places;
    const h0 = buildT6Arm("H0W").tunables.pocket.places;
    for (const d of windowDefs()) {
      if (d.kind !== "S6" || d.id === "H0W") continue;
      const a = buildT6Arm(d.id);
      expect(onF0(d), d.id).toBe(ON_F0.includes(d.id));
      expect(a.tunables.pocket.places, d.id).toEqual(ON_F0.includes(d.id) ? f0 : h0);
      expect(a.tunables.pocket.outs, d.id).toBeDefined();
    }
  });

  it("the R34 revision moves none of F0, H0W and JFW: their overlays are R-1's, and POCKET_1_S5B_DIGEST holds", () => {
    expect(POCKET_1_S5B_DIGEST).toBe("fnv1a:3ccab513");
    expect(["F0", "H0W", "JFW"].map((id) => buildT6Arm(id).overlayDigest)).toEqual([POCKET_1_S5B_DIGEST, "fnv1a:62ad67bf", "fnv1a:f0954996"]);
    expect(["F0", "H0W", "JFW"].map((id) => buildT6Arm(id).tunablesDigest)).toEqual(["fnv1a:8a0474bc", "fnv1a:5f44aaf0", "fnv1a:24cab346"]);
  });

  it("every winner-side arm builds and passes the engine's closed sets; the felt pressure and the cone only where the registration is LOOKS", () => {
    const arms = buildT6Arms();
    expect(T6_ARM_IDS).toEqual(["F0", ...windowDefs().map((d) => d.id)]);
    expect(arms.size).toBe(T6_ARM_IDS.length - 2);
    for (const [id, a] of arms) {
      expect(a.tunables.passRush.repClock, id).toEqual({ fullExpressionSeconds: 6 });
      const looks = a.tunables.pocket.sight?.registration?.kind === "LOOKS";
      expect(a.tunables.pocket.places?.pressure !== undefined, id).toBe(looks);
      expect(a.tunables.pocket.sight?.cone !== undefined, id).toBe(looks);
      expect(a.tunables.pocket.places?.giveGround !== undefined, id).toBe(id !== "F0" && !ON_F0.includes(id));
      expect(a.tunables.pocket.places?.push, id).toBeDefined();
      if (looks) expect(a.tunables.pocket.places!.pressure, id).toEqual(t6.tunables.pocket.places!.pressure);
    }
    expect(["J2W", "J2RW", "J10W"].map((id) => arms.get(id)!.tunables.pocket.places!.pressure)).toEqual([undefined, undefined, undefined]);
  });

  it("a refused variant is refused in the engine's words: the felt pressure on F0 or H0W", () => {
    const pressure = placesOf("ALL", 0.9, { extraYards: -0.53125 }).pressure!;
    const words = "pocket.places.pressure without the sight block's registration LOOKS (pocket.sight.registration): a man in his block is looked for like any other";
    const engine = readFileSync(join(PKG, "..", "engine", "src", "sim", "pocketRules.ts"), "utf8");
    for (const id of ["F0", "H0W"]) {
      const a = buildT6Arm(id);
      const places = { ...a.tunables.pocket.places!, pressure };
      const tree = { ...a.tunables, pocket: { ...a.tunables.pocket, places } } as Tunables;
      const stamped = { ...tree, engineRules: { name: a.rules, overlayDigest: overlayDigestOf(tree) } } as Tunables;
      // Under the one name that admits the felt pressure, the dial check refuses the tree in the engine's own sentence (the
      // mirror's, held to the engine's source here).
      const s7 = { ...tree, engineRules: { name: "pocket-1.s7", overlayDigest: overlayDigestOf(tree) } } as Tunables;
      expect(() => checkStamp(s7, "pocket-1.s7", id), id).toThrow(words);
      expect(engine.includes("}.pressure without the sight block's registration LOOKS (pocket.sight.registration): a man in his block is looked for like any other"), id).toBe(true);
      // Calibration's mirror refuses it under the base's name, before any game.
      expect(() => checkStamp(stamped, a.rules as "pocket-1.s5b", id), id).toThrow(`${a.rules} carries no felt pressure (pocket.places.pressure)`);
    }
  });

  it("every winner-side arm plays a golden game a league (the engine accepts each tree)", () => {
    for (const [id, a] of buildT6Arms()) {
      let events = 0;
      for (const league of GOLDEN_LEAGUES) goldenGames(league, (o) => { events += o.events.length; }, { tunables: a.tunables, callerVersion: "v7", first: 1 });
      expect(events, id).toBeGreaterThan(0);
    }
  }, 600_000);
});

describe("R-1 at the selection commit (pocket --step 5b --pass 2 --digests)", () => {
  const env = { commit: "test", fingerprint: "test", dirty: false };

  it("parses with --out alone", () => {
    expect(parsePocketArgs(["--step", "5b", "--pass", "2", "--digests", "--out", "d.json"], "/")).toEqual({ step: "5b", pass: 2, digests: true, out: "/d.json" });
    expect(() => parsePocketArgs(["--step", "5b", "--pass", "1", "--digests", "--out", "d.json"], "/")).toThrow(/--digests/);
    expect(() => parsePocketArgs(["--step", "5b", "--pass", "2", "--digests"], "/")).toThrow(/--out/);
  });

  it("writes F0's, H0W's and JFW's folds (one game a league here)", () => {
    const out = join(tmp, "digests.json");
    selectionDigestsCommand({ step: "5b", pass: 2, digests: true, out }, () => undefined, { env, first: 1 });
    const d = JSON.parse(readFileSync(out, "utf8"));
    expect(d.format).toBe(SELECTION_DIGESTS_FORMAT);
    expect(Object.keys(d.arms)).toEqual([...SELECTION_DIGEST_IDS]);
    expect(d.arms.F0.overlayDigest).toBe(POCKET_1_S5B_DIGEST);
    expect(d.arms.F0.leagues.gen.unstripped.first10.events).toBeGreaterThan(0);
  }, 600_000);

  it("is refused on a dirty tree and over a committed record", () => {
    const paths = { filedPath: join(PKG, FILED_PATH), amendmentsPath: join(PKG, AMENDMENTS_PATH), node: "v0" };
    expect(() => runSelectionDigests({ ...paths, env: { ...env, dirty: true } })).toThrow(SELECTION_DIRTY_REFUSAL);
    expect(() => selectionDigestsCommand({ step: "5b", pass: 2, digests: true, out: join(PKG, "reports/adr-089-step6.json") }, () => undefined, { env })).toThrow(/would write over committed records/);
  });
});
