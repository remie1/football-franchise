/**
 * TROUBLE OFF THE FIELD, IN THE NEWS (ADR-100 step 7, on ADR-105's B5): `OFF_FIELD`, one story a man, from the day his
 * trouble comes out to the day it is behind him.
 *
 * The paper keeps it as vague as the events do (ADR-102 Q4 b): legal trouble, a suspension, betting, conduct his own team
 * punished. It says for how many games and what his team did about it, and never what happened, for the game does not know
 * either.
 *
 *  - Legal trouble opens it with his GM's answer: the team stands by him, or lets him go.
 *  - A suspension opens it or moves it on: the league's, one over betting, one with no end named, or his own team's.
 *  - It ends when his games are served and he is back; when another team signs or trades for him, whose fans may have
 *    something to say (their mood moved that week over his record, `PUBLIC_MOOD_UPDATED`); or quietly, when he retires or
 *    a season has gone by with nothing more.
 *
 * How much: some 30 men with a team are in legal trouble a season and a dozen are suspended (ADR-105 §19), most of them men
 * few readers have heard of and most of it in the summer, when it would fill the paper. So it tells of the men its readers
 * know (`KNOWN`, as with a last ride); of anyone the league bars with no end named, suspends over betting or suspends
 * again; and of any suspension on the user's team. A man with no team is no story until a team takes him on. With
 * ADR-105's off-field switch off none of these events come and it never opens.
 *
 * Every number here is CHOSEN and checked at step 6.
 */
import { CALENDAR_PHASE_ORDER, type CalendarStamp, type FranchiseEvent, type PlayerId, type StorylineState, type TeamId } from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { playerFacts, seasonAhead, type Man, type PlayerBook } from "../news/players.js";
import { numberWord, type Facts } from "../news/words.js";
import { KNOWN, type Ledger } from "./players.js";

export const OFF_FIELD_TEMPLATES = ["OFF_FIELD"] as const;
export type OffFieldTemplate = (typeof OFF_FIELD_TEMPLATES)[number];

/** The least heat of a suspension, and what more trouble adds to a story that is still being told. */
export const OFF_FIELD_HEAT = { suspended: 45, again: 20 } as const;
/** The cause his record leaves on a team's mood when it signs or trades for him (franchise's `mood/steps.ts`). */
const MARKED_ARRIVAL = "MARKED_ARRIVAL";

type Payload<T extends FranchiseEvent["type"]> = Extract<FranchiseEvent, { type: T }>["payload"];
type Suspended = Payload<"PLAYER_SUSPENDED">;
type Item =
  | { readonly is: "answered"; readonly of: Payload<"OFF_FIELD_ANSWERED"> }
  | { readonly is: "suspended"; readonly of: Suspended }
  | { readonly is: "served"; readonly of: Payload<"SUSPENSION_ENDED"> }
  | { readonly is: "cut"; readonly player: PlayerId; readonly team: TeamId }
  | { readonly is: "joined"; readonly player: PlayerId; readonly team: TeamId; readonly traded: boolean }
  | { readonly is: "retired"; readonly player: PlayerId };

const SERVING: ReadonlySet<string> = new Set(["suspended", "suspendedAgain", "betting", "barred", "byHisTeam"]);
const stageOf = (s: Suspended): string => (s.by === "TEAM" ? "byHisTeam" : s.games === undefined ? "barred" : s.kind === "GAMBLING" ? "betting" : "suspended");
/** "six games", "one game". */
const gamesWord = (n: number): Facts => ({ games: `${numberWord(n)} ${n === 1 ? "game" : "games"}` });
const KICKOFF = CALENDAR_PHASE_ORDER.indexOf("REGULAR_SEASON");

export interface OffFieldStories {
  take(event: FranchiseEvent): void;
  close(ledger: Ledger): void;
}

/** `earlier`: the storylines kept so far, a save's or none: a man suspended before is suspended again. */
export function createOffFieldStories(book: PlayerBook, league: LeagueIndex, earlier: readonly StorylineState[] = []): OffFieldStories {
  let week: Item[] = [];
  /** The teams whose fans' or media's mood moved this week over the record of a man they took on. */
  let balking = new Set<string>();
  let seasonOver = false;
  const before = new Set<string>(earlier.filter((s) => s.template === "OFF_FIELD" && (SERVING.has(s.stage) || s.ended?.outcome === "back")).map((s) => String(s.cast.players[0])));

  return {
    take(e) {
      switch (e.type) {
        case "OFF_FIELD_ANSWERED": week.push({ is: "answered", of: e.payload }); return;
        case "PLAYER_SUSPENDED": week.push({ is: "suspended", of: e.payload }); return;
        case "SUSPENSION_ENDED": week.push({ is: "served", of: e.payload }); return;
        case "PLAYER_RELEASED": week.push({ is: "cut", player: e.payload.player, team: e.payload.team }); return;
        case "CONTRACT_SIGNED":
          if (e.payload.kind !== "PRACTICE_SQUAD") week.push({ is: "joined", player: e.payload.player, team: e.payload.team, traded: false });
          return;
        case "WAIVER_CLAIMED": week.push({ is: "joined", player: e.payload.player, team: e.payload.to, traded: false }); return;
        case "TRADE_EXECUTED":
          for (const p of e.payload.pieces ?? []) if (p.kind === "PLAYER") week.push({ is: "joined", player: p.player, team: p.to, traded: true });
          return;
        case "PLAYER_RETIRED": week.push({ is: "retired", player: e.payload.player }); return;
        case "PUBLIC_MOOD_UPDATED":
          if (e.payload.readings.some((r) => r.subject.kind === "TEAM" && r.causes.includes(MARKED_ARRIVAL))) balking.add(String(e.payload.team));
          return;
        case "CALENDAR_PHASE_ENTERED": if (e.payload.phase === "OFF_EVAL") seasonOver = true; return;
        default: return;
      }
    },

    close(l) {
      const items = week;
      const fans = balking;
      const over = seasonOver;
      week = [];
      balking = new Set();
      seasonOver = false;
      const season = seasonAhead(l.at);
      const live = l.live("OFF_FIELD");
      // Most weeks nobody is in trouble and nobody was.
      if (live.length === 0 && !items.some((x) => x.is === "answered" || x.is === "suspended")) return;
      const storyOf = (id: PlayerId) => l.live("OFF_FIELD").find((s) => s.cast.players[0] === id);
      const who = (m: Man, more: Facts = {}): Facts => ({ ...playerFacts(book, m, season), ...more });
      /** Men their teams let go over it this week: the release that follows is the same news. */
      const letGo = new Set<string>();

      for (const x of items) {
        const id = x.is === "answered" || x.is === "suspended" || x.is === "served" ? x.of.player : x.player;
        const man = book.man(id);
        if (man === undefined) continue;
        const story = storyOf(id);
        switch (x.is) {
          case "answered": {
            if (x.of.answer === "SUSPENDED") break; // his own team's suspension tells it
            const gone = x.of.answer === "RELEASED";
            if (gone) letGo.add(String(id));
            if (story !== undefined) {
              story.heat = Math.min(100, story.heat + OFF_FIELD_HEAT.again);
              l.move(story, gone ? "letGo" : "again", true, who(man));
            } else if (book.fame(man, season) >= (l.isFocus(x.of.team) ? KNOWN.focus : KNOWN.other)) {
              l.open({ template: "OFF_FIELD", teams: [x.of.team], players: [id], stage: gone ? "letGo" : "stoodBy", heat: book.fame(man, season), headline: true, facts: who(man) });
            }
            break;
          }
          case "suspended": {
            const team = x.of.team ?? story?.cast.teams[0];
            if (team === undefined) break;
            const again = before.has(String(id));
            const stage = stageOf(x.of) === "suspended" && again ? "suspendedAgain" : stageOf(x.of);
            const facts = who(man, x.of.games === undefined ? {} : gamesWord(x.of.games));
            before.add(String(id));
            const grave = again || stage === "barred" || stage === "betting";
            if (story === undefined && !grave && !l.isFocus(team) && book.fame(man, season) < KNOWN.other) break;
            if (story !== undefined) {
              story.heat = Math.min(100, Math.max(story.heat, OFF_FIELD_HEAT.suspended) + OFF_FIELD_HEAT.again);
              l.move(story, stage, true, facts);
            } else l.open({ template: "OFF_FIELD", teams: [team], players: [id], stage, heat: Math.max(OFF_FIELD_HEAT.suspended, book.fame(man, season)), headline: true, facts });
            break;
          }
          case "served":
            if (story !== undefined && x.of.team !== undefined) l.end(story, "back", true, who(man, gamesWord(x.of.games)));
            break;
          case "cut":
            if (story !== undefined && x.team === story.cast.teams[0] && !letGo.has(String(id)) && SERVING.has(story.stage)) l.move(story, "cut", true, who(man));
            break;
          case "joined": {
            if (story === undefined) break;
            if (x.team === story.cast.teams[0]) { if (man.team === x.team && (story.stage === "letGo" || story.stage === "cut")) l.end(story, "tookBack", false); break; }
            const to = league.team(x.team);
            l.end(story, fans.has(String(x.team)) ? "fansBalk" : x.traded ? "tradedFor" : "secondChance", true, who(man, { newTeam: to.nickname, newCity: to.city }));
            break;
          }
          case "retired":
            if (story !== undefined) l.end(story, "retired", false);
            break;
        }
      }
      // A season has gone by since it came out, and nothing more of it.
      if (over) for (const s of l.live("OFF_FIELD")) if (!SERVING.has(s.stage) && cameOutBefore(s.changed, l.at.season)) l.end(s, "blewOver", false);
    },
  };
}

/** Did it last move before this season's first game? */
const cameOutBefore = (d: CalendarStamp, season: number): boolean => d.season < season || (d.season === season && CALENDAR_PHASE_ORDER.indexOf(d.phase) < KICKOFF);
