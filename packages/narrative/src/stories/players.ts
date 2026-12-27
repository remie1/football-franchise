/**
 * THE PLAYERS' STORYLINES (ADR-100 step 3), told on what the paper can see: the transaction wire, the
 * depth chart, the injury report, contracts and the schedule. No ratings, and no game lines yet (step 4).
 *
 *  - `REVENGE_GAME`: a starter who was cut or traded, or a head coach who was fired, now with another
 *    team. It waits quietly until the week before the two teams meet, and ends with that game.
 *  - `COMEBACK_TRAIL`: a starter out `COMEBACK_WEEKS` weeks or more, until he is back and the season is over,
 *    loses his job to the man who covered for him, or never comes back.
 *  - `CONTRACT_YEAR`: a starter in the last season of his deal, where deals are played: hurt or benched
 *    at the worst time, and in the end paid, tagged, traded or gone.
 *  - `LAST_RIDE`: a starter of `LAST_RIDE_AGE` or older at camp, until he retires, is cut, signs
 *    elsewhere, or is back for one more camp.
 *  - `POSITION_BATTLE`: a camp battle for a starting job, until the coach names his man.
 *  - `BUST_OR_STEAL`: a man picked late, or by nobody, who starts early in his career; or a man picked
 *    at the top of a draft who still does not start in his third season.
 *  - `HIS_GUYS`: the free agent a GM paid the most for, or the man he traded up for in the draft, until
 *    he is a hit, a miss, or the GM who bet on him is gone.
 *
 * How much (Q2, Q3): a team holds one of each at a time, as step 2's long storylines do, and only of men
 * the paper's readers know (`KNOWN`): a well-known man on any team, any starter on the user's. The user's team
 * has every one of its long injuries told (a team has about eight a season), one a week as ever.
 * Where two men on a team have the same story, the better-known man's is told. A storyline's heat is how
 * well its man is known, so at equal news the week's one storyline headline goes to the biggest name.
 *
 * Every number here is CHOSEN (ADR-100's provenance) and checked at step 6.
 */
import type { CalendarStamp, DepthChartSituation, FranchiseEvent, PlayerId, Position, StaffId, StorylineState, TeamId } from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { lastNameOf, playerFacts, seasonAhead, whoLeaves, type How, type Man, type PlayerBook } from "../news/players.js";
import { numberWord, type Facts } from "../news/words.js";
import type { ActTemplate } from "./acts.js";
import type { DraftTemplate } from "./draft.js";
import type { OffFieldTemplate } from "./offField.js";
import type { StaffActTemplate } from "./staffActs.js";

export const PLAYER_TEMPLATES = [
  "REVENGE_GAME", "COMEBACK_TRAIL", "CONTRACT_YEAR", "LAST_RIDE", "POSITION_BATTLE", "BUST_OR_STEAL", "HIS_GUYS",
] as const;
export type PlayerTemplate = (typeof PLAYER_TEMPLATES)[number];

/** How well known a man must be (`fame`, 0 to 100) for his story to be told: on the user's team, and on any other. */
export const KNOWN = { focus: 15, other: 40 } as const;
/** News about a man this well known is one step bigger. */
export const STAR = 70;

/** `COMEBACK_TRAIL`: a starter out this many weeks or more. */
export const COMEBACK_WEEKS = 6;
/** An injury this long is news of its own in a contract year, a last ride or a big signing's time. */
export const BAD_TIME_WEEKS = 4;
/** `LAST_RIDE`: how old a starter is at camp. */
export const LAST_RIDE_AGE = 33;
/**
 * `BUST_OR_STEAL`: a steal was picked in `lateRound` or later, or by nobody, and starts within his first
 * `stealSeasons` seasons; a bust was one of the first `topPick` picks and does not start in his
 * `bustSeason`-th. A steal is news for how unlikely he is, not for his name: an undrafted man's heat is
 * `heat`, and each round earlier takes `perRound` off.
 */
export const BUST_OR_STEAL = { lateRound: 5, stealSeasons: 3, topPick: 15, bustSeason: 3, heat: 70, perRound: 8 } as const;
/** `HIS_GUYS`: a new man whose deal pays this share of the cap a year or more; after `seasons` seasons as a starter he is a hit. */
export const HIS_GUYS = { pay: 0.05, seasons: 2 } as const;
/** `REVENGE_GAME`: how many men wait for their day on one team, and for how many seasons. A fired head coach is known like a star. */
export const REVENGE = { waiting: 3, seasons: 2, coachHeat: 75 } as const;

interface Label { readonly man: Man; readonly stage: "bust" | "steal" | "undrafted"; readonly heat: number }
const isSteal = (s: StorylineState) => s.stage === "steal" || s.stage === "undrafted";
/** Why a starter lost his place when nobody was hurt: the coach's choice. */
const COACHS_CHOICE: ReadonlySet<DepthChartSituation> = new Set<DepthChartSituation>(["OPEN_COMPETITION", "FORM", "SUDDEN", "YOUTH_LOOK", "SHAKE_UP"]);
const isTag = (kind: string | undefined) => kind === "FRANCHISE_TAG" || kind === "TRANSITION_TAG";

/** The kinds the room lends its ledger to. */
export type StoryTemplate = PlayerTemplate | DraftTemplate | ActTemplate | StaffActTemplate | OffFieldTemplate;

/** What the room lends at a week's close: its ledger of storylines, and the week's and next week's games. */
export interface Ledger {
  readonly at: CalendarStamp;
  /** The live storylines of a kind. */
  live(template: StoryTemplate): StorylineState[];
  /** Null when there is no room for one more of its kind. */
  open(story: {
    template: StoryTemplate; teams: readonly TeamId[]; staff?: readonly StaffId[]; players?: readonly PlayerId[];
    stage: string; heat: number; headline: boolean; facts?: Facts;
  }): StorylineState | null;
  /** Move it to a stage an event set (not a line of heat). */
  move(story: StorylineState, stage: string, headline: boolean, facts?: Facts): void;
  end(story: StorylineState, outcome: string, headline: boolean, facts?: Facts): void;
  isFocus(team: TeamId): boolean;
  gm(team: TeamId): StaffId | undefined;
  /** This week's departures from the staffs. */
  readonly departed: readonly { readonly staff: StaffId; readonly team: TeamId; readonly reason: string }[];
  /** This week's games, each once from each side. */
  readonly games: readonly { readonly team: TeamId; readonly opponent: TeamId; readonly won: boolean; readonly lost: boolean }[];
  /** Next week's games. */
  readonly next: readonly { readonly home: TeamId; readonly away: TeamId }[];
  /** Weeks until a team's season is over (from the offseason on, the coming one's): the regular season, and the playoffs for a team that may be in them. */
  weeksLeft(team: TeamId): number;
  /** Whether a team has games left this season: in the playoffs, only one still in them. */
  playsOn(team: TeamId): boolean;
  /** And until its first game, in an offseason. */
  readonly weeksToOpening: number;
}

/** The week's news of players, kept as it came, each man with the place he had, and how well he was known, before it. */
interface Week {
  readonly left: { readonly man: Man; readonly team: TeamId | undefined; readonly how: How; readonly to?: TeamId; readonly started: boolean; readonly fame: number }[];
  readonly signed: { readonly man: Man; readonly team: TeamId; readonly from: TeamId | undefined; readonly kind: string | undefined }[];
  readonly charts: Extract<FranchiseEvent, { type: "DEPTH_CHART_CHANGED" }>["payload"][];
  readonly declared: { readonly team: TeamId; readonly had: Man; readonly wants: Man }[];
  readonly named: { readonly team: TeamId; readonly position: Position; readonly starter: PlayerId }[];
  /** `starter`: false for a man who only stood in for one. */
  readonly hurt: { readonly man: Man; readonly team: TeamId; readonly weeks: number; readonly starter: boolean }[];
  readonly tradedUpFor: { readonly man: Man; readonly team: TeamId }[];
  readonly coaches: { readonly staff: StaffId; readonly from: TeamId; readonly to: TeamId }[];
  /** Men the president signed over his GM's head (ADR-105 B4): not his GM's guys. */
  readonly bossSigned: Set<string>;
  camp: boolean;
  opening: boolean;
  seasonOver: boolean;
}
const emptyWeek = (): Week => ({
  left: [], signed: [], charts: [], declared: [], named: [], hurt: [], tradedUpFor: [], coaches: [], bossSigned: new Set(), camp: false, opening: false, seasonOver: false,
});

export interface PlayerStories {
  /** Read an event, before the book does: a man's old place is still in it. */
  take(event: FranchiseEvent, at: CalendarStamp): void;
  /** A head coach fired by one team has a job with another (the room follows the coaches). */
  coachMoved(staff: StaffId, from: TeamId, to: TeamId): void;
  close(ledger: Ledger): void;
}

export function createPlayerStories(book: PlayerBook, league: LeagueIndex): PlayerStories {
  let week = emptyWeek();
  /** Starters cut and not signed since, by id: the team that let each go, and how well he was known that day. */
  const cut = new Map<string, { readonly team: TeamId; readonly fame: number }>();
  /** Teams that moved up in the draft under way and have not picked since. */
  const movedUp = new Set<string>();

  return {
    take(e, at) {
      for (const x of whoLeaves(e, book)) {
        const fame = book.fame(x.man, seasonAhead(at));
        week.left.push({ ...x, started: x.man.starter, fame });
        if (x.how === "CUT" && x.man.starter && x.team !== undefined) cut.set(String(x.man.card.id), { team: x.team, fame });
      }
      switch (e.type) {
        case "CALENDAR_PHASE_ENTERED":
          if (e.payload.phase === "TRAINING_CAMP") week.camp = true;
          if (e.payload.phase === "REGULAR_SEASON") week.opening = true;
          if (e.payload.phase === "OFF_EVAL") week.seasonOver = true;
          if (e.payload.phase !== "OFF_DRAFT") movedUp.clear();
          return;
        case "CONTRACT_SIGNED": {
          const { player, team, kind } = e.payload;
          const man = book.man(player);
          if (man !== undefined && kind !== "PRACTICE_SQUAD") week.signed.push({ man, team, from: man.team, kind });
          return;
        }
        case "PRESIDENT_STEPPED_IN":
          if (e.payload.act === "OVERRULED_SIGNING" && e.payload.subject !== undefined) week.bossSigned.add(String(e.payload.subject));
          return;
        case "WAIVER_CLAIMED": {
          const man = book.man(e.payload.player);
          if (man !== undefined && man.team !== e.payload.to) week.signed.push({ man, team: e.payload.to, from: man.team, kind: "MINIMUM" });
          return;
        }
        case "TRADE_EXECUTED": {
          const pieces = e.payload.pieces ?? [];
          // A move up in the draft under way: one pick for more than one.
          if (at.phase === "OFF_DRAFT") {
            for (const team of e.payload.teams) {
              const got = pieces.filter((p) => p.to === team);
              const gave = pieces.filter((p) => p.from === team && p.kind === "PICK");
              if (got.length === 1 && got[0]!.kind === "PICK" && got[0]!.round <= 2 && gave.length > 1) movedUp.add(String(team));
            }
          }
          return;
        }
        case "DRAFT_PICK_MADE": {
          const man = book.man(e.payload.player);
          if (movedUp.delete(String(e.payload.team)) && man !== undefined) week.tradedUpFor.push({ man, team: e.payload.team });
          return;
        }
        case "INJURY_OCCURRED": {
          const man = book.man(e.payload.player);
          if (man?.team !== undefined && (man.starter || man.standsIn === true)) week.hurt.push({ man, team: man.team, weeks: e.payload.weeks, starter: man.starter });
          return;
        }
        case "DEPTH_CHART_CHANGED":
          week.charts.push(e.payload);
          return;
        case "POSITION_BATTLE_DECLARED": {
          const men = e.payload.players.map((id) => book.man(id)).filter((m): m is Man => m !== undefined);
          const known = (list: readonly Man[]) => [...list].sort((a, b) => book.fame(b, at.season) - book.fame(a, at.season))[0];
          const had = known(men.filter((m) => m.starter));
          const wants = known(men.filter((m) => !m.starter));
          if (had !== undefined && wants !== undefined) week.declared.push({ team: e.payload.team, had, wants });
          return;
        }
        case "POSITION_BATTLE_ENDED":
          week.named.push({ team: e.payload.team, position: e.payload.position, starter: e.payload.starter });
          return;
        default:
          return;
      }
    },

    coachMoved(staff, from, to) {
      week.coaches.push({ staff, from, to });
    },

    close(l) {
      const w = week;
      week = emptyWeek();
      const season = seasonAhead(l.at);
      const fame = (m: Man) => book.fame(m, season);
      const line = (...of: TeamId[]) => (of.some((t) => l.isFocus(t)) ? KNOWN.focus : KNOWN.other);
      /** Every starter of the user's team is: their city knows them all. */
      const isKnown = (m: Man, team: TeamId) => fame(m) >= line(team) || (m.starter && l.isFocus(team));
      const who = (m: Man): Facts => playerFacts(book, m, season);
      const other = (m: Man): Facts => ({ other: m.card.name, otherLast: lastNameOf(m.card.name) });
      const elsewhere = (team: TeamId): Facts => ({ newTeam: league.team(team).nickname, newCity: league.team(team).city });
      const of = (template: PlayerTemplate, m: Man) => l.live(template).find((s) => s.cast.players[0] === m.card.id);
      const manOf = (s: StorylineState) => (s.cast.players[0] === undefined ? undefined : book.man(s.cast.players[0]));
      const best = (men: readonly Man[]): Man | undefined => [...men].sort((a, b) => fame(b) - fame(a) || (String(a.card.id) < String(b.card.id) ? -1 : 1))[0];
      const teams = [...league.teams.values()].map((t) => t.id);
      const heldBy = (template: PlayerTemplate, team: TeamId) => l.live(template).some((s) => s.cast.teams[0] === team);
      const tell = (template: PlayerTemplate, team: TeamId, m: Man, stage: string, more: { headline?: boolean; facts?: Facts; heat?: number; staff?: readonly StaffId[]; players?: readonly PlayerId[] } = {}) =>
        l.open({
          template, teams: [team], players: more.players ?? [m.card.id], ...(more.staff === undefined ? {} : { staff: more.staff }),
          stage, heat: more.heat ?? fame(m), headline: more.headline ?? true, facts: { ...who(m), ...more.facts },
        });

      // --- who left his team, and what that ends. A battle he was in is off.
      for (const { man, team, how, to } of w.left) {
        const f = who(man);
        const gone = to === undefined ? undefined : elsewhere(to);
        const comeback = of("COMEBACK_TRAIL", man);
        if (comeback !== undefined) {
          if (how === "RETIRED") l.end(comeback, "neverBack", true, f);
          else l.end(comeback, how === "CUT" ? "cut" : "moved", how === "CUT", f);
        }
        const last = of("LAST_RIDE", man);
        if (last !== undefined) {
          if (how === "RETIRED") l.end(last, "hungItUp", true, f);
          else if (how === "CUT") l.end(last, "cut", true, f);
          else if (gone !== undefined) l.end(last, how === "TRADED" ? "traded" : "newTeam", true, { ...f, ...gone });
          else l.move(last, "unsigned", false);
        }
        const deal = of("CONTRACT_YEAR", man);
        if (deal !== undefined) {
          if (how === "RETIRED") l.end(deal, "retired", false, f);
          else if (how === "CUT") l.end(deal, "cut", true, f);
          else if (gone !== undefined) l.end(deal, how === "TRADED" ? "traded" : "walks", true, { ...f, ...gone });
          else l.move(deal, "unsigned", false);
        }
        const label = of("BUST_OR_STEAL", man);
        if (label !== undefined) {
          const bust = !isSteal(label);
          if (how === "CUT") l.end(label, bust ? "cutLoose" : "storyOver", true, f);
          else if (how === "TRADED" && gone !== undefined) l.end(label, bust ? "freshStart" : "traded", bust, { ...f, ...gone });
          else l.end(label, "gone", false, f);
        }
        const bet = of("HIS_GUYS", man);
        if (bet !== undefined) {
          if (how === "CUT") l.end(bet, "miss", true, f);
          else if (how === "TRADED" && gone !== undefined) l.end(bet, "movedOn", true, { ...f, ...gone });
          else l.end(bet, "gone", false, f);
        }
        for (const s of l.live("POSITION_BATTLE").filter((x) => x.cast.players.includes(man.card.id))) l.end(s, "off", false);
        for (const s of l.live("REVENGE_GAME").filter((x) => x.cast.players[0] === man.card.id && x.cast.teams[0] === team)) l.end(s, "movedAgain", false);
      }

      // --- who signed: a man kept is paid (or tagged), and a new man paid a lot is his GM's guy
      for (const { man, team, from, kind } of w.signed) {
        const f = who(man);
        const deal = of("CONTRACT_YEAR", man);
        if (deal !== undefined) {
          if (deal.cast.teams[0] === team) l.end(deal, isTag(kind) ? "tagged" : "paid", true, f);
          else l.end(deal, "walks", true, { ...f, ...elsewhere(team) });
        }
        const last = of("LAST_RIDE", man);
        if (last !== undefined && last.cast.teams[0] !== team) l.end(last, "newTeam", true, { ...f, ...elsewhere(team) });
        const label = of("BUST_OR_STEAL", man);
        if (label !== undefined && isSteal(label) && kind === "EXTENSION") l.end(label, "paid", true, f);
        const bet = of("HIS_GUYS", man);
        if (bet !== undefined && kind === "EXTENSION") l.end(bet, "hit", true, f);
      }
      const newMen = w.signed.filter((s) => s.from !== s.team && s.kind !== "MINIMUM" && s.man.team === s.team && !w.bossSigned.has(String(s.man.card.id)) && (s.man.pay ?? 0) >= HIS_GUYS.pay && isKnown(s.man, s.team));
      for (const team of new Set(newMen.map((s) => s.team))) {
        const man = best(newMen.filter((s) => s.team === team).map((s) => s.man));
        const g = l.gm(team);
        if (man !== undefined && g !== undefined && !heldBy("HIS_GUYS", team)) tell("HIS_GUYS", team, man, "arrival", { staff: [g] });
      }
      for (const { man, team } of w.tradedUpFor) {
        const g = l.gm(team);
        if (g !== undefined && !heldBy("HIS_GUYS", team)) tell("HIS_GUYS", team, man, "tradedUp", { staff: [g] });
      }

      // --- injuries: the worst time for some, and a long road back for a starter out six weeks or more; on the user's
      // team for the man who stands in for one too
      for (const { man, team, weeks, starter } of w.hurt) {
        if (weeks <= l.weeksToOpening || !(starter || l.isFocus(team))) continue; // healed by opening day: it costs him no game
        const f = { ...who(man), count: weeks, countWord: numberWord(weeks) };
        let told = false;
        if (weeks >= BAD_TIME_WEEKS) {
          for (const template of ["LAST_RIDE", "CONTRACT_YEAR", "HIS_GUYS"] as const) {
            const s = of(template, man);
            if (s === undefined || s.stage === "hurt" || s.stage === "hurtSeason" || told) continue;
            l.move(s, weeks > l.weeksLeft(team) ? "hurtSeason" : "hurt", true, f);
            told = true;
          }
        }
        if (weeks >= COMEBACK_WEEKS && man.team === team && of("COMEBACK_TRAIL", man) === undefined && (l.isFocus(team) || (isKnown(man, team) && !heldBy("COMEBACK_TRAIL", team)))) {
          tell("COMEBACK_TRAIL", team, man, weeks > l.weeksLeft(team) ? "lostSeason" : "out", { headline: !told, facts: f });
        }
      }

      // --- the depth chart: back in his place, or not; benched; a bust who starts after all; a steal who loses his place
      for (const c of w.charts) {
        const up = c.up === undefined ? undefined : book.man(c.up);
        const down = c.down === undefined ? undefined : book.man(c.down);
        if (c.situation === "STARTER_RETURNS" && up !== undefined && l.playsOn(c.team)) { // healed when his team has no more games, he is back when it has: opening week tells it
          const s = of("COMEBACK_TRAIL", up);
          if (s !== undefined && s.stage !== "back") l.move(s, "back", true, who(up));
        }
        if (c.situation === "KEPT_AFTER_INJURY" && down !== undefined) {
          const s = of("COMEBACK_TRAIL", down);
          if (s !== undefined) l.end(s, "lostJob", up !== undefined, { ...who(down), ...(up === undefined ? {} : other(up)) });
        }
        if (!COACHS_CHOICE.has(c.situation)) continue;
        if (down !== undefined) {
          const f = { ...who(down), ...(up === undefined ? {} : other(up)) };
          for (const template of ["LAST_RIDE", "CONTRACT_YEAR", "HIS_GUYS"] as const) {
            const s = of(template, down);
            if (s === undefined || s.stage === "benched") continue;
            l.move(s, "benched", up !== undefined, f); // the line names the man who took his place
            break;
          }
          const label = of("BUST_OR_STEAL", down);
          if (label !== undefined && isSteal(label)) l.end(label, "storyOver", true, f);
        }
        if (up !== undefined) {
          const label = of("BUST_OR_STEAL", up);
          if (label?.stage === "bust") l.end(label, "turnsItAround", true, who(up));
        }
      }

      // --- battles for a starting job, the one with the best-known man in it for each team
      for (const { team, position, starter } of w.named) {
        for (const s of l.live("POSITION_BATTLE").filter((x) => x.cast.teams[0] === team)) {
          const [had, wants] = s.cast.players.map((id) => book.man(id));
          if (had === undefined || wants === undefined || had.card.position !== position && wants.card.position !== position) continue;
          if (starter === had.card.id) l.end(s, "held", true, { ...who(had), ...other(wants) });
          else {
            const won = book.man(starter);
            if (won === undefined) l.end(s, "off", false);
            else l.end(s, "taken", true, { ...who(won), ...other(had) });
          }
        }
      }
      for (const team of new Set(w.declared.map((d) => d.team))) {
        const top = [...w.declared.filter((d) => d.team === team)].sort((a, b) => Math.max(fame(b.had), fame(b.wants)) - Math.max(fame(a.had), fame(a.wants)))[0]!;
        const heat = Math.max(fame(top.had), fame(top.wants));
        const known = isKnown(top.had, team) || isKnown(top.wants, team);
        if (known && !heldBy("POSITION_BATTLE", team)) tell("POSITION_BATTLE", team, top.had, "open", { heat, players: [top.had.card.id, top.wants.card.id], facts: other(top.wants) });
      }

      // --- a new camp: last year's last ride rides again, and each team's best-known old starter is this year's
      if (w.camp) {
        for (const s of l.live("LAST_RIDE")) l.end(s, "oneMore", false);
        for (const team of teams) {
          const man = best(book.on(team).filter((m) => m.starter && book.ageIn(m, season) >= LAST_RIDE_AGE && isKnown(m, team)));
          if (man !== undefined) tell("LAST_RIDE", team, man, "camp");
        }
      }

      /** A man whose fall on draft day is still told, or who waits behind the veteran he was drafted to follow, has his story. */
      const known = new Set([...l.live("DRAFT_FALL").map((s) => s.cast.players[0]), ...l.live("SUCCESSOR").map((s) => s.cast.players[1])]);
      // --- opening week: contract years, busts and steals, and the men back from last year's injuries
      if (w.opening) {
        for (const s of l.live("COMEBACK_TRAIL")) {
          const man = manOf(s);
          if (s.stage === "back" || man === undefined || s.opened.season >= l.at.season) continue;
          if (man.starter) l.move(s, "back", true, who(man)); else l.end(s, "faded", false);
        }
        for (const s of l.live("CONTRACT_YEAR")) l.end(s, "over", false);
        for (const s of l.live("POSITION_BATTLE")) l.end(s, "off", false);
        for (const s of l.live("HIS_GUYS")) {
          const man = manOf(s);
          if (man !== undefined && season - seasonAhead(s.opened) >= HIS_GUYS.seasons) l.end(s, man.starter ? "hit" : "quietMiss", man.starter, who(man));
        }
        for (const s of l.live("BUST_OR_STEAL")) {
          const man = manOf(s);
          if (man !== undefined && isSteal(s) && book.yearsIn(man, season) >= BUST_OR_STEAL.stealSeasons) l.end(s, "proven", false);
        }
        for (const team of teams) {
          const men = book.on(team);
          const due = best(men.filter((m) => m.starter && m.through === season && isKnown(m, team)));
          if (due !== undefined) tell("CONTRACT_YEAR", team, due, "lastYear");
          const top = labels(men, team).sort((a, b) => b.heat - a.heat || (String(a.man.card.id) < String(b.man.card.id) ? -1 : 1))[0];
          if (top !== undefined && !heldBy("BUST_OR_STEAL", team)) tell("BUST_OR_STEAL", team, top.man, top.stage, { heat: top.heat });
        }
      }
      // A steal may also win his job in the season.
      for (const c of w.charts) {
        const up = c.up === undefined || !COACHS_CHOICE.has(c.situation) ? undefined : book.man(c.up);
        if (up === undefined || up.team !== c.team || heldBy("BUST_OR_STEAL", c.team)) continue;
        const steal = labels([up], c.team).find((x) => x.stage !== "bust");
        if (steal !== undefined) tell("BUST_OR_STEAL", c.team, up, steal.stage, { heat: steal.heat });
      }

      function labels(men: readonly Man[], team: TeamId): Label[] {
        return men.flatMap((m): Label[] => {
          if (known.has(m.card.id)) return [];
          const draft = m.card.draft;
          const years = book.yearsIn(m, season);
          if (m.starter && years < BUST_OR_STEAL.stealSeasons && (draft === "UDFA" || (typeof draft === "object" && draft.round >= BUST_OR_STEAL.lateRound))) {
            const round = typeof draft === "object" ? draft.round : 8;
            return [{ man: m, stage: draft === "UDFA" ? "undrafted" : "steal", heat: BUST_OR_STEAL.heat - BUST_OR_STEAL.perRound * (8 - round) }];
          }
          if (!m.starter && m.hurt === undefined && typeof draft === "object" && draft.pick <= BUST_OR_STEAL.topPick && years === BUST_OR_STEAL.bustSeason - 1 && isKnown(m, team)) {
            return [{ man: m, stage: "bust", heat: fame(m) }];
          }
          return [];
        });
      }

      // --- the season is over: a comeback that lasted is done
      if (w.seasonOver) {
        for (const s of l.live("COMEBACK_TRAIL")) if (s.stage === "back") l.end(s, "finished", false);
        for (const s of l.live("REVENGE_GAME")) if (l.at.season - seasonAhead(s.opened) >= REVENGE.seasons - 1) l.end(s, "forgotten", false);
      }

      // --- revenge games: the game itself, the men who wait for one, and next week's
      for (const s of l.live("REVENGE_GAME")) {
        const [mine, old] = s.cast.teams;
        const g = l.games.find((x) => x.team === mine && x.opponent === old);
        if (g === undefined) continue;
        const man = manOf(s);
        const told = s.stage !== "waiting";
        if (man === undefined) l.end(s, g.won ? "coachWon" : g.lost ? "coachLost" : "coachTied", told);
        else l.end(s, g.won ? "won" : g.lost ? "lost" : "tied", told, who(man));
      }
      for (const x of w.left.filter((y) => y.how === "TRADED" && y.started)) {
        if (x.to !== undefined && x.team !== undefined) wait(x.man, x.to, x.team, x.fame);
      }
      for (const { man, team } of w.signed) {
        const old = cut.get(String(man.card.id));
        if (old === undefined) continue;
        cut.delete(String(man.card.id));
        if (old.team !== team) wait(man, team, old.team, old.fame);
      }
      /** He is as well known as he was the day he left, whatever his new deal pays. */
      function wait(man: Man, team: TeamId, old: TeamId, known: number): void {
        if (known >= line(team, old)) l.open({ template: "REVENGE_GAME", teams: [team, old], players: [man.card.id], stage: "waiting", heat: known, headline: false });
      }
      for (const c of w.coaches) {
        l.open({ template: "REVENGE_GAME", teams: [c.to, c.from], staff: [c.staff], stage: "waiting", heat: REVENGE.coachHeat, headline: false });
      }
      const due = l.live("REVENGE_GAME").filter((s) => s.stage === "waiting"
        && l.next.some((g) => s.cast.teams.includes(g.home) && s.cast.teams.includes(g.away)));
      for (const s of [...due].sort((a, b) => b.heat - a.heat)) {
        // One headline a team for the week's game: the best-known man's. A man who does not play for his new team is no news.
        const man = manOf(s);
        const plays = s.cast.staff.length > 0 || (man !== undefined && man.starter && man.hurt === undefined);
        const first = !l.live("REVENGE_GAME").some((x) => x.stage !== "waiting" && x.cast.teams[0] === s.cast.teams[0]);
        if (!plays || !first) continue;
        if (man === undefined) l.move(s, "coachGameWeek", true); else l.move(s, "gameWeek", true, who(man));
      }
    },
  };
}
