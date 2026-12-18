/**
 * THE BULL RUSHER'S REGISTRATION ON SHAPE L (ADR-089 relocated step 5b, owner ruling Q1 of 2026-12-18 03:21:59Z;
 * `l-design.md` 2.1; the engine's `sim/sight.ts` `pushRegisteredOnL` and `sim/passPlay.ts`'s L registration site).
 *
 * On shape S a PUSH man is registered EARLY, with no look and no die, at his push window's first report, a tick placed
 * one breaking time before a break that is certain; step 7's readers rebuild that tick from S's beat tick
 * (`s7Stream.ts`'s `pushWindowTickOf`). The gradual clock (L) has no breaking time, and a PUSH rusher there is a POWER
 * rep that reported BLOCKER_BEATEN before it won (§4.0, F1 option (b)), so the engine registers him on the tick his
 * matchup FIRST reports BLOCKER_BEATEN (not two in a row; ruling Q1), when:
 *  - his move is POWER and his rep's latent margin (the `pass_rush_rep` CHECK) lies in the card's PUSH range (1 to 14);
 *  - he is not a twist's penetrator (the label would be THROUGH);
 *  - he has not yet won (no `RUSH_THREAT` of his has been published).
 *
 * The stream carries no event of the registration itself; it is read back from the matchup's `pass_rush_tick` CHECKs,
 * which carry the band and the actors (`[rusher, blocker]`). His alarm falls the first status tick after (report tick
 * plus one step, `alarmMomentOf`). No die is drawn; nothing here is graded.
 *
 * The fallback the owner filed (ruling Q1): "the second BEATEN report in a row" applies if more than a fifth of such
 * registrations are false alarms. `falseAlarmShare` reads that share: a registration whose man has no `RUSH_THREAT` in
 * the rest of the play (a false alarm), over all registrations.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";

/** The band a PUSH man is registered on (the engine's `L_PUSH_REGISTERS_AT_BAND`, tied to its source by a test). */
export const L_PUSH_REGISTERS_AT_BAND = "BLOCKER_BEATEN";

/** The line the owner's fallback reads: more than a fifth of registrations that are false alarms (ruling Q1). */
export const FALSE_ALARM_FALLBACK_SHARE = 0.2;

/** One bull rusher's registration on shape L, read from the stream. */
export interface LPushRegistration {
  readonly rusher: string;
  /** The tick of the first BLOCKER_BEATEN report. */
  readonly tick: number;
  /** The index of that report's `pass_rush_tick` CHECK in the play's slice; he stands registered just after it (`index + 0.5`). */
  readonly index: number;
  /** His rep's latent margin. */
  readonly margin: number;
  /** Whether any `RUSH_THREAT` of his follows in the play: false is a false alarm (no threat behind the registration). */
  readonly threatened: boolean;
}

type Rec = Readonly<Record<string, unknown>>;
const obj = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null ? (v as Rec) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/**
 * Every bull rusher registered on shape L in one play (`events` is the play's slice), in stream order. Empty on any
 * tree with no `passRush.repClock` (shape S, which `s7Stream.ts`'s window rule reads) or with no sight block (no
 * registration is made: the engine registers only under the sight block), and on any play with no step-7 facts.
 */
export function lPushRegistrationsOf(events: readonly MatchEventEnvelope[], tunables: Tunables): readonly LPushRegistration[] {
  const card = tunables.passRush.approach;
  if (tunables.passRush.repClock === undefined || card === undefined || tunables.pocket.sight === undefined) return [];
  const start = events.find((e) => e.event.type === "PLAY_START");
  const payload = obj(start === undefined ? undefined : (start.event as { readonly payload?: unknown }).payload);
  const defense = obj(payload?.["defense"]);
  const move = new Map<string, string>();
  for (const r of Array.isArray(defense?.["rush"]) ? (defense!["rush"] as readonly unknown[]) : []) {
    const rusher = str(obj(r)?.["rusher"]);
    const m = str(obj(r)?.["move"]);
    if (rusher !== undefined && m !== undefined) move.set(rusher, m);
  }
  const penetrators = new Set<string>();
  for (const s of Array.isArray(defense?.["stunts"]) ? (defense!["stunts"] as readonly unknown[]) : []) {
    const p = str(obj(s)?.["penetrator"]);
    if (p !== undefined) penetrators.add(p);
  }
  const margin = new Map<string, number>();
  const beaten = new Set<string>();
  const threatedBefore = new Set<string>();
  const threatIndexes = new Map<string, number[]>();
  const found: { rusher: string; tick: number; index: number; margin: number }[] = [];
  let tick = 0;
  events.forEach(({ event }, index) => {
    const e = event as { readonly type: string; readonly payload?: unknown };
    const p = obj(e.payload) ?? {};
    if (e.type === "TICK") {
      tick = num(p["tick"]) ?? tick;
      return;
    }
    if (e.type === "RUSH_THREAT") {
      const r = str(p["rusher"]);
      if (r !== undefined) {
        threatedBefore.add(r);
        threatIndexes.set(r, [...(threatIndexes.get(r) ?? []), index]);
      }
      return;
    }
    if (e.type !== "CHECK") return;
    const kind = p["checkKind"];
    const rusher = Array.isArray(p["actors"]) ? str((p["actors"] as readonly unknown[])[0]) : undefined;
    if (rusher === undefined) return;
    if (kind === "pass_rush_rep") {
      const m = num(p["margin"]);
      if (m !== undefined) margin.set(rusher, m);
      return;
    }
    if (kind !== "pass_rush_tick" || p["band"] !== L_PUSH_REGISTERS_AT_BAND) return;
    const first = !beaten.has(rusher);
    beaten.add(rusher);
    const m = margin.get(rusher);
    if (!first || threatedBefore.has(rusher) || m === undefined) return;
    if (move.get(rusher) !== "POWER" || m < card.pushMinMargin || m > card.pushMaxMargin || penetrators.has(rusher)) return;
    found.push({ rusher, tick, index, margin: m });
  });
  return found.map((f) => ({ ...f, threatened: (threatIndexes.get(f.rusher) ?? []).some((i) => i > f.index) }));
}

/** The false-alarm share of a set of registrations: those with no threat behind them, over all, or `null` for none. */
export function falseAlarmShare(registrations: readonly Pick<LPushRegistration, "threatened">[]): number | null {
  return registrations.length === 0 ? null : registrations.filter((r) => !r.threatened).length / registrations.length;
}
