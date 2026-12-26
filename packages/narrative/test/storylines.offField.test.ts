/**
 * TROUBLE OFF THE FIELD, IN THE NEWS (ADR-100 step 7, for ADR-105's step 10).
 *
 *  1. Legal trouble and suspensions are told of men the readers know, with what his team did about it; the grave ones, and
 *     the user's team's, whoever he is.
 *  2. The story runs until his games are served, another team takes him on, or a season goes by.
 *  3. The words stay vague: no line says what a man did.
 */
import { describe, expect, it } from "vitest";
import type { FranchiseEvent, OffFieldKind, TeamId } from "@ff/contracts";
import { WORDING } from "../src/news/words.js";
import { OFF_FIELD_HEAT } from "../src/stories/offField.js";
import { KNOWN } from "../src/stories/players.js";
import { LEAGUE, day } from "./fixtures.js";
import { A1, B1, enter, man, on, paper, pid, released, retired, signed, traded } from "./players.fixtures.js";

const answered = (id: string, answer: "STOOD_BY" | "RELEASED" | "SUSPENDED", team: TeamId = A1, kind: OffFieldKind = "LEGAL_TROUBLE"): FranchiseEvent[] => [
  { type: "OFF_FIELD_MARK", payload: { player: pid(id), team, kind } },
  { type: "OFF_FIELD_ANSWERED", payload: { player: pid(id), team, kind, answer, authority: "GM", decidedBy: "NPC" } },
];
const suspended = (id: string, games: number | undefined, more: { kind?: OffFieldKind; by?: "LEAGUE" | "TEAM"; team?: TeamId | null } = {}): FranchiseEvent => ({
  type: "PLAYER_SUSPENDED",
  payload: { player: pid(id), ...(more.team === null ? {} : { team: more.team ?? A1 }), kind: more.kind ?? "DRUG_POLICY", by: more.by ?? "LEAGUE", ...(games === undefined ? {} : { games }) },
});
const served = (id: string, games: number, team: TeamId | null = A1): FranchiseEvent => ({ type: "SUSPENSION_ENDED", payload: { player: pid(id), ...(team === null ? {} : { team }), games } });
const fansMoved = (team: TeamId, cause: string): FranchiseEvent => ({
  type: "PUBLIC_MOOD_UPDATED", payload: { team, season: 2027, readings: [{ audience: "FANS", subject: { kind: "TEAM" }, value: 10, change: -4, causes: [cause] }] },
});
/** A young man on a small deal: nobody the paper would write about for his name alone. */
const young = (id: string) => man(id, { age: 24, seasons: 2, pay: 0.004, starter: false, draft: "UDFA" });

/** Every headline a week puts on offer, the biggest news first (the desk prints the first, and more in a quiet week). */
const offered = (w: ReturnType<ReturnType<typeof paper>["week"]>) => [...w.headlines, ...w.more];

describe("legal trouble", () => {
  it("is told of men the readers know, with what his team did about it", () => {
    const p = paper([man("Ames"), man("Bell"), young("Cole")]);
    const week = p.week(day(5, 7), [...answered("Ames", "STOOD_BY"), ...answered("Bell", "RELEASED"), released("Bell", A1), ...answered("Cole", "STOOD_BY")]);
    expect(offered(week).map((c) => c.flavor)).toEqual(["letGo", "stoodBy"]); // the bigger news first
    expect(p.story("OFF_FIELD", "Cole")).toEqual([]);
    expect(p.changes[0]!.payload.storyline).toMatchObject({ cast: { teams: [A1], staff: [], players: [pid("Ames")] }, stage: "stoodBy" });
  });

  it("is told of nearly any starter on the user's own team", () => {
    const starter = man("Dole", { seasons: 3, pay: 0.01, draft: "UDFA" });
    const week = (focus?: TeamId) => { const p = paper([starter], focus === undefined ? {} : { focus }); p.week(day(5, 7), answered("Dole", "STOOD_BY")); return { p, fame: p.book.fame(p.book.man(pid("Dole"))!, 2027) }; };
    expect(week().fame).toBeGreaterThanOrEqual(KNOWN.focus);
    expect(week().fame).toBeLessThan(KNOWN.other);
    expect([week().p.lines(), week(A1).p.lines()]).toEqual([[], ["OFF_FIELD.stoodBy"]]);
  });

  it("may bring the league's suspension weeks later, and he comes back once his games are served", () => {
    const p = paper([man("Ames")]);
    p.week(day(2, 7), answered("Ames", "STOOD_BY"));
    p.week(day(9, 7), [suspended("Ames", 4, { kind: "LEGAL_TROUBLE" })]);
    p.week(day(13, 7), [served("Ames", 4)]);
    expect(p.story("OFF_FIELD")).toEqual(["stoodBy", "suspended", "back"]);
    expect(p.told.map((c) => c.facts.games)).toEqual([undefined, "four games", "four games"]);
  });

  it("again, while the first is still talked about, is bigger news", () => {
    const p = paper([man("Ames"), man("Bell")]);
    p.week(day(2, 7), [...answered("Ames", "STOOD_BY"), ...answered("Bell", "STOOD_BY")]);
    const first = p.changes[0]!.payload.storyline.heat;
    p.week(day(8, 7), [...answered("Ames", "STOOD_BY"), ...answered("Bell", "RELEASED"), released("Bell", A1)]);
    expect(p.story("OFF_FIELD", "Ames")).toEqual(["stoodBy", "again"]);
    expect(p.story("OFF_FIELD", "Bell")).toEqual(["stoodBy", "letGo"]);
    expect(p.changes[2]!.payload.storyline.heat).toBe(Math.min(100, first + OFF_FIELD_HEAT.again));
  });

  it("is quietly forgotten when a season has gone by with nothing more, and not before", () => {
    const p = paper([man("Ames"), man("Bell")]);
    p.week(on("OFF_SUMMER", 2, 7, 2026), answered("Ames", "STOOD_BY"));
    p.week(day(10, 7), answered("Bell", "STOOD_BY"));
    p.week(on("OFF_EVAL"), [enter("OFF_EVAL")]);
    expect(p.story("OFF_FIELD", "Ames")).toEqual(["stoodBy", "blewOver"]);
    expect(p.story("OFF_FIELD", "Bell")).toEqual(["stoodBy"]); // the league may still rule on him in the spring
    p.week(on("OFF_EVAL", 1, 7, 2028), [enter("OFF_EVAL")]);
    expect(p.story("OFF_FIELD", "Bell")).toEqual(["stoodBy", "blewOver"]);
    expect(p.lines()).toEqual(["OFF_FIELD.stoodBy", "OFF_FIELD.stoodBy"]);
  });
});

describe("a suspension", () => {
  it("on the user's team is news whoever he is, and says for how long, over betting, with no end named, or by his own team", () => {
    const p = paper(["Ames", "Bell", "Cole", "Dole", "Eads"].map(young), { focus: A1 });
    const week = p.week(on("TRAINING_CAMP"), [suspended("Ames", 6), suspended("Bell", 1), suspended("Cole", 4, { kind: "GAMBLING" }), suspended("Dole", undefined, { kind: "GAMBLING" }),
      ...answered("Eads", "SUSPENDED", A1, "TEAM_CONDUCT"), suspended("Eads", 2, { kind: "TEAM_CONDUCT", by: "TEAM" })]);
    expect(p.changes.map((c) => c.payload.storyline.stage)).toEqual(["suspended", "suspended", "betting", "barred", "byHisTeam"]);
    expect(offered(week).map((c) => [String(c.players![0]), c.facts.games])).toEqual([["Dole", undefined], ["Ames", "six games"], ["Bell", "one game"], ["Cole", "four games"], ["Eads", "two games"]]);
    expect(p.changes[0]!.payload.storyline.heat).toBe(OFF_FIELD_HEAT.suspended);
  });

  it("of a man few readers know, on another team, is told only when it is grave: no end named, betting, or not his first", () => {
    const p = paper([...["Ames", "Cole", "Dole"].map(young), man("Bell")]);
    p.week(on("OFF_SUMMER"), [suspended("Ames", 6), suspended("Bell", 2), suspended("Cole", 4, { kind: "GAMBLING" }), suspended("Dole", undefined, { kind: "GAMBLING" })]);
    expect(p.changes.map((c) => [String(c.payload.storyline.cast.players[0]), c.payload.storyline.stage])).toEqual([["Bell", "suspended"], ["Cole", "betting"], ["Dole", "barred"]]);
    p.week(day(11, 7), [suspended("Ames", 6)]);
    expect(p.story("OFF_FIELD", "Ames")).toEqual(["suspendedAgain"]);
  });

  it("a second one says so, from an earlier season's story too, one a save kept among them", () => {
    const p = paper([man("Ames")]);
    p.week(day(2, 7), [suspended("Ames", 2)]);
    p.week(day(4, 7), [served("Ames", 2)]);
    const save = p.room.storylines();
    p.week(day(9, 7), [suspended("Ames", 6)]);
    expect(p.story("OFF_FIELD")).toEqual(["suspended", "back", "suspendedAgain"]);
    const later = paper([man("Ames")], { storylines: save });
    later.week(day(9, 7), [suspended("Ames", 6)]);
    expect(later.story("OFF_FIELD")).toEqual(["suspendedAgain"]);
  });

  it("does not hold his job for him: cut while he serves", () => {
    const p = paper([man("Ames"), man("Bell")]);
    p.week(day(2, 7), [suspended("Ames", 6), ...answered("Bell", "STOOD_BY")]);
    p.week(day(3, 7), [released("Ames", A1), released("Bell", A1)]); // Bell's release may be for anything: no news of it here
    p.week(day(9, 7), [served("Ames", 6, null)]);
    expect(p.story("OFF_FIELD", "Ames")).toEqual(["suspended", "cut"]);
    expect(p.story("OFF_FIELD", "Bell")).toEqual(["stoodBy"]);
  });

  it("of a man with no team is no story, nor is one of a man the paper does not know", () => {
    const p = paper([man("Ames")]);
    p.week(day(2, 7), [suspended("Ames", 6, { team: null }), suspended("Nobody", 6)]);
    expect([p.changes, p.told]).toEqual([[], []]);
  });
});

describe("the team that takes him on", () => {
  it("signs him or trades for him, and when its fans mind, the paper says so", () => {
    const start = () => { const p = paper([man("Ames")]); p.week(day(5, 7), [...answered("Ames", "RELEASED"), released("Ames", A1)]); return p; };
    const plain = start(), balked = start(), claimed = start();
    plain.week(day(6, 7), [signed("Ames", B1), fansMoved(B1, "BIG_WIN")]);
    balked.week(day(6, 7), [signed("Ames", B1), fansMoved(B1, "MARKED_ARRIVAL")]);
    claimed.week(day(6, 7), [{ type: "WAIVER_CLAIMED", payload: { player: pid("Ames"), from: A1, to: B1, priority: 3 } as never }]);
    expect([plain, balked, claimed].map((p) => p.story("OFF_FIELD"))).toEqual([["letGo", "secondChance"], ["letGo", "fansBalk"], ["letGo", "secondChance"]]);
    const b = LEAGUE.team(B1);
    expect(plain.told.at(-1)!.facts).toMatchObject({ player: "Dale Ames", newTeam: b.nickname, newCity: b.city });
    const dealt = paper([man("Ames")]);
    dealt.week(day(5, 7), answered("Ames", "STOOD_BY"));
    dealt.week(day(6, 7), [traded(A1, B1, "Ames")]);
    expect(dealt.story("OFF_FIELD")).toEqual(["stoodBy", "tradedFor"]);
  });

  it("is not his own: a new deal with his team changes nothing, and one that takes him back ends it quietly", () => {
    const kept = paper([man("Ames")]);
    kept.week(day(5, 7), answered("Ames", "STOOD_BY"));
    kept.week(day(6, 7), [signed("Ames", A1, { kind: "EXTENSION" })]);
    expect(kept.story("OFF_FIELD")).toEqual(["stoodBy"]);
    const back = paper([man("Ames")]);
    back.week(day(5, 7), [...answered("Ames", "RELEASED"), released("Ames", A1)]);
    back.week(day(8, 7), [signed("Ames", A1)]);
    back.week(day(9, 7), [retired("Ames", A1)]);
    expect(back.story("OFF_FIELD")).toEqual(["letGo", "tookBack"]);
    expect(back.lines()).toEqual(["OFF_FIELD.letGo"]);
  });
});

describe("the words", () => {
  it("never say what he did", () => {
    const lines = Object.entries(WORDING.stories).filter(([k]) => k.split(".")[0] === "OFF_FIELD").flatMap(([, l]) => [...l.straight, ...l.punchy]);
    expect(lines.length).toBeGreaterThan(25);
    for (const line of lines) expect(line).not.toMatch(/\b(drug|steroid|substance|dui|drunk|arrest|charge|police|jail|prison|court|assault|violen|domestic|crime|crimin|guilty|abuse|gun|theft)/i);
  });
});
