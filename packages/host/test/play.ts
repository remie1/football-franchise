/** What the host's tests share: a franchise, and a way to play it and to look at its windows. */
import type { GameId, HostCommand, HostReply, HostView111, NewFranchise, SaveFile, SeasonWeek, TeamId } from "@ff/contracts";   // TRIAL (pending111.d.ts)
import { buildLeague } from "@ff/franchise";
import { expect } from "vitest";
import { createHost, type Host } from "../src/index.js";

export const SEED = "host-s1";
export const team = buildLeague(SEED).teams[2]!.id;
export const franchise: NewFranchise = { seed: SEED, mode: "HEAD_COACH", team, coachName: "Pat Doe", seats: ["COACH", "GM"] };

export function ok(r: HostReply): Extract<HostReply, { kind: "OK" }> {
  if (r.kind !== "OK") throw new Error(`expected OK, got ${JSON.stringify(r)}`);
  return r;
}

export function play(weeks: number, h = createHost(), more: Partial<NewFranchise> = {}): Host {
  ok(h.handle({ kind: "NEW_FRANCHISE", franchise: { ...franchise, ...more } }));
  for (let i = 0; i < weeks; i++) ok(h.handle({ kind: "ADVANCE" }));
  return h;
}

export function textOf(h: Host): string {
  const r = h.handle({ kind: "SAVE" });
  if (r.kind !== "SAVED") throw new Error(JSON.stringify(r));
  return r.saveText;
}
export const saveOf = (h: Host): SaveFile => JSON.parse(textOf(h)) as SaveFile;

export function loadedWith(save: SaveFile | string): Host {
  const h = createHost();
  ok(h.handle({ kind: "LOAD", saveText: typeof save === "string" ? save : JSON.stringify(save) }));
  return h;
}

type Views = { [V in HostView111 as V["window"]]: V["view"] };
/** What a window shows. */
export function look<W extends keyof Views>(h: Host, window: W, asked: { team?: TeamId; week?: SeasonWeek; game?: GameId } = {}): Views[W] {
  const r = h.handle({ kind: "VIEW", window, ...asked } as HostCommand);
  if (r.kind !== "VIEW" || r.view.window !== window) throw new Error(JSON.stringify(r));
  return r.view.view as Views[W];
}

/** What these commands answer holds no player rating (ADR-098 §4). */
export function expectNoRatings(h: Host, asked: readonly HostCommand[]): void {
  for (const command of asked) {
    const r = h.handle(command);
    expect(r.kind).toBe("VIEW");
    expect(JSON.stringify(r)).not.toMatch(/"attributes"|"rating|"true[A-Z]/);
  }
}
