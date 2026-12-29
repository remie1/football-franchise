/**
 * §17.1 debug printout, rendered PURELY from the event stream.
 *
 * The only inputs are `MatchEventEnvelope[]` and a name lookup. Note what this
 * module does NOT import, and that it is the point rather than housekeeping:
 * **no `TUNABLES`, no `bandFor`, no band tables at all** (ADR-011).
 *
 * Until the amendment, every result this printout named was RE-DERIVED here from
 * the check's margin against the engine's own band tables — which are
 * calibration's moving tuning target. A consumer coupled to those tables desyncs
 * silently the first time a boundary moves: nothing errors, the printout simply
 * starts describing a game the engine is no longer simulating. Bands now travel
 * on `CHECK.payload.band`, and this renderer prints what the stream says.
 *
 * The consequence, and it is the right one: where a line used to state a band's
 * EFFECTS (the openness a coverage band maps to, the yards a contest band pays,
 * §10.4's placement modifiers), it now states either the fact the stream carries
 * for it — `ROUTE_STATUS.openness`, `RUSH_ZONE`/`YAC_ZONE` yardage,
 * `RUN_RESOLUTION.yardsBeforeContact`, the named modifiers already inside each
 * `RollDetail` — or nothing at all. A printout that invents a number it cannot
 * read is worse than a printout that is silent about it.
 *
 * ADR-089 step 6 (plan §2.13): the outs are printed from what their events say, and only where a
 * step-6 fact is on the stream, so a stream without one prints as it always did (legacy and
 * `pocket-1.s1` to `pocket-1.s5a`). The deadline pick is a `pocket_movement` CHECK told apart by its
 * label (`movement/t<tick>:deadline`), as the clean pick is; the scramble drill's `scramble_drill`
 * CHECK (P12), the OUT_OF_POCKET throwaway (P9), its `outsideTackleBox` (P10) and the decision's
 * `direction` (P11) are in contracts and read as their types; a caught escape's contact is the
 * `arrival_contest` right after a CAUGHT_FROM_BEHIND escape roll on its tick; a scramble that ends
 * behind the line, which only step 6's scramble start makes, is worded from its yards; and a failed
 * scramble scored as a sack is read off `PLAY_START.scoring`, the marker
 * `pocket.outs.failedScrambleSack` writes, never off the yards alone.
 *
 * ADR-089 step 7 (step-7 plan §2.11): what both halves add is printed from what its events say, and only where a
 * step-7 fact is on the stream, so a legacy or `pocket-1.s1` to `pocket-1.s6` stream prints as it always did. His
 * looks (`pocket_sense`, P13; a `:return` look says so) and his guesses (`pocket_feel`, P22) have a section of their
 * own; his feel for the box (`box_feel`, P22) is a pocket movement row. The alarm's, the contact choice's and the
 * hemmed-in pick's `pocket_movement` CHECKs are told apart by label (`:alarm`, `:contact`, `:hemmed`), as the clean
 * and deadline picks are; a hemmed-in DRILL's reps are `scramble_drill` CHECKs naming the `:hemmed` CHECK; the
 * POCKET_DURESS throwaway that names the `:hemmed` or the `:contact` CHECK says which; SLIDE_POCKET (P14) and
 * SIDESTEP (P15) are decisions. A TRAVELLING published again after a SLIDE_POCKET or a STEP_UP (slide-sooner and the
 * step-up's next tick keep his threat's own origin) is that decision's effect, printed so in the arrival list and
 * beside the decision, never as a won rep or a beaten late block; a DELAYED naming a `:dodge` CHECK is the dodge's.
 * The grounding call's FOUL, its officials' CHECK, the PENALTY_OPTION and the PENALTY (P23) are printed from their
 * own fields in a flags section that reads any FOUL so, whatever its kind; the engine writes no other foul yet.
 * Before the lift the looks, the guesses, the feels for the box and the two decisions are records the log keeps off
 * the stream, so only a stream with them put in place (`test/pocketS7.render.test.ts`) prints them.
 */
import type {
  MatchEvent,
  MatchEventEnvelope,
  PlayerId,
  RollDetail,
  ThreatOrigin,
} from "@ff/contracts";

export type NameLookup = (id: PlayerId) => string;

/**
 * ADR-022's `RUSH_THREAT.origin`, in the printout's own words. Every phrase is
 * the ADR's table read out: which section of the doc produced this rusher. The
 * renderer chooses WORDING, never the fact — the fact is on the event.
 */
function freeRunnerReason(origin: ThreatOrigin): string {
  switch (origin) {
    case "WON_REP":
      return "§7.1 — he beat his man";
    case "UNBLOCKED":
      return "§7.4 step 4 — nobody was left";
    case "PICKUP_LOST":
      return "§7.4 step 3 — he beat the back";
    case "STUNT_LOOPER":
      return "§7.3 — the exchange was missed";
  }
}

/** `CHECK.band` is optional; a check with no band table has none (ADR-011). */
function bandOf(payload: Extract<MatchEvent, { type: "CHECK" }>["payload"]): string {
  return payload.band ?? "-";
}

const RULE = "=".repeat(71);

export function renderPlay(events: readonly MatchEventEnvelope[], names: NameLookup): string {
  const lines: string[] = [];
  const name = (id: PlayerId): string => names(id);

  lines.push(RULE, "PLAY DEBUG OUTPUT", RULE, "");
  lines.push(...renderPlayCall(events, name));
  lines.push(...renderPreSnap(events, name));
  lines.push(...renderLineBattle(events, name));
  lines.push(...renderRunBlocking(events, name));
  lines.push(...renderRoutes(events, name));
  lines.push(...renderSight(events, name));
  lines.push(...renderPocketMovement(events, name));
  lines.push(...renderScrambleDrill(events, name));
  lines.push(...renderContact(events, name));
  lines.push(...renderQbDecisionMaking(events, name));
  lines.push(...renderThrow(events, name));
  lines.push(...renderCatch(events, name));
  lines.push(...renderTippedBall(events, name));
  lines.push(...renderBallCarrier(events, name));
  lines.push(...renderFlags(events, name));
  lines.push(...renderResult(events));
  lines.push(RULE);
  return lines.join("\n");
}

// --- sections ---------------------------------------------------------------

function renderPlayCall(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const start = firstOfType(events, "PLAY_START");
  const view = start === undefined ? undefined : readPlayStart(start.payload);
  if (view === undefined) return [];
  const run = view.kind === "RUN_PLAY_V1";
  return [
    "PLAY CALL:",
    `  Offense: ${view.offenseFormation}, "${view.offenseCall}" (${run ? "Run" : "Pass"})`,
    run
      ? `  Design:  ${view.scheme} scheme, ${view.designedGap} gap` +
        (view.carrier === undefined ? "" : `, ball to ${name(view.carrier as unknown as PlayerId)}`)
      : `  Reads:   ${view.readSystem} — ${view.readOrder.length} in the progression`,
    ...(run || view.protectionScheme === undefined ? [] : [`  Protect: ${sayProtection(view.protectionScheme, name)}`]),
    `  Defense: ${sayDefense(view)} (${view.coverage})`,
    "",
    "SITUATION:",
    `  Down ${view.down} & ${view.distance}, ball on ${view.ballOn}`,
    "",
  ];
}

/**
 * §6.3 / §6.2 / §6.4 / §14.2 — the run's line of scrimmage.
 *
 * §6.3's ENGAGEMENT band comes off the `run_block` CHECK. §14.3's point-of-attack
 * band is a second table keyed on the same margin, and the doc disagrees with
 * itself about where the two sets of boundaries sit — but §14.3's table produces
 * no roll of its own, so it produces no CHECK and therefore no band in the
 * stream. What the stream DOES carry is the number that disagreement is about:
 * `RUN_RESOLUTION.yardsBeforeContact` (ADR-010). A reader tuning the run game
 * sees "SEALED, and he got 1 yard before contact" — the disagreement stated in
 * yards instead of in two label names.
 */
function renderRunBlocking(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const start = firstOfType(events, "PLAY_START");
  const view = start === undefined ? undefined : readPlayStart(start.payload);
  const blocks: string[] = [];
  const integrity: string[] = [];
  const climbs: string[] = [];
  const vision: string[] = [];

  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    const off = p.actors[0];
    const def = p.actors[1];
    if (p.checkKind === "run_block") {
      blocks.push(
        `  ├─ ${off === undefined ? "?" : name(off)} vs. ${def === undefined ? "?" : name(def)}:`,
      );
      blocks.push(`  │    OL:  ${formatRoll(p.roll)}`);
      if (p.opposedRoll !== undefined) blocks.push(`  │    DL:  ${formatRoll(p.opposedRoll)}`);
      blocks.push(`  │    §6.3: ${bandOf(p)} (${signed(p.margin)})`);
      blocks.push("  │");
    }
    if (p.checkKind === "gap_battle") {
      integrity.push(
        `  │    ${off === undefined ? "?" : name(off)} gap discipline ${p.roll.total}` +
          ` vs. zone execution ${p.opposedRoll?.total ?? "-"} → ${bandOf(p)} (${signed(p.margin)})`,
      );
    }
    if (p.checkKind === "second_level_climb") {
      climbs.push(
        `  │    ${off === undefined ? "?" : name(off)} climbs to ${def === undefined ? "?" : name(def)}:` +
          ` ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}` +
          ` → ${p.margin >= 0 ? "LB ENGAGED, clean lane" : "LB free to make the play"} (${signed(p.margin)})`,
      );
    }
    if (p.checkKind === "rb_vision") {
      vision.push(`  ├─ RB vision (§14.2): ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      vision.push(
        `  │    Result: ${p.margin >= 0 ? "finds the best lane" : "runs the designed hole"} (${signed(p.margin)})`,
      );
    }
  }

  if (blocks.length === 0) return [];

  const out: string[] = ["LINE BATTLE — RUN (§6.3, ticks 0.0-1.0):", ...blocks];
  if (integrity.length > 0) out.push("  ├─ GAP INTEGRITY (§6.2, zone scheme):", ...integrity, "  │");
  if (climbs.length > 0) out.push("  ├─ SECOND-LEVEL CLIMB (§6.4):", ...climbs, "  │");
  out.push("");

  const decision: string[] = [...vision];
  const resolution = firstOfType(events, "RUN_RESOLUTION");
  if (resolution !== undefined) {
    const r = resolution.payload;
    const designed = view?.designedGap;
    const actual = r.gap ?? "?";
    decision.push(
      `  ├─ Ball goes through ${actual}` +
        (designed === undefined || designed === actual
          ? " (as designed)"
          : ` — CUTBACK, designed ${designed}`),
    );
    // §14.3's half of the run, stated rather than inferred (ADR-010 item 1):
    // this minus the total is what the BACK did after contact.
    decision.push(
      `  └─ ${r.yardsBeforeContact} yards before contact, ${r.yards - r.yardsBeforeContact} after`,
    );
  }
  if (decision.length > 0) out.push("RB DECISION (§14.2 phase 3):", ...decision, "");
  return out;
}

/**
 * §13 and §14.4 — everything after somebody has the ball, from the one set of
 * checks both produce. `pursuit_angle` failing is not a missed tackle: it is a
 * defender who never got there, and the printout says so.
 */
function renderBallCarrier(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  for (const { event } of events) {
    // §13.1's zone table, from whichever event the carry published it on. The
    // two are distinct so aggregates cannot mix rushing with receiving
    // (ADR-010); the printout names which one it is reading.
    if (event.type === "YAC_ZONE" || event.type === "RUSH_ZONE") {
      const kind = event.type === "YAC_ZONE" ? "YAC" : "rush";
      out.push(`  ├─ ${kind} zone ${event.payload.zone}: ${event.payload.yardsInZone} yards`);
      continue;
    }
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    const a0 = p.actors[0];
    const a1 = p.actors[1];
    if (p.checkKind === "downfield_block") {
      out.push(
        `  ├─ Block in space: ${a0 === undefined ? "?" : name(a0)} on ${a1 === undefined ? "?" : name(a1)}` +
          ` → ${bandOf(p)} (${signed(p.margin)})`,
      );
    }
    if (p.checkKind === "pursuit_angle") {
      out.push(
        `  ├─ Pursuit angle (§14.4): ${a0 === undefined ? "?" : name(a0)}` +
          ` ${formatRoll(p.roll)} vs. target ${p.target ?? "-"} (50 + speed difference)`,
      );
      out.push(
        `  │    ${p.margin >= 0 ? "gets there" : "TAKEN OUT OF THE PLAY — no tackle attempt"} (${signed(p.margin)})`,
      );
    }
    if (p.checkKind === "yac_tackle" || p.checkKind === "break_tackle" || p.checkKind === "tackle") {
      out.push(
        `  ├─ ${p.checkKind} (${a0 === undefined ? "?" : name(a0)} vs. ${a1 === undefined ? "?" : name(a1)}):`,
      );
      out.push(`  │    Carrier: ${formatRoll(p.roll)}`);
      if (p.opposedRoll !== undefined) out.push(`  │    Tackler: ${formatRoll(p.opposedRoll)}`);
      // The band NAMES the outcome — DEFENDER_MISSED, PARTIAL_TACKLE, TACKLED —
      // and the yards it paid are in the zone event for the zone it happened in.
      // Four contest profiles share three CheckKinds, so re-deriving this from
      // the margin also meant guessing which table to guess with.
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
    }
    if (p.checkKind === "breakaway") {
      out.push(
        `  ├─ Breakaway (§13.4) vs. ${a1 === undefined ? "?" : name(a1)}:` +
          ` ${bandOf(p)} (${signed(p.margin)})`,
      );
    }
  }

  // A SCRAMBLE carry has no line of scrimmage to render — no `run_block`
  // CHECKs, so `renderRunBlocking` renders nothing at all — and its
  // RUN_RESOLUTION would otherwise never be printed. It belongs here: a
  // quarterback with the ball under his arm IS a ball carrier (ADR-010 item 2).
  const carry = firstOfType(events, "RUN_RESOLUTION");
  if (carry !== undefined && carry.payload.carryType === "SCRAMBLE") {
    // ADR-089 step 6 (plan §2.2, §2.12; AM-13 `scrambleStart`, `rescoring`): a scramble that ends
    // behind the line, which the scramble start's rule puts at his drop (its zone rows still read
    // the run as played, so this row says why the total is below them), and on a play whose
    // PLAY_START carries `scoring.failedScramble` "SACK" a scramble at or below 0 yards, which is a
    // sack (§8.8). Before step 6 no scramble loses yards (it starts at 0 and every tackle band pays
    // 0 or more), and a run at 0 without the marker is printed as it always was.
    const marked = asRecord(asRecord(firstOfType(events, "PLAY_START")?.payload)?.["scoring"])?.["failedScramble"] === "SACK";
    // ADR-089 M.41: under the chase the run states where the first man reaches him, and a loss is not his drop's.
    const started = asRecord(asRecord(firstOfType(events, "PLAY_START")?.payload)?.["offense"]);
    const chased = asRecord(started?.["chase"])?.["run"] === true;
    if (chased) out.push(`  ├─ The first man reaches him at ${carry.payload.yardsBeforeContact} (yards past the line)`);
    const yards = carry.payload.yards;
    const note =
      yards < 0
        ? marked
          ? `Failed scramble: tackled behind the line, a sack for a loss of ${-yards} (§8.8)`
          : `Tackled behind the line: a run for a loss of ${-yards}${chased ? "" : ", from his drop"} (§8.8)`
        : marked && yards === 0
          ? "Failed scramble: tackled at the line, a sack for no loss (§8.8)"
          : undefined;
    out.push(
      `  ${note === undefined ? "└─" : "├─"} ${name(carry.payload.carrier)} tucks it and runs: ${yards} yards` +
        " (SCRAMBLE — no designed gap)",
    );
    if (note !== undefined) out.push(`  └─ ${note}`);
  }

  if (out.length === 0) return [];
  return ["BALL CARRIER (§13 / §14.4):", ...out, ""];
}

/**
 * §5.3 recognition, §7.4 pickup, §7.3 exchange — the phase that decides who is
 * blocking whom before a single rep is rolled.
 *
 * Every line here is read from the stream, the §5.3 band included: ADR-022 gave
 * `PRESNAP_READ` the same `band` field ADR-011 gave `CHECK`, so the read's own
 * label is printed rather than re-derived from the margin here.
 */
function renderPreSnap(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];

  const start = firstOfType(events, "PLAY_START");
  const view = start === undefined ? undefined : readPlayStart(start.payload);
  if (view !== undefined && view.unaccountedRushers.length > 0) {
    out.push(
      `  ├─ PRESSURE: ${view.unaccountedRushers.length} rusher(s) the protection did not name` +
        ` — ${view.unaccountedRushers.map((id) => name(id as unknown as PlayerId)).join(", ")}` +
        ` (disguise ${view.blitzDisguise})`,
    );
    out.push(
      `  │    In protection and unassigned: ${
        view.availableBlockers.length === 0
          ? "nobody — everyone is in the route"
          : view.availableBlockers.map((id) => name(id as unknown as PlayerId)).join(", ")
      }`,
    );
  }

  // ADR-026 — the protector whose man is not rushing, printed whether or not
  // anybody needed him. An available blocker nobody used is a real outcome and
  // the printout says so rather than leaving him out, which is exactly the
  // silence the ADR was filed about.
  if (view !== undefined && view.unblockedProtectors.length > 0) {
    out.push(
      `  ├─ PROTECTION (§7.4 step 1, ADR-026): ${view.unblockedProtectors.length} blocker(s)` +
        " whose named rusher is not rushing — " +
        `${view.unblockedProtectors.map((id) => name(id as unknown as PlayerId)).join(", ")}` +
        " — available for pickup, behind the men the card nominated",
    );
    if (view.unaccountedRushers.length === 0) {
      out.push("  │    …and nobody needed him: every rusher was already accounted for");
    }
  }

  for (const { event } of events) {
    if (event.type !== "PRESNAP_READ") continue;
    const p = event.payload;
    out.push(
      `  ├─ ${p.kind} — ${name(p.actor)}: ${p.roll.total} vs. ${p.target}` +
        ` → ${p.band ?? (p.roll.total >= p.target ? "SEES IT" : "MISSED IT")} (${p.tier})`,
    );
    out.push(`  │    d100 ${p.roll.raw}${p.roll.modifiers.map((m) => ` ${signed(m.value)} ${m.source}`).join("")}`);
  }

  // ADR-073 §2.8: what the pressure read made of the front, and what the line did about it. Each
  // is printed iff the stream states it: no picture, the read did not roll; no adjustment, nothing
  // was wanted. An older stream states neither, and prints as it always did.
  const names = (ids: readonly string[]): string =>
    ids.length === 0 ? "nobody" : ids.map((id) => name(id as unknown as PlayerId)).join(", ");
  if (view?.pressurePicture !== undefined) {
    const pic = view.pressurePicture;
    const placed = pic.placed.map(
      (m) => `${name(m.rusher as unknown as PlayerId)}${m.side === undefined ? "" : ` on the ${m.side.toLowerCase()}`}`,
    );
    out.push(
      `  ├─ PICTURE (ADR-073 §2.2): ${pic.picture} — answers ${names(pic.answers)};` +
        ` counted for the slide: ${placed.length === 0 ? "nobody" : placed.join(", ")}`,
    );
  }
  if (view?.protectionAdjustment !== undefined) {
    const adj = view.protectionAdjustment;
    const wanted = [
      ...(adj.slideSide === undefined ? [] : [`slide checked ${adj.slideSide.toLowerCase()}`]),
      ...(adj.keptIn.length === 0 ? [] : [`${names(adj.keptIn)} kept in`]),
    ];
    out.push(
      `  ├─ ADJUSTMENT (§2.3): ${wanted.length === 0 ? "nothing" : wanted.join("; ")}` +
        ` — ${adj.made ? "made" : "held by the leash"}`,
    );
  }

  // ADR-089 step 9: the spare blockers' help, as PLAY_START states it. A stream without the block has
  // no list and prints as it did.
  if (view !== undefined && view.help.length > 0) {
    out.push(
      `  ├─ HELP (ADR-089 step 9): ${view.help
        .map((h) => `${names([h.helper])} on ${names([h.rusher])}`)
        .join("; ")}`,
    );
  }

  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    if (p.checkKind !== "blitz_pickup" && p.checkKind !== "stunt_communication") continue;
    const opposed = p.opposedRoll;
    const a0 = p.actors[0];
    const a1 = p.actors[1];
    if (p.checkKind === "blitz_pickup" && opposed !== undefined) {
      out.push(
        `  ├─ blitz pickup (§7.4): ${a0 === undefined ? "?" : name(a0)} ${p.roll.total}` +
          ` vs. ${a1 === undefined ? "?" : name(a1)} ${opposed.total} → ${bandOf(p)} (${signed(p.margin)})`,
      );
    } else {
      out.push(
        `  ├─ stunt communication (§7.3): ${p.roll.total} vs. ${p.target ?? "-"}` +
          ` → ${bandOf(p)} (${signed(p.margin)})`,
      );
    }
  }

  if (view !== undefined && view.hotConversions.length > 0) {
    for (const c of view.hotConversions) {
      out.push(
        `  ├─ HOT (§5.3): ${name(c.receiver as unknown as PlayerId)} breaks off "${c.from}"` +
          ` → "${c.to}" (${c.airYards} air yards)`,
      );
    }
    out.push("  │    …and moves to the front of the progression");
  }

  if (out.length === 0) return [];
  return ["PRE-SNAP (§5.3 / §7.3 / §7.4):", ...out, ""];
}

/** The two decisions whose effect is a TRAVELLING published again (half2 W5). */
type RetimingDecision = "SLIDE_POCKET" | "STEP_UP";

/**
 * ADR-089 step 7 (half2 W5; plan §2.5, §2.6): each TRAVELLING the slide or the step-up publishes again, by its place
 * in `events`, with the decision it follows. Slide-sooner (`slideSooner`) and the step-up's next tick
 * (`stepUpNextTick`) bring a man he has not registered on sooner and publish him TRAVELLING with his threat's own
 * origin and `rollRef`, so neither says that this publication is no rep (under a block clock a rep won again names
 * the same beat label too). The stream does: both are published right after their decision, on its tick, with no
 * CHECK between them, where the line battle publishes its TRAVELLINGs (a won rep, a beaten late block) before the
 * tick's reads and decision, and a free runner's before the snap. A step-up before step 7 publishes no TRAVELLING,
 * and no stream before step 7 has a SLIDE_POCKET, so no earlier stream has one (each game's printout of legacy and
 * steps 1 to 6 is pinned, `test/pocketS7.render.test.ts`).
 */
function decisionEffects(events: readonly MatchEventEnvelope[]): Map<number, RetimingDecision> {
  const out = new Map<number, RetimingDecision>();
  let last: { readonly choice: RetimingDecision; readonly tick: number | undefined } | undefined;
  for (const [i, { event }] of events.entries()) {
    if (event.type === "QB_DECISION") {
      const choice = event.payload.choice;
      last = choice === "SLIDE_POCKET" || choice === "STEP_UP" ? { choice, tick: event.tick } : undefined;
    } else if (event.type === "CHECK") {
      last = undefined;
    } else if (event.type === "RUSH_THREAT" && event.payload.state === "TRAVELLING" && last !== undefined && event.tick === last.tick) {
      out.set(i, last.choice);
    }
  }
  return out;
}

function effectWords(decision: RetimingDecision): string {
  return decision === "SLIDE_POCKET" ? "the slide (SLIDE_POCKET)" : "the step-up (STEP_UP)";
}

function renderLineBattle(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const matchups = new Map<string, { rusher: PlayerId; blocker: PlayerId; rows: string[] }>();
  for (const { event } of events) {
    if (event.type !== "CHECK" || event.payload.checkKind !== "pass_rush_tick") continue;
    const p = event.payload;
    const rusher = p.actors[0];
    const blocker = p.actors[1];
    if (rusher === undefined || blocker === undefined) continue;
    const key = `${String(rusher)}|${String(blocker)}`;
    const opposed = p.opposedRoll;
    if (opposed === undefined) continue;
    const entry = matchups.get(key) ?? { rusher, blocker, rows: [] };
    entry.rows.push(
      `  │    Tick ${tickLabel(event.tick)}: rush ${p.roll.total} vs. block ${opposed.total}` +
        ` → ${bandOf(p)} (${signed(p.margin)})`,
    );
    matchups.set(key, entry);
  }

  // §7.2 TIME OF ARRIVAL, read from RUSH_THREAT (ADR-007) rather than recomputed
  // from the rep. The difference is not tidiness: the arrival published here is
  // the ADJUSTED one, after every step-up and every blocker who recovered
  // position, so the printout no longer has to caveat itself as "projected".
  const threats: string[] = [];
  const effects = decisionEffects(events);
  for (const [i, { event }] of events.entries()) {
    if (event.type !== "RUSH_THREAT") continue;
    const p = event.payload;
    const at = tickLabel(event.tick);
    const eta = p.etaTick.toFixed(1);
    // ADR-089 P4: how he got there, on every threat of a `pocket-1` play; nothing under `legacy`.
    const approach = p.approach === undefined ? "" : ` [${p.approach}]`;
    const effect = effects.get(i);
    if (p.state === "TRAVELLING" && effect !== undefined) {
      // ADR-089 step 7 (half2 W5): published again by the slide or the step-up, his threat's own origin kept, so
      // its origin says nothing about this publication: it is the decision's effect, not a rep.
      threats.push(`  │    Tick ${at}: ${name(p.rusher)} comes sooner after ${effectWords(effect)}, arrival now ${eta}${approach}`);
    } else if (p.state === "TRAVELLING") {
      const travel = p.etaTick - (event.tick ?? 0);
      // ADR-022 petition 5, ratified: the EVENT says why he is coming. This used
      // to be read off the absence of a tick ("published before the first TICK,
      // so no rep can have created him"), which was correct and was an inference
      // from an absence — the class of thing Charter §4.1 exists to eliminate.
      threats.push(
        p.origin === "WON_REP"
          ? `  │    Tick ${at}: ${name(p.rusher)} wins the rep → ${p.alignment} threat,` +
            ` ${travel.toFixed(1)}s to travel, arrival ${eta}${approach}`
          : event.tick !== undefined
            ? // ADR-089 step 3 (E4): a pickup or stunt origin published on a tick is a beaten late
              // block (a free runner's threat is published at the snap, before the first tick).
              `  │    Tick ${at}: ${name(p.rusher)} beats his late block (${freeRunnerReason(p.origin)})` +
              ` → ${p.alignment} threat, ${travel.toFixed(1)}s to travel, arrival ${eta} (roll ${p.rollRef})${approach}`
            : `  │    Pre-snap: ${name(p.rusher)} is UNBLOCKED (${freeRunnerReason(p.origin)})` +
            ` → ${p.alignment} free runner,` +
            ` ${travel.toFixed(1)}s to travel, arrival ${eta} (roll ${p.rollRef})${approach}`,
      );
    } else if (p.state === "DELAYED") {
      // ADR-089 step 7 (plan §2.4; P15.5): the DELAYED after a won dodge names the `:dodge` CHECK.
      threats.push(
        p.rollRef.endsWith(":dodge")
          ? `  │    Tick ${at}: ${name(p.rusher)} dodged (SIDESTEP), arrival now ${eta}`
          : `  │    Tick ${at}: ${name(p.rusher)} pushed back → arrival now ${eta}`,
      );
    } else if (p.state === "RESET") {
      threats.push(`  │    Tick ${at}: ${name(p.rusher)} reset — threat over (was arriving ${eta})`);
    } else {
      threats.push(`  │    Tick ${at}: ${name(p.rusher)} ARRIVES`);
    }
  }

  const pocket = events.flatMap(({ event }) =>
    event.type === "POCKET_STATUS" ? [`       Tick ${tickLabel(event.tick)}: ${event.payload.status}`] : [],
  );

  if (matchups.size === 0 && pocket.length === 0) return [];

  const out: string[] = ["LINE BATTLE:"];
  for (const entry of matchups.values()) {
    out.push(`  ├─ ${name(entry.blocker)} vs. ${name(entry.rusher)}:`);
    out.push(...entry.rows);
    out.push("  │");
  }
  if (threats.length > 0) {
    out.push("  ├─ RUSHER TIME OF ARRIVAL (§7.2):", ...threats);
    out.push("  │");
  }
  if (pocket.length > 0) {
    out.push("  └─ POCKET STATUS:", ...pocket);
  }
  out.push("");
  return out;
}

/**
 * ADR-089 step 7 (plan §2.1, §2.12; P13, P22): SIGHT AND FEEL, one row per look (`pocket_sense`, on
 * `sight/t<tick>/<rusherId>:sense`, or `:return` for the look at a man who came round behind him) and per guess
 * (`pocket_feel`, on `:feel`), in stream order: the man he looked at or guessed at, the roll (a look's against its
 * target; a guess has no target, its d100 is the face of his miss), and the band: EARLY, LATE or MISSED for a look,
 * LONG, SHORT or EXACT for a guess, whose margin is his miss in percent of the time the man has left. A stream with
 * neither prints no section.
 */
function renderSight(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    if (p.checkKind !== "pocket_sense" && p.checkKind !== "pocket_feel") continue;
    const rusher = p.actors[1];
    const who = rusher === undefined ? "?" : name(rusher);
    if (p.checkKind === "pocket_sense") {
      const back = p.roll.rngLabel.endsWith(":return") ? " (his return: he came round behind)" : "";
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: look at ${who}${back}`);
      out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
    } else {
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: his guess at ${who}'s arrival`);
      out.push(`  │    ${formatRoll(p.roll)}`);
      out.push(`  │    Result: ${bandOf(p)} (miss ${signed(p.margin)}%)`);
    }
    out.push("  │");
  }
  if (out.length === 0) return [];
  return ["SIGHT AND FEEL (ADR-089 step 7: his looks and his guesses):", ...out, ""];
}

/**
 * §7.2's "move" branch. The CHECK is now labelled `pocket_movement` (ADR-007)
 * and the branch it selected is stated by the QB_DECISION next to it, so the
 * printout no longer has to say what the stream could not tell it.
 *
 * ADR-089 step 5a: the one ranked pick on a clean expiry is a `pocket_movement`
 * CHECK of the same form, told apart by its die's label alone
 * (`movement/t<tick>:clean`), so its line says "(clean pocket)". No payload
 * field is read for it and none was added.
 *
 * ADR-089 step 6 (plan §2.11): the deadline pick after an escape, run or throw it away, is one more
 * of the same form on `movement/t<tick>:deadline`, so its line says so; which way it went is the
 * QB_DECISION beside it.
 *
 * ADR-089 step 7 (plan §2.3, §2.7, §2.13, §2.14): the alarm's pick (`movement/t<tick>/<rusherId>:alarm`), the
 * contact choice (`.../<rusherId>:contact`) and the hemmed-in pick (`movement/t<tick>:hemmed`) are more of the same
 * form, told apart by label the same way (`pickWords`); what each chose is the decision beside it, and a hemmed-in
 * DRILL's reps are the scramble drill's rows. His feel for the box (`box_feel`, P22, on `movement/t<tick>:box`),
 * drawn just before the hemmed-in pick, is a row of its own.
 */
function renderPocketMovement(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  for (const { event } of events) {
    if (event.type === "QB_PURSUIT") {
      // ADR-054 — the pursuit clock the escape just above started. No actor
      // to name (that is the whole point of the event), so this states only
      // what the stream states: since when, and the tick it forces the ball
      // down.
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: pursuit clock running — forces the ball down by tick ${tickLabel(event.payload.deadlineTick)}`);
      out.push("  │");
      continue;
    }
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    if (p.checkKind === "pocket_movement") {
      const actor = p.actors[0];
      const label = p.roll?.rngLabel ?? "";
      const which = pickWords(label);
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: pocket movement${which}${actor === undefined ? "" : ` (${name(actor)})`}`);
      out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      // SOUND / RUSHED / PANICKED — how far down his own preference list the
      // moment pushed him. WHICH response that landed on is the QB_DECISION
      // event beside it, so the rank itself needs no table.
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
      out.push("  │");
    }
    if (p.checkKind === "scramble") {
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: escape attempt (§8.8)`);
      out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
      out.push("  │");
    }
    if (p.checkKind === "box_feel") {
      // ADR-089 step 7 (plan §2.13): OUTSIDE or INSIDE, what he feels his spot is; the hemmed-in pick reads it.
      const actor = p.actors[0];
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: his feel for the box${actor === undefined ? "" : ` (${name(actor)})`}`);
      out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
      out.push("  │");
    }
  }
  if (out.length === 0) return [];
  return ["POCKET MOVEMENT (§7.2 throw / MOVE / take hit):", ...out, ""];
}

/**
 * Which pick a `pocket_movement` CHECK is, by its die's label alone, the way step 5a's clean pick and step 6's
 * deadline pick are told apart; "" for §7.2's own pick, as before. No payload field is read for it.
 */
function pickWords(label: string): string {
  if (label.endsWith(":clean")) return " (clean pocket)";
  if (label.endsWith(":deadline")) return " (deadline: run or throw it away)";
  // ADR-089 step 7 (plan §2.3, §2.7, §2.14): the alarm's pick, the contact choice and the hemmed-in pick.
  if (label.endsWith(":alarm")) return " (the alarm)";
  if (label.endsWith(":contact")) return " (contact choice: a hand on him)";
  if (label.endsWith(":hemmed")) return " (hemmed in)";
  return "";
}

/**
 * ADR-089 step 6 (plan §2.9, §2.10; P12): THE SCRAMBLE DRILL, each covered receiver's fresh rep after
 * a won escape, one row per `scramble_drill` CHECK in stream order: the receiver against his man (or
 * the defender whose zone he is in), the receiver's roll against the defender's side, stated as the
 * target with no die, and the band, where the defender stands after the drill. A stream without the
 * CHECK (every stream but `pocket-1` from `pocket-1.s6`) prints no section at all.
 */
function renderScrambleDrill(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    if (p.checkKind !== "scramble_drill") continue;
    const receiver = p.actors[0];
    const defender = p.actors[1];
    // ADR-089 step 7 (plan §2.14): a hemmed-in DRILL's rep names the `:hemmed` CHECK; an escape's rep does not.
    const hemmed = p.rollRef?.endsWith(":hemmed") === true ? " (the hemmed-in DRILL)" : "";
    out.push(
      `  ├─ Tick ${tickLabel(event.tick)}: ${receiver === undefined ? "?" : name(receiver)}` +
        ` vs. ${defender === undefined ? "nobody" : name(defender)}${hemmed}`,
    );
    out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
    out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
    out.push("  │");
  }
  if (out.length === 0) return [];
  return ["SCRAMBLE DRILL (§8.8, ADR-089 step 6: each covered receiver's fresh rep):", ...out, ""];
}

/**
 * ADR-089 step 4 — CONTACT: each `arrival_contest` CHECK (P6) and each `QB_HIT` (P7: ARRIVAL,
 * THROWING, SHED or SACK, the last two right after the CHECK they name), in stream order. Both were
 * read structurally here before P6 and P7 were in contracts, and still are; a stream without them
 * (every stream but `pocket-1` from `pocket-1.s4`) prints no section at all.
 *
 * ADR-089 step 6 (plan §2.8; P20): a caught escape's contact is the contest right after the
 * CAUGHT_FROM_BEHIND escape roll, on its tick (no other CHECK between them; only the catcher's
 * ARRIVED may come between), and its row says so. Before step 6 a caught escape ended the play at
 * once, so no earlier stream has such a contest.
 *
 * ADR-089 step 7 (plan §2.4; P15): a SIDESTEP's dodge is an `arrival_contest` CHECK on its own
 * `:dodge` label, read by that label; its row says so and gives the margin he connects at
 * (RUSHER_CONNECTS) instead of the one he sacks at. Before step 7 no stream has one.
 */
function renderContact(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  // The tick of a CAUGHT_FROM_BEHIND escape roll with no CHECK after it yet.
  let caughtAt: number | undefined;
  for (const { event } of events) {
    const type: string = event.type;
    const payload = (event as { payload?: unknown }).payload as Record<string, unknown> | undefined;
    const tick = (event as { tick?: number }).tick;
    if (payload === undefined) continue;
    const kind = type === "CHECK" ? String(payload["checkKind"]) : undefined;
    if (kind === "scramble" && payload["band"] === "CAUGHT_FROM_BEHIND") {
      caughtAt = tick;
      continue;
    }
    if (kind !== "arrival_contest" && type !== "RUSH_THREAT") caughtAt = undefined;
    if (kind === "arrival_contest") {
      const actors = payload["actors"] as readonly PlayerId[];
      const roll = payload["roll"] as RollDetail;
      const opposed = payload["opposedRoll"] as RollDetail | undefined;
      const rusher = actors[0];
      const second = opposed === undefined;
      const dodge = roll.rngLabel.endsWith(":dodge");
      const atCatch = caughtAt !== undefined && caughtAt === tick ? " at the caught escape" : "";
      caughtAt = undefined;
      out.push(
        `  ├─ Tick ${tickLabel(tick)}: ${second ? "second arrival" : dodge ? "dodge (SIDESTEP)" : "arrival contest"}${atCatch}` +
          (rusher === undefined ? "" : ` (${name(rusher)})`),
      );
      if (second) out.push(`  │    ${formatRoll(roll)} vs. target ${String(payload["target"])}`);
      else {
        out.push(`  │    Rusher: ${formatRoll(roll)}`);
        out.push(`  │    QB:     ${formatRoll(opposed)} (${dodge ? "connects" : "sacks"} at ${signed(payload["target"] as number)} or more)`);
      }
      out.push(`  │    Result: ${String(payload["band"])} (${signed(payload["margin"] as number)})`);
      out.push("  │");
    }
    if (type === "QB_HIT") {
      const rusher = payload["rusher"] as PlayerId;
      out.push(
        `  ├─ Tick ${tickLabel(tick)}: QB_HIT ${String(payload["phase"])} by ${name(rusher)}` +
          ` — ${String(payload["approach"])} from ${String(payload["from"])}, contact at ${String(payload["contactSeconds"])} s`,
      );
      out.push("  │");
    }
  }
  if (out.length === 0) return [];
  return ["CONTACT (ADR-089 step 4: throw first, then the contest):", ...out, ""];
}

function renderRoutes(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const routeNames = new Map<string, string>();
  const timeline = new Map<string, string[]>();
  for (const { event } of events) {
    if (event.type !== "ROUTE_STATUS") continue;
    const key = String(event.payload.receiver);
    routeNames.set(key, event.payload.route);
    const rows = timeline.get(key) ?? [];
    rows.push(`${tickLabel(event.tick)} ${event.payload.phase}(${event.payload.openness})`);
    timeline.set(key, rows);
  }

  const releases = new Map<string, MatchEventEnvelope>();
  const coverages = new Map<string, MatchEventEnvelope>();
  const zoneCoverages = new Map<string, MatchEventEnvelope>();
  for (const envelope of events) {
    const event = envelope.event;
    if (event.type !== "CHECK") continue;
    const receiver = event.payload.actors[0];
    if (receiver === undefined) continue;
    if (event.payload.checkKind === "release_vs_press") releases.set(String(receiver), envelope);
    if (event.payload.checkKind === "man_coverage") coverages.set(String(receiver), envelope);
    // ADR-009: `zone_coverage` is now exactly the route-vs-zone rep, so this is
    // a label test rather than an inference from who is in `actors`.
    if (event.payload.checkKind === "zone_coverage") zoneCoverages.set(String(receiver), envelope);
  }

  if (timeline.size === 0) return [];

  const out: string[] = ["ROUTE DEVELOPMENT:"];
  for (const [key, rows] of timeline) {
    const receiverId = key as unknown as PlayerId;
    out.push(`  ├─ ${name(receiverId)} (${routeNames.get(key) ?? "?"}):`);

    const release = releases.get(key);
    if (release === undefined) {
      out.push("  │    Release: no press (off coverage)");
    } else if (release.event.type === "CHECK") {
      const payload = release.event.payload;
      const defender = payload.actors[1];
      const off = actorLabel(payload.roll, "OFF");
      const def = actorLabel(payload.opposedRoll, "DEF");
      out.push("  │    Release vs. Press:");
      out.push(`  │      ${off}:  ${formatRoll(payload.roll)}`);
      if (payload.opposedRoll !== undefined) {
        out.push(`  │      ${def}:  ${formatRoll(payload.opposedRoll)}`);
      }
      out.push(
        `  │      Result: ${winnerText(payload.margin, off, def)} → ${bandOf(payload)}` +
          (defender === undefined ? "" : ` (vs. ${name(defender)})`),
      );
    }

    const coverage = coverages.get(key);
    if (coverage !== undefined && coverage.event.type === "CHECK") {
      const payload = coverage.event.payload;
      const off = actorLabel(payload.roll, "OFF");
      const def = actorLabel(payload.opposedRoll, "DEF");
      // "Resolved at", not "break at": §8.1's anticipation resolves the rep
      // EARLY, because the ball is already on its way to the spot. The openness
      // track below is what says when the receiver actually got there.
      out.push(`  │    Man coverage (rep resolved at tick ${tickLabel(coverage.event.tick)}):`);
      out.push(`  │      ${off}:  ${formatRoll(payload.roll)}`);
      if (payload.opposedRoll !== undefined) {
        out.push(`  │      ${def}:  ${formatRoll(payload.opposedRoll)}`);
      }
      // The openness the band maps to is not restated here: the openness TRACK
      // below is `ROUTE_STATUS.openness`, which is the number the play actually
      // ran on, tick by tick, and it starts from exactly this rep.
      out.push(`  │      Result: ${winnerText(payload.margin, off, def)} → ${bandOf(payload)}`);
    }

    // §9.4 — one roll against a target, not two rolls against each other. The
    // zone defender's rating sets how small the window is; it does not get its
    // own die, and the printout should not pretend otherwise.
    const zoned = zoneCoverages.get(key);
    if (zoned !== undefined && zoned.event.type === "CHECK") {
      const payload = zoned.event.payload;
      const defender = payload.actors[1];
      out.push(
        `  │    Zone coverage (rep resolved at tick ${tickLabel(zoned.event.tick)})` +
          (defender === undefined ? ":" : ` vs. ${name(defender)}:`),
      );
      out.push(`  │      ${actorLabel(payload.roll, "OFF")}:  ${formatRoll(payload.roll)}`);
      out.push(`  │      vs. target ${payload.target ?? "-"} (50 + defender Zone Coverage ÷ 5)`);
      // Whether he SAT DOWN in it is in the openness track too: a settled
      // receiver reports the SETTLED phase, which is what ADR-009 added it for.
      out.push(`  │      Result: ${bandOf(payload)} (${signed(payload.margin)})`);
    }

    // No coverage rep at all. Two different facts, and the stream distinguishes
    // them: a route that never declared has no rep because it never got there;
    // a route that DID declare and still has no rep found a hole in the zone.
    if (coverages.get(key) === undefined && zoned === undefined) {
      const declared = rows.some(
        (row) => row.includes("OPEN(") || row.includes("SETTLED(") || row.includes("DECAYING("),
      );
      out.push(
        declared
          ? "  │    Zone coverage: nobody responsible for his cell — uncovered (§9.4)"
          : "  │    Coverage: no rep — the route never declared",
      );
    }

    out.push(`  │    Openness track: ${rows.join(" → ")}`);
    out.push("  │");
  }
  out.push("");
  return out;
}

/**
 * What stands between the perceived and the effective openness of a read, in words. Without the
 * throwing-window block that is §8.4's window term alone. Under it (ADR-089 M.25 R74) `PLAY_START` states
 * which parts ran: the sticks' discount is worked out from the route's air yards and named apart from the
 * window term, and with the term off the read no line speaks of a window adjustment.
 */
function sayAdjustment(
  view: PlayStartView | undefined,
  read: { readonly target: PlayerId; readonly perceivedOpenness: number; readonly effectiveOpenness: number },
): string {
  const block = view?.window;
  const moved = read.effectiveOpenness - read.perceivedOpenness;
  if (block === undefined) return moved === 0 ? " (no tight-window adjustment)" : ` (window modifier ${signed(moved)})`;
  const sticks = block.sticks;
  const airYards = view?.airYards.get(String(read.target));
  const down = view?.down ?? 0;
  const short = sticks === undefined || airYards === undefined || (down !== 3 && down !== 4) ? 0 : sticks.lineToGain - airYards;
  const discount = sticks === undefined || short <= 0 ? 0 : Math.min(sticks.cap, Math.round(sticks.perYard * short));
  // At the floor of the openness scale the two cannot be told apart, so only the discount is named.
  const window = block.readTerm && read.effectiveOpenness > 0 ? moved + discount : 0;
  const parts = [
    ...(window === 0 ? [] : [`window modifier ${signed(window)}`]),
    ...(discount === 0 ? [] : [`short of the sticks ${signed(-discount)}`]),
  ];
  if (parts.length > 0) return ` (${parts.join("; ")})`;
  return block.readTerm ? " (no tight-window adjustment)" : "";
}

function renderQbDecisionMaking(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  const effects = decisionEffects(events);
  const start = firstOfType(events, "PLAY_START");
  const view = start === undefined ? undefined : readPlayStart(start.payload);
  for (const [i, { event }] of events.entries()) {
    if (event.type === "CHECK" && event.payload.checkKind === "anticipation") {
      // §8.1 anticipation — throwing to a window that does not exist yet.
      // ON_TIME / ANTICIPATED / NOT_YET / LOCKED_ON say it; whether the ball
      // actually left is the QB_DECISION that follows.
      const p = event.payload;
      const actor = p.actors[0];
      out.push(
        `  ├─ Anticipation (Tick ${tickLabel(event.tick)})${actor === undefined ? "" : `: ${name(actor)}`}`,
      );
      out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
      out.push("  │");
    } else if (event.type === "QB_READ") {
      const p = event.payload;
      out.push(`  ├─ Read (Tick ${tickLabel(event.tick)}): ${name(p.target)}`);
      out.push(`  │    Actual openness: ${p.actualOpenness}`);
      out.push(`  │    Awareness variance: ${formatRoll(p.varianceRoll)}`);
      out.push(`  │    Perceived openness: ${p.perceivedOpenness}`);
      out.push(`  │    Effective openness: ${p.effectiveOpenness}${sayAdjustment(view, p)}`);
      out.push("  │");
    } else if (event.type === "CHECK" && event.payload.checkKind === "qb_decision") {
      const p = event.payload;
      out.push(`  ├─ Decision quality (Tick ${tickLabel(event.tick)}):`);
      out.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)})`);
      out.push("  │");
    } else if (event.type === "QB_DECISION") {
      const p = event.payload;
      const target = p.target === undefined ? "" : ` → ${name(p.target)}`;
      // ADR-005: no bracket when no decision-quality roll ran. A bare HOLD means
      // "there was nothing to decide", not "he decided badly".
      const tier = p.tier === undefined ? "" : ` [${p.tier}]`;
      // ADR-089 step 6 (plan §2.6; P11): the side of an escape, on the decision that carries it.
      const side = p.direction === undefined ? "" : ` (direction ${p.direction})`;
      out.push(`  ├─ Tick ${tickLabel(event.tick)}: ${p.choice}${target}${tier}${side}`);
    } else if (event.type === "THROWAWAY") {
      // ADR-089 step 6 (plan §2.11; P9, P10): the throwaway after an escape, which the deadline
      // pick chose (its CHECK is the pocket-movement row on `:deadline`). The pocket's two causes
      // print nothing here, as before: the decision line above says it; but ADR-089 step 7's two
      // picks that end in one say which they are (plan §2.7, §2.14), by the CHECK it names.
      const outside = event.payload.outsideTackleBox === true ? ", outside the tackle box" : "";
      const ref = event.payload.rollRef ?? "";
      if (event.payload.cause === "OUT_OF_POCKET") {
        out.push(`  ├─ Tick ${tickLabel(event.tick)}: throws it away out of the pocket (OUT_OF_POCKET${outside}; the deadline pick)`);
      } else if (event.payload.cause === "POCKET_DURESS" && ref.endsWith(":hemmed")) {
        out.push(`  ├─ Tick ${tickLabel(event.tick)}: throws it away hemmed in (POCKET_DURESS${outside}; the hemmed-in pick)`);
      } else if (event.payload.cause === "POCKET_DURESS" && ref.endsWith(":contact")) {
        out.push(`  ├─ Tick ${tickLabel(event.tick)}: throws it away with a hand on him (POCKET_DURESS${outside}; the contact choice)`);
      }
    } else if (event.type === "RUSH_THREAT") {
      // ADR-089 step 7 (half2 W5): the slide's or the step-up's TRAVELLING, beside the decision it follows.
      const effect = effects.get(i);
      if (effect !== undefined) {
        out.push(`  │    ${name(event.payload.rusher)} comes sooner after ${effectWords(effect)}, arrival now ${event.payload.etaTick.toFixed(1)}`);
      }
    }
  }
  if (out.length === 0) return [];
  return ["QB DECISION-MAKING:", ...out, ""];
}

/**
 * §10 — and the one place ADR-011's two halves meet.
 *
 * `THROW` carries `rollRef`, the accuracy CHECK's `rngLabel`; that CHECK carries
 * §10.4's PLACEMENT BAND. So the band a throw was made with is recoverable by a
 * join, exactly the way `CATCH_RESOLUTION` and `TIPPED_BALL` already work — one
 * roll, one band, referenced rather than copied (ADR-004).
 */
function renderThrow(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const thrown = firstOfType(events, "THROW");
  if (thrown === undefined) return [];
  const placement = accuracyCheckFor(events, thrown.payload.rollRef);
  const out: string[] = [
    "THROW EXECUTION:",
    `  ├─ Throw type: ${thrown.payload.throwType} to ${name(thrown.payload.target)}` +
      (placement === undefined ? "" : ` — ${bandOf(placement.payload)} placement`),
    "  │",
  ];
  // ADR-089 step 4 (P8): the release time, under the throwing motion only; read structurally, as before P8 was in
  // contracts.
  const releaseSeconds = (thrown.payload as { releaseSeconds?: unknown }).releaseSeconds;
  if (typeof releaseSeconds === "number") out.push(`  ├─ Released at ${String(releaseSeconds)} s`, "  │");

  // Rendered in design-doc order (§17.1): the zone defender's read of the
  // release, then the lane, then ball placement — regardless of the order the
  // engine happened to roll them in.
  const zoneRead: string[] = [];
  const lane: string[] = [];
  const accuracy: string[] = [];
  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    const p = event.payload;
    if (p.checkKind === "zone_read_qb") {
      const defender = p.actors[0];
      zoneRead.push(
        `  ├─ Zone defender reading the QB (§9.4)${defender === undefined ? "" : `: ${name(defender)}`}`,
      );
      zoneRead.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"} (60 + QB disguise)`);
      // What breaking on the ball is WORTH shows up where it is spent: as a
      // named modifier on the contested-catch roll below.
      zoneRead.push(
        `  │    Result: ${p.margin >= 0 ? "BREAKS ON THE BALL" : "stays in his area"} (${signed(p.margin)})`,
      );
      zoneRead.push("  │");
    }
    if (p.checkKind === "passing_lane") {
      const defender = p.actors[0];
      lane.push(`  ├─ Passing lane${defender === undefined ? "" : ` (${name(defender)})`}:`);
      lane.push(`  │    ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      lane.push(`  │    Result: ${p.margin >= 0 ? "DEFLECTED" : "ball passes cleanly"} (${signed(p.margin)})`);
      lane.push("  │");
    }
    if (p.checkKind === "accuracy") {
      accuracy.push("  └─ Accuracy:");
      accuracy.push(`       ${formatRoll(p.roll)} vs. target ${p.target ?? "-"}`);
      // The placement band, and what it is worth is visible where it is applied:
      // "Ball placement: GOOD +10" is a named modifier on the catch roll.
      accuracy.push(`       Result: ${bandOf(p)} (${signed(p.margin)}) [${p.tier}]`);
    }
  }
  out.push(...zoneRead, ...lane, ...accuracy, "");
  return out;
}

/** The accuracy CHECK a `THROW.rollRef` names, if it is in this stream. */
function accuracyCheckFor(
  events: readonly MatchEventEnvelope[],
  rollRef: string | undefined,
): Extract<MatchEvent, { type: "CHECK" }> | undefined {
  if (rollRef === undefined) return undefined;
  for (const { event } of events) {
    if (event.type !== "CHECK" || event.payload.checkKind !== "accuracy") continue;
    if (event.payload.roll.rngLabel === rollRef) return event;
  }
  return undefined;
}

/**
 * §12 — the tipped ball, joined from its CHECKs by `rollRef` (ADR-004/009),
 * exactly as `renderCatch` joins the catch.
 */
function renderTippedBall(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const tip = firstOfType(events, "TIPPED_BALL");
  if (tip === undefined) return [];
  const p = tip.payload;

  const checksByLabel = new Map<string, Extract<MatchEvent, { type: "CHECK" }>>();
  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    if (event.payload.checkKind !== "deflection_quality" && event.payload.checkKind !== "deflection_recovery") {
      continue;
    }
    checksByLabel.set(event.payload.roll.rngLabel, event);
  }
  const join = (rollRef: string): Extract<MatchEvent, { type: "CHECK" }> | undefined =>
    checksByLabel.get(rollRef);

  const out: string[] = ["TIPPED BALL (§12):", `  ├─ Deflected by ${name(p.deflector)}`];

  // ADR-036: the printout carries the absence the same way the payload does. A
  // dead ball has no recovery target, so no number is rendered for one — not a
  // zero, not an em-dash in a "recovery target" slot, and not a slot at all.
  // Reading `p.finalTargetNumber` without this narrowing is a compile error.
  const target = p.recoverable
    ? `recovery target ${String(p.finalTargetNumber)}`
    : "dead ball, no recovery (§12.3)";

  const quality = join(p.rollRef);
  if (quality !== undefined) {
    const q = quality.payload;
    out.push("  ├─ Roll 1 — deflection quality:");
    out.push(`  │    ${formatRoll(q.roll)} vs. target ${q.target ?? "-"} (throw height + velocity)`);
    out.push(`  │    Result: ${bandOf(q)} (${signed(q.margin)}) → ${target}`);
  } else {
    out.push(`  ├─ Roll 1 — deflection quality: ${target}`);
  }

  out.push(
    p.eligible.length === 0
      ? "  ├─ Eligible to recover: nobody (§12.3)"
      : `  ├─ Eligible to recover (§12.3, Reaction order): ${p.eligible.map(name).join(", ")}`,
  );

  if (p.attempts.length > 0) out.push("  ├─ Roll 2 — recovery attempts:");
  for (const attempt of p.attempts) {
    const check = join(attempt.rollRef);
    if (check === undefined) {
      out.push(`  │    ${name(attempt.player)}: roll not in this stream`);
      continue;
    }
    const a = check.payload;
    out.push(`  │    ${name(attempt.player)}: ${formatRoll(a.roll)} vs. ${a.target ?? "-"}`);
    out.push(`  │      → ${a.margin >= 0 ? "RECOVERS" : "cannot come up with it"} (${signed(a.margin)})`);
  }

  out.push(
    p.recoveredBy === undefined
      ? "  └─ Nobody recovers: incomplete"
      : `  └─ Recovered by ${name(p.recoveredBy)}`,
    "",
  );
  return out;
}

/**
 * ADR-004: the roll lives on the CHECK and the outcome references it by
 * `rollRef`. The renderer performs that join rather than reading a RollDetail
 * off the summary event — there is no longer one there to read.
 */
function renderCatch(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const checksByRollLabel = new Map<string, Extract<MatchEvent, { type: "CHECK" }>>();
  for (const { event } of events) {
    if (event.type !== "CHECK") continue;
    if (event.payload.checkKind !== "catch" && event.payload.checkKind !== "contested_catch") continue;
    checksByRollLabel.set(event.payload.roll.rngLabel, event);
  }

  const out: string[] = [];
  for (const { event } of events) {
    if (event.type !== "CATCH_RESOLUTION") continue;
    const resolution = event.payload;
    const check = checksByRollLabel.get(resolution.rollRef);
    if (check !== undefined) {
      const p = check.payload;
      const contested = p.checkKind === "contested_catch";
      // ADR-042 — the quantity that decided the classification, beside it. The
      // §17.1 printout is a renderer over the stream, so this number is READ from
      // the payload and never recomputed from the coverage band or the decay.
      out.push(`  ├─ Catch type: ${contested ? "CONTESTED" : "ROUTINE"} (openness ${resolution.openness})`);
      out.push(`  ├─ ${actorLabel(p.roll, "OFF")}: ${formatRoll(p.roll)}`);
      if (p.opposedRoll !== undefined) {
        out.push(`  ├─ ${actorLabel(p.opposedRoll, "DEF")}: ${formatRoll(p.opposedRoll)}`);
      }
      if (p.target !== undefined) out.push(`  ├─ vs. target ${p.target}`);
      out.push(`  ├─ Result: ${bandOf(p)} (${signed(p.margin)}) [${p.tier}]`);
    } else {
      out.push(
        `  ├─ Catch type: ${resolution.catchType} (openness ${resolution.openness}) ` +
          `(roll ${resolution.rollRef} not in this stream)`,
      );
    }
    out.push(`  └─ ${name(resolution.receiver)}: ${resolution.caught ? "CAUGHT" : "INCOMPLETE"}`);
  }
  if (out.length === 0) return [];
  return ["CATCH RESOLUTION:", ...out, ""];
}

/**
 * ADR-093's flags, as the stream carries them (ADR-089 step 7, plan §2.15; P23): each FOUL with the officials' CHECK
 * on it (`official_sees` or `phantom_flag`), the offended team's PENALTY_OPTION (a game-scoped COACH_DECISION written
 * inside the play's events) and the PENALTY, in stream order, every line from the event's own fields: the foul's
 * kind, the man and his team, when, the spot and whether it was flagged; the officials' roll against their target,
 * their margin and tier (their CHECK carries no band); the choice; what became of the flag and, when enforced, its
 * enforcement (yards, spot, half the distance, the down, or a safety). Any FOUL prints so, whatever its kind; the
 * grounding call is the only one the engine writes, so a stream before step 7 has none and prints no section. A
 * flag's yards are its enforcement's, never `PLAY_RESULT.yards` (ADR-010), so the result below is the play's own.
 */
function renderFlags(events: readonly MatchEventEnvelope[], name: NameLookup): string[] {
  const out: string[] = [];
  for (const { event } of events) {
    if (event.type === "FOUL") {
      const f = event.payload;
      if (out.length > 0) out.push("  │");
      out.push(
        `  ├─ Tick ${tickLabel(event.tick)}: FOUL ${f.kind} by ${name(f.player)} (team ${String(f.team)}), ${f.when},` +
          ` at yard line ${f.yardLine}: ${f.flagged ? "flagged" : "no flag"}`,
      );
    } else if (event.type === "CHECK" && (event.payload.checkKind === "official_sees" || event.payload.checkKind === "phantom_flag")) {
      const p = event.payload;
      out.push(`  │    Officials (${p.checkKind}): ${formatRoll(p.roll)} vs. target ${p.target}`);
      out.push(`  │    Result: ${bandOf(p)} (${signed(p.margin)}) [${p.tier}]`);
    } else if (event.type === "COACH_DECISION" && event.payload.kind === "PENALTY_OPTION") {
      out.push(`  │    Option: team ${String(event.payload.team)} takes ${event.payload.choice}`);
    } else if (event.type === "PENALTY") {
      const p = event.payload;
      const enforced =
        p.outcome !== "ENFORCED"
          ? ""
          : p.enforcement.safety
            ? `: a safety, ${p.enforcement.yards} yards from ${p.enforcement.spot}`
            : `: ${p.enforcement.yards} yards from ${p.enforcement.spot}${p.enforcement.halfTheDistance ? " (half the distance)" : ""}, ${p.enforcement.down}`;
      out.push(
        `  │    PENALTY ${p.kind} on ${name(p.player)} (team ${String(p.team)}): ${p.outcome}${enforced}${p.freePlay ? ", a free play" : ""}`,
      );
    }
  }
  if (out.length === 0) return [];
  return ["FLAGS (ADR-093: the foul, the officials' roll, the option and the penalty):", ...out, "  │", ""];
}

function renderResult(events: readonly MatchEventEnvelope[]): string[] {
  const result = firstOfType(events, "PLAY_RESULT");
  if (result === undefined) return [];
  const p = result.payload;
  const out = ["PLAY RESULT:", `  ├─ Yards: ${p.yards}`, `  ├─ Turnover: ${p.turnover ? "YES" : "NO"}`];
  if (p.score !== undefined) out.push(`  ├─ Score: ${p.score}`);
  out.push(`  └─ Clock runoff: ${p.clockRunoff}s`, "");
  return out;
}

// --- formatting helpers -----------------------------------------------------

export function formatRoll(roll: RollDetail): string {
  const parts = roll.modifiers.map((m) => ` ${m.value < 0 ? "-" : "+"} ${Math.abs(m.value)} (${m.source})`);
  return `${roll.die} ${roll.raw}${parts.join("")} = ${roll.total}  [${roll.rngLabel}]`;
}

/**
 * The row label for a roll, taken from the ROLLING ENTITY rather than from the
 * nominal role of the check (B2). Resolvers prefix every attribute modifier
 * with the actor's own `bio.position`, so the first attribute-backed modifier
 * carries it: a tight end's release roll reads "TE", a linebacker in man
 * coverage reads "MLB". Falls back to the generic side when a roll has no
 * attribute modifier at all.
 */
function actorLabel(roll: RollDetail | undefined, fallback: string): string {
  const attrMod = roll?.modifiers.find((m) => m.attr !== undefined);
  const first = attrMod?.source.split(" ")[0];
  return first === undefined || first === "" ? fallback : first;
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

function winnerText(margin: number, offenseLabel: string, defenseLabel: string): string {
  if (margin === 0) return "even";
  return margin > 0
    ? `${offenseLabel} wins by ${margin}`
    : `${defenseLabel} wins by ${Math.abs(margin)}`;
}

function tickLabel(tick: number | undefined): string {
  return tick === undefined ? "-" : tick.toFixed(1);
}

function firstOfType<T extends MatchEvent["type"]>(
  events: readonly MatchEventEnvelope[],
  type: T,
): Extract<MatchEvent, { type: T }> | undefined {
  for (const { event } of events) {
    if (event.type === type) return event as Extract<MatchEvent, { type: T }>;
  }
  return undefined;
}

// --- PLAY_START is `unknown` in contracts; read it defensively --------------

interface PlayStartView {
  readonly kind: string;
  readonly offenseCall: string;
  readonly offenseFormation: string;
  readonly readSystem: string;
  readonly quarterback: string | undefined;
  readonly readOrder: readonly string[];
  /** RUN_PLAY_V1 only. */
  readonly scheme: string;
  readonly carrier: string | undefined;
  readonly designedGap: string | undefined;
  readonly defenseCall: string;
  /** ADR-071. Empty on a stream that predates it, whose `front` carried the personnel. */
  readonly defensePersonnel: string;
  readonly defenseFront: string;
  /** ADR-071 — the call's tags, kind and word. Empty on a vanilla call or an older stream. */
  readonly defenseTags: readonly { readonly kind: string; readonly name: string }[];
  readonly coverage: string;
  readonly down: number;
  readonly distance: number;
  readonly ballOn: number;
  /** §7.4 / §5.3. Empty on a run and on any card the printout predates. */
  readonly unaccountedRushers: readonly string[];
  readonly availableBlockers: readonly string[];
  /** ADR-026. Empty on a run, and on any card whose protection all found a man. */
  readonly unblockedProtectors: readonly string[];
  readonly blitzDisguise: string;
  readonly hotConversions: readonly {
    readonly receiver: string;
    readonly from: string;
    readonly to: string;
    readonly airYards: number;
  }[];
  /** ADR-073 §2.8 — the scheme as called. Absent on a run, and on a stream that predates it. */
  readonly protectionScheme: ProtectionView | undefined;
  /** Present iff the pressure read rolled (from ADR-073 step 3.2b). */
  readonly pressurePicture:
    | {
        readonly picture: string;
        readonly answers: readonly string[];
        readonly placed: readonly { readonly rusher: string; readonly side: string | undefined }[];
      }
    | undefined;
  /** Present iff the line wanted something done to the protection. */
  readonly protectionAdjustment:
    | { readonly slideSide: string | undefined; readonly keptIn: readonly string[]; readonly made: boolean }
    | undefined;
  /** The routes he ran, by receiver: each route's air yards. */
  readonly airYards: ReadonlyMap<string, number>;
  /** ADR-089 M.25 R74: present iff the stream states the throwing-window block. */
  readonly window:
    | {
        readonly readTerm: boolean;
        readonly sticks: { readonly lineToGain: number; readonly perYard: number; readonly cap: number } | undefined;
      }
    | undefined;
  /** ADR-089 step 9: empty on a stream without the protection block. */
  readonly help: readonly { readonly helper: string; readonly rusher: string }[];
}

interface ProtectionView {
  readonly kind: string;
  readonly slideSide: string | undefined;
  readonly center: string | undefined;
  readonly available: readonly string[];
  readonly checkRelease: readonly string[];
  readonly slideCheck: boolean;
}

/**
 * The protection as a line coach says it: `SLIDE left, centre Vic Aldana, pickup Nate Ivory;
 * options: slide check, check-release Ty Okafor`. The options clause is left off when the call
 * states none, which is every call before caller v5.
 */
function sayProtection(p: ProtectionView, name: NameLookup): string {
  const who = (id: string): string => name(id as unknown as PlayerId);
  const options = [
    ...(p.slideCheck ? ["slide check"] : []),
    ...(p.checkRelease.length === 0 ? [] : [`check-release ${p.checkRelease.map(who).join(", ")}`]),
  ];
  return (
    [
      p.kind === "SLIDE" && p.slideSide !== undefined ? `SLIDE ${p.slideSide.toLowerCase()}` : p.kind,
      ...(p.center === undefined ? [] : [`centre ${who(p.center)}`]),
      p.available.length === 0 ? "no pickup men" : `pickup ${p.available.map(who).join(", ")}`,
    ].join(", ") + (options.length === 0 ? "" : `; options: ${options.join(", ")}`)
  );
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asTags(value: unknown): { readonly kind: string; readonly name: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    const tag = asRecord(v);
    return tag === undefined ? [] : [{ kind: asString(tag["kind"], "?"), name: asString(tag["name"], "?") }];
  });
}

/**
 * The defensive call as a call sheet says it (ADR-071): personnel, front and its line game,
 * the pressure, the concept in quotes as the offence's call is, then the look —
 * `Nickel Over Tex, Fire, "Cover 3", Show 2`. An older stream has no personnel or tags and
 * prints as it always did.
 */
function sayDefense(view: PlayStartView): string {
  const words = (kind: string): string[] => view.defenseTags.filter((t) => t.kind === kind).map((t) => t.name);
  const front = [view.defensePersonnel, view.defenseFront, ...words("FRONT")].filter((w) => w !== "").join(" ");
  return [front, ...words("PRESSURE"), `"${view.defenseCall}"`, ...words("LOOK")].join(", ");
}

function readPlayStart(payload: unknown): PlayStartView | undefined {
  const root = asRecord(payload);
  if (root === undefined) return undefined;
  const offense = asRecord(root["offense"]) ?? {};
  const defense = asRecord(root["defense"]) ?? {};
  const situation = asRecord(root["situation"]) ?? {};
  return {
    kind: asString(root["kind"], "?"),
    offenseCall: asString(offense["call"], "?"),
    offenseFormation: asString(offense["formation"], "?"),
    readSystem: asString(offense["readSystem"], "?"),
    quarterback: typeof offense["quarterback"] === "string" ? offense["quarterback"] : undefined,
    readOrder: asStringArray(offense["readOrder"]),
    scheme: asString(offense["scheme"], "?"),
    carrier: typeof offense["carrier"] === "string" ? offense["carrier"] : undefined,
    designedGap: typeof offense["designedGap"] === "string" ? offense["designedGap"] : undefined,
    defenseCall: asString(defense["call"], "?"),
    defensePersonnel: asString(defense["personnel"], ""),
    defenseFront: asString(defense["front"], "?"),
    defenseTags: asTags(defense["tags"]),
    coverage: asString(defense["coverage"], "?"),
    down: asNumber(situation["down"], 0),
    distance: asNumber(situation["distance"], 0),
    ballOn: asNumber(situation["ballOn"], 0),
    unaccountedRushers: asStringArray(defense["unaccountedRushers"]),
    availableBlockers: asStringArray(offense["availableBlockers"]),
    unblockedProtectors: asStringArray(offense["unblockedProtectors"]),
    blitzDisguise: asString(defense["blitzDisguise"], "STANDARD"),
    hotConversions: asHotConversions(offense["hotConversions"]),
    protectionScheme: asProtection(offense["protectionScheme"]),
    pressurePicture: asPicture(offense["pressurePicture"]),
    protectionAdjustment: asAdjustment(offense["protectionAdjustment"]),
    help: asHelp(offense["help"]),
    airYards: asAirYards(offense["routes"]),
    window: asWindow(offense["window"]),
  };
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asProtection(value: unknown): PlayStartView["protectionScheme"] {
  const record = asRecord(value);
  if (record === undefined) return undefined;
  return {
    kind: asString(record["kind"], "?"),
    slideSide: asOptionalString(record["slideSide"]),
    center: asOptionalString(record["center"]),
    available: asStringArray(record["available"]),
    checkRelease: asStringArray(record["checkRelease"]),
    slideCheck: record["slideCheck"] === true,
  };
}

function asPicture(value: unknown): PlayStartView["pressurePicture"] {
  const record = asRecord(value);
  if (record === undefined) return undefined;
  const placed = Array.isArray(record["placed"]) ? record["placed"] : [];
  return {
    picture: asString(record["picture"], "?"),
    answers: asStringArray(record["answers"]),
    placed: placed.flatMap((entry) => {
      const man = asRecord(entry);
      return man === undefined ? [] : [{ rusher: asString(man["rusher"], "?"), side: asOptionalString(man["side"]) }];
    }),
  };
}

function asAdjustment(value: unknown): PlayStartView["protectionAdjustment"] {
  const record = asRecord(value);
  if (record === undefined) return undefined;
  return {
    slideSide: asOptionalString(record["slideSide"]),
    keptIn: asStringArray(record["keptIn"]),
    made: record["made"] === true,
  };
}

function asAirYards(value: unknown): PlayStartView["airYards"] {
  const routes = Array.isArray(value) ? value : [];
  return new Map(
    routes.flatMap((entry) => {
      const route = asRecord(entry);
      return route === undefined ? [] : [[asString(route["receiver"], "?"), asNumber(route["airYards"], 0)] as const];
    }),
  );
}

function asWindow(value: unknown): PlayStartView["window"] {
  const record = asRecord(value);
  if (record === undefined) return undefined;
  const sticks = asRecord(record["sticks"]);
  return {
    readTerm: record["readTerm"] === true,
    sticks:
      sticks === undefined
        ? undefined
        : { lineToGain: asNumber(sticks["lineToGain"], 0), perYard: asNumber(sticks["perYard"], 0), cap: asNumber(sticks["cap"], 0) },
  };
}

function asHelp(value: unknown): PlayStartView["help"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const pair = asRecord(entry);
    return pair === undefined ? [] : [{ helper: asString(pair["helper"], "?"), rusher: asString(pair["rusher"], "?") }];
  });
}

function asHotConversions(value: unknown): PlayStartView["hotConversions"] {
  if (!Array.isArray(value)) return [];
  const out: { receiver: string; from: string; to: string; airYards: number }[] = [];
  for (const entry of value) {
    const record = asRecord(entry);
    if (record === undefined) continue;
    out.push({
      receiver: asString(record["receiver"], "?"),
      from: asString(record["from"], "?"),
      to: asString(record["to"], "?"),
      airYards: asNumber(record["airYards"], 0),
    });
  }
  return out;
}
