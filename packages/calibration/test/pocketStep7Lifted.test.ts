/**
 * ADR-089 step 7: THE FIRST HALF'S READERS ON PLAYED STEP-7 GAMES (step-7 plan §3.2 K2; the
 * Orchestrator's FOR CAL-2 (1)).
 *
 * `pocketStep7Readers.test.ts` and `pocketStep7Rulings.test.ts` hold every step-7 reader on constructed
 * streams in the engine's shapes. This file reads the golden games the engine plays under J0 (every
 * part of the first half), J2 (the first look and the alarm), J6 (the contact choice alone) and J10
 * (the one roll), and holds, play for play:
 *
 *  - every dropback reads as a step-7 play under the arm's own registration kind (K14);
 *  - **M6:** every contact's records name one man, and the sack credit, man by man, is the statline's
 *    `defense.sacks`: a contact's sack goes to the man its own `:contact` CHECK, contest or `QB_HIT`
 *    names (FOR CAL-2 (1)(a)), any other sack as step 6's readers credit it;
 *  - **M4:** every `:alarm` CHECK is one FIRED alarm, and the reading finds no problem;
 *  - **M7 by looks** (the LOOKS arms): every drawn look's margin and band are the restatement's;
 *  - **step 3's late man,** read on his first publication's `rollRef` (`s7LateMan.ts`), passes;
 *  - **s4:** the fold finds no problem and the contest's rebuilt `from` is the hit's (a dodged man
 *    comes from BEHIND);
 *  - **M5:** every slide names a side, and a parity tie only on a clean slide;
 *  - step 2's folds read the streams with no problem, but its arrival falsifier, which holds only
 *    before step 4's contact (as `pocketStep6Lifted.test.ts` leaves it out);
 *  - **the floors** (R14 sight-3 and sight-5): the looks on a LOOKS arm, J0's slides and contact
 *    sacks, the late blocks where step 3's late block plays, the contacts credited to a man other than
 *    the last ARRIVED on their tick (J0 and J6, the sacks among them printed) and the lost dodges (J0
 *    and J10), each above 0 until the lift writes in its MEASURED count.
 *
 * FL3 is committed and the look target (50) is in the overlays (the bundle commit, 2026-12-16), so J0,
 * J2 and J6 play here; J10 stays skipped on P13r and P21r, which are held by name (`step7ArmRefusal`).
 * P13, P14, P15 and P21 are lifted. Each case is skipped with what holds it. This file first ran at the
 * bundle commit; its first finding is C-1 on a dodged man, read as the stand-in's staleness (below).
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { buildStep7Arm, step7ArmDef, step7ArmRefusal } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import { s4SackCreditOf, s6SackCreditOf, sackCreditsOf } from "../src/pocket/m3SackerMix.js";
import { emptyM4Step7Fold, foldM4Step7Game } from "../src/pocket/m4AlarmMix.js";
import { s7Slides } from "../src/pocket/m5Mirror.js";
import { emptyM6Step7Fold, foldM6Step7Play, s7ContactsOf } from "../src/pocket/m6Contact.js";
import { emptyM7LooksFold, foldM7LooksGame } from "../src/pocket/m7Sight.js";
import { emptyS2Folds, s2Checks, s2ContextOf, s2PlaysOf, s2Problems } from "../src/pocket/s2Stream.js";
import { s1PlaysOf } from "../src/pocket/s1Stream.js";
import { emptyLateBlockFold } from "../src/pocket/s3Stream.js";
import { emptyS4Fold, foldS4Game, s4PlaysOf, s4Problems } from "../src/pocket/s4Stream.js";
import { readS6Play } from "../src/pocket/s6Stream.js";
import { lateBlockCheckS7 } from "../src/pocket/s7LateMan.js";
import { readS7Play, registrationKindOf } from "../src/pocket/s7Stream.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { STEP7_AMENDMENTS_PIN } from "../src/pocket/step7.js";
import { playsOf, readDropback } from "../src/pocket/throwClass.js";

const ARMS = ["J0", "J2", "J6", "J10"] as const;
const GAMES = 10;

/** What holds an arm back: FL3's commit (plan §10.1 item 11) and the arm's own refusal (its targets, its petitions). */
function heldBy(id: string): string | undefined {
  const held = [
    ...(STEP7_AMENDMENTS_PIN === null ? ["FL3 is not committed (STEP7_AMENDMENTS_PIN is null), and no step-7 arm plays before it (step-7 plan §10.1 item 11)"] : []),
    ...[step7ArmRefusal(id)].filter((r): r is string => r !== undefined),
  ];
  return held.length === 0 ? undefined : held.join("; ");
}

describe("ADR-089 step 7: on played step-7 games the first half's readers agree with the stream and the statline (held on FL3 and the look target; J10 also on P13r and P21r)", () => {
  for (const id of ARMS) {
    const held = heldBy(id);
    it.skipIf(held !== undefined)(
      `${id}: every reader reads every play with no problem, and the sack credit is the statline's${held === undefined ? "" : `; skipped until FL3: ${held}`}`,
      () => {
        const arm = buildStep7Arm(step7ArmDef(id)!);
        const { tunables } = arm;
        const kind = registrationKindOf(tunables);
        const tally = { plays: 0, contacts: 0, contactSacks: 0, alarms: 0, looks: 0, slides: 0, lateBlocks: 0, creditNotLastArrived: 0, creditNotLastArrivedSacks: 0, sidestepLost: 0, c1OnDodge: 0 };
        for (const league of GOLDEN_LEAGUES) {
          goldenGames(
            league,
            (o, snapshot) => {
              const events = o.events as readonly MatchEventEnvelope[];
              const where = `${id} ${league} ${o.seed}`;
              const m6 = emptyM6Step7Fold();
              const credits = new Map<string, number>();
              for (const slice of playsOf(events)) {
                const d = readDropback(slice);
                if (d === undefined) continue;
                const s7 = readS7Play(slice.events, tunables);
                expect(s7, `${where} ${slice.playId}`).toBeDefined();
                expect(s7!.registration, `${where} ${slice.playId}`).toBe(kind);
                tally.plays += 1;
                const c = s7ContactsOf(s7!);
                expect(c.problems, `${where} ${slice.playId}: M6's records`).toEqual([]);
                foldM6Step7Play(m6, s7!);
                for (const x of c.contacts) {
                  // The two men (R14 sight-3): a contact credited to a man other than the last ARRIVED on its tick, a tick with none ARRIVED apart.
                  if (x.lastArrived !== undefined && x.lastArrived !== x.rusher) {
                    tally.creditNotLastArrived += 1;
                    if (x.sacked) tally.creditNotLastArrivedSacks += 1;
                  }
                  if (x.branch === "SIDESTEP_LOST") tally.sidestepLost += 1;
                }
                for (const s of s7Slides(s7!, d)) {
                  tally.slides += 1;
                  expect(s.direction === "LEFT" || s.direction === "RIGHT", `${where} ${slice.playId}: a slide names its side`).toBe(true);
                  if (s.parityTie) expect(s.clean, `${where} ${slice.playId}: a parity tie only on a clean slide`).toBe(true);
                }
                if (!d.sacked) continue;
                const sacking = c.contacts.filter((x) => x.sacked);
                const contactSack = sacking[sacking.length - 1];
                if (contactSack !== undefined) {
                  tally.contactSacks += 1;
                  credits.set(contactSack.rusher, (credits.get(contactSack.rusher) ?? 0) + 1);
                  continue;
                }
                const s6 = readS6Play(slice.events, tunables);
                const own = s6 === undefined ? undefined : s6SackCreditOf(d, s6);
                const other = own === null ? undefined : (own ?? s4SackCreditOf(d) ?? sackCreditsOf(d));
                if (other !== undefined) credits.set(other.last, (credits.get(other.last) ?? 0) + 1);
              }
              tally.contacts += m6.contacts;
              const byMan = (m: ReadonlyMap<string, number>): Record<string, number> => Object.fromEntries([...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
              const statCredits = new Map(o.statlines.filter((s) => s.defense.sacks > 0).map((s) => [String(s.player), s.defense.sacks]));
              expect(byMan(credits), `${where}: the sack credit, man by man, is the statline's defense.sacks`).toEqual(byMan(statCredits));
              // M4: every :alarm CHECK is one FIRED alarm.
              const m4 = emptyM4Step7Fold();
              foldM4Step7Game(m4, events, tunables);
              expect(m4.problems, `${where}: M4's step-7 reading`).toEqual([]);
              const alarmChecks = events.filter((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pocket_movement" && e.event.payload.roll.rngLabel.endsWith(":alarm")).length;
              expect(m4.fired, `${where}: one FIRED alarm a :alarm CHECK`).toBe(alarmChecks);
              tally.alarms += alarmChecks;
              // M7 by looks: the looks against their restatement (the LOOKS arms).
              const m7 = emptyM7LooksFold();
              foldM7LooksGame(m7, events, snapshot, tunables);
              if (kind === "LOOKS") {
                expect(m7.problems, `${where}: M7's realized sight`).toEqual([]);
                expect(m7.realized?.restatementMismatches ?? 0, where).toBe(0);
                tally.looks += m7.realized?.looks.n ?? 0;
              }
              // Step 3's late man, read on his first publication's rollRef.
              const late = emptyLateBlockFold();
              for (const play of s1PlaysOf(events)) lateBlockCheckS7(late, play, tunables);
              expect(late.problems, `${where}: step 3's late man on a step-7 stream`).toEqual([]);
              tally.lateBlocks += late.lateBlocks;
              // s4: the fold, and the dodged man from BEHIND.
              const s4 = emptyS4Fold();
              foldS4Game(s4, events, tunables);
              // C-1 compares the legacy stand-in (an ARRIVED threat before the release, `collect.ts`) with the QB_HIT
              // construct. A won SIDESTEP at the contact site (plan 2.3's contact loop: "a win ends his contact"; 2.4:
              // "no QB_HIT") leaves a man already published ARRIVED with no contact, so the stand-in counts the dropback
              // and no ARRIVAL or SHED hit does: the stand-in's staleness (as step 6's CF-2 counters), counted here. The
              // hold is exactly that case: a play with a won `:dodge` whose rusher's last publication before the CHECK is
              // ARRIVED. A lost dodge (ARRIVED, then a `:contest` and its hit) and a won dodge at an alarm (a man not yet
              // arrived, DELAYED) are no staleness, so a C-1 line on a play with only those fails. Every other step-4
              // problem is held to none.
              const dodged = new Set<string>();
              for (const slice of playsOf(events)) {
                const last = new Map<string, string>();
                for (const e of slice.events) {
                  const x = e.event;
                  if (x.type === "RUSH_THREAT") last.set(String(x.payload.rusher), String(x.payload.state));
                  else if (x.type === "CHECK" && x.payload.checkKind === "arrival_contest" && x.payload.roll.rngLabel.endsWith(":dodge") && x.payload.band === "QB_DODGES") {
                    const label = x.payload.roll.rngLabel;
                    const rusher = label.slice(label.lastIndexOf("/") + 1, -":dodge".length);
                    if (last.get(rusher) === "ARRIVED") dodged.add(String(slice.playId));
                  }
                }
              }
              const standInStale = (line: string): boolean => [...dodged].some((id) => line.includes(`play ${id}: C-1: the stand-in counts the dropback and QB_HIT ARRIVAL or SHED or a sack does not`));
              const s4Lines = s4Problems(s4);
              tally.c1OnDodge += s4Lines.filter(standInStale).length;
              expect(s4Lines.filter((l) => !standInStale(l)), `${where}: step 4's folds`).toEqual([]);
              for (const p of s4PlaysOf(events, tunables)) for (const x of p.contests) if (x.derivedFrom !== undefined && x.hit !== undefined) expect(x.hit.from, `${where} ${p.playId} ${x.rngLabel}`).toBe(x.derivedFrom);
              // Step 2's folds, but the arrival falsifier.
              const ctx = s2ContextOf(tunables, snapshot);
              const s2 = emptyS2Folds();
              for (const play of s2PlaysOf(events)) {
                s2Checks.liveSet(s2.liveSet, play, ctx);
                s2Checks.mustAct(s2.mustAct, play, ctx);
                s2Checks.warning(s2.warning, play, ctx);
                s2Checks.share(s2.share, play, ctx);
                s2Checks.desperation(s2.desperation, play, ctx);
                s2Checks.checkdown(s2.checkdown, play, ctx);
              }
              expect(s2Problems(s2).filter((p) => !p.startsWith("arrival (everyArrival)")), `${where}: step 2's folds`).toEqual([]);
            },
            { tunables, callerVersion: STEP1_CALLER, first: GAMES },
          );
        }
        process.stdout.write(`pocketStep7Lifted ${id}: ${JSON.stringify(tally)}\n`);
        expect(tally.plays).toBeGreaterThan(0);
        if (id !== "J6") expect(tally.alarms, `${id} draws the alarm`).toBeGreaterThan(0);
        if (id !== "J2") expect(tally.contacts, `${id} reads the contact choice`).toBeGreaterThan(0);
        // Not vacuous (R14 sight-3 and sight-5). Each floor is above 0 until the lift; the lift measures each
        // count on these games and writes it here, MEASURED with its kept log, the floor at about half of it.
        if (kind === "LOOKS") expect(tally.looks, `${id} draws looks`).toBeGreaterThan(0);
        if (id === "J0") {
          expect(tally.slides, "J0 slides").toBeGreaterThan(0);
          expect(tally.contactSacks, "J0 sacks at a contact").toBeGreaterThan(0);
        }
        if (tunables.blitzPickup.lateBlock !== undefined) expect(tally.lateBlocks, `${id} plays step 3's late block`).toBeGreaterThan(0);
        // The two men's credit (R14 sight-3; m6-contactof-reader): on J0 and J6, each contact's credit read against the last ARRIVED.
        if (id === "J0" || id === "J6") expect(tally.creditNotLastArrived, `${id} credits a contact to a man other than the last ARRIVED`).toBeGreaterThan(0);
        // The lost dodge (R14 sight-3; i11-outcomes-4-cal): on J0 and J10, not J6, whose tree has no sidestep block (arms.ts's J6 row).
        if (id === "J0" || id === "J10") expect(tally.sidestepLost, `${id} loses a dodge`).toBeGreaterThan(0);
      },
      1_800_000,
    );
  }
});
