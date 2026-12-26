import { describe, expect, it } from "vitest";
import type {
  CallPrompt, CoachWord, GameId, GamePlay, GameView, HostCommand, HostReply, HubView, LeagueGame, NewFranchise, NewsStory, NewsView, PlayBeat, PlayerId, PlayoffsView,
  PublicOpinion, PublicView, SaveFile, SeasonWeek, TeamId, WeekView,
} from "../src/index.js";

// ADR-098 H1-H4, ADR-107 H6-H8, ADR-108 H9, ADR-110 H17, ADR-111 H14-H16: the game host's messages and the save's player.
const team = "T01" as TeamId;
const game = "G1" as GameId;

describe("the game host's messages (ADR-098)", () => {
  it("H1: commands and replies survive the trip between screen and host as JSON", () => {
    const commands: HostCommand[] = [
      { kind: "NEW_FRANCHISE", franchise: { seed: "s1", mode: "TRAINING", team, coachName: "Pat Doe", seats: ["COACH", "GM"] } },
      { kind: "LIST_TEAMS", seed: "s1" },
      { kind: "ADVANCE" },
      { kind: "VIEW", window: "STANDINGS" },
      { kind: "SET", choice: { kind: "DEPTH_CHART", position: "QB", order: ["p1" as PlayerId, "p2" as PlayerId] } },
      { kind: "CALL", answer: { game, play: 3, kind: "OFFENSE", choice: "c7" } },
    ];
    expect(JSON.parse(JSON.stringify(commands))).toEqual(commands);
    const teams: HostReply = { kind: "TEAMS", seed: "s1", teams: [{ team, name: "Baltimore Phantoms", city: "Baltimore", division: "North", conference: "Atlantic" }] };
    expect(JSON.parse(JSON.stringify(teams))).toEqual(teams);
    const err: HostReply = { kind: "ERROR", message: "Start or load a franchise first." };
    expect(JSON.parse(JSON.stringify(err))).toEqual(err);
  });

  it("H2: the hub names your team, record and duties, and no ratings", () => {
    const hub: HubView = {
      calendar: { season: 2026, phase: "REGULAR_SEASON", week: 1, day: 7 },
      you: { coachName: "Pat Doe", team: { team, name: "Baltimore Phantoms", city: "Baltimore" }, seats: ["COACH"], mode: "HEAD_COACH" },
      record: { wins: 1, losses: 0, ties: 0 },
      duties: [{ duty: "PLAY_CALLING", holder: "STAFF", locked: false }],
      seasonOver: false,
    };
    expect(JSON.parse(JSON.stringify(hub))).toEqual(hub);
    expect(JSON.stringify(hub)).not.toMatch(/attribute|rating/i);
  });

  it("H3: a prompt carries the coordinator's call as one of its options", () => {
    const prompt: CallPrompt = {
      game, play: 1, kind: "FOURTH_DOWN",
      situation: { period: 4, clockSeconds: 120, down: 4, distance: 2, yardsToGo: 38, yourScore: 17, theirScore: 20 },
      coordinatorCall: { id: "GO", label: "Go for it" },
      options: [{ id: "GO", label: "Go for it" }, { id: "PUNT", label: "Punt" }, { id: "FG", label: "Field goal" }],
    };
    expect(prompt.options.map((o) => o.id)).toContain(prompt.coordinatorCall.id);
  });

  it("H4: a save may carry the player's franchise and calls, and one without them is still a save", () => {
    const extra: Pick<SaveFile, "campaign" | "calls"> = {
      campaign: { mode: "TRAINING", team, coachName: "Pat Doe", seats: ["COACH", "GM"], duties: [{ duty: "ROSTER", holder: "YOU" }], unlocked: ["ROSTER"], flags: { harlanMood: 2 } },
      calls: [{ game, play: 1, kind: "OFFENSE", choice: "c7" }],
    };
    expect(JSON.parse(JSON.stringify(extra))).toEqual(extra);
    const none: Pick<SaveFile, "campaign" | "calls"> = {};
    expect(none.campaign).toBeUndefined();
  });

  it("H6: a window about one team may name any team, and the others name none", () => {
    const commands: HostCommand[] = [
      { kind: "VIEW", window: "SCHEDULE", team },
      { kind: "VIEW", window: "ROSTER", team },
      { kind: "VIEW", window: "DEPTH_CHART" },
    ];
    expect(JSON.parse(JSON.stringify(commands))).toEqual(commands);
    // @ts-expect-error the standings are everybody's
    const standings: HostCommand = { kind: "VIEW", window: "STANDINGS", team };
    expect(standings.kind).toBe("VIEW");
  });

  it("H7: a week holds every game as everybody sees it: a winner, a tie, or still to play", () => {
    const week: SeasonWeek = { kind: "REGULAR", week: 5 };
    const away = { team, name: "Baltimore Phantoms", city: "Baltimore" }, home = { team: "T02" as TeamId, name: "Cincinnati Riverboats", city: "Cincinnati" };
    const toPlay: LeagueGame = { game, kind: "REGULAR", at: { season: 2026, phase: "REGULAR_SEASON", week: 5, day: 7 }, away, home, neutral: false };
    const view: WeekView = {
      week, weeks: [{ kind: "REGULAR", week: 4 }, week],
      games: [toPlay, { ...toPlay, result: { away: 24, home: 17, winner: team } }, { ...toPlay, result: { away: 20, home: 20 } }],
      off: [home], out: [],
    };
    const reply: HostReply = { kind: "VIEW", view: { window: "WEEK", view } };
    expect(JSON.parse(JSON.stringify(reply))).toEqual(reply);
    expect(view.games.map((g) => g.result?.winner)).toEqual([undefined, team, undefined]);
    const asked: HostCommand[] = [{ kind: "VIEW", window: "WEEK" }, { kind: "VIEW", window: "WEEK", week }];
    expect(JSON.parse(JSON.stringify(asked))).toEqual(asked);
  });

  it("H8: the playoffs have no seeds until the field is set, and the hub says how you stand in them", () => {
    const before: PlayoffsView = { conferences: [{ name: "American", seeds: [] }, { name: "National", seeds: [] }], rounds: [] };
    const label = { team, name: "Baltimore Phantoms", city: "Baltimore" };
    const after: PlayoffsView = {
      conferences: [{ name: "American", seeds: [{ seed: 1, team: label, firstRoundOff: true, out: false }] }, { name: "National", seeds: [] }],
      rounds: [{ week: { kind: "WILD_CARD", week: 1 }, games: [] }],
      champion: label,
    };
    for (const view of [before, after]) expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    const places: HubView["playoffs"][] = [undefined, "IN", "FIRST_ROUND_OFF", "OUT"];
    expect(new Set(places).size).toBe(4);
  });

  const qb = "p1" as PlayerId, receiver = "p2" as PlayerId, safety = "p3" as PlayerId, kicker = "p4" as PlayerId;
  const kickoff: GamePlay = {
    kind: "KICKOFF", start: { period: 1, clockSeconds: 900, ball: "T02" as TeamId, yardsToGo: 65, score: { away: 0, home: 0 } },
    jobs: [], beats: [{ kind: "KICK", by: kicker }], end: { by: "TOUCHBACK", yardsToGo: 35, clockSeconds: 900, score: { away: 0, home: 0 } },
  };
  const touchdown: GamePlay = {
    kind: "PASS", play: 1, drive: 1,
    start: { period: 1, clockSeconds: 900, ball: team, yardsToGo: 65, down: 1, distance: 10, score: { away: 0, home: 0 } },
    calls: { offense: { call: "Mesh", formation: "Shotgun Trips Right" }, defense: { call: "Cover 1", front: "Over", personnel: "Nickel", tags: [] } },
    snap: { ballX: 0, offense: [{ player: qb, x: 0, y: -5, stance: "UP" }], defense: [{ player: safety, x: 3, y: 12, stance: "UP" }] },
    jobs: [
      { player: qb, kind: "QUARTERBACK" },
      { player: receiver, kind: "ROUTE", route: "Post", yards: 25, to: { horizontal: "C", vertical: "DEEP" } },
      { player: safety, kind: "MAN", man: receiver, technique: "OFF" },
    ],
    reads: [receiver],
    beats: [
      { at: 1, kind: "LOOK", receiver },
      { at: 2, kind: "WINDOW", receiver, window: "WIDE_OPEN" },
      { at: 2.5, kind: "THROW", to: receiver, touch: "TOUCH", aim: "ON_THE_MONEY" },
      { kind: "CATCH", by: receiver, yards: 25, contested: false },
      { kind: "MISSED_TACKLE", by: safety, yards: 30 },
    ],
    end: { by: "TOUCHDOWN", yards: 65, clockSeconds: 891, score: { away: 6, home: 0 }, points: { team, how: "TOUCHDOWN", points: 6 } },
  };

  it("H9: a played game is told play by play, kicks among them, in facts and no numbers from behind the game", () => {
    const label = { team, name: "Baltimore Phantoms", city: "Baltimore" };
    const view: GameView = {
      game: { game, kind: "REGULAR", at: { season: 2026, phase: "REGULAR_SEASON", week: 5, day: 7 }, away: label, home: { ...label, team: "T02" as TeamId }, neutral: false },
      yours: team,
      men: [{ player: qb, team, name: "Lou Barrett", position: "QB", number: 12, heightIn: 75, weightLb: 220, skinTone: 4 }],
      plays: [kickoff, touchdown],
      drives: [{ drive: 1, team, start: { period: 1, clockSeconds: 900, yardsToGo: 65, after: "OPENING_KICKOFF" }, result: "TOUCHDOWN", plays: 1, yards: 65, seconds: 9, points: 6 }],
      periods: [{ period: 1, away: 6, home: 0 }],
      lines: [],
    };
    const reply: HostReply = { kind: "VIEW", view: { window: "GAME", view } };
    expect(JSON.parse(JSON.stringify(reply))).toEqual(reply);
    const asked: HostCommand[] = [{ kind: "VIEW", window: "GAME" }, { kind: "VIEW", window: "GAME", game }];
    expect(JSON.parse(JSON.stringify(asked))).toEqual(asked);
    // @ts-expect-error how open a man is comes as one of five words, never as the engine's number
    const open: PlayBeat = { kind: "WINDOW", receiver, window: 72 };
    // @ts-expect-error a beat has no place for a roll
    const rolled: PlayBeat = { kind: "DROP", by: receiver, roll: 41 };
    expect([open.kind, rolled.kind]).toEqual(["WINDOW", "DROP"]);
  });

  it("H9: a prompt may bring the plays since the last one, and its calls under headings", () => {
    const prompt: CallPrompt = {
      game, play: 2, kind: "OFFENSE", situation: { period: 1, clockSeconds: 850, down: 1, distance: 10, yardsToGo: 65, yourScore: 7, theirScore: 0 },
      coordinatorCall: { id: "c3", label: "Mesh", group: "Pass" },
      options: [{ id: "c1", label: "Inside Zone", group: "Run" }, { id: "c3", label: "Mesh", group: "Pass" }],
      played: [kickoff, touchdown],
    };
    expect(JSON.parse(JSON.stringify(prompt))).toEqual(prompt);
    expect(new Set(prompt.options.map((o) => o.group))).toEqual(new Set(["Run", "Pass"]));
  });

  it("H14: a paper leads with your own game, and one from a week without one has no lead", () => {
    const at = { season: 2026, phase: "REGULAR_SEASON", week: 5, day: 7 } as const;
    const away = { team, name: "Baltimore Phantoms", city: "Baltimore" }, home = { team: "T02" as TeamId, name: "Cincinnati Riverboats", city: "Cincinnati" };
    const lead: NewsStory = {
      kind: "ROUT", headline: "Phantoms run away with it", deck: "Baltimore 31, Cincinnati 3.", importance: 4,
      games: [{ game, kind: "REGULAR", at, away, home, neutral: false, result: { away: 31, home: 3, winner: team } }], yours: true,
    };
    const other: NewsStory = { kind: "UPSET", headline: "Nobody saw this one coming", importance: 3, games: [], yours: false };
    const view: NewsView = {
      editions: [
        { label: "Week 5", at, lead, pages: [{ label: "Around the league", stories: [other] }] },
        { label: "Week 4", at: { ...at, week: 4 }, pages: [{ label: "Around the league", stories: [other] }] },
      ],
    };
    const reply: HostReply = { kind: "VIEW", view: { window: "NEWS", view } };
    expect(JSON.parse(JSON.stringify(reply))).toEqual(reply);
    expect(view.editions.map((e) => e.lead?.yours)).toEqual([true, undefined]);
    // @ts-expect-error you read your own city's papers
    const elsewhere: HostCommand = { kind: "VIEW", window: "NEWS", team };
    expect(elsewhere.kind).toBe("VIEW");
  });

  it("H15: what the fans and the writers think comes in words, about any team, never as a number", () => {
    const view: PublicView = {
      team: { team, name: "Baltimore Phantoms", city: "Baltimore" }, heard: true,
      opinions: [
        { audience: "FANS", about: { kind: "TEAM" }, mood: "FURIOUS", moved: "DOWN", causes: ["LOSING_STREAK_3"] },
        { audience: "MEDIA", about: { kind: "SEAT", seat: "HEAD_COACH", name: "Pat Doe", you: true }, mood: "SPLIT", moved: "STEADY", causes: [] },
        { audience: "FANS", about: { kind: "SEAT", seat: "GM", you: false }, mood: "UNHAPPY", moved: "STEADY", causes: [] },
        { audience: "FANS", about: { kind: "MAN", man: { player: qb, name: "Lou Barrett", number: 12, position: "QB" } }, mood: "PLEASED", moved: "UP", causes: [] },
      ],
    };
    const reply: HostReply = { kind: "VIEW", view: { window: "PUBLIC", view } };
    expect(JSON.parse(JSON.stringify(reply))).toEqual(reply);
    const asked: HostCommand[] = [{ kind: "VIEW", window: "PUBLIC" }, { kind: "VIEW", window: "PUBLIC", team }];
    expect(JSON.parse(JSON.stringify(asked))).toEqual(asked);
    // @ts-expect-error a feeling is a word, never the number franchise keeps for it
    const counted: PublicOpinion = { audience: "FANS", about: { kind: "TEAM" }, mood: -62, moved: "DOWN", causes: [] };
    expect(counted.about.kind).toBe("TEAM");
  });

  it("H16: how you look is yours to set and set again, and a franchise can begin without one", () => {
    const franchise: NewFranchise = { seed: "s1", mode: "HEAD_COACH", team, coachName: "Pat Doe", seats: ["COACH"] };
    const look = { face: "beard", outfit: "suit" };
    const commands: HostCommand[] = [
      { kind: "NEW_FRANCHISE", franchise },
      { kind: "NEW_FRANCHISE", franchise: { ...franchise, look } },
      { kind: "SET", choice: { kind: "LOOK", look } },
    ];
    expect(JSON.parse(JSON.stringify(commands))).toEqual(commands);
    const kept: NonNullable<SaveFile["campaign"]> = { mode: "HEAD_COACH", team, coachName: "Pat Doe", seats: ["COACH"], duties: [], unlocked: [], flags: {} };
    expect([kept.look, { ...kept, look }.look]).toEqual([undefined, look]);
  });

  it("H17: a coordinator says how good a man is as a range, never as one number", () => {
    const words: CoachWord[] = [{ place: 1, range: { low: 68, high: 78 } }, { place: 2, gap: "EVEN" }];
    expect(JSON.parse(JSON.stringify(words))).toEqual(words);
    // @ts-expect-error a rating itself has no place here
    const exact: CoachWord = { place: 1, range: 73 };
    expect(exact.place).toBe(1);
  });
});
