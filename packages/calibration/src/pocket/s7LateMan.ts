/**
 * ADR-089 step 7: STEP 3'S LATE-MAN CHECK, READ ON A STEP-7 STREAM (step-7 plan §3.2; V-04, D-t;
 * CHOSEN).
 *
 * Step 3's `lateBlockCheck` (`s3Stream.ts`, not changed: step 3's records and folds are final) asks
 * that every `RUSH_THREAT` of the late man keep his origin and name the touching CHECK. On a step-7
 * stream a won dodge publishes his threat DELAYED naming the `:dodge` CHECK (2.4, P15.5), so step 7's
 * harness does not run step 3's check there. Where step 7 needs that reading, this fold runs step 3's
 * check with only his first publication's `rollRef` read, as `s4Stream.ts` reads a man's first threat
 * (its `first` record): each later publication of his is read as naming what his first one names.
 * Every other part of step 3's check reads as step 3's does: his origin on every publication, no
 * threat before his beat tick, his TRAVELLING on the late tick that beats his block, the beat's place,
 * the late ticks, no rep and no jitter roll for him. On a play whose `PLAY_START.rules` does not read
 * step 7's facts (`readsStep7Facts`) it is step 3's check itself, on the play as it stands.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { readsStep7Facts } from "./rules.js";
import type { S1Play } from "./s1Stream.js";
import { lateBlockCheck, type LateBlockFold } from "./s3Stream.js";

/**
 * The play as step 7's late-man reading sees it: on a step-7 play, every `RUSH_THREAT` after a man's
 * first carries his first publication's `rollRef`; every other event, and every play of an earlier
 * stamp, as it stands. A new play; the input is not touched.
 */
export function firstRollRefView(play: S1Play): S1Play {
  if (!readsStep7Facts(play.rules?.name)) return play;
  const first = new Map<string, string>();
  const events: MatchEventEnvelope[] = play.events.map((env) => {
    if (env.event.type !== "RUSH_THREAT") return env;
    const p = env.event.payload;
    const rusher = String(p.rusher);
    const named = first.get(rusher);
    if (named === undefined) {
      first.set(rusher, p.rollRef);
      return env;
    }
    if (p.rollRef === named) return env;
    return { ...env, event: { ...env.event, payload: { ...p, rollRef: named } } } as MatchEventEnvelope;
  });
  return { ...play, events };
}

/** Step 3's late-man check on a step-7 stream, reading only each man's first publication's `rollRef`. */
export function lateBlockCheckS7(fold: LateBlockFold, play: S1Play, tunables: Tunables): void {
  lateBlockCheck(fold, firstRollRefView(play), tunables);
}
