/**
 * THE STORYLINE ROOM (ADR-100 step 1).
 *
 * Storylines that last. The room reads the same events as the news desk, one at a time, and at
 * each week's close moves the storylines it keeps: opens them on real events, heats and cools them,
 * moves their stage, and ends them on real outcomes (Spec #7 §1: narrative never invents a fact).
 * Every opening, change of stage and ending is a `STORYLINE_CHANGED` (S1), and the newsworthy ones
 * are offered to the week's paper. Nothing here reaches the game (Q5 a: news only until step 5).
 *
 * Step 1's storylines, all about the people in charge:
 *  - `COACH_HOT_SEAT`: a head coach heats with each loss and cools with each win; a rift with his GM
 *    and furious fans add to it. Ends when he leaves, when his team makes the playoffs, or when it cools.
 *  - `FIRST_YEAR_COACH`: a new head coach, read at midseason and judged at the end of his first season.
 *  - `FRONT_OFFICE_SPLIT`: the GM and the head coach fall out (a grudge, or a heated argument over
 *    the course). Ends when one leaves, when the grudge is repaired, or when it cools.
 *  - `GM_HOT_SEAT`: a GM whose team finished with a losing record and missed the playoffs. A second
 *    such season heats it; it ends when he leaves, when the team makes the playoffs, or after a winning season.
 *
 * Every number here is CHOSEN (ADR-100 provenance) and checked at step 6.
 *
 * Same events, same storylines, word for word (Iron Rule 4): nothing here rolls a die.
 */
import {
  CALENDAR_PHASE_ORDER, storylineId,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type StaffId, type StaffRole, type StorylineState, type TeamId,
} from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { played, recordOf, recordText, winShare, type Records } from "../news/records.js";
import type { Candidate, Importance } from "../news/stories.js";

export type StorylineEnvelope = FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }> };

export const TEMPLATES = ["COACH_HOT_SEAT", "FIRST_YEAR_COACH", "FRONT_OFFICE_SPLIT", "GM_HOT_SEAT"] as const;
export type Template = (typeof TEMPLATES)[number];

/** Q3 a with Q2's "less for other teams": live storylines a team may hold. */
export const MAX_LIVE = { focus: 3, other: 2 } as const;
/** Q3 a: storyline headlines a week, plus one more when it is the focus team's. */
export const ARC_HEADLINES = { any: 1, focusExtra: 1 } as const;
/** Q2: the focus team's storylines open on lower lines. */
export const FOCUS_OPEN_SHARE = 0.8;

/** Heat lines for each stage, in order; the first is the opening line. */
export const STAGE_LINES: Readonly<Record<"COACH_HOT_SEAT" | "FRONT_OFFICE_SPLIT", readonly { stage: string; heat: number }[]>> = {
  COACH_HOT_SEAT: [{ stage: "whispers", heat: 25 }, { stage: "hot", heat: 55 }, { stage: "brink", heat: 80 }],
  FRONT_OFFICE_SPLIT: [{ stage: "split", heat: 30 }, { stage: "feud", heat: 60 }, { stage: "breaking", heat: 85 }],
};

/** The head coach's heat (CHOSEN). */
export const COACH_HEAT = {
  loss: 10, win: -7,
  /** After this many games, a team winning less than `poorShare` of them adds `poor` a week. */
  poorAfter: 4, poorShare: 0.35, poor: 4,
  /** The fans' mood of him at or below `fumingAt` adds `fuming`; at or above `happyAt`, `happy`. */
  fumingAt: -60, fuming: 5, happyAt: 20, happy: -3,
  /** An argument over the course with his GM. */
  openArgument: 3, rift: 6,
  /** A coach in his first season heats at this share (the honeymoon). */
  honeymoon: 0.5,
  /** A week without a game or anything else cools him by this much, outside the regular season. */
  coolOffseason: 4,
  /** Below this, a live hot seat ends as cooled. */
  cooledBelow: 12,
} as const;

/** The GM and the head coach falling out (CHOSEN). */
export const SPLIT_HEAT = { openArgument: 12, rift: 20, polite: -3, grudge: 45, loss: 2, cool: 3, cooledBelow: 10 } as const;

/** The GM's seat (CHOSEN): a losing season out of the playoffs opens it; another adds `again`. */
export const GM_HEAT = { open: 30, again: 35, loss: 2, win: -2, fuming: 4, fumingAt: -60 } as const;
export const GM_STAGES: readonly { stage: string; heat: number }[] = [{ stage: "questions", heat: 0 }, { stage: "hot", heat: 55 }, { stage: "brink", heat: 80 }];

/** `FIRST_YEAR_COACH` is read once at this regular-season week. */
export const FIRST_YEAR_READ_WEEK = 9;

/** How newsworthy each change is, by template and stage or outcome; absent = no headline. */
const IMPORTANCE: Readonly<Record<Template, Readonly<Record<string, Importance>>>> = {
  COACH_HOT_SEAT: { whispers: 2, hot: 3, brink: 4, saved: 3, cooled: 2, survived: 3 },
  FIRST_YEAR_COACH: { honeymoon: 2, doubts: 3, goodStart: 2, roughStart: 2 },
  FRONT_OFFICE_SPLIT: { split: 3, feud: 3, breaking: 4, patched: 3, cooled: 2 },
  GM_HOT_SEAT: { questions: 2, hot: 3, brink: 4, saved: 3, eased: 2, fired: 4, gone: 3 },
};

export interface StoryRoomInput {
  readonly league: LeagueIndex;
  /** Head coach and GM seats at the stream's start (others are ignored). */
  readonly seats?: readonly { readonly id: StaffId; readonly team: TeamId; readonly role: StaffRole }[];
  /** Storylines from a save (S1): live ones carry on, ended ones are remembered. */
  readonly storylines?: readonly StorylineState[];
  /** The user's team (Q2): more storylines, opened on lower lines. */
  readonly focus?: TeamId;
}

export interface StoryRoom {
  take(event: FranchiseEvent, at: CalendarStamp): void;
  /**
   * Close the week: move every storyline on what happened in it. Returns the changes (each with
   * the `STORYLINE_CHANGED` it makes) and the headlines on offer, best first, already capped (§4.3).
   */
  close(at: CalendarStamp, records: Records): { changes: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>[]; headlines: Candidate[] };
  /** Every storyline kept, live and ended, oldest first: what a save holds (S1). */
  storylines(): StorylineState[];
}

interface Week {
  readonly games: { team: TeamId; won: boolean; lost: boolean }[];
  readonly arguments: { team: TeamId; heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT" }[];
  readonly grudges: { team: TeamId; a: StaffId; b: StaffId; rift: "OPENED" | "REPAIRED" }[];
  readonly departed: { staff: StaffId; team: TeamId; reason: string }[];
  readonly hired: { staff: StaffId; team: TeamId; role: StaffRole }[];
  readonly fans: Map<string, number>;
  field: Set<string> | null;
  seasonOver: boolean;
}

const emptyWeek = (): Week => ({ games: [], arguments: [], grudges: [], departed: [], hired: [], fans: new Map(), field: null, seasonOver: false });
const OFFSEASON_FROM = CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL");
const inOffseason = (at: CalendarStamp) => CALENDAR_PHASE_ORDER.indexOf(at.phase) >= OFFSEASON_FROM;
const clamp = (h: number) => Math.max(0, Math.min(100, h));

function stageFor(lines: readonly { stage: string; heat: number }[], heat: number, share = 1): string | null {
  let stage: string | null = null;
  for (const l of lines) if (heat >= l.heat * share) stage = l.stage;
  return stage;
}

export function createStoryRoom(input: StoryRoomInput): StoryRoom {
  const { league } = input;
  const focus = input.focus === undefined ? undefined : String(input.focus);
  const kept: StorylineState[] = (input.storylines ?? []).map((s) => structuredClone(s));
  /** Head coach and GM of each team, as the room has learned them. */
  const coach = new Map<string, StaffId>();
  const gm = new Map<string, StaffId>();
  /** The team of each head coach and GM, by his id. */
  const teamOf = new Map<string, TeamId>();
  for (const s of input.seats ?? []) {
    if (s.role === "HEAD_COACH") coach.set(String(s.team), s.id);
    else if (s.role === "GM") gm.set(String(s.team), s.id);
    if (s.role === "HEAD_COACH" || s.role === "GM") teamOf.set(String(s.id), s.team);
  }
  /** Teams in this season's playoff field: their coaches' seats do not heat in the playoffs. */
  const inField = new Set<string>();
  /** Heat building on a team before its storyline opens (not saved: it rebuilds from the games). */
  const simmer = new Map<string, number>();
  /** A head coach's first season, by his id. */
  const firstSeason = new Map<string, number>();
  for (const s of kept) if (s.template === "FIRST_YEAR_COACH" && s.ended === undefined && s.cast.staff[0] !== undefined) firstSeason.set(String(s.cast.staff[0]), s.opened.season + (inOffseason(s.opened) ? 1 : 0));
  let week = emptyWeek();

  const live = (template?: Template) => kept.filter((s) => s.ended === undefined && (template === undefined || s.template === template));
  const liveOn = (team: TeamId) => live().filter((s) => s.cast.teams.some((t) => t === team));
  const isFocus = (team: TeamId) => String(team) === focus;
  const room = (team: TeamId) => liveOn(team).length < (isFocus(team) ? MAX_LIVE.focus : MAX_LIVE.other);
  const share = (team: TeamId) => (isFocus(team) ? FOCUS_OPEN_SHARE : 1);

  return {
    take(e, at) {
      switch (e.type) {
        case "GAME_COMPLETED": {
          if (e.payload.kind === "PRESEASON") return;
          const r = e.payload.result;
          const homeWon = r.homeScore > r.awayScore;
          const tie = r.homeScore === r.awayScore;
          week.games.push({ team: r.home, won: homeWon, lost: !homeWon && !tie }, { team: r.away, won: !homeWon && !tie, lost: homeWon });
          return;
        }
        case "COURSE_ARGUED":
          week.arguments.push({ team: e.payload.team, heat: e.payload.heat });
          return;
        case "RELATIONSHIP_CHANGED": {
          const p = e.payload;
          if (p.rift === undefined || !("staff" in p.of)) return;
          const team = teamOf.get(String(p.from));
          if (team !== undefined) week.grudges.push({ team, a: p.from, b: p.of.staff, rift: p.rift });
          return;
        }
        case "STAFF_DEPARTED": {
          const p = e.payload;
          week.departed.push({ staff: p.staff, team: p.team, reason: p.reason });
          if (coach.get(String(p.team)) === p.staff) coach.delete(String(p.team));
          if (gm.get(String(p.team)) === p.staff) gm.delete(String(p.team));
          teamOf.delete(String(p.staff));
          return;
        }
        case "STAFF_HIRED": {
          const p = e.payload;
          if (p.role === "HEAD_COACH") {
            coach.set(String(p.team), p.staff);
            firstSeason.set(String(p.staff), at.season + (inOffseason(at) ? 1 : 0));
          } else if (p.role === "GM") gm.set(String(p.team), p.staff);
          if (p.role === "HEAD_COACH" || p.role === "GM") {
            teamOf.set(String(p.staff), p.team);
            week.hired.push({ staff: p.staff, team: p.team, role: p.role });
          }
          return;
        }
        case "PUBLIC_MOOD_UPDATED":
          for (const r of e.payload.readings) {
            if (r.audience === "FANS" && r.subject.kind === "STAFF") week.fans.set(String(r.subject.staff), r.value);
          }
          return;
        case "PLAYOFF_FIELD_SET":
          week.field = new Set(e.payload.seeds.flatMap((c) => c.teams.map(String)));
          for (const t of week.field) inField.add(t);
          return;
        case "CALENDAR_PHASE_ENTERED":
          if (e.payload.phase === "OFF_EVAL") week.seasonOver = true;
          if (e.payload.phase === "TRAINING_CAMP") { inField.clear(); simmer.clear(); }
          return;
        default:
          return;
      }
    },

    close(at, records) {
      const w = week;
      week = emptyWeek();
      const changes: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>[] = [];
      const offers: { c: Candidate; heat: number; focus: boolean }[] = [];
      const facts = (team: TeamId) => {
        const t = league.team(team);
        return { team: t.nickname, teamCity: t.city, record: recordText(recordOf(records, team)) };
      };

      function change(s: StorylineState, from: string | undefined, headline: boolean): void {
        changes.push({ type: "STORYLINE_CHANGED", payload: { storyline: structuredClone(s), ...(from === undefined ? {} : { from }) } });
        const key = s.ended?.outcome ?? s.stage;
        const importance = IMPORTANCE[s.template as Template]?.[key];
        if (!headline || importance === undefined) return;
        const team = s.cast.teams[0]!;
        offers.push({ c: { kind: s.template, flavor: key, importance, teams: [...s.cast.teams], games: [], facts: facts(team) }, heat: s.heat, focus: isFocus(team) });
      }
      function open(template: Template, team: TeamId, staff: StaffId[], stage: string, heat: number, headline = true): StorylineState | null {
        if (!room(team)) return null;
        const s: StorylineState = {
          id: storylineId(`${template}/${String(team)}/${at.season}-${at.phase}-${at.week}`),
          template, cast: { teams: [team], staff, players: [] }, stage, heat: clamp(heat), opened: at, changed: at,
        };
        kept.push(s);
        change(s, undefined, headline);
        return s;
      }
      function restage(s: StorylineState, stage: string | null): void {
        if (stage === null || stage === s.stage) return;
        const lines = s.template === "GM_HOT_SEAT" ? GM_STAGES : STAGE_LINES[s.template as "COACH_HOT_SEAT" | "FRONT_OFFICE_SPLIT"];
        // Stages only climb while a storyline lives; it cools to an ending, not back down a stage.
        if (lines.findIndex((l) => l.stage === stage) <= lines.findIndex((l) => l.stage === s.stage)) return;
        const from = s.stage;
        s.stage = stage;
        s.changed = at;
        change(s, from, true);
      }
      function end(s: StorylineState, outcome: string, headline: boolean): void {
        const from = s.stage;
        s.ended = { outcome, at };
        s.changed = at;
        change(s, from, headline);
      }

      const gamesOf = (team: TeamId) => w.games.filter((g) => g.team === team);
      const quiet = (team: TeamId) => gamesOf(team).length === 0 && !w.arguments.some((a) => a.team === team);
      const departedStaff = new Map(w.departed.map((d) => [String(d.staff), d]));

      // --- endings by departure. A head coach's departure is the coaching beat's news, so no headline;
      // a GM's is not news anywhere else yet, so his seat's ending is.
      for (const s of live()) {
        const gone = s.cast.staff.map((id) => departedStaff.get(String(id))).find((d) => d !== undefined);
        if (gone === undefined) continue;
        const outcome = s.template === "FRONT_OFFICE_SPLIT" ? "oneGone" : gone.reason === "FIRED" ? "fired" : "gone";
        end(s, outcome, s.template === "GM_HOT_SEAT");
      }

      // --- the head coach's seat
      for (const team of [...league.teams.values()].map((t) => t.id)) {
        const hc = coach.get(String(team));
        if (hc === undefined) continue;
        const key = `COACH_HOT_SEAT/${String(team)}/${String(hc)}`;
        const story = live("COACH_HOT_SEAT").find((s) => s.cast.teams[0] === team && s.cast.staff[0] === hc);
        let delta = 0;
        for (const g of gamesOf(team)) delta += g.lost ? COACH_HEAT.loss : g.won ? COACH_HEAT.win : 0;
        const r = recordOf(records, team);
        if (gamesOf(team).length > 0 && played(r) >= COACH_HEAT.poorAfter && winShare(r) < COACH_HEAT.poorShare) delta += COACH_HEAT.poor;
        const fans = w.fans.get(String(hc));
        if (fans !== undefined && fans <= COACH_HEAT.fumingAt) delta += COACH_HEAT.fuming;
        if (fans !== undefined && fans >= COACH_HEAT.happyAt) delta += COACH_HEAT.happy;
        for (const a of w.arguments.filter((x) => x.team === team)) delta += a.heat === "RIFT" ? COACH_HEAT.rift : a.heat === "OPEN_ARGUMENT" ? COACH_HEAT.openArgument : 0;
        if (delta > 0 && firstSeason.get(String(hc)) === at.season) delta *= COACH_HEAT.honeymoon;
        if (quiet(team) && inOffseason(at)) delta -= COACH_HEAT.coolOffseason;
        if (story === undefined) {
          const heat = clamp((simmer.get(key) ?? 0) + (inField.has(String(team)) ? Math.min(0, delta) : delta));
          simmer.set(key, heat);
          const stage = stageFor(STAGE_LINES.COACH_HOT_SEAT, heat, share(team));
          if (stage !== null && open("COACH_HOT_SEAT", team, [hc], stage, heat) !== null) simmer.delete(key);
          continue;
        }
        story.heat = clamp(story.heat + delta);
        if (w.field?.has(String(team))) { end(story, "saved", true); continue; }
        // Cooled in the season, or still in his seat once the offseason has cooled it: he survived.
        if (story.heat < COACH_HEAT.cooledBelow) { end(story, inOffseason(at) ? "survived" : "cooled", true); continue; }
        restage(story, stageFor(STAGE_LINES.COACH_HOT_SEAT, story.heat, share(team)));
      }

      // --- a new head coach's first season
      for (const h of w.hired.filter((x) => x.role === "HEAD_COACH")) open("FIRST_YEAR_COACH", h.team, [h.staff], "new", 0, false);
      for (const s of live("FIRST_YEAR_COACH")) {
        const team = s.cast.teams[0]!;
        const first = firstSeason.get(String(s.cast.staff[0]));
        const r = recordOf(records, team);
        if (s.stage === "new" && at.phase === "REGULAR_SEASON" && at.season === first && at.week >= FIRST_YEAR_READ_WEEK && gamesOf(team).length > 0) {
          const from = s.stage;
          s.stage = r.wins >= r.losses ? "honeymoon" : "doubts";
          s.changed = at;
          change(s, from, true);
        } else if (w.seasonOver && at.season === first) {
          end(s, r.wins >= r.losses ? "goodStart" : "roughStart", true);
        }
      }

      // --- the GM and the head coach falling out
      for (const team of [...league.teams.values()].map((t) => t.id)) {
        const g = gm.get(String(team));
        const hc = coach.get(String(team));
        if (g === undefined || hc === undefined) continue;
        const pair = (x: StaffId, y: StaffId) => (x === g && y === hc) || (x === hc && y === g);
        const key = `FRONT_OFFICE_SPLIT/${String(team)}/${String(g)}/${String(hc)}`;
        const story = live("FRONT_OFFICE_SPLIT").find((s) => s.cast.teams[0] === team && s.cast.staff.includes(g) && s.cast.staff.includes(hc));
        let delta = 0;
        for (const a of w.arguments.filter((x) => x.team === team)) delta += a.heat === "RIFT" ? SPLIT_HEAT.rift : a.heat === "OPEN_ARGUMENT" ? SPLIT_HEAT.openArgument : SPLIT_HEAT.polite;
        const grudges = w.grudges.filter((x) => pair(x.a, x.b));
        if (grudges.some((x) => x.rift === "OPENED")) delta += SPLIT_HEAT.grudge;
        if (story === undefined) {
          const heat = clamp((simmer.get(key) ?? 0) + delta - (delta === 0 ? SPLIT_HEAT.cool : 0));
          simmer.set(key, heat);
          const stage = stageFor(STAGE_LINES.FRONT_OFFICE_SPLIT, heat, share(team));
          if (stage !== null && open("FRONT_OFFICE_SPLIT", team, [g, hc], stage, heat) !== null) simmer.delete(key);
          continue;
        }
        for (const x of gamesOf(team)) if (x.lost) delta += SPLIT_HEAT.loss;
        if (delta === 0) delta = -SPLIT_HEAT.cool;
        story.heat = clamp(story.heat + delta);
        if (grudges.some((x) => x.rift === "REPAIRED")) { end(story, "patched", true); continue; }
        if (story.heat < SPLIT_HEAT.cooledBelow) { end(story, "cooled", true); continue; }
        restage(story, stageFor(STAGE_LINES.FRONT_OFFICE_SPLIT, story.heat, share(team)));
      }

      // --- the GM's seat: heats in the season a little, and at the playoff field a lot
      for (const s of live("GM_HOT_SEAT")) {
        const team = s.cast.teams[0]!;
        let delta = 0;
        for (const x of gamesOf(team)) delta += x.lost ? GM_HEAT.loss : x.won ? GM_HEAT.win : 0;
        const fans = w.fans.get(String(s.cast.staff[0]));
        if (fans !== undefined && fans <= GM_HEAT.fumingAt) delta += GM_HEAT.fuming;
        s.heat = clamp(s.heat + delta);
      }
      if (w.field !== null) {
        const field = w.field;
        for (const team of [...league.teams.values()].map((t) => t.id)) {
          const g = gm.get(String(team));
          if (g === undefined) continue;
          const story = live("GM_HOT_SEAT").find((s) => s.cast.teams[0] === team && s.cast.staff[0] === g);
          const r = recordOf(records, team);
          if (field.has(String(team))) {
            if (story !== undefined) end(story, "saved", true);
            continue;
          }
          if (r.wins >= r.losses) continue;
          if (story === undefined) {
            open("GM_HOT_SEAT", team, [g], "questions", GM_HEAT.open);
            continue;
          }
          // A second losing season out of the playoffs (the first is the one that opened it).
          if (story.opened.season < at.season) {
            story.heat = clamp(story.heat + GM_HEAT.again);
            restage(story, stageFor(GM_STAGES, story.heat));
          }
        }
      }
      if (w.seasonOver) {
        for (const s of live("GM_HOT_SEAT")) {
          const r = recordOf(records, s.cast.teams[0]!);
          if (s.opened.season < at.season && r.wins > r.losses) end(s, "eased", true);
        }
      }

      // --- the week's storyline headlines (§4.3): the hottest change, and one more of the focus team's
      // (A stable sort: at equal importance and heat, the storyline opened first.)
      offers.sort((a, b) => b.c.importance - a.c.importance || b.heat - a.heat);
      const top = offers.slice(0, ARC_HEADLINES.any);
      const extra = top.some((o) => o.focus) ? [] : offers.filter((o) => o.focus && !top.includes(o)).slice(0, ARC_HEADLINES.focusExtra);
      const headlines: Candidate[] = [...top, ...extra].map((o) => o.c);
      return { changes, headlines };
    },

    storylines() {
      return kept.map((s) => structuredClone(s));
    },
  };
}
