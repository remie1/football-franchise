/**
 * WHO RUNS A TEAM, IN THE NEWS (ADR-100 step 3, on ADR-105's B3 and B4): two stories about acts of the people in charge.
 *
 *  - `PLAYERS_VS_ASSISTANT`: a unit's leaders go to the head coach about their coordinator. He lets him go, which is the
 *    whole story, or backs him, and the games since say who was right: until the coordinator goes after all, the
 *    players ask again, or the season is over.
 *  - `THE_BOSS`: the president steps in over his GM's head: a star's talks, a signing, a trade he stops, or his own man
 *    as interim head coach. It ends when the GM he went over is gone, when the star leaves anyway, when his signing has
 *    had a season to prove him right or wrong, or when his interim keeps the job; quietly otherwise.
 *
 * Staff are named by job, never by name (ADR-082 Q1). The player a president acts on is named from the desk's book: an
 * act on a man the paper does not know opens the story without a headline.
 *
 * Both are rare (ADR-105 §16: 1 to 3 coordinators let go in season and 1 to 5 acts by presidents a year, in the whole
 * league), so both are told on every team. With ADR-105's switches off none of their events come and neither opens.
 *
 * Every number here is CHOSEN and checked at step 6.
 */
import { CALENDAR_PHASE_ORDER, type FranchiseEvent, type PlayerId, type StaffId, type StorylineState, type TeamId } from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { playerFacts, seasonAhead, type PlayerBook } from "../news/players.js";
import { played, recordText, winShare } from "../news/records.js";
import type { Facts } from "../news/words.js";
import type { Ledger } from "./players.js";

export const STAFF_ACT_TEMPLATES = ["PLAYERS_VS_ASSISTANT", "THE_BOSS"] as const;
export type StaffActTemplate = (typeof STAFF_ACT_TEMPLATES)[number];

/** How hot each opens, and what another complaint or another act adds. */
export const STAFF_ACT_HEAT = { complaint: 45, boss: 45, again: 20 } as const;
/** The season says who was right about a coordinator after this many games. */
export const VERDICT_GAMES = 3;

type Complaint = Extract<FranchiseEvent, { type: "UNIT_COMPLAINT" }>["payload"];
type Act = Extract<FranchiseEvent, { type: "PRESIDENT_STEPPED_IN" }>["payload"];

const SEAT: Readonly<Record<Complaint["seat"], Facts>> = {
  OC: { job: "offensive coordinator", unit: "offense" },
  DC: { job: "defensive coordinator", unit: "defense" },
  STC: { job: "special teams coordinator", unit: "special teams" },
};
const STAGE_OF: Readonly<Record<Act["act"], string>> = {
  TOOK_OVER_TALKS: "talks", OVERRULED_SIGNING: "signing", OVERRULED_TRADE: "trade", PICKED_INTERIM: "interim",
};
const OFFSEASON_FROM = CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL");

export interface StaffActStories {
  take(event: FranchiseEvent): void;
  close(ledger: Ledger): void;
}

export function createStaffActStories(league: LeagueIndex, book?: PlayerBook): StaffActStories {
  let complaints: Complaint[] = [];
  let acts: Act[] = [];
  let seasonOver = false;
  /** The coordinator's seat, and his team's games since his head coach backed him, by storyline. */
  const seats = new Map<string, Complaint["seat"]>();
  const since = new Map<string, { wins: number; losses: number; ties: number }>();
  /** The interim head coaches presidents picked this season, by team. */
  const picked = new Map<string, StaffId>();
  /** What each president's story opened on, once a second act has moved its stage. */
  const openedOn = new Map<string, string>();
  const about = (s: StorylineState) => openedOn.get(String(s.id)) ?? s.stage;

  return {
    take(e) {
      if (e.type === "UNIT_COMPLAINT") complaints.push(e.payload);
      else if (e.type === "PRESIDENT_STEPPED_IN") acts.push(e.payload);
      else if (e.type === "CALENDAR_PHASE_ENTERED" && e.payload.phase === "OFF_EVAL") seasonOver = true;
    },

    close(l) {
      const asked = complaints;
      const stepped = acts;
      const over = seasonOver;
      complaints = [];
      acts = [];
      seasonOver = false;
      const season = seasonAhead(l.at);
      const offseason = CALENDAR_PHASE_ORDER.indexOf(l.at.phase) >= OFFSEASON_FROM;
      const left = (staff: StaffId | undefined, team: TeamId) => l.departed.find((d) => d.staff === staff && d.team === team);

      // --- the players against an assistant: the games since, then the week's complaints, departures and the season's end
      for (const s of l.live("PLAYERS_VS_ASSISTANT")) {
        const r = since.get(String(s.id)) ?? { wins: 0, losses: 0, ties: 0 };
        for (const g of l.games) {
          if (g.team !== s.cast.teams[0]) continue;
          if (g.won) r.wins++;
          else if (g.lost) r.losses++;
          else r.ties++;
        }
        since.set(String(s.id), r);
      }
      const factsOf = (s: StorylineState): Facts => SEAT[seats.get(String(s.id)) ?? "OC"];
      for (const c of asked) {
        const story = l.live("PLAYERS_VS_ASSISTANT").find((s) => s.cast.staff[0] === c.coach);
        const f = SEAT[c.seat];
        if (story !== undefined) {
          if (c.answer === "FIRED") { l.end(story, "gaveUp", true, f); continue; }
          story.heat = Math.min(100, story.heat + STAFF_ACT_HEAT.again);
          l.move(story, "backedAgain", true, f);
          continue;
        }
        const fired = c.answer === "FIRED";
        const opened = l.open({
          template: "PLAYERS_VS_ASSISTANT", teams: [c.team], staff: [c.coach], stage: fired ? "asked" : "backed",
          heat: STAFF_ACT_HEAT.complaint, headline: !fired, facts: f,
        });
        if (opened === null) continue;
        seats.set(String(opened.id), c.seat);
        if (fired) l.end(opened, "letGo", true, f);
      }
      for (const s of l.live("PLAYERS_VS_ASSISTANT")) {
        const gone = left(s.cast.staff[0], s.cast.teams[0]!);
        if (gone !== undefined) {
          if (gone.reason !== "FIRED") l.end(s, "gone", false, factsOf(s));
          else l.end(s, offseason ? "outAfter" : "gaveUp", true, factsOf(s));
          continue;
        }
        if (!over) continue;
        const r = since.get(String(s.id));
        if (r === undefined || played(r) < VERDICT_GAMES) { l.end(s, "seasonOver", false, factsOf(s)); continue; }
        l.end(s, winShare(r) >= 0.5 ? "provedRight" : "playersRight", true, { ...factsOf(s), since: recordText(r) });
      }

      // --- the president: how his last act turned out, then the week's new ones
      for (const s of l.live("THE_BOSS")) {
        const team = s.cast.teams[0]!;
        const interim = picked.get(String(team));
        if (interim !== undefined) {
          if (left(interim, team) !== undefined) { picked.delete(String(team)); l.end(s, "pickOut", false); continue; }
          // His interim's deal runs to the season's end: still in the chair after the spring's first week, he has the job.
          if (offseason && !over) { picked.delete(String(team)); l.end(s, "keptOn", true); continue; }
        } else if (left(s.cast.staff[0], team) !== undefined) { l.end(s, "gmOut", true); continue; }
        const id = s.cast.players[0];
        const man = id === undefined ? undefined : book?.man(id);
        if (man !== undefined && man.team !== team) {
          const to = man.team === undefined ? undefined : league.team(man.team);
          const f = playerFacts(book!, man, season);
          const outcome = about(s) === "talks" ? "talksFailed" : about(s) === "trade" ? "gotAway" : undefined;
          if (to === undefined || outcome === undefined) l.end(s, "gone", false, f);
          else l.end(s, outcome, true, { ...f, newTeam: to.nickname, newCity: to.city });
          continue;
        }
        if (!over || s.opened.season >= l.at.season) continue;
        // A season on: the man he signed starts for the team, or does not; the rest is forgotten.
        if (man !== undefined && about(s) === "signing") l.end(s, man.starter ? "signingHit" : "signingMiss", true, playerFacts(book!, man, season));
        else l.end(s, "cooled", false);
      }
      for (const a of stepped) {
        const interim = a.act === "PICKED_INTERIM";
        if (interim && a.subject !== undefined) picked.set(String(a.team), a.subject as StaffId);
        const story = l.live("THE_BOSS").find((s) => s.cast.teams[0] === a.team);
        if (story !== undefined) {
          if (story.stage !== "again") openedOn.set(String(story.id), story.stage);
          story.heat = Math.min(100, story.heat + STAFF_ACT_HEAT.again);
          l.move(story, "again", true);
          continue;
        }
        const man = interim || a.subject === undefined ? undefined : book?.man(a.subject as PlayerId);
        const chair = interim ? (a.subject as StaffId | undefined) : l.gm(a.team);
        l.open({
          template: "THE_BOSS", teams: [a.team], staff: chair === undefined ? [] : [chair], players: man === undefined ? [] : [man.card.id],
          stage: STAGE_OF[a.act], heat: STAFF_ACT_HEAT.boss, headline: interim || man !== undefined, facts: man === undefined ? {} : playerFacts(book!, man, season),
        });
      }
    },
  };
}
