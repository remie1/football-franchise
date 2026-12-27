/**
 * WHO RUNS A TEAM, IN THE NEWS (ADR-100 step 3, for ADR-105's B3 and B4).
 *
 *  1. A unit's players against their coordinator: let go is the whole story; backed, the games since say who was right.
 *  2. A president who steps in: each act once, and how it turned out: his interim, his signing, the star he kept, his GM.
 *  3. Staff by job, never by name; a man the paper does not know is not news, and nobody's cards are needed for the first.
 */
import { describe, expect, it } from "vitest";
import { createRng, type CalendarStamp, type FranchiseEvent, type GameResult, type PlayerId, type StaffDepartureReason, type StaffId, type TeamId } from "@ff/contracts";
import { WORDING, linesFor, writeHeadline } from "../src/news/words.js";
import { STAFF_ACT_HEAT, STAFF_ACT_TEMPLATES } from "../src/stories/staffActs.js";
import { createStoryRoom } from "../src/stories/room.js";
import { EMPTY, LEAGUE, day, game } from "./fixtures.js";
import { A1, A2, B1, SEATS, cap, enter, chart, fired, man, on, paper, pid, sid, signed, traded } from "./players.fixtures.js";

const asks = (coach: string, answer: "FIRED" | "BACKED", seat: "OC" | "DC" | "STC" = "OC", team: TeamId = A1): FranchiseEvent =>
  ({ type: "UNIT_COMPLAINT", payload: { team, seat, coach: sid(coach), answer, authority: "COACH", decidedBy: "NPC" } });
type Act = Extract<FranchiseEvent, { type: "PRESIDENT_STEPPED_IN" }>["payload"]["act"];
const steps = (act: Act, subject?: string, team: TeamId = A1): FranchiseEvent =>
  ({ type: "PRESIDENT_STEPPED_IN", payload: { team, act, ...(subject === undefined ? {} : { subject: (act === "PICKED_INTERIM" ? sid(subject) : pid(subject)) as PlayerId | StaffId }), authority: "PRESIDENT", decidedBy: "NPC" } });
const leaves = (id: string, reason: StaffDepartureReason, team: TeamId = A1): FranchiseEvent => ({ type: "STAFF_DEPARTED", payload: { staff: sid(id), team, reason } });
const gmOf = (team: TeamId) => `G-${String(team)}`;
const over = enter("OFF_EVAL"), eval1 = on("OFF_EVAL"), eval2 = on("OFF_EVAL", 2);
/** A1's games, won or lost, a week each from week `from` on. */
const plays = (p: ReturnType<typeof paper>, from: number, results: string): void => {
  [...results].forEach((r, i) => p.week(day(from + i, 7), [], {}, [r === "W" ? game(A1, 24, A2, 10) : r === "L" ? game(A1, 10, A2, 24) : game(A1, 17, A2, 17)] as GameResult[]));
};

describe("a unit against its coordinator", () => {
  it("is told once when the head coach lets him go", () => {
    const p = paper([]);
    p.week(day(9, 7), [asks("O-1", "FIRED"), leaves("O-1", "FIRED")]);
    expect(p.story("PLAYERS_VS_ASSISTANT")).toEqual(["asked", "letGo"]);
    expect(p.lines()).toEqual(["PLAYERS_VS_ASSISTANT.letGo"]);
    expect(p.told[0]!.facts).toMatchObject({ job: "offensive coordinator", unit: "offense" });
    expect(p.room.storylines()[0]!.cast).toEqual({ teams: [A1], staff: [sid("O-1")], players: [] });
  });

  it("is judged by the games since when the head coach backs him", () => {
    for (const [results, outcome, since] of [["LLWL", "playersRight", "1-3"], ["WLWT", "provedRight", "2-1-1"], ["WL", "seasonOver", undefined]] as const) {
      const p = paper([]);
      p.week(day(12, 7), [asks("D-1", "BACKED", "DC")], {}, [game(A1, 0, A2, 40)]); // the week he was asked in is not one of them
      plays(p, 13, results);
      p.week(eval1, [over]);
      expect(p.story("PLAYERS_VS_ASSISTANT"), results).toEqual(["backed", outcome]);
      const last = p.told.at(-1)!;
      if (since === undefined) expect(last.flavor).toBe("backed");
      else expect([last.flavor, last.facts.since, last.facts.job]).toEqual([outcome, since, "defensive coordinator"]);
    }
  });

  it("ends when he goes after all: asked again, let go in season, let go in the spring, or gone by himself", () => {
    const tell = (...weeks: [CalendarStamp, FranchiseEvent[]][]) => {
      const p = paper([]);
      p.week(day(8, 7), [asks("O-1", "BACKED")]);
      for (const [at, events] of weeks) p.week(at, events);
      return p;
    };
    const again = tell([day(11, 7), [asks("O-1", "BACKED")]], [day(14, 7), [asks("O-1", "FIRED"), leaves("O-1", "FIRED")]]);
    expect(again.story("PLAYERS_VS_ASSISTANT")).toEqual(["backed", "backedAgain", "gaveUp"]);
    expect(again.changes[1]!.payload.storyline.heat).toBe(STAFF_ACT_HEAT.complaint + STAFF_ACT_HEAT.again);
    expect(tell([day(11, 7), [leaves("O-1", "FIRED")]]).lines()).toEqual(["PLAYERS_VS_ASSISTANT.backed", "PLAYERS_VS_ASSISTANT.gaveUp"]);
    expect(tell([eval1, [over, leaves("O-1", "FIRED")]]).lines()).toEqual(["PLAYERS_VS_ASSISTANT.backed", "PLAYERS_VS_ASSISTANT.outAfter"]);
    const away = tell([eval1, [over, leaves("O-1", "HIRED_AWAY")]]);
    expect([away.story("PLAYERS_VS_ASSISTANT"), away.lines()]).toEqual([["backed", "gone"], ["PLAYERS_VS_ASSISTANT.backed"]]);
    // Another team's coordinator leaving is not his story.
    expect(tell([day(11, 7), [leaves("O-2", "FIRED", A2)]]).story("PLAYERS_VS_ASSISTANT")).toEqual(["backed"]);
  });

  it("tells two coordinators of one team apart, and needs no cards", () => {
    const room = createStoryRoom({ league: LEAGUE, seats: SEATS });
    const at = day(10, 7);
    room.take(asks("O-1", "BACKED"), at);
    room.take(asks("D-1", "BACKED", "DC"), at);
    const out = room.close(at, EMPTY);
    expect(out.changes.map((c) => c.payload.storyline.cast.staff[0])).toEqual([sid("O-1"), sid("D-1")]);
    expect(new Set(room.storylines().map((s) => s.id)).size).toBe(2);
    expect(out.headlines.map((h) => h.flavor)).toEqual(["backed"]);
  });
});

describe("a president who steps in", () => {
  const star = man("Ames"), other = man("Bell", { team: A2 });

  it("is told by what he did, with the player he did it to", () => {
    for (const [act, stage] of [["TOOK_OVER_TALKS", "talks"], ["OVERRULED_TRADE", "trade"]] as const) {
      const p = paper([star]);
      p.week(day(6, 7), [steps(act, "Ames")]);
      expect(p.lines()).toEqual([`THE_BOSS.${stage}`]);
      expect(p.told[0]!.facts).toMatchObject({ player: "Dale Ames", lastName: "Ames" });
      expect(p.room.storylines()[0]!.cast).toEqual({ teams: [A1], staff: [sid(gmOf(A1))], players: [pid("Ames")] });
    }
    // A man the paper does not know: the story opens, and nothing is written.
    const p = paper([star]);
    p.week(day(6, 7), [steps("OVERRULED_TRADE", "Nobody")]);
    expect([p.story("THE_BOSS"), p.lines()]).toEqual([["trade"], []]);
  });

  it("steps in again, and the story grows", () => {
    const p = paper([star]);
    p.week(on("TRAINING_CAMP"), [steps("TOOK_OVER_TALKS", "Ames")]);
    p.week(day(9, 7), [steps("OVERRULED_TRADE", "Ames")]);
    p.week(day(10, 7), [steps("OVERRULED_TRADE", "Ames")]);
    expect(p.story("THE_BOSS")).toEqual(["talks", "again"]);
    expect(p.lines()).toEqual(["THE_BOSS.talks", "THE_BOSS.again"]);
    expect(p.room.storylines()[0]!.heat).toBe(STAFF_ACT_HEAT.boss + 2 * STAFF_ACT_HEAT.again);
  });

  it("owns the man he signs: his GM's guy he is not, and a season on he was right or wrong", () => {
    const spring = on("OFF_RESET_FA"), room = cap(2028), deal = signed("Bell", A1, { value: 120_000_000, years: 3 });
    const gmDeal = paper([other]);
    gmDeal.week(spring, [room, deal]);
    expect(gmDeal.story("HIS_GUYS")).toEqual(["arrival"]);
    for (const [starts, outcome] of [[true, "signingHit"], [false, "signingMiss"]] as const) {
      const p = paper([other, man("Cole")]);
      p.week(spring, [room, steps("OVERRULED_SIGNING", "Bell"), deal]);
      expect([p.story("HIS_GUYS"), p.lines()]).toEqual([[], ["THE_BOSS.signing"]]);
      p.week(on("OFF_EVAL", 1, 7, 2027), [over]); // the season he was signed after is over already
      expect(p.story("THE_BOSS")).toEqual(["signing"]);
      p.week(on("TRAINING_CAMP", 1, 7, 2028), [chart(A1, "FORM", starts ? "Bell" : "Cole", starts ? "Cole" : "Bell")]);
      p.week(on("OFF_EVAL", 1, 7, 2028), [over]);
      expect(p.story("THE_BOSS"), String(starts)).toEqual(["signing", outcome]);
      expect(p.lines().at(-1)).toBe(`THE_BOSS.${outcome}`);
    }
  });

  it("loses the star anyway, or his GM", () => {
    const run = (act: Act, moves: FranchiseEvent[]) => {
      const p = paper([star]);
      p.week(day(9, 7), [steps(act, "Ames")]);
      p.week(on("OFF_RESET_FA"), moves);
      return p;
    };
    expect(run("OVERRULED_TRADE", [signed("Ames", B1)]).lines()).toEqual(["THE_BOSS.trade", "THE_BOSS.gotAway"]);
    expect(run("TOOK_OVER_TALKS", [traded(A1, A2, "Ames")]).lines()).toContain("THE_BOSS.talksFailed");
    expect(run("OVERRULED_TRADE", [{ type: "PLAYER_RELEASED", payload: { player: pid("Ames"), team: A1, postJune1: false } }]).story("THE_BOSS")).toEqual(["trade", "gone"]);
    expect(run("OVERRULED_TRADE", [fired(gmOf(A1), A1)]).lines()).toEqual(["THE_BOSS.trade", "THE_BOSS.gmOut"]);
  });

  it("sees his interim keep the job, or go", () => {
    const run = (...weeks: [CalendarStamp, FranchiseEvent[]][]) => {
      const p = paper([]);
      p.week(day(7, 7), [fired(`H-${String(A1)}`, A1), steps("PICKED_INTERIM", "I-1")]);
      for (const [at, events] of weeks) p.week(at, events);
      return p;
    };
    const kept = run([eval1, [over]], [eval2, []]);
    expect([kept.story("THE_BOSS"), kept.lines()]).toEqual([["interim", "keptOn"], ["THE_BOSS.interim", "THE_BOSS.keptOn"]]);
    const gone = run([eval1, [over, leaves("I-1", "CONTRACT_EXPIRED")]], [eval2, []]);
    expect([gone.story("THE_BOSS"), gone.lines()]).toEqual([["interim", "pickOut"], ["THE_BOSS.interim"]]);
  });

  it("is forgotten after a season without another act", () => {
    const p = paper([star]);
    p.week(day(9, 7), [steps("OVERRULED_TRADE", "Ames")]);
    p.week(eval1, [over]);
    expect(p.story("THE_BOSS")).toEqual(["trade"]);
    p.week(on("OFF_EVAL", 1, 7, 2028), [over]);
    expect([p.story("THE_BOSS"), p.lines()]).toEqual([["trade", "cooled"], ["THE_BOSS.trade"]]);
  });
});

describe("the headlines of who runs a team", () => {
  it("can each be written from the facts their story sends", () => {
    const seen = new Set<string>();
    const rng = createRng("lines", "test:lines");
    const tell = (...weeks: [CalendarStamp, FranchiseEvent[], string?][]) => {
      const p = paper([man("Ames"), man("Bell", { team: A2 }), man("Cole")]);
      for (const [at, events, results] of weeks) { p.week(at, events); if (results) plays(p, at.week + 1, results); }
      for (const c of p.told) {
        const lines = linesFor(c.kind, c.flavor);
        for (let i = 0; i < 12 * (lines.straight.length + lines.punchy.length); i++) expect(writeHeadline(c.kind, c.facts, rng, new Set(), c.flavor), c.kind).not.toMatch(/undefined|\{/);
        seen.add(`${c.kind}.${c.flavor ?? ""}`);
      }
    };
    const w9 = day(9, 7), later = on("OFF_EVAL", 1, 7, 2028), spring = on("OFF_RESET_FA");
    for (const seat of ["OC", "DC", "STC"] as const) {
      tell([w9, [asks("X-1", "FIRED", seat)]]);
      tell([w9, [asks("X-1", "BACKED", seat)]], [day(11, 7), [asks("X-1", "BACKED", seat)]], [day(12, 7), [leaves("X-1", "FIRED")]]);
      tell([w9, [asks("X-1", "BACKED", seat)], "WWW"], [eval1, [over]]);
      tell([w9, [asks("X-1", "BACKED", seat)], "LLL"], [eval1, [over]]);
      tell([w9, [asks("X-1", "BACKED", seat)]], [eval1, [over, leaves("X-1", "FIRED")]]);
    }
    tell([w9, [steps("TOOK_OVER_TALKS", "Ames")]], [spring, [traded(A1, A2, "Ames")]]);
    tell([w9, [steps("OVERRULED_TRADE", "Ames")]], [spring, [signed("Ames", B1)]]);
    tell([w9, [steps("OVERRULED_TRADE", "Ames")]], [day(10, 7), [steps("OVERRULED_TRADE", "Ames")]], [spring, [fired(gmOf(A1), A1)]]);
    tell([w9, [steps("PICKED_INTERIM", "I-1")]], [eval1, [over]], [eval2, []]);
    tell([spring, [steps("OVERRULED_SIGNING", "Bell"), signed("Bell", A1)]], [on("TRAINING_CAMP", 1, 7, 2028), [chart(A1, "FORM", "Bell", "Cole")]], [later, [over]]);
    tell([spring, [steps("OVERRULED_SIGNING", "Bell"), signed("Bell", A1)]], [on("TRAINING_CAMP", 1, 7, 2028), [chart(A1, "FORM", "Cole", "Bell")]], [later, [over]]);
    const ours = (k: string) => STAFF_ACT_TEMPLATES.some((t) => k.startsWith(`${t}.`));
    expect([...seen].filter(ours).sort()).toEqual(Object.keys(WORDING.stories).filter(ours).sort());
  });
});
