import { describe, expect, it } from "vitest";
import type { CallPrompt, GameId, HostCommand, HostReply, HubView, LeagueGame, PlayerId, PlayoffsView, SaveFile, SeasonWeek, TeamId, WeekView } from "../src/index.js";

// ADR-098 H1-H4, ADR-107 H6-H8: the game host's messages and the save's player.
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
});
