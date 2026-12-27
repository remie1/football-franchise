/**
 * The contract book read by player or by team (`cap/book.ts`): an index is a saving and nothing more, so every
 * lookup must give the places a full scan gives, whatever has been done to the book in the ways a book is changed.
 */
import { createRng, playerId, teamId, type CalendarStamp, type PlayerContract } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { dealsOf, dealsOfTeam, rewriteBook } from "../src/cap/book.js";
import { liveContract } from "../src/draft/money.js";

const day = (season: number, phase: CalendarStamp["phase"] = "OFF_RESET_FA"): CalendarStamp => ({ season, phase, week: 1, day: 1 });
const deal = (player: number, team: number, from: number, years = 2): PlayerContract => ({
  player: playerId(`p${player}`), team: teamId(`t${team}`), signedAt: day(from - 1), kind: "VETERAN",
  years: Array.from({ length: years }, (_, i) => ({
    season: from + i, baseSalary: 1_000_000 + player, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 1_000_000 + player,
  })),
});

const scanned = (book: readonly PlayerContract[], is: (c: PlayerContract) => boolean) => book.flatMap((c, i) => (is(c) ? [i] : []));
/** Every man's and every team's places, and each man's live deal, against full scans of the book. */
function sameAsAScan(book: readonly PlayerContract[], men: number, teams: number, season: number): void {
  for (let p = 0; p < men; p++) {
    const id = playerId(`p${p}`);
    const his = scanned(book, (c) => c.player === id);
    expect(dealsOf(book, id)).toEqual(his);
    const open = his.filter((i) => book[i]!.ended === undefined);
    const now = open.find((i) => book[i]!.years.some((y) => y.season === season)) ?? open[0];
    expect(liveContract(book, id, day(season, "REGULAR_SEASON"))).toBe(now === undefined ? undefined : book[now]);
  }
  for (let t = 0; t < teams; t++) expect(dealsOfTeam(book, teamId(`t${t}`))).toEqual(scanned(book, (c) => c.team === teamId(`t${t}`)));
}

describe("the contract book's index", () => {
  it("gives what a full scan gives, as deals are signed, replaced in place and the book is written afresh", () => {
    const rng = createRng("cap-book", "test");
    const MEN = 25;
    const TEAMS = 4;
    const book: PlayerContract[] = [];
    for (let step = 0; step < 400; step++) {
      const roll = rng.next();
      if (roll < 0.7 || book.length === 0) {
        book.push(deal(rng.int(0, MEN - 1), rng.int(0, TEAMS - 1), 2026 + rng.int(0, 5), rng.int(1, 4)));
      } else if (roll < 0.97) {
        // A deal over: the same man's with the same team, in its place.
        const i = rng.int(0, book.length - 1);
        book[i] = { ...book[i]!, ended: { at: day(2027), reason: "RELEASED" } };
      } else {
        // The book written afresh in place: some deals dropped, the rest in another order.
        rewriteBook(book, book.filter((_, i) => i % 3 !== step % 3).reverse());
      }
      if (step % 7 === 0) sameAsAScan(book, MEN, TEAMS, 2026 + (step % 6));
    }
  });

  it("indexes a book afresh when it was emptied and has fewer deals than before", () => {
    const book = [deal(1, 1, 2026), deal(2, 1, 2026), deal(1, 2, 2028)];
    sameAsAScan(book, 3, 3, 2026);
    book.length = 0;
    book.push(deal(2, 2, 2026));
    sameAsAScan(book, 3, 3, 2026);
  });

  it("keeps each book's places apart, a copy's from the book's it was made from", () => {
    const book = [deal(1, 1, 2026), deal(2, 1, 2026)];
    sameAsAScan(book, 3, 3, 2026);
    const copy = [...book].reverse();
    sameAsAScan(copy, 3, 3, 2026);
    copy.push(deal(1, 0, 2027));
    sameAsAScan(copy, 3, 3, 2027);
    sameAsAScan(book, 3, 3, 2027);
  });
});
