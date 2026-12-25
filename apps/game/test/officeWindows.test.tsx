/** The windows the office and the plain desk share (shell/windows.tsx), rendered to markup from the host's views. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TeamMark } from "../src/shell/TeamMark.js";
import { Duties, NextGame, Schedule, Standings, nextGameTitle } from "../src/shell/windows.js";
import { THEM, US, at, hub, row, schedule, standings } from "./officeViews.js";

/** The page as text, a `|` where one element ends and the next begins. */
const read = (html: string): string => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const rowsOf = (html: string): string[] => html.match(/<tr[\s>].*?<\/tr>/g) ?? [];

describe("the schedule", () => {
  const games = [row("REGULAR", 6, { score: [3, 10] }), row("REGULAR", 8, { home: false })];
  const html = renderToStaticMarkup(<Schedule view={schedule(games, 7)} next={games[1]!.game} />);
  const [, first, bye, last] = rowsOf(html);
  it("puts the bye row in its week", () => {
    expect(read(first!)).toContain("Week 6|vs Baltimore Phantoms|L 3-10");
    expect(read(bye!)).toBe("|Week 7|Bye week|");
    expect(rowsOf(html)).toHaveLength(4);
  });
  it("marks the next game, and only that one", () => {
    expect(last).toContain('class="mine"');
    expect(read(last!)).toContain("at Baltimore Phantoms|Next|");
    expect(html.match(/class="mine"/g)).toHaveLength(1);
  });
});

describe("the standings", () => {
  it("mark your team", () => {
    const mine = rowsOf(renderToStaticMarkup(<Standings view={standings({ us: [2, 1], usRank: 1, them: [1, 2], themRank: 2 })} mine={US.team} />)).filter((r) => r.includes('class="mine"'));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain("Cleveland Foundry");
  });
  it("make each name a button only where a team can be opened", () => {
    const view = standings({ us: [2, 1], usRank: 1, them: [1, 2], themRank: 2 });
    expect(renderToStaticMarkup(<Standings view={view} mine={US.team} />)).not.toContain("<button");
    const html = renderToStaticMarkup(<Standings view={view} mine={US.team} onTeam={() => {}} />);
    expect(html.match(/<button [^>]*class="team team-link"/g)).toHaveLength(2);
    expect(read(html)).toContain("|Cleveland Foundry|2-1|");
  });
});

describe("the next game", () => {
  const page = (now: Parameters<typeof NextGame>[0]) => read(renderToStaticMarkup(createElement(NextGame, now)));
  const none = standings({ us: [0, 0], usRank: 1, them: [0, 0], themRank: 2 });

  it("has no table before anybody has played, and the visitors first", () => {
    const text = page({ hub: hub(at(1, "PRESEASON"), { nextGame: row("REGULAR", 1) }), schedule: schedule([]), standings: none });
    expect(text).toContain("Neither team has played a game yet.");
    expect(text).not.toContain("Record");
    expect(text).toMatch(/Baltimore Phantoms.*\|at\|.*Cleveland Foundry/);
  });
  it("tells the top seed's first round off from a season that has no game left", () => {
    const now = hub(at(1, "PLAYOFFS", 2027, 1), { lastGame: row("REGULAR", 18, { score: [20, 10] }), playoffs: "FIRST_ROUND_OFF" });
    const top = standings({ us: [13, 4], usRank: 1, them: [8, 9], themRank: 2 });
    const say = (h: typeof now) => page({ hub: h, schedule: schedule([]), standings: top });
    expect(say(now)).toContain("You have the first round of the playoffs off. Your opponent comes out of it.");
    expect(nextGameTitle(now)).toBe("First round off");
    const out = { ...now, playoffs: "OUT" as const };
    expect(say(out)).toContain("No game is left on your schedule.");
    expect(nextGameTitle(out)).toBe("None left this season");
    const over = hub(at(5, "PLAYOFFS"), { seasonOver: true });
    expect(say(over)).toContain("The season is over.");
    expect(nextGameTitle(over)).toBe("None left this season");
  });
  it("says \"vs\" on neutral ground, with how both stand", () => {
    const text = page({ hub: hub(at(4, "PLAYOFFS"), { nextGame: row("CHAMPIONSHIP", 5, { home: false }) }), schedule: schedule([]), standings: standings({ us: [12, 5], usRank: 1, them: [11, 6], themRank: 2 }) });
    expect(text).toContain("|vs|");
    expect(text).not.toContain("|at|");
    expect(text).toContain("12-5|Record|11-6");
  });
});

describe("who does what", () => {
  const duties = [{ duty: "PLAY_CALLING", holder: "YOU", locked: false }, { duty: "CONTRACTS", holder: "STAFF", locked: true }] as const;
  const say = (mode: "HEAD_COACH" | "TRAINING", seats: ("COACH" | "GM")[]) => {
    const h = hub(at(1), { duties: [...duties] });
    return read(renderToStaticMarkup(<Duties hub={{ ...h, you: { ...h.you, mode, seats } }} />));
  };
  it("names a head coach's jobs and who holds them", () => {
    expect(say("HEAD_COACH", ["COACH", "GM"])).toContain("You are the head coach and general manager.");
    expect(say("HEAD_COACH", ["COACH"])).toContain("You are the head coach.");
    expect(say("HEAD_COACH", ["COACH"])).toContain("|YOU|Play-calling|");
  });
  it("tells an assistant the head coach still has the locked ones", () => {
    const text = say("TRAINING", ["COACH", "GM"]);
    expect(text).toContain("You are the new assistant.");
    expect(text).toContain("|STAFF|Contracts|");
    expect(text).toContain("The head coach handles this for now.");
  });
});

describe("a team's mark", () => {
  it("is its picture, or nothing at all for a team without one", () => {
    expect(renderToStaticMarkup(<TeamMark team={THEM} size={28} />)).toBe("");
    expect(renderToStaticMarkup(<TeamMark team={{ mark: "no-such-team.png" }} size={28} />)).toBe("");
    expect(renderToStaticMarkup(<TeamMark team={{ mark: "baltimore-phantoms.png" }} size={28} />)).toMatch(/^<img class="mark" src="[^"]*baltimore-phantoms[^"]*" width="28" height="28" alt=""\/>$/);
  });
});
