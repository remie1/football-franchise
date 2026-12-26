/**
 * ADR-105 §10.2 (build step 8): what the president's acts do to the men he steps over, in the season's walk with
 * `personalitySteps({ presidentsHand: true })`: the day's last step but the moods'. It reads the day's
 * `PRESIDENT_STEPPED_IN`, whichever step sent it (`hand.ts` names them), and moves the views the ledger keeps of a
 * president (`RelationshipContext.presidents`):
 *
 *   his talks, a signing, a trade     his GM's view of him falls, and a grudge can open (`OVERRULED_BY_PRESIDENT`)
 *   his pick as interim head coach    the man he put in the chair thinks the better of him (`HIRED`)
 *
 * On its first day it gives the league its views of the presidents, each at its rest point, and marks the memory a save keeps.
 * When a camp opens, the presidents' words of the year before that a man is not for trade lapse (`PersonalityMemory.kept`).
 */
import type { FranchiseEvent } from "@ff/contracts";
import type { DayStep } from "../season/people.js";
import { applyMove, syncViews, viewKey, type RelationshipContext } from "../relationships/ledger.js";
import { presidentOf } from "../cap/leaning.js";

export function handStep(context: RelationshipContext = {}): DayStep {
  const ctx: RelationshipContext = { ...context, presidents: true };
  return {
    id: "personality:president",
    run: (people, day) => {
      const coaching = people.coaching;
      const held = people.playerMemory?.personality;
      if (!coaching?.relationships || held === undefined) return undefined;
      const acts = (day.earlier ?? []).flatMap((e) => (e.type === "PRESIDENT_STEPPED_IN" ? [e.payload] : []));
      const first = held.presidentsHand !== true;
      const lapsed = held.kept !== undefined && day.day.phase === "TRAINING_CAMP" && day.day.week === 1 && day.day.day === 1;
      if (acts.length === 0 && !first && !lapsed) return undefined;
      const { kept, ...rest } = held;
      const world = coaching.world;
      let views = syncViews(coaching.relationships, world, ctx);
      const events: FranchiseEvent[] = [];
      for (const act of acts) {
        const boss = presidentOf(act.team, world.staff);
        const from = act.act === "PICKED_INTERIM" ? world.staff.find((s) => s.id === act.subject)
          : world.staff.find((s) => s.role === "GM" && s.teamId === act.team && s.retiredAfter === undefined);
        if (!boss || !from || !views.some((v) => viewKey(v.from, v.of) === viewKey(from.id, { staff: boss.id }))) continue;
        const r = applyMove(views, { move: act.act === "PICKED_INTERIM" ? "HIRED" : "OVERRULED_BY_PRESIDENT", from: from.id, of: { staff: boss.id } }, world, day.day, ctx, { firstSeq: events.length });
        views = r.views;
        events.push(...r.events.map((e) => e.event));
      }
      return {
        people: {
          ...people, coaching: { ...coaching, relationships: views },
          ...(first || lapsed ? { playerMemory: { ...people.playerMemory!, personality: { ...rest, presidentsHand: true as const, ...(kept && !lapsed ? { kept } : {}) } } } : {}),
        },
        events,
      };
    },
  };
}
