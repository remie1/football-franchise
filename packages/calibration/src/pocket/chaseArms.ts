/**
 * ADR-089 THE SACK FIX: THE ARMS (M.42 R130; AM-34).
 *
 *  - **SF0** `pocket-1.s9h`'s tree (the timing step's harness arm X5), by its own name, so R-1 can hold it to the name's pins.
 *  - **SF1** part 1: the chase and the room (`pocket.chase.run` and `.room`).
 *  - **SF2** part 2: the takeoff (`pocket.chase.takeoff`).
 *  - **SF3** both, graded.
 *
 * SF1 to SF3 are SF0's build with `pocket.chase` on it, stamped `pocket-1.s7` (the harness's tag). Their blocks differ in
 * the `on` switches alone: every other leaf is `POCKET_CHASE_START`. SF3 is named `pocket-1.s9c` once R-1 has played;
 * until then no build names it (`chaseNamed`).
 */
import { stableDigest } from "../harness/digest.js";
import { chaseBundle, ENGINE_RULES, overlayDigestOf, POCKET_1_S7_RULES, POCKET_CHASE_START, rulesTunables, type ChaseBlock, type StampedRules } from "./rules.js";
import { buildTimingArm, type TimingArm, type TimingArmOptions } from "./timingArms.js";

export const CHASE_ARM_IDS = Object.freeze(["SF0", "SF1", "SF2", "SF3"] as const);
export type ChaseArmId = (typeof CHASE_ARM_IDS)[number];
/** The name R130 gives SF3. */
export const CHASE_RULES = "pocket-1.s9c";
export const CHASE_NAMED_ARM: ChaseArmId = "SF3";

export const CHASE_ENTRY = "AM-34";
/** The sack fix's view of the amendments file: every entry filed by step 10, cut after AM-34. */
export const CHASE_AMENDMENTS_PIN = "fnv1a:9585e44f";

export const isChaseArmId = (v: string): v is ChaseArmId => (CHASE_ARM_IDS as readonly string[]).includes(v);

/** Each arm's switches; SF0 carries no block. */
export const CHASE_PARTS: Readonly<Record<ChaseArmId, { readonly run: boolean; readonly room: boolean; readonly takeoff: boolean } | undefined>> = Object.freeze({
  SF0: undefined,
  SF1: { run: true, room: true, takeoff: false },
  SF2: { run: false, room: false, takeoff: true },
  SF3: { run: true, room: true, takeoff: true },
});

/** An arm's block; `undefined` for SF0. */
export function chaseBlockOf(id: ChaseArmId): ChaseBlock | undefined {
  const parts = CHASE_PARTS[id];
  if (parts === undefined) return undefined;
  return Object.freeze({
    run: Object.freeze({ ...POCKET_CHASE_START.run, on: parts.run }),
    room: Object.freeze({ ...POCKET_CHASE_START.room, on: parts.room }),
    takeoff: Object.freeze({ on: parts.takeoff }),
  });
}

/** Whether this build names `pocket-1.s9c` (`ENGINE_RULES`). */
export const chaseNamed = (): boolean => (ENGINE_RULES as readonly string[]).includes(CHASE_RULES);

export type ChaseArm = Omit<TimingArm, "id"> & { readonly id: ChaseArmId };

export type ChaseArmOptions = Pick<TimingArmOptions, "feel" | "outs" | "harness">;

export function buildChaseArm(id: ChaseArmId, o: ChaseArmOptions = {}): ChaseArm {
  if (!isChaseArmId(id)) throw new RangeError(`the chase arms: ${String(id)} is not an arm (${CHASE_ARM_IDS.join(", ")})`);
  const base = buildTimingArm("X5", { ...(o.feel === undefined ? {} : { feel: o.feel }), ...(o.outs === undefined ? {} : { outs: o.outs }), ...(o.harness === undefined ? {} : { harness: o.harness }) });
  let rules: StampedRules = base.rules;
  let tunables: TimingArm["tunables"] = base.tunables;
  const block = chaseBlockOf(id);
  if (block !== undefined) {
    if (id === CHASE_NAMED_ARM && chaseNamed() && o.harness !== true) {
      rules = CHASE_RULES as StampedRules;
      tunables = rulesTunables(rules);
      if (stableDigest(tunables.pocket.chase) !== stableDigest(block)) {
        throw new Error(`the chase arms: ${CHASE_RULES}'s block ${JSON.stringify(tunables.pocket.chase)} is not ${id}'s ${JSON.stringify(block)}`);
      }
    } else {
      rules = POCKET_1_S7_RULES;
      tunables = chaseBundle(block);
    }
  }
  const stamped = tunables.engineRules?.overlayDigest;
  const { overlayDigest: _overlay, ...rest } = base as unknown as Record<string, unknown>;
  void _overlay;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-34's ${id}`,
    rules,
    tunables,
    digest: overlayDigestOf(tunables),
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
  }) as unknown as ChaseArm;
}
