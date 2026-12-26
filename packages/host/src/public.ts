/**
 * ADR-111 H15: what a team's fans and its writers think, read off the mood franchise keeps (ADR-096). The league's own
 * number for a feeling never leaves here: the screens get a word (Spec #14).
 */
import type { MoodAudience, MoodReading, MoodSeat, PublicMood, PublicOpinion, PublicView, SaveFile, TeamId } from "@ff/contracts";
import { named, peopleOf } from "./team.js";
import { campaignOf, scheduleView, teamLabel, teamOf } from "./views.js";

/** A writer moves about half as far as a fan does over the same season (counted), so half as far is as strong. */
const FULL: Readonly<Record<MoodAudience, number>> = { FANS: 100, MEDIA: 50 };
/** How far a feeling must go for each of its three words, as a part of that (ADR-096's lines for a hot take are the last two). */
const LINES = [0.15, 0.4, 0.6] as const;
const GOOD = ["PLEASED", "HAPPY", "THRILLED"] as const;
const BAD = ["UNHAPPY", "ANGRY", "FURIOUS"] as const;
/** A smaller move than this is none. */
const MOVED = 0.05;

const share = (audience: MoodAudience, points: number): number => points / FULL[audience];
/** The word for a feeling. One that sits on a line is past it. */
export function moodWord(audience: MoodAudience, value: number): PublicMood {
  const s = share(audience, value);
  const past = LINES.filter((line) => Math.abs(s) >= line).length;
  return (s > 0 ? GOOD : BAD)[past - 1] ?? "SPLIT";
}

/** The mood is on from a franchise's first day, or not at all. */
export function keepsMood(save: SaveFile): boolean {
  const memory = save.world.development?.depthMemory as { mood?: unknown } | undefined;
  return memory?.mood !== undefined;
}

/** What they think of a team: yours unless another is named. */
export function publicView(save: SaveFile, team: TeamId = campaignOf(save).team): PublicView {
  const c = campaignOf(save);
  const t = teamOf(save, team);
  const people = peopleOf(save);
  const begun = scheduleView(save, team).games.some((g) => g.result !== undefined);
  const yours = (seat: MoodSeat): boolean =>
    c.mode === "HEAD_COACH" && team === c.team && ((seat === "HEAD_COACH" && c.seats.includes("COACH")) || (seat === "GM" && c.seats.includes("GM")));

  const about = ({ subject: s }: MoodReading): PublicOpinion["about"] | undefined => {
    if (s.kind === "TEAM") return { kind: "TEAM" };
    if (s.kind === "PLAYER") {
      const p = people.get(s.player);
      return p && { kind: "MAN", man: named(p) };
    }
    if (yours(s.seat)) return { kind: "SEAT", seat: s.seat, name: c.coachName, you: true };
    const name = save.world.staff.find((x) => x.id === s.staff)?.displayName;
    // The made-up league's general managers have no names yet ("Baltimore GM").
    return { kind: "SEAT", seat: s.seat, ...(name === undefined || name === `${t.city} GM` ? {} : { name }), you: false };
  };
  const opinions = [...(begun ? t.mood ?? [] : [])]
    .sort((a, b) => Math.abs(share(b.audience, b.value)) - Math.abs(share(a.audience, a.value)))
    .flatMap((r): PublicOpinion[] => {
      const subject = about(r);
      const move = share(r.audience, r.change);
      return subject === undefined ? [] : [{
        audience: r.audience, about: subject, mood: moodWord(r.audience, r.value),
        moved: move >= MOVED ? "UP" : move <= -MOVED ? "DOWN" : "STEADY", causes: [...r.causes],
      }];
    });
  return { team: teamLabel(t), heard: keepsMood(save), opinions };
}
