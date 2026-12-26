/**
 * THE PLAYERS WHO ACT, IN THE NEWS (ADR-100 step 3, for ADR-105's behaviors).
 *
 *  1. The paper prints only what is out: a private trade request, a rehab of his own nobody has heard of, their answers
 *     and their ends are never news, whatever comes of them.
 *  2. Each story runs from the day it is out to the day it ends, and its ending says how.
 *  3. A quiet week gives storylines the places its other news leaves; a kind just told waits behind one of equal news.
 */
import { describe, expect, it } from "vitest";
import { createRng, type CalendarStamp, type FranchiseEvent, type NeedId, type PlayerStance, type TeamId } from "@ff/contracts";
import { createNewsDesk } from "../src/news/desk.js";
import { WORDING, linesFor, moneyWord, writeHeadline } from "../src/news/words.js";
import { ACT_HEAT, ACT_TEMPLATES } from "../src/stories/acts.js";
import { ARC_HEADLINES } from "../src/stories/room.js";
import { ALL, NAMES, STRUCTURE, day, schedule } from "./fixtures.js";
import { A1, A2, B1, SEATS, enter, hurt, man, on, paper, pid, released, retired, signed, traded, without } from "./players.fixtures.js";

type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"];
type Answer = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>["payload"]["answer"];
const takes = (id: string, stance: PlayerStance, more: { cause?: NeedId; public?: boolean; team?: TeamId } = {}): FranchiseEvent =>
  ({ type: "PLAYER_STANCE_TAKEN", payload: { player: pid(id), team: more.team ?? A1, stance, cause: more.cause ?? "money", public: more.public ?? true } });
const answers = (id: string, stance: PlayerStance, answer: Answer, team: TeamId = A1): FranchiseEvent =>
  ({ type: "STANCE_ANSWERED", payload: { player: pid(id), team, stance, answer, authority: stance === "OWN_REHAB" ? "COACH" : "GM", decidedBy: "NPC" } });
const ends = (id: string, stance: PlayerStance, how: Ended["how"], more: Partial<Ended> = {}): FranchiseEvent =>
  ({ type: "PLAYER_STANCE_ENDED", payload: { player: pid(id), team: A1, stance, how, ...more } });

const camp = on("TRAINING_CAMP"), next = on("TRAINING_CAMP", 2), spring = on("OFF_RESET_FA");
/** A young starter on his first deal: nobody the paper would write about for his name alone. */
const young = (id: string) => man(id, { age: 24, seasons: 3, pay: 0.008, draft: { round: 2, pick: 50, year: 2024 } });

describe("a camp holdout", () => {
  it("is news whoever he is, from the day he stays away to the day he is paid", () => {
    const p = paper([young("Ames")]);
    p.week(camp, [takes("Ames", "HOLDOUT")]);
    p.week(next, [answers("Ames", "HOLDOUT", "WAIT")]);
    p.week(on("TRAINING_CAMP", 3), [answers("Ames", "HOLDOUT", "SHOP")]);
    p.week(on("PRESEASON"), [answers("Ames", "HOLDOUT", "EXTEND"), signed("Ames", A1, { kind: "EXTENSION" }), ends("Ames", "HOLDOUT", "DEAL")]);
    expect(p.story("CAMP_HOLDOUT", "Ames")).toEqual(["holdOut", "shopped", "paid"]);
    expect(p.lines()).toEqual(["CAMP_HOLDOUT.holdOut", "CAMP_HOLDOUT.shopped", "CAMP_HOLDOUT.paid"]);
    expect(p.changes[0]!.payload.storyline.heat).toBe(ACT_HEAT.holdOut);
  });

  it("misses the first game when he is still away, and a man who only sat out practice plays it", () => {
    const p = paper([young("Ames"), young("Bell")]);
    p.week(camp, [takes("Ames", "HOLDOUT"), takes("Bell", "HOLD_IN")]);
    p.week(day(1, 7), [enter("REGULAR_SEASON"), ends("Bell", "HOLD_IN", "FIRST_GAME")]);
    p.week(on("OFF_EVAL"), [ends("Ames", "HOLDOUT", "SEASON_END")]);
    expect(p.story("CAMP_HOLDOUT", "Ames")).toEqual(["holdOut", "missesGames", "satOut"]);
    expect(p.story("CAMP_HOLDOUT", "Bell")).toEqual(["holdIn", "plays"]);
  });

  it("says what giving in cost him, when it cost him", () => {
    const p = paper([young("Ames"), young("Bell")]);
    p.week(camp, [takes("Ames", "HOLDOUT"), takes("Bell", "HOLD_IN")]);
    p.week(next, [ends("Ames", "HOLDOUT", "GAVE_IN", { fines: 1_240_000 })]);
    p.week(on("TRAINING_CAMP", 3), [ends("Bell", "HOLD_IN", "GAVE_IN")]);
    expect(p.lines().slice(1)).toEqual(["CAMP_HOLDOUT.gaveInFined", "CAMP_HOLDOUT.gaveIn"]);
    expect(p.told[1]!.facts.fines).toBe("$1.2 million");
    expect([moneyWord(450_000), moneyWord(3_000_000), moneyWord(60_000), moneyWord(999)]).toEqual(["$450,000", "$3 million", "$60,000", "$999"]);
  });
});

describe("a trade request", () => {
  it("is not written of until it is out, whatever happens to it", () => {
    const p = paper([man("Ames"), man("Bell")]);
    p.week(day(5, 7), [takes("Ames", "TRADE_REQUEST", { cause: "playingTime", public: false }), answers("Ames", "TRADE_REQUEST", "REFUSE")]);
    p.week(day(6, 7), [answers("Ames", "TRADE_REQUEST", "SHOP")]);
    p.week(day(7, 7), [ends("Ames", "TRADE_REQUEST", "WITHDRAWN")]);
    expect([p.changes, p.told]).toEqual([[], []]);
  });

  it("says what he wants, how his team takes it and where he goes", () => {
    for (const [cause, stage] of [["playingTime", "wantsToPlay"], ["roleClarity", "wantsToPlay"], ["championshipWindow", "wantsToWin"], ["money", "payMe"], ["coachingStyle", "asksOut"]] as const) {
      const p = paper([man("Ames")]);
      p.week(day(5, 7), [takes("Ames", "TRADE_REQUEST", { cause })]);
      p.week(day(6, 7), [answers("Ames", "TRADE_REQUEST", "REFUSE")]);
      p.week(day(7, 7), [answers("Ames", "TRADE_REQUEST", "TALK")]);
      p.week(day(8, 7), [answers("Ames", "TRADE_REQUEST", "SHOP")]);
      p.week(day(9, 7), [traded(A1, B1, "Ames"), ends("Ames", "TRADE_REQUEST", "TRADED")]);
      expect(p.story("TRADE_DEMAND")).toEqual([stage, "notForSale", "shopped", "traded"]);
      const t = LEAGUE_NAME(B1);
      expect(p.told.at(-1)!.facts).toMatchObject({ player: "Dale Ames", newTeam: t.nickname, newCity: t.city });
    }
  });

  it("ends quietly with the season when nothing came of it", () => {
    const p = paper([man("Ames")]);
    p.week(day(9, 7), [takes("Ames", "TRADE_REQUEST")]);
    p.week(on("OFF_EVAL"), [ends("Ames", "TRADE_REQUEST", "SEASON_END")]);
    expect(p.story("TRADE_DEMAND")).toEqual(["payMe", "seasonOver"]);
    expect(p.lines()).toEqual(["TRADE_DEMAND.payMe"]);
  });
});

describe("a rehab of his own", () => {
  it("is a rift when his team fought it, though that was before it came out", () => {
    const run = (answer: Answer) => {
      const p = paper([man("Ames")]);
      p.week(day(3, 7), [hurt("Ames", 6), takes("Ames", "OWN_REHAB", { cause: "facilities", public: false }), answers("Ames", "OWN_REHAB", answer)]);
      p.week(day(7, 7), [takes("Ames", "OWN_REHAB", { cause: "facilities" })]);
      p.week(day(11, 7), [ends("Ames", "OWN_REHAB", "BACK")]);
      return p;
    };
    const fought = run("INSIST"), agreed = run("AGREE_PLAN");
    expect(fought.story("REHAB_RIFT")).toEqual(["rift", "back"]);
    expect(agreed.story("REHAB_RIFT")).toEqual(["ownWay", "back"]);
    expect(fought.lines().filter((k) => k.startsWith("REHAB"))).toEqual(["REHAB_RIFT.rift", "REHAB_RIFT.back"]);
    expect(agreed.lines().filter((k) => k.startsWith("REHAB"))).toEqual(["REHAB_RIFT.ownWay"]);
  });

  it("is never told when it healed before anyone heard", () => {
    const p = paper([man("Ames")]);
    p.week(day(3, 7), [takes("Ames", "OWN_REHAB", { public: false }), answers("Ames", "OWN_REHAB", "INSIST")]);
    p.week(day(8, 7), [ends("Ames", "OWN_REHAB", "BACK")]);
    expect(p.changes).toEqual([]);
  });
});

describe("a veteran who thinks about stopping", () => {
  const old = (id: string) => man(id, { age: 35, seasons: 13 });
  const over = on("OFF_EVAL");
  it("takes over his last ride, and tells his decision once", () => {
    const p = paper([old("Ames")]);
    p.week(on("TRAINING_CAMP", 1, 7, 2026), [enter("TRAINING_CAMP")]);
    p.week(over, [enter("OFF_EVAL"), takes("Ames", "RETIREMENT_WATCH")]);
    p.week(on("OFF_EVAL", 2), [retired("Ames", A1), ends("Ames", "RETIREMENT_WATCH", "RETIRED")]);
    expect(p.story("LAST_RIDE")).toEqual(["camp", "hisCall"]);
    expect(p.story("RETIREMENT_WATCH")).toEqual(["thinking", "hungItUp"]);
    expect(p.lines()).toEqual(["LAST_RIDE.camp", "RETIREMENT_WATCH.thinking", "RETIREMENT_WATCH.hungItUp"]);
  });

  it("is only told of men the readers know, and says when he comes back or signs elsewhere", () => {
    const p = paper([old("Ames"), old("Bell"), old("Cole"), young("Dent")]);
    p.week(over, [takes("Ames", "RETIREMENT_WATCH"), takes("Bell", "RETIREMENT_WATCH"), takes("Cole", "RETIREMENT_WATCH"), takes("Dent", "RETIREMENT_WATCH")]);
    p.week(on("OFF_EVAL", 2), [ends("Ames", "RETIREMENT_WATCH", "WITHDRAWN")]);
    p.week(spring, [signed("Bell", B1), ends("Bell", "RETIREMENT_WATCH", "DEAL"), signed("Cole", A1), ends("Cole", "RETIREMENT_WATCH", "DEAL")]);
    expect(["Ames", "Bell", "Cole", "Dent"].map((id) => p.story("RETIREMENT_WATCH", id))).toEqual([["thinking", "oneMore"], ["thinking", "newTeam"], ["thinking", "oneMore"], []]);
  });
});

describe("how much of it runs", () => {
  it("puts a kind just told behind another of equal news", () => {
    const p = paper([man("Ames"), man("Bell"), man("Cole", { pay: 0.06 })]);
    p.week(day(3, 7), [takes("Ames", "TRADE_REQUEST")]);
    p.week(day(4, 7), [takes("Bell", "TRADE_REQUEST"), answers("Cole", "OWN_REHAB", "INSIST"), takes("Cole", "OWN_REHAB")]);
    // Both are news of the same size, and Bell is the better known man; the paper told a trade request last week.
    expect(p.lines()).toEqual(["TRADE_DEMAND.payMe", "REHAB_RIFT.rift"]);
  });

  it("fills a week without games with more of them, and leaves a week with games one", () => {
    const cards = ALL.map((team, i) => man(`M${i}`, { team, starter: true }));
    const read = (at: (d: number) => CalendarStamp) => {
      const desk = createNewsDesk({ seed: "s", structure: STRUCTURE, teams: NAMES, schedule: schedule(6), staff: SEATS, players: cards });
      ALL.forEach((team, i) => desk.take({ seq: i, at: at(1), event: takes(`M${i}`, "HOLDOUT", { team }) }));
      return desk.finish().flatMap((e) => e.stories.map((s) => s.event.payload));
    };
    const quiet = read((d) => on("TRAINING_CAMP", 1, d));
    expect(quiet.map((s) => s.kind)).toEqual(Array(1 + ARC_HEADLINES.quiet).fill("CAMP_HOLDOUT"));
    expect(new Set(quiet.flatMap((s) => s.teams)).size).toBe(quiet.length);
  });
});

describe("the headlines of the players who act", () => {
  it("can each be written from the facts their story sends", () => {
    const seen = new Set<string>();
    const rng = createRng("lines", "test:lines");
    const tell = (cards: ReturnType<typeof man>[], ...weeks: [CalendarStamp, FranchiseEvent[]][]) => {
      const p = paper(cards);
      for (const [at, events] of weeks) p.week(at, events);
      for (const c of p.told) {
        const lines = linesFor(c.kind, c.flavor);
        for (let i = 0; i < 12 * (lines.straight.length + lines.punchy.length); i++) expect(writeHeadline(c.kind, c.facts, rng, new Set(), c.flavor), c.kind).not.toMatch(/undefined|\{/);
        seen.add(`${c.kind}.${c.flavor ?? ""}`);
      }
    };
    const ames = [man("Ames", { age: 34 })];
    const gone: [Ended["how"], FranchiseEvent[], Partial<Ended>?][] = [
      ["DEAL", [signed("Ames", A1, { kind: "EXTENSION" })]], ["TRADED", [traded(A1, A2, "Ames")]], ["GAVE_IN", []], ["GAVE_IN", [], { fines: 60_000 }], ["WITHDRAWN", []],
      ["BACK", []], ["RETIRED", [retired("Ames", A1)]], ["RELEASED", [released("Ames", A1)]], ["SEASON_END", []], ["FIRST_GAME", []],
    ];
    for (const [how, moves, more] of gone) {
      for (const [stance, cause] of [["HOLDOUT", "money"], ["HOLD_IN", "money"], ["TRADE_REQUEST", "money"], ["TRADE_REQUEST", "loyalty"], ["TRADE_REQUEST", "playingTime"], ["TRADE_REQUEST", "winning"], ["OWN_REHAB", "facilities"], ["RETIREMENT_WATCH", "winning"]] as const) {
        tell(ames, [camp, [answers("Ames", stance, "INSIST"), takes("Ames", stance, { cause })]], [next, [...moves, ends("Ames", stance, how, more)]]);
      }
    }
    tell(ames, [camp, [takes("Ames", "OWN_REHAB")]]);
    tell(ames, [camp, [takes("Ames", "HOLDOUT")]], [next, [answers("Ames", "HOLDOUT", "SHOP")]], [day(1, 7), [enter("REGULAR_SEASON")]]);
    tell(ames, [camp, [takes("Ames", "TRADE_REQUEST")]], [next, [answers("Ames", "TRADE_REQUEST", "SHOP")]], [on("PRESEASON"), [answers("Ames", "TRADE_REQUEST", "REFUSE")]]);
    tell([without(ames[0]!, "team")], [spring, []]);
    // A veteran whose team drafted his heir.
    tell([...ames, { id: pid("Heir"), name: "Dale Heir", position: "WR", age: 22, seasons: 0, draft: "PROSPECT" }],
      [on("OFF_DRAFT", 3, 4), [{ type: "DRAFT_PICK_MADE", payload: { team: A1, player: pid("Heir"), round: 1, pick: 5, overall: 5 } }]], [on("OFF_SUMMER"), [takes("Ames", "TRADE_REQUEST", { cause: "positionalCompetition" })]]);
    tell(ames, [on("OFF_EVAL"), [takes("Ames", "RETIREMENT_WATCH")]], [spring, [signed("Ames", B1), ends("Ames", "RETIREMENT_WATCH", "DEAL")]]);
    const flavors = Object.keys(WORDING.stories).filter((k) => (ACT_TEMPLATES as readonly string[]).includes(k.split(".")[0]!) && k.includes("."));
    expect(flavors.filter((k) => !seen.has(k))).toEqual([]);
    expect(flavors).toHaveLength(31);
  });
});

function LEAGUE_NAME(team: TeamId): { city: string; nickname: string } {
  const t = NAMES.find((n) => n.id === team)!;
  return { city: t.city!, nickname: t.displayName.replace(`${t.city!} `, "") };
}
