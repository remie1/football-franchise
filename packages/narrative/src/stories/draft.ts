/**
 * THE DRAFT'S STORYLINES (ADR-100 step 3): the man who fell, and the man drafted to follow another.
 *
 *  - `DRAFT_FALL`: a prospect everyone had in the first round (the last `DRAFT_BUZZ` before the draft names him with the
 *    places he was expected at) goes `DRAFT_FALL.past` places or more after the last of them. One a draft, the longest
 *    fall, and one more when the user's team ended another. The paper says when there were questions about him as a man
 *    (a red flag that got out, ADR-102 P4), and when the user's team had its turn while he was falling and passed. He is
 *    news again when he starts; it ends at the first game of his third season, with the teams that passed proved wrong
 *    or right, or the day his team cuts him.
 *  - `SUCCESSOR`: a team drafts a man early at the position of a well-known starter of `SUCCESSOR.age` or older. The cast
 *    is the veteran and his heir. It ends when the heir has the job, when the veteran leaves it to him or outlasts him,
 *    and quietly when both of them start.
 *
 * All of it is public: the buzz, the picks, the wire and the depth chart. The desk tells of men it has cards for, so a
 * draft class has to be handed over before the draft (`NewsDesk.meet`).
 *
 * Every number here is CHOSEN (ADR-100's provenance) and checked at step 6.
 */
import type { FranchiseEvent, PlayerId, StorylineState, TeamId } from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { FAME, lastNameOf, playerFacts, seasonAhead, whoLeaves, type How, type Leaving, type Man, type PlayerBook } from "../news/players.js";
import type { Facts } from "../news/words.js";
import { KNOWN, type Ledger } from "./players.js";

export const DRAFT_TEMPLATES = ["DRAFT_FALL", "SUCCESSOR"] as const;
export type DraftTemplate = (typeof DRAFT_TEMPLATES)[number];

/**
 * `DRAFT_FALL`: how many places after the last one he was expected at a man must go; `seasons` later he is judged. Its heat
 * is how well known he was where he was expected, and a point for each place he fell, up to `most`.
 */
export const DRAFT_FALL = { past: 15, seasons: 2, most: 50 } as const;
/**
 * `SUCCESSOR`: how old the veteran is in the season ahead; the last round his heir is drafted in, on the user's team and on
 * any other; and the seasons after which a veteran who still starts has held him off.
 */
export const SUCCESSOR = { age: 30, rounds: { focus: 2, other: 1 }, seasons: 2 } as const;

type Expected = Extract<FranchiseEvent, { type: "DRAFT_BUZZ" }>["payload"]["prospects"][number];
interface Pick { readonly player: PlayerId; readonly team: TeamId; readonly round: number; readonly overall: number }
interface Week {
  readonly picks: Pick[];
  readonly left: Leaving[];
  /** Men who stepped in for a hurt starter: who, and for whom. */
  readonly cover: { readonly up: PlayerId; readonly down: PlayerId }[];
  opening: boolean;
}
const emptyWeek = (): Week => ({ picks: [], left: [], cover: [], opening: false });

/** How the veteran left his job to his heir. */
const LEFT: Readonly<Record<How, string>> = { CUT: "cut", TRADED: "traded", RETIRED: "retired", EXPIRED: "left" };

export interface DraftStories {
  /** Read an event, before the book does: a man's old team is still in it. */
  take(event: FranchiseEvent): void;
  close(ledger: Ledger): void;
}

export function createDraftStories(book: PlayerBook, league: LeagueIndex): DraftStories {
  let week = emptyWeek();
  /** Where each prospect was expected at the last buzz. */
  let expected = new Map<string, Expected>();
  /** Every team has one pick in the first round. */
  const firstRound = league.teams.size;

  return {
    take(e) {
      week.left.push(...whoLeaves(e, book));
      switch (e.type) {
        case "DRAFT_BUZZ":
          expected = new Map(e.payload.prospects.map((p) => [String(p.player), p]));
          return;
        case "DRAFT_PICK_MADE":
          week.picks.push({ player: e.payload.player, team: e.payload.team, round: e.payload.round, overall: e.payload.overall ?? e.payload.pick });
          return;
        case "DEPTH_CHART_CHANGED":
          if (e.payload.situation === "INJURY_COVER" && e.payload.up !== undefined && e.payload.down !== undefined) week.cover.push({ up: e.payload.up, down: e.payload.down });
          return;
        case "CALENDAR_PHASE_ENTERED":
          if (e.payload.phase === "REGULAR_SEASON") week.opening = true;
          return;
        default:
          return;
      }
    },

    close(l) {
      const w = week;
      week = emptyWeek();
      const season = seasonAhead(l.at);
      const fame = (m: Man) => book.fame(m, season);
      const manAt = (s: StorylineState, i: number) => (s.cast.players[i] === undefined ? undefined : book.man(s.cast.players[i]!));
      const old = (s: StorylineState) => season - seasonAhead(s.opened);
      /** The man who fell, with the pick he went at once the paper knows it. */
      const faller = (m: Man): Facts => ({ ...playerFacts(book, m, season), ...(typeof m.card.draft === "object" ? { pick: m.card.draft.pick } : {}) });
      const pair = (veteran: Man, heir: Man): Facts => ({ ...playerFacts(book, veteran, season), other: heir.card.name, otherLast: lastNameOf(heir.card.name) });

      // --- who left his team
      for (const x of w.left) {
        for (const s of l.live("DRAFT_FALL")) {
          if (s.cast.players[0] !== x.man.card.id || s.cast.teams[0] !== x.team) continue;
          l.end(s, x.how === "CUT" ? "letGo" : "gone", x.how === "CUT", faller(x.man));
        }
        for (const s of l.live("SUCCESSOR")) {
          const veteran = manAt(s, 0), heir = manAt(s, 1);
          if (veteran === undefined || heir === undefined || s.cast.teams[0] !== x.team) continue;
          if (x.man === veteran) l.end(s, LEFT[x.how], true, pair(veteran, heir));
          else if (x.man === heir) l.end(s, "heirGone", true, pair(veteran, heir));
        }
      }

      // --- a man who fell: he starts, and in his third season he is judged
      for (const s of l.live("DRAFT_FALL")) {
        const man = manAt(s, 0);
        if (man === undefined) continue;
        if (w.opening && old(s) >= DRAFT_FALL.seasons) {
          if (man.starter) l.end(s, s.cast.teams.length > 1 ? "gotAway" : "provedThem", true, faller(man));
          else l.end(s, "rightToPass", man.hurt === undefined, faller(man));
        } else if (man.starter) l.move(s, "starting", true, faller(man));
      }

      // --- a veteran and his heir: he steps in, he has the job, both of them start, or the veteran holds him off
      for (const s of l.live("SUCCESSOR")) {
        const veteran = manAt(s, 0), heir = manAt(s, 1);
        if (veteran === undefined || heir === undefined) continue;
        if (heir.starter) l.end(s, veteran.starter ? "sideBySide" : "tookOver", !veteran.starter, pair(veteran, heir));
        else if (w.opening && veteran.starter && old(s) >= SUCCESSOR.seasons) l.end(s, "stillHis", true, pair(veteran, heir));
        else if (w.cover.some((c) => c.up === heir.card.id && c.down === veteran.card.id)) l.move(s, "stepsIn", true, pair(veteran, heir));
      }

      // --- the draft: the longest fall, and another the user's team ended
      const falls = w.picks.flatMap((p) => {
        const man = book.man(p.player);
        const at = expected.get(String(p.player));
        const fell = at === undefined ? 0 : p.overall - at.to;
        return man === undefined || at === undefined || at.to > firstRound || fell < DRAFT_FALL.past ? [] : [{ p, man, at, fell }];
      }).sort((a, b) => b.fell - a.fell || a.p.overall - b.p.overall);
      const [longest, ...others] = falls;
      for (const x of [longest, others.find((f) => l.isFocus(f.p.team))]) {
        if (x === undefined) continue;
        const passed = w.picks.find((p) => l.isFocus(p.team) && p.team !== x.p.team && p.overall > x.at.to && p.overall < x.p.overall)?.team;
        const known = FAME.firstPick - FAME.perPick * ((x.at.from + x.at.to) / 2 - 1);
        l.open({
          template: "DRAFT_FALL", teams: passed === undefined ? [x.p.team] : [x.p.team, passed], players: [x.p.player],
          stage: x.at.reason === "CHARACTER" ? "fellCharacter" : passed === undefined ? "fell" : "passedOn",
          heat: known + Math.min(DRAFT_FALL.most, x.fell), headline: true,
          facts: { ...faller(x.man), pick: x.p.overall, top: Math.min(firstRound, 5 * Math.ceil(x.at.to / 5)) },
        });
      }

      // --- the draft: an heir to a well-known veteran
      for (const p of w.picks) {
        const focus = l.isFocus(p.team);
        const heir = p.round > (focus ? SUCCESSOR.rounds.focus : SUCCESSOR.rounds.other) ? undefined : book.man(p.player);
        if (heir === undefined) continue;
        const veteran = book.on(p.team)
          .filter((m) => m !== heir && m.starter && m.card.position === heir.card.position && book.ageIn(m, season) >= SUCCESSOR.age && fame(m) >= (focus ? KNOWN.focus : KNOWN.other))
          .sort((a, b) => fame(b) - fame(a))[0];
        if (veteran !== undefined) l.open({ template: "SUCCESSOR", teams: [p.team], players: [veteran.card.id, heir.card.id], stage: "drafted", heat: fame(veteran), headline: true, facts: pair(veteran, heir) });
      }
    },
  };
}
