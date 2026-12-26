import { describe, expect, it } from "vitest";
import type {
  CallPrompt, GameId, GamePlay, GameView, HostCommand, HostReply, HubView, LeagueGame, PlayBeat, PlayerId, PlayoffsView, SaveFile, SeasonWeek, TeamId, WeekView,
} from "../src/index.js";

// ADR-098 H1-H4, ADR-107 H6-H8, ADR-108 H9: the game host's messages and the save's player.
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
});
