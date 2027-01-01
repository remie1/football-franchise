/**
 * ADR-098 step S2: the screens' own pieces. The client pairs replies with their commands; the words
 * say what the host's views say and add nothing; settings read back safely; the team list groups.
 */
import { describe, expect, it } from "vitest";
import type { HostCommand, HostReply, ScheduleRow, TeamId } from "@ff/contracts";
import { createHostClient, type MessagePort } from "../src/shell/hostClient.js";
import { DEFAULT_SETTINGS, parseSettings } from "../src/shell/settings.js";
import { groupTeams } from "../src/shell/teams.js";
import { dutyName, opponentWord, recordWord, resultWord, versusWord, whenWord } from "../src/shell/words.js";

/** A stand-in worker that answers commands in the order it is told to. */
function fakeWorker() {
  const inbox: { id: number; command: HostCommand }[] = [];
  const port: MessagePort = { postMessage: (m) => inbox.push(m), onmessage: null };
  const answer = (i: number, reply: HostReply) => port.onmessage!({ data: { id: inbox[i]!.id, reply } });
  return { port, inbox, answer };
}

describe("the host client", () => {
  it("pairs each reply with its own command, even answered out of order", async () => {
    const w = fakeWorker();
    const client = createHostClient(w.port);
    const a = client.send({ kind: "VIEW", window: "SCHEDULE" });
    const b = client.send({ kind: "SAVE" });
    expect(client.pending()).toBe(2);
    w.answer(1, { kind: "SAVED", saveText: "{}" });
    w.answer(0, { kind: "ERROR", message: "first" });
    expect(await b).toEqual({ kind: "SAVED", saveText: "{}" });
    expect(await a).toEqual({ kind: "ERROR", message: "first" });
    expect(client.pending()).toBe(0);
  });
});

describe("words", () => {
  const row: ScheduleRow = {
    game: "g" as never, kind: "REGULAR", at: { season: 2027, phase: "REGULAR_SEASON", week: 3, day: 7 },
    opponent: { team: "T04" as TeamId, name: "Lakeshore Thunder", city: "Lakeshore" }, home: false,
  };
  it("says the week, the record and a result as the host sent them", () => {
    expect(whenWord(row.at)).toBe("2027, Week 3");
    expect(whenWord({ season: 2027, phase: "PRESEASON", week: 1, day: 1 })).toBe("2027, Preseason");
    expect(whenWord({ season: 2027, phase: "PLAYOFFS", week: 2, day: 7 })).toBe("2027, Playoffs, week 2");
    expect(recordWord({ wins: 7, losses: 10, ties: 0 })).toBe("7-10");
    expect(recordWord({ wins: 9, losses: 7, ties: 1 })).toBe("9-7-1");
    expect(opponentWord(row)).toBe("at Lakeshore Thunder");
    expect(resultWord(row)).toBe("");
    expect(resultWord({ ...row, result: { for: 24, against: 17, outcome: "WIN" } })).toBe("W 24-17");
    expect(dutyName("PLAY_CALLING")).toBe("Play-calling");
  });
  it("calls the championship \"vs\" for both teams: it is on neutral ground", () => {
    for (const home of [true, false]) {
      const final: ScheduleRow = { ...row, kind: "CHAMPIONSHIP", home };
      expect(versusWord(final)).toBe("vs");
      expect(opponentWord(final)).toBe("vs Lakeshore Thunder");
    }
    expect(versusWord({ ...row, kind: "WILD_CARD" })).toBe("at");
  });
});

describe("settings", () => {
  it("fall back to the defaults for anything missing or broken, keeping what is valid", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(JSON.stringify({ textSize: "HUGE", theme: "DARK", autosave: "yes", tips: false }))).toEqual({ ...DEFAULT_SETTINGS, theme: "DARK", tips: false });
  });

  it("shows full pictures unless another valid choice is stored", () => {
    expect(DEFAULT_SETTINGS.pictures).toBe("FULL");
    for (const pictures of ["FULL", "LIGHT", "STILL", "OFF"] as const) expect(parseSettings(JSON.stringify({ pictures })).pictures).toBe(pictures);
    expect(parseSettings(JSON.stringify({ pictures: "HUGE" })).pictures).toBe("FULL");
    expect(parseSettings(JSON.stringify({ pictures: false })).pictures).toBe("FULL");
  });
  it("shows big plays again unless that was switched off", () => {
    expect(DEFAULT_SETTINGS.replays).toBe(true);
    expect(parseSettings(JSON.stringify({ replays: false })).replays).toBe(false);
    for (const replays of ["no", 0, null]) expect(parseSettings(JSON.stringify({ replays })).replays).toBe(true);
  });
  it("reads settings stored before there were pictures", () => {
    const old = { textSize: "LARGE", theme: "LIGHT", reducedMotion: true, autosave: false, tips: false, debugView: true };
    expect(parseSettings(JSON.stringify(old))).toEqual({ ...old, pictures: "FULL", replays: true });
  });
});

describe("the team picker's groups", () => {
  it("keeps the host's order, conference then division", () => {
    const t = (team: string, conference: string, division: string) => ({ team: team as TeamId, name: team, city: team, conference, division });
    const g = groupTeams([t("A", "Atlantic", "North"), t("B", "Atlantic", "North"), t("C", "Pacific", "North"), t("D", "Atlantic", "South")]);
    expect(g.map((c) => c.conference)).toEqual(["Atlantic", "Pacific"]);
    expect(g[0]!.divisions.map((d) => [d.division, d.teams.map((x) => x.team)])).toEqual([["North", ["A", "B"]], ["South", ["D"]]]);
  });
});
