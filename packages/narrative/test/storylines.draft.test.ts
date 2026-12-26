/**
 * THE DRAFT'S STORYLINES (ADR-100 step 3): a prospect who fell, and a veteran whose heir was drafted.
 *
 *  1. The longest fall of a draft is told, and one the user's team ended; with the questions about him, or who passed.
 *  2. He is judged in his third season, by who starts.
 *  3. An heir takes the veteran's place, or the veteran holds him off; no line tells one man's story twice.
 */
import { describe, expect, it } from "vitest";
import { createRng, type CalendarStamp, type FranchiseEvent, type Position, type TeamId } from "@ff/contracts";
import { FAME, type PlayerCard } from "../src/news/players.js";
import type { Candidate } from "../src/news/stories.js";
import { WORDING, linesFor, writeHeadline } from "../src/news/words.js";
import { DRAFT_FALL, DRAFT_TEMPLATES, SUCCESSOR } from "../src/stories/draft.js";
import { KNOWN } from "../src/stories/players.js";
import { LEAGUE, day } from "./fixtures.js";
import { A1, A2, A3, B1, chart, enter, expired, hurt, man, named, on, paper, pid, released, retired, traded, without } from "./players.fixtures.js";

const FIRST = LEAGUE.teams.size;
const draftDay = on("OFF_DRAFT", 3, 4);
/** Season 2027 is over: the class is the 2028 draft's. */
const prospect = (id: string, position: Position = "WR"): PlayerCard => ({ id: pid(id), name: `Dale ${id}`, position, age: 22, seasons: 0, draft: "PROSPECT" });
const buzz = (...of: [id: string, from: number, to: number, reason?: "CHARACTER"][]): FranchiseEvent => ({
  type: "DRAFT_BUZZ",
  payload: { draft: 2028, needs: [], prospects: of.map(([id, from, to, reason]) => ({ player: pid(id), position: "WR", from, to, ...(reason === undefined ? {} : { reason }) })) },
});
const picked = (id: string, team: TeamId, overall: number): FranchiseEvent => ({
  type: "DRAFT_PICK_MADE", payload: { team, player: pid(id), round: Math.ceil(overall / FIRST), pick: overall, overall, kind: "REGULAR" },
});
const opening = (season: number) => on("REGULAR_SEASON", 1, 7, season);
const longest = 3 + DRAFT_FALL.past;

describe("a fall on draft day", () => {
  it("is told of the man who fell the furthest, by how far past the last place he was expected at he went", () => {
    const p = paper(["Ames", "Bell", "Cole", "Dole"].map((id) => prospect(id)));
    p.week(draftDay, [
      buzz(["Ames", 1, 3], ["Bell", 1, 3], ["Cole", 2, FIRST], ["Dole", 5, FIRST + 1]),
      picked("Bell", A1, longest - 1), picked("Ames", A2, longest), picked("Cole", A3, FIRST + DRAFT_FALL.past + 2), picked("Dole", B1, 60),
    ]);
    // Bell fell a place too few, and Dole was never a sure first-rounder.
    expect(p.changes.map((c) => c.payload.storyline)).toMatchObject([{ template: "DRAFT_FALL", stage: "fell", cast: { teams: [A3], players: [pid("Cole")] } }]);
    expect(p.lines()).toEqual(["DRAFT_FALL.fell"]);
    expect(p.told[0]!.facts).toMatchObject({ player: "Dale Cole", team: LEAGUE.team(A3).nickname, pick: FIRST + DRAFT_FALL.past + 2, top: FIRST });
    const known = FAME.firstPick - FAME.perPick * ((2 + FIRST) / 2 - 1);
    expect(p.changes[0]!.payload.storyline.heat).toBeCloseTo(known + DRAFT_FALL.past + 2, 6);
  });

  it("goes by the last buzz, and says when there were questions about him", () => {
    const p = paper([prospect("Ames"), prospect("Bell")]);
    p.week(on("OFF_DRAFT", 2, 3), [buzz(["Ames", 1, 2], ["Bell", 1, 2])]);
    p.week(draftDay, [buzz(["Ames", 1, 3, "CHARACTER"], ["Bell", 20, 40]), picked("Ames", A1, 30), picked("Bell", A2, 39)]);
    expect(p.story("DRAFT_FALL", "Ames")).toEqual(["fellCharacter"]);
    expect(p.story("DRAFT_FALL", "Bell")).toEqual([]);
  });

  it("tells the user's team's own as well, and that it passed on the other", () => {
    const events = [buzz(["Ames", 1, 3], ["Bell", 1, 3], ["Cole", 1, 3]), picked("Dole", A2, 2), picked("Eads", A2, 10), picked("Bell", A2, 25), picked("Cole", A2, 26), picked("Ames", A1, 30)];
    const cards = ["Ames", "Bell", "Cole", "Dole", "Eads"].map((id) => prospect(id));
    const user = paper(cards, { focus: A2 }), other = paper(cards, { focus: B1 });
    user.week(draftDay, events);
    other.week(draftDay, events);
    expect(user.changes.map((c) => [c.payload.storyline.cast.players[0], c.payload.storyline.stage, c.payload.storyline.cast.teams])).toEqual([
      [pid("Ames"), "passedOn", [A1, A2]], [pid("Cole"), "fell", [A2]], // the longer of its two
    ]);
    expect(user.told.map((c) => c.facts.opponentCity)).toContain(LEAGUE.team(A2).city);
    expect(other.changes.map((c) => [c.payload.storyline.cast.players[0], c.payload.storyline.stage])).toEqual([[pid("Ames"), "fell"]]);
    // Its only pick came before he should have been gone: it did not pass on him.
    const early = paper(cards, { focus: A2 });
    early.week(draftDay, [buzz(["Ames", 1, 3]), picked("Dole", A2, 2), picked("Ames", A1, 30)]);
    expect(early.story("DRAFT_FALL")).toEqual(["fell"]);
  });

  it("is judged in his third season by whether he starts, and the user's team by whether it passed", () => {
    const start = (focus?: TeamId) => {
      const p = paper([prospect("Ames"), prospect("Dole")], focus === undefined ? {} : { focus });
      p.week(draftDay, [buzz(["Ames", 1, 3]), picked("Dole", A2, 10), picked("Ames", A1, 30)]);
      return p;
    };
    const good = start(), away = start(A2), poor = start(), out = start();
    for (const p of [good, away]) {
      p.week(on("TRAINING_CAMP", 2, 7, 2028), [named(A1, "Ames")]);
      p.week(opening(2028), [enter("REGULAR_SEASON")]);
      p.week(opening(2029), [enter("REGULAR_SEASON")]);
    }
    for (const p of [good, away, poor]) p.week(opening(2028 + DRAFT_FALL.seasons), [enter("REGULAR_SEASON")]);
    expect(good.story("DRAFT_FALL")).toEqual(["fell", "starting", "provedThem"]);
    expect(away.story("DRAFT_FALL")).toEqual(["passedOn", "starting", "gotAway"]);
    expect(poor.lines()).toEqual(["DRAFT_FALL.fell", "DRAFT_FALL.rightToPass"]);
    expect(good.told.map((c) => c.facts.pick)).toEqual([30, 30, 30]); // his card learned his pick on draft day
    out.week(on("PRESEASON", 2, 7, 2028 + DRAFT_FALL.seasons), [hurt("Ames", 9)]);
    out.week(opening(2028 + DRAFT_FALL.seasons), [enter("REGULAR_SEASON")]);
    expect([out.story("DRAFT_FALL"), out.lines()]).toEqual([["fell", "rightToPass"], ["DRAFT_FALL.fell"]]); // hurt: nobody was right yet
  });

  it("ends when his team cuts him, which is news, or he goes elsewhere, which is not", () => {
    const start = () => { const p = paper([prospect("Ames")]); p.week(draftDay, [buzz(["Ames", 1, 3]), picked("Ames", A1, 30)]); return p; };
    const cut = start(), moved = start();
    cut.week(on("PRESEASON", 3, 7, 2028), [released("Ames", A1)]);
    moved.week(day(4, 7), [traded(A1, B1, "Ames")]);
    expect(cut.lines()).toEqual(["DRAFT_FALL.fell", "DRAFT_FALL.letGo"]);
    expect([moved.story("DRAFT_FALL"), moved.lines()]).toEqual([["fell", "gone"], ["DRAFT_FALL.fell"]]);
  });

  it("is not told of men the desk has no cards for, nor without a buzz", () => {
    const p = paper([prospect("Ames")]);
    p.week(draftDay, [buzz(["Bell", 1, 3]), picked("Bell", A1, 30), picked("Ames", A1, 38)]);
    expect(p.changes).toEqual([]);
  });

  it("leaves no second story for a late pick who starts: he is the man who fell, not a steal", () => {
    const late = (id: string): FranchiseEvent => ({ type: "DRAFT_PICK_MADE", payload: { team: A1, player: pid(id), round: 6, pick: 45, overall: 45, kind: "REGULAR" } });
    const p = paper([prospect("Ames"), man("Bell")]);
    p.week(draftDay, [buzz(["Ames", 1, 3]), late("Ames")]);
    p.week(on("REGULAR_SEASON", 5, 7, 2028), [chart(A1, "FORM", "Ames", "Bell")]);
    expect([p.story("DRAFT_FALL"), p.story("BUST_OR_STEAL")]).toEqual([["fell", "starting"], []]);
    const plain = paper([prospect("Ames"), man("Bell")]);
    plain.week(draftDay, [late("Ames")]);
    plain.week(on("REGULAR_SEASON", 5, 7, 2028), [chart(A1, "FORM", "Ames", "Bell")]);
    expect(plain.story("BUST_OR_STEAL")).toEqual(["steal"]);
  });
});

describe("a veteran and his heir", () => {
  const veteran = (over: Partial<PlayerCard> = {}) => man("Ames", { age: SUCCESSOR.age - 1, position: "QB", ...over }); // a year older in the season ahead
  const start = (more: { cards?: PlayerCard[]; focus?: TeamId; overall?: number } = {}) => {
    const p = paper(more.cards ?? [veteran(), prospect("Heir", "QB")], more.focus === undefined ? {} : { focus: more.focus });
    p.week(draftDay, [picked("Heir", A1, more.overall ?? 5)]);
    return p;
  };

  it("opens when a first-round pick lands at a well-known veteran's position, and not at a young man's or an unknown's", () => {
    const p = start();
    expect(p.changes.map((c) => c.payload.storyline)).toMatchObject([{ template: "SUCCESSOR", stage: "drafted", cast: { teams: [A1], players: [pid("Ames"), pid("Heir")] } }]);
    expect(p.told[0]!.facts).toMatchObject({ player: "Dale Ames", other: "Dale Heir", otherLast: "Heir", position: "quarterback" });
    const none = [
      start({ cards: [veteran({ age: SUCCESSOR.age - 2 }), prospect("Heir", "QB")] }), start({ cards: [veteran({ starter: false }), prospect("Heir", "QB")] }),
      start({ cards: [veteran({ position: "C" }), prospect("Heir", "QB")] }), start({ cards: [veteran({ team: A2 }), prospect("Heir", "QB")] }),
      start({ cards: [veteran({ pay: 0.01 }), prospect("Heir", "QB")] }), start({ overall: FIRST + 1 }),
    ];
    for (const x of none) expect(x.story("SUCCESSOR")).toEqual([]);
  });

  it("counts a second-round pick and a lesser veteran on the user's team", () => {
    const cards = [veteran({ pay: 0.01 }), prospect("Heir", "QB")];
    const p = start({ cards, focus: A1, overall: FIRST + 1 });
    expect(p.story("SUCCESSOR")).toEqual(["drafted"]);
    expect(p.changes[0]!.payload.storyline.heat).toBeLessThan(KNOWN.other);
  });

  it("ends when the heir has the job, by the coach's choice, a camp battle or after an injury", () => {
    const form = start(), camp = start(), injury = start();
    form.week(on("REGULAR_SEASON", 9, 2, 2028), [chart(A1, "FORM", "Heir", "Ames", "QB")]);
    camp.week(on("PRESEASON", 2, 7, 2028), [chart(A1, "OPEN_COMPETITION", "Heir", "Ames", "QB"), named(A1, "Heir", "QB")]);
    injury.week(on("REGULAR_SEASON", 3, 7, 2028), [hurt("Ames", 5), chart(A1, "INJURY_COVER", "Heir", "Ames", "QB")]);
    injury.week(on("REGULAR_SEASON", 4, 7, 2028), []);
    injury.week(on("REGULAR_SEASON", 8, 2, 2028), [chart(A1, "KEPT_AFTER_INJURY", "Heir", "Ames", "QB")]);
    expect([form, camp, injury].map((p) => p.story("SUCCESSOR"))).toEqual([["drafted", "tookOver"], ["drafted", "tookOver"], ["drafted", "stepsIn", "tookOver"]]);
  });

  it("goes on when the veteran gets his job back", () => {
    const p = start();
    p.week(on("REGULAR_SEASON", 3, 7, 2028), [hurt("Ames", 5), chart(A1, "INJURY_COVER", "Heir", "Ames", "QB")]);
    p.week(on("REGULAR_SEASON", 8, 2, 2028), [chart(A1, "STARTER_RETURNS", "Ames", "Heir", "QB")]);
    p.week(opening(2028 + SUCCESSOR.seasons), [enter("REGULAR_SEASON")]);
    expect(p.story("SUCCESSOR")).toEqual(["drafted", "stepsIn", "stillHis"]);
  });

  it("ends quietly when both of them start", () => {
    const p = start({ cards: [veteran({ position: "CB" }), man("Cole", { position: "CB" }), prospect("Heir", "CB")] });
    p.week(on("PRESEASON", 2, 7, 2028), [chart(A1, "OPEN_COMPETITION", "Heir", "Cole", "CB")]);
    expect([p.story("SUCCESSOR"), p.lines()]).toEqual([["drafted", "sideBySide"], ["SUCCESSOR.drafted"]]);
  });

  it("ends when the veteran leaves the job to him, or the heir is gone first", () => {
    const end = (...events: FranchiseEvent[]) => { const p = start(); p.week(on("OFF_RESET_FA", 1, 7, 2028), events); return p.story("SUCCESSOR").at(-1); };
    expect(end(released("Ames", A1))).toBe("cut");
    expect(end(traded(A1, B1, "Ames"))).toBe("traded");
    expect(end(retired("Ames", A1))).toBe("retired");
    expect(end(expired("Ames", A1))).toBe("left");
    expect(end(traded(A1, B1, "Heir"))).toBe("heirGone");
    expect(end(traded(A1, B1, "Heir", "Ames"))).toBe("heirGone"); // the first of the two ends it
  });

  it("is never a bust while he waits behind the veteran", () => {
    const third = opening(2028 + SUCCESSOR.seasons);
    const waits = start(), nobody = start({ cards: [man("Cole", { position: "QB", age: 25 }), prospect("Heir", "QB")] });
    for (const p of [waits, nobody]) p.week(third, [enter("REGULAR_SEASON")]);
    expect([waits.story("SUCCESSOR"), waits.story("BUST_OR_STEAL")]).toEqual([["drafted", "stillHis"], []]);
    expect(nobody.story("BUST_OR_STEAL")).toEqual(["bust"]);
  });

  it("holds one a team at a time, and carries on from a save", () => {
    const p = paper([veteran(), man("Bell", { age: 33 }), prospect("Heir", "QB"), prospect("Next")]);
    p.week(draftDay, [picked("Heir", A1, 5), picked("Next", A1, 7)]);
    expect(p.changes).toHaveLength(1);
    const later = paper([veteran({ age: 30 }), man("Heir", { position: "QB", age: 23, seasons: 0, starter: false, draft: { year: 2028, round: 1, pick: 5 } })], { storylines: p.room.storylines() });
    later.week(on("REGULAR_SEASON", 9, 2, 2028), [chart(A1, "FORM", "Heir", "Ames", "QB")]);
    expect(later.story("SUCCESSOR")).toEqual(["tookOver"]);
  });
});

describe("the headlines of the draft's stories", () => {
  it("can each be written from the facts their story sends", () => {
    const seen = new Set<string>();
    const rng = createRng("lines", "test:lines");
    const write = (list: readonly Candidate[]) => {
      for (const c of list) {
        const lines = linesFor(c.kind, c.flavor);
        for (let i = 0; i < 12 * (lines.straight.length + lines.punchy.length); i++) expect(writeHeadline(c.kind, c.facts, rng, new Set(), c.flavor), c.kind).not.toMatch(/undefined|\{/);
        seen.add(`${c.kind}.${c.flavor ?? ""}`);
      }
    };
    const third = opening(2028 + DRAFT_FALL.seasons);
    const fall = (focus: TeamId | undefined, reason: "CHARACTER" | undefined, ...weeks: [CalendarStamp, FranchiseEvent[]][]) => {
      const p = paper([prospect("Ames"), prospect("Dole")], focus === undefined ? {} : { focus });
      p.week(draftDay, [buzz(["Ames", 1, 3, ...(reason === undefined ? [] : [reason])] as [string, number, number]), picked("Dole", A2, 10), picked("Ames", A1, 30)]);
      for (const [at, events] of weeks) p.week(at, events);
      write(p.told);
    };
    for (const focus of [undefined, A2]) for (const reason of [undefined, "CHARACTER"] as const) {
      fall(focus, reason, [on("PRESEASON", 2, 7, 2028), [named(A1, "Ames")]], [third, [enter("REGULAR_SEASON")]]);
      fall(focus, reason, [third, [enter("REGULAR_SEASON")]]);
      fall(focus, reason, [on("PRESEASON", 3, 7, 2028), [released("Ames", A1)]]);
    }
    const heir = (at: CalendarStamp, ...events: FranchiseEvent[]) => {
      const p = paper([man("Ames", { age: 33 }), prospect("Heir")]);
      p.week(draftDay, [picked("Heir", A1, 5)]);
      p.week(at, events);
      write(p.told);
    };
    const spring = on("OFF_RESET_FA", 1, 7, 2028);
    heir(on("REGULAR_SEASON", 3, 7, 2028), chart(A1, "INJURY_COVER", "Heir", "Ames"));
    heir(on("REGULAR_SEASON", 9, 2, 2028), chart(A1, "FORM", "Heir", "Ames"));
    heir(spring, released("Ames", A1));
    heir(spring, traded(A1, B1, "Ames"));
    heir(spring, retired("Ames", A1));
    heir(spring, expired("Ames", A1));
    heir(spring, released("Heir", A1));
    heir(third, enter("REGULAR_SEASON"));
    const flavors = Object.keys(WORDING.stories).filter((k) => (DRAFT_TEMPLATES as readonly string[]).includes(k.split(".")[0]!) && k.includes("."));
    expect(flavors.filter((k) => !seen.has(k))).toEqual([]);
    expect(flavors).toHaveLength(17);
  });

  it("needs no book: with no cards nothing of it is told", () => {
    const p = paper([without(man("Ames", { age: 33 }), "team")]);
    p.week(draftDay, [buzz(["Heir", 1, 3]), picked("Heir", A1, 30)]);
    expect(p.changes).toEqual([]);
  });
});
