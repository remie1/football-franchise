/** The League's words and pages (shell/leagueWindows.tsx), rendered to markup from the host's views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlayoffsView, WeekView } from "@ff/contracts";
import { Playoffs, Scores, WeekPicker } from "../src/shell/leagueWindows.js";
import { scoresAt } from "../src/shell/ScoresPage.js";
import type { Send } from "../src/shell/useView.js";
import { gamesWord, teamWeek, weekName } from "../src/shell/words.js";
import { THEM, US, game, playoffsView, seed, standings, team, week, weekView } from "./officeViews.js";

const BLIZZARD = team("bliz", "Boston", "Blizzard");
const ROLLERS = team("roll", "Las Vegas", "High Rollers");

/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const cards = (html: string): string[] => html.match(/<li class="game[ "].*?<\/li>/g) ?? [];

describe("a week's name", () => {
  it.each([
    [week("REGULAR", 5), "Week 5"], [week("PRESEASON", 2), "Preseason, week 2"], [week("WILD_CARD", 1), "Wild card round"],
    [week("DIVISIONAL", 2), "Divisional round"], [week("CONFERENCE_FINAL", 3), "Conference finals"], [week("CHAMPIONSHIP", 5), "Championship"],
  ])("%j is %s", (w, name) => expect(weekName(w)).toBe(name));
});

describe("what a team does in a week", () => {
  const say = (view: WeekView, t = US) => teamWeek(view, t.team);
  it.each([
    ["away", weekView([game(US, BLIZZARD)]), "At the Boston Blizzard"],
    ["at home", weekView([game(BLIZZARD, US)]), "Home to the Boston Blizzard"],
    ["on neutral ground", weekView([game(BLIZZARD, US, { neutral: true })]), "Against the Boston Blizzard, on neutral ground"],
    ["won away", weekView([game(US, BLIZZARD, { score: [24, 17] })]), "Beat the Boston Blizzard, 24-17"],
    ["won at home", weekView([game(BLIZZARD, US, { score: [17, 24] })]), "Beat the Boston Blizzard, 24-17"],
    ["lost away", weekView([game(US, BLIZZARD, { score: [17, 24] })]), "Lost to the Boston Blizzard, 24-17"],
    ["lost at home", weekView([game(BLIZZARD, US, { score: [24, 17] })]), "Lost to the Boston Blizzard, 24-17"],
    ["tied", weekView([game(US, BLIZZARD, { score: [20, 20] })]), "Tied the Boston Blizzard, 20-20"],
  ])("%s", (_, view, words) => expect(say(view)).toBe(words));

  it("takes the winner from the host, not from the score", () => {
    const g = game(US, BLIZZARD, { score: [10, 13] });
    expect(say(weekView([{ ...g, result: { ...g.result!, winner: US.team } }]))).toBe("Beat the Boston Blizzard, 13-10");
  });
  it("names a week off, an end of the season, or nothing", () => {
    const other = game(BLIZZARD, ROLLERS);
    expect(say(weekView([other], { off: [US] }))).toBe("Bye week");
    expect(say(weekView([game(BLIZZARD, ROLLERS, { kind: "WILD_CARD" })], { off: [US] }))).toBe("First round off");
    expect(say(weekView([other], { out: [US.team] }))).toBe("Out of the playoffs");
    expect(say(weekView([other]))).toBe("");
    // Knocked out that week, a team still has its game to tell of.
    expect(say(weekView([game(US, BLIZZARD, { kind: "WILD_CARD", score: [3, 9] })], { out: [US.team] }))).toBe("Lost to the Boston Blizzard, 9-3");
  });
});

describe("how many games", () => {
  const open = game(US, BLIZZARD);
  const done = game(THEM, ROLLERS, { score: [7, 3] });
  it.each([
    [weekView(Array(14).fill(open), { off: [US, THEM, BLIZZARD, ROLLERS] }), "14 games to play, 4 teams off"],
    [weekView(Array(16).fill(done)), "16 games played"],
    [weekView(Array(6).fill(open), { off: [US, THEM] }), "6 games to play, 2 teams off"],
    [weekView([done]), "1 game played"],
    [weekView([open], { off: [US] }), "1 game to play, 1 team off"],
    [weekView([done, done, done, ...Array(13).fill(open)]), "3 of 16 games played"],
  ])("%#: %s", (view, words) => expect(gamesWord(view)).toBe(words));
});

describe("the week picker", () => {
  const weeks = [week("REGULAR", 1), week("REGULAR", 2), week("WILD_CARD", 1)];
  const html = (at: number) => renderToStaticMarkup(<WeekPicker weeks={weeks} week={weeks[at]!} onPick={() => {}} />);
  const button = (page: string, name: string) => page.match(new RegExp(`<button[^>]*aria-label="${name}"[^>]*>`))![0];
  it("lists every week and stops at both ends", () => {
    expect(read(html(0))).toContain("|Week 1|Week 2|Wild card round|");
    expect(button(html(0), "The week before")).toContain("disabled");
    expect(button(html(0), "The week after")).not.toContain("disabled");
    expect(button(html(2), "The week after")).toContain("disabled");
  });
});

describe("a week's scores", () => {
  const table = standings({ us: [2, 1], usRank: 1, them: [1, 2], themRank: 2 });
  const page = (view: WeekView, onTeam?: () => void) => renderToStaticMarkup(createElement(Scores, { view, standings: table, mine: US.team, onTeam }));

  it("shows a game to play with each team's record, visitors first", () => {
    const [card] = cards(page(weekView([game(THEM, US)])));
    expect(read(card!)).toBe("|To play|Baltimore Phantoms|1-2|Cleveland Foundry|2-1|");
    expect(card).toContain('class="game mine"');
  });
  it("shows a game that is over with its score, winner and loser, and no record", () => {
    const [card] = cards(page(weekView([game(THEM, BLIZZARD, { score: [24, 17] })])));
    expect(read(card!)).toBe("|Final|Baltimore Phantoms|24|Boston Blizzard|17|");
    expect(card!.match(/class="side (winner|loser)"/g)).toEqual(['class="side winner"', 'class="side loser"']);
    expect(card).not.toContain("mine");
  });
  it("says a tie, and marks neither side", () => {
    const [card] = cards(page(weekView([game(THEM, BLIZZARD, { score: [20, 20] })])));
    expect(read(card!)).toContain("|Final, tie|");
    expect(card).not.toMatch(/winner|loser/);
  });
  it("says neutral ground", () => {
    expect(read(page(weekView([game(THEM, US, { neutral: true })])))).toContain("|To play, neutral ground|");
    expect(read(page(weekView([game(THEM, US, { neutral: true, score: [3, 0] })])))).toContain("|Final, neutral ground|");
  });
  it("lists who is off, as a bye or a first round off", () => {
    const off = (kind: "REGULAR" | "WILD_CARD") => read(page(weekView([game(THEM, US, { kind })], { off: [ROLLERS, BLIZZARD] })));
    expect(off("REGULAR")).toContain("|Off this week:|Las Vegas High Rollers|Boston Blizzard|");
    expect(off("WILD_CARD")).toContain("|First round off:|");
    expect(read(page(weekView([game(THEM, US)])))).not.toContain("off");
  });
  it("makes names buttons only where a team can be opened", () => {
    const view = weekView([game(THEM, US)], { off: [BLIZZARD] });
    expect(page(view)).not.toContain("<button");
    expect(page(view, () => {}).match(/team-link/g)).toHaveLength(3);
  });
});

describe("the playoffs", () => {
  const page = (view: PlayoffsView, onTeam?: () => void) => renderToStaticMarkup(createElement(Playoffs, { view, mine: US.team, onTeam }));
  const stands = (html: string): string[] => (html.match(/<tbody>.*?<\/tbody>/g) ?? []).flatMap((b) => b.match(/<tr.*?<\/tr>/g) ?? []).map(read);

  it("explains the field before it is set", () => {
    expect(read(page(playoffsView([], [])))).toBe("|The field is set after week 18. From each conference the four division winners get in, and the three best of the other teams. The best of the winners has the first round off.|");
  });

  const first = [seed(1, US, { firstRoundOff: true }), seed(2, THEM)];
  const second = [seed(1, ROLLERS, { firstRoundOff: true }), seed(2, BLIZZARD, { out: true })];
  const wild = { week: week("WILD_CARD", 1), games: [game(BLIZZARD, THEM, { kind: "WILD_CARD", score: [3, 9] })] };

  it("says how each seed stands, with those out gone quiet", () => {
    const html = page(playoffsView(first, second, { rounds: [wild] }));
    expect(stands(html)).toEqual(["|1|Cleveland Foundry|First round off|", "|2|Baltimore Phantoms|In|", "|1|Las Vegas High Rollers|First round off|", "|2|Boston Blizzard|Out|"]);
    expect(html).toContain('<tr class="mine ">');
    expect(html).toContain('<tr class=" gone">');
  });
  it("drops the first round off once that team has a game, and puts the newest round on top", () => {
    const divisional = { week: week("DIVISIONAL", 2), games: [game(THEM, US, { kind: "DIVISIONAL", week: 2 })] };
    const html = page(playoffsView(first, second, { rounds: [wild, divisional] }));
    expect(stands(html)[0]).toBe("|1|Cleveland Foundry|In|");
    expect(stands(html)[2]).toBe("|1|Las Vegas High Rollers|First round off|");
    expect(read(html).indexOf("|Divisional round|")).toBeLessThan(read(html).indexOf("|Wild card round|"));
  });
  it("names the champions above it all", () => {
    const view = playoffsView(first, second, { rounds: [wild], champion: THEM });
    expect(read(page(view))).toMatch(/^\|The Baltimore Phantoms are the champions\|/);
    expect(stands(page(view))[1]).toBe("|2|Baltimore Phantoms|Champions|");
    expect(page(view, () => {})).toContain('class="champions team-link"');
  });
});

describe("the week the scores open at", () => {
  const weeks = [week("REGULAR", 1), week("REGULAR", 2), week("REGULAR", 3)];
  /** A host where week `next` is the one it gives unasked, with `played` of its games over. */
  const host = (next: number, played = false): Send => async (command) => {
    const asked = command.kind === "VIEW" && command.window === "WEEK" ? command.week : undefined;
    const shown = asked ?? weeks[next - 1]!;
    const over = shown.week < next || (played && shown.week === next);
    const view = weekView([game(THEM, US, { week: shown.week, ...(over ? { score: [7, 3] as [number, number] } : {}) })], { week: shown, weeks });
    return { kind: "VIEW", view: { window: "WEEK", view } };
  };
  const opens = async (send: Send, asked?: (typeof weeks)[number]) => (await scoresAt(send, asked))?.week.week;

  it("is the one asked for, or else the last one played", async () => {
    expect(await opens(host(3), weeks[0])).toBe(1);
    expect(await opens(host(3))).toBe(2);
    expect(await opens(host(3, true))).toBe(3);
  });
  it("is the first one before anybody has played", async () => expect(await opens(host(1))).toBe(1));
});
