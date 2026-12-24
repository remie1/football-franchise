# ADR-103: The GM's cap advice to the coach

- **Date:** 2026-12-19
- **Proposed by:** Orchestrator, for `franchise` (the GM's read, built here) and later `contracts`
  (petitions C1-C4, not made here), `host` and `apps/game` (the screens). Thread "Salary cap and
  contracts".
- **Status:** approved in design. The owner answered the proposal doc
  (https://claude.ai/artifact/GLktNuSkcnE6nCEfuuutyY) on 2026-12-19 00:17Z, typed "1. A 2. A 3. A 4. B"
  (§7). Step 2 built: the GM's read in `franchise`, which nothing calls yet. Contracts petitions C1-C4
  each wait for the owner's typed yes, at their build.
- **Origin:** the owner's ask of 2026-12-18 23:40Z, in the cap thread, once real teams' cap habits A and
  B were on for the computer teams (ADR-085, "Real teams' cap habits"): "These cap habits that you talked
  about need to be built out for our player coaches as well. They need to be warnings from the GM. Cap
  balancing is tricky and its easy for a layman football fan to dig themselves into a hole with the cap
  and that creates a poor game experience. Find ways where we can create these cap-balancing guardrails
  in organic ways to help the player coach stay on track. That said, they should never be blocked from
  doing anything unless it's actually an illegal move that wouldn't be allowed in the real NFL. Just
  that, if they want to sign someone to some huge deal and ruin their future cap space, let's make sure
  that it's clear that they know what they're getting into before they confirm the decision."

> Phase note: like ADR-094 and ADR-098, this is franchise and game work started before Charter §6
> reaches it, on the owner's direction. Nothing here touches the engine, playbook, play-caller or
> calibration code. The read changes no computer team's decision and no command's output (§6).

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The owner's ask and answers, quoted | the cap thread, 2026-12-18 23:40Z and 2026-12-19 00:17Z | REPORTED (the owner's words, copied) |
| The game host has no money move today: its commands are NEW_FRANCHISE, LOAD, SAVE, ADVANCE, VIEW, SET and CALL, and the coach's contracts duty is held by the coach, the staff, or the staff asking | `contracts/src/host.ts` `HostCommand`, `Duty` | COMPUTED (read) |
| The GM "advises when the user holds the GM's decisions, makes them when not" | `contracts/src/players.ts` `StaffRole` (ADR-081 G1) | COMPUTED (read) |
| The first season's story plans "cap/contract briefings from the GM" from week 14 | `docs/design/tutorial-season.md` | COMPUTED (read) |
| The end-of-season meeting has a GM point on the money cliff ahead | `contracts/src/meeting.ts` `MONEY_CLIFF`, `franchise/src/meeting/gm.ts` | COMPUTED (read) |
| Habits A and B: a team plans by its room for a full roster; a cut that costs more than it saves is left alone; both on for the computer teams | ADR-085, "Real teams' cap habits" (PR #145); `cap/leagueYear.ts` `getUnderCap`, `draft/cutdown.ts` `cutSaving`, `cutAddsNextSeason` | COMPUTED (read) |
| OverTheCap's effective cap space is the room left once 51 men and the draft picks are signed | OverTheCap's glossary, as read for habit A on 2026-12-18 | REPORTED (not re-read here) |
| The top 51 count from the new league year to the first game, every deal from then on; a post-June-1 designation counts in full until June 2 | `cap/money.ts` `isTop51Window`, `teamCapTotal` | COMPUTED (read); the real rule REPORTED (CBA) |
| Two post-June-1 designations a team a league year | `cap/rules.ts` `POST_JUNE_1_DESIGNATIONS`; the league year counts them with `designatedIn` | COMPUTED (read); the real rule REPORTED (CBA) |
| The minimum salary by credited seasons, its yearly step to 2030 and its growth with the cap after | `cap/rules.ts` `MINIMUM_2026`, `MINIMUM_STEP`; `cap/signings.ts` `minimumSalary` | COMPUTED (read) |
| A practice squad deal is paid by its own weekly scale, not the minimum salary table | the CBA's practice squad article; our deals carry kind `PRACTICE_SQUAD` | REPORTED (the scale not re-read) |
| A restructure turns base salary into bonus spread over at most five seasons, void years included, this season keeping the remainder; the computer teams restructure their biggest bases first, $1M at least | `cap/money.ts` `restructure`, `prorate`; `cap/leagueYear.ts` `restructureFor` | COMPUTED (read) |
| A cut's and a trade's dead money (before and after June 1, in season), and a release ending every deal the man holds with the team | `cap/money.ts` `releasePlayer`, `releaseRest`; `trades/money.ts` `tradePlayer`. The read calls them; it copies none of their rules | COMPUTED (read) |
| Real teams keep $5-10M free for in-season moves | `cap/leaning.ts` `CapPlan.cushion` | REPORTED (as that file marks it) |
| A draft class's room is its picks' first-year numbers at each round's average slot | `cap/leagueYear.ts` `rookieReserve` | COMPUTED (read) |
| Three seasons ahead | the proposal doc the owner answered | CHOSEN, provenance NONE (the owner saw it and kept it) |
| Five routine restructures; $1M least for a warning and a cut's net cost; 1.2 and 1.5 times worth for a deal priced above it | §3 | CHOSEN, provenance NONE |
| The warning and refusal names, the three levels | §2 | CHOSEN, provenance NONE |
| `cap.gmRead.test.ts`: 29 tests pass; the franchise type check is clean | run 2026-12-19 on this branch | COMPUTED |
| Nothing but the package index imports the read | grep of `packages/*/src` for `gmRead` | COMPUTED |

## Conjoined mechanisms

Ruling 1a joins three triggers for the second confirm (a season over the cap or unable to fill its
roster after the routine fixes, and a cut that costs more than it saves). They are not separately priced
because nothing rides on them as a rate: they set how firmly the screen asks, and the read has no caller
yet. Each has its own test.

## Implied scope

- The other illegal moves the proposal doc lists (more men than the roster limits, a rookie deal off his
  slot's scale, a move outside its window such as a trade after the deadline): refused by the host's move
  checks when the host runs the league year, not by this read. `unruled` until then.
- A coach who holds only the coach's seat: the GM makes the money moves by the computer teams' habits and
  asks before the big ones, as he asks before trades (ADR-095 step 6, answer 4b). Which money moves count
  as big: `unruled`.
- The computer teams: their habits stay in their own code paths (ADR-085); the read is not wired into
  them. `unruled` (no ask).
- The GM's first-draft offer that already fits the books (proposal doc, "Offers that start sensible"):
  a later step of the negotiation, `unruled`.
- Habit C (restructure first can spread the pay of a man better cut), which the owner left out on
  2026-12-18: not in the read.
- The press writing about cap trouble once it bites (3a): narrative's, through C4. `unruled`.

## Subject condition

A subject appears when the host offers the coach a money move (sign, re-sign or extend, restructure, cut,
trade) and shows this read before the confirm. Until then the read is tested code with no caller.

## Inertness proof

The read changes nothing today. ALGEBRAIC: nothing imports `gmRead` but the package index, and it builds
its answer from copies (`cap.gmRead.test.ts`, "the read is pure"). EMPIRICAL: the franchise suite passes
with no test changed but the new file (§8).

## 1. What the coach sees

The team's GM speaks up before the coach confirms any money move. He sets this season and the next three
side by side, before and after, and says plainly when the move digs a hole. The money numbers are exact,
as a real front office knows its books to the dollar (2a); his opinion of a man's future comes through
his own eye and can be wrong. The game refuses only what the real rules forbid, and the GM says what is
wrong. A move that digs a hole the routine fixes can't fill asks for a second confirm, "Do it anyway" or
"Back" (1a). After an override he remembers and raises it at later briefings and at the end-of-season
meeting, and the press can write about it once it bites, with no change in his opinion of the coach (3a).
The advice is always on (4b).

## 2. The GM's read (built: `franchise/src/cap/gmRead.ts`)

`gmRead(input, move)` plays the move on copies of the team's books and returns the books before and after,
the refusal if any, and the warnings with their levels. It is pure and the same for every GM.

**Moves.** `SIGN` (a new deal, a re-signing or an extension, each a deal beside any he holds, as the
computer teams' extensions are), `RESTRUCTURE` (base salary of this league year turned into bonus,
`addVoidYears` to spread it thinner), `CUT` (with the post-June-1 designation when asked), `TRADE` (men
away to a partner, the partner's deals coming in, each as `tradePlayer` leaves it).

**The books, a season.** The cap (with this league year's carryover on this season); the deals' cap
numbers counted (the top 51 in the offseason count and in every season ahead, every deal in the season);
dead money; men under contract (void years left out); the fill, each place short of a full roster at a
rookie's minimum (51 in the top-51 count, the roster limit on the 53 in the season: habit A); the draft
class's room, from the caller (`rookieReserve`); the room; the effective room (room less fill and draft
class: OverTheCap's effective cap space); and what the five biggest routine restructures could free.

**Refusals, each a real rule.** Over this season's cap, unless the move leaves a team already over no
worse (`OVER_CAP`, with how far over); a third post-June-1 designation in a league year (`DESIGNATIONS`);
base salary under the man's minimum for the seasons he has, on any real year of a new deal (practice squad
deals aside) or left by a restructure (`BELOW_MINIMUM`, with the most the restructure could move or the
first season under).

**Warnings.**

| Kind | When | Level |
|---|---|---|
| `ROOM_NOW`, `FUTURE_CAP` | The move takes more than $1M from a season's effective room and leaves it below zero, this season or one of the next three | Second confirm when even the routine fixes would leave the season over the cap or unable to fill its roster at minimum pay; otherwise a caution (the fixes cover it, or only the draft class is short) |
| `CUT_COSTS_MORE` | A cut whose dead money in later seasons is more than $1M above what it saves this season after its place is filled, or which costs room now (habit B) | Second confirm |
| `CUSHION` | This season's effective room ends under the cushion kept for in-season moves | Note |
| `PAY_PUSHED_LATER` | A restructure (what it adds to the seasons after this one, the last season it reaches), or a new deal's void years | Note |
| `OVERPAID` | Opinion: the deal pays more a year than 1.2 times the GM's worth for the man (a caution past 1.5) | Note or caution |
| `PAST_PRIME` | Opinion: guaranteed salary above the GM's worth for the man in the seasons it is owed, more than $1M | Caution |

**Routine fixes.** The routine restructures are exact: the five biggest base salaries of the season with
two real seasons or more left, the base above his minimum spread as `restructure` spreads it, $1M at least
(as the computer teams'). The cheap cuts the proposal doc names beside them ("such as a restructure or a
cheap cut") are the GM's opinion of men he would not miss, so the caller passes their room
(`cheapCuts`); without it the read counts restructures alone.

**Opinions (2a).** The caller passes the GM's worth for the man signed, now and by season ahead, read
through the GM's own eye (his scouting and his market read, as in the meeting). An opinion is never more
than a caution.

## 3. The sizes (CHOSEN, provenance NONE unless said)

| Size | Value | Why |
|---|---|---|
| Seasons ahead | 3 | The proposal doc the owner answered |
| Routine restructures | 5 | About a team's biggest deals; a real team restructures a handful a year |
| Least for a warning, and a cut's net cost | $1M | A minimum deal says nothing |
| Least restructure counted | $1M | As the computer teams' (`restructureFor`) |
| Cushion when the caller gives none | $5M | The low end of the reported $5-10M (`capPlan`'s win-now end) |
| Priced above worth | 1.2 (note), 1.5 (caution) | Judgment |

## 4. What waits: contracts petitions, each on the owner's typed yes at its build

- **C1, the read's view:** a host view type carrying the books (five seasons, as the proposal doc's books
  view), the warnings and the refusal, so the screens show them without game logic.
- **C2, money-move commands with a confirm step:** host commands for the coach's money moves, answered
  with the read; a move with a second confirm goes through only with the coach's "Do it anyway".
- **C3, the GM's cap briefing:** an event carrying the GM's outlook from the books at each money moment
  (the season's end, before re-signing day and the tag window, before free agency, before the draft,
  before cut-down day, before the trade deadline).
- **C4, the override remembered (3a):** an event when the coach confirms a move past a second confirm
  (the move, the warnings, the season it bites), read by later briefings, the end-of-season meeting's
  money point and the press. It moves no relationship.

## 5. Build order

1. This note.
2. The GM's read with its tests (done: §2, §8).
3. The briefings: the GM's outlook at each money moment, from the read's books (needs C3).
4. Contracts edits C1-C4, each on the owner's typed yes.
5. The screens (the books, the confirm step, the briefings) once the host runs the league year, alongside
   the Trades window (ADR-095 step 6b/6c).

## 6. What it changes today

Nothing in any game, deal or command: the read is exported from `@ff/franchise` and called only by its
tests. Step 3's briefings run only when `runSeason` names the coach's team (`briefings`), which no walk,
check or command does yet; the game's host turns them on with the league year (§5 step 5).

## 7. Decisions

The owner ruled on 2026-12-19 (typed "1. A 2. A 3. A 4. B"), on the proposal doc's four questions:

1. **a. The second confirm comes only on the big ones:** a future season that would stay over the cap
   after routine fixes, a cut that costs more than it saves, or a roster the team couldn't fill. Every
   other warning is a note or a caution on the confirm screen.
2. **a. The money numbers are always exact.** Only the GM's opinion of a player's future, such as whether
   he'll be worth his pay later or what the market pays, depends on his eye and can be wrong.
3. **a. After an override, the story follows the choice.** The GM remembers and raises it at later
   briefings and the end-of-season meeting, and the press writes about it if it bites. His opinion of the
   coach doesn't drop.
4. **b. The advice is always on.** There is no setting to quiet it.

## 8. Build record

- Step 2 (2026-12-19): `franchise/src/cap/gmRead.ts` (`gmRead`, `GM_READ`, the move, read, books and
  warning types, exported from `@ff/franchise`), `franchise/test/cap.gmRead.test.ts` (29 tests: the books;
  each refusal; each level of the room warnings, the cheap cuts among the routine fixes, the draft class
  alone; habit B's cuts in camp, in March and designated; pay pushed later; the opinions; a trade's money
  before and after June 1; purity). No contracts edit. The franchise suite with it: 97 files, 1,454 tests
  pass (96 files and 1,425 tests before it, none changed).
- Step 3 (2026-12-19): contracts edit C3 on the owner's typed yes (2026-12-19 16:06Z, "Yes, make contracts
  edit C3"): `contracts/src/capAdvice.ts` as §9 shows it, the event `GM_CAP_BRIEFING`, its line in
  `docs/design/contracts.md` §6.2 and `contracts/test/capAdvice.test.ts` (3 tests). Franchise:
  `cap/gmRead.ts`'s `gmOutlook` and the February fix (§9); `cap/briefings.ts` (`capMomentDays`,
  `capMomentOn`, `weekBefore`, `briefingInput`, `capBriefingSteps`), wired through `runSeason`'s
  `briefings` before the players' personality and the mood steps; `test/cap.gmOutlook.test.ts` (16 tests:
  the five seasons; each warning at each level; the least size; the cushion; the restructures; February's
  top 51; the days, in calendar order and moving with the rules; the input) and
  `test/cap.briefings.test.ts` (4 tests: the step's payload is the outlook of the day's books; silent on
  other days and with no GM; a season run gives the six briefings on their days, and nothing else in the
  run changes). The suites with it: contracts 28 files, 157 tests; franchise 103 files, 1,548 tests; host
  16 and narrative 134 tests pass.
  Sizing walk (a scratch run, not committed): the default cap check, one seed, three seasons, every team
  read as the coach's at the start of each moment's day. Second confirms came on 0 to 6 of the 32 teams a
  briefing; next season short (a caution) on 14 to 21 teams in the season; over next year's cap at the
  season's end on 12, 9 and 3 teams; the cushion note at the trade deadline on 18 to 22 teams.
  Known, left for later with the owner's go-ahead: the fill and the draft class both count the places the
  rookies fill, as the computer teams' habit A does, and late-round rookies count in full though few make
  the top 51 (OverTheCap nets the rookie pool); the GM's read and habit A should change together,
  measured. In-season emergency signings still ignore the cap (`players/steps.ts`), so a few teams end a
  season up to about $1M over.

## 9. Step 3: the briefings (C3)

Added 2026-12-19, when the owner typed "continue" on step 3. The GM brings the books to the coach before
each money window, as a real cap meeting does (the proposal doc: "Like a real cap meeting, the GM brings
the outlook before the coach acts").

**The days (CHOSEN, provenance NONE).** Each briefing comes a week before the window it is about, on the
same day of the week, so the coach has the week to act. Each day is read from its window's own day, so it
moves with it (`franchise/src/cap/briefings.ts`, `capMomentDays`):

| Moment | Day (today's calendar) | The window it comes before |
|---|---|---|
| `CUTDOWN` | PRESEASON week 2 day 2 | cut-down day (`rules.cutdown`) |
| `TRADE_DEADLINE` | REGULAR_SEASON week 9 day 2 | the trade deadline (`rules.tradeDeadline`) |
| `SEASON_END` | OFF_EVAL week 1 day 1 | the offseason opens (the draft order's day), a week before re-signing opens |
| `RESIGNING` | OFF_EVAL week 2 day 1 | the tag deadline and re-signing's last round; the day the new cap is set |
| `FREE_AGENCY` | OFF_EVAL week 4 day 1 | the new league year |
| `DRAFT` | OFF_DRAFT week 2 day 4 | the draft |

**What the GM reads (`gmOutlook`).** The read with no move: the books for this league year and the four
after it (five seasons, the books view's span), counted as a move's read counts them, and his warnings on
them at the read's own levels. A season short of the room for a full roster and its draft class by more
than `GM_READ.least` is a caution when the routine fixes cover it, and a second-confirm warning (`CONFIRM`)
when they would still leave it over the cap or unable to fill its roster (1a); a first season over the cap
as it stands is `OVER_CAP` in place of `ROOM_NOW`, at the same levels; a first season under the team's
cushion is a note. With them come the routine restructures of the first season, biggest base first, each
with what it frees (exact, 2a). The input (`briefingInput`): the league's deals and dead money; in
February the room the team has now carries over into the coming league year, as the computer teams count
on it then; after the new league year, the carryover it set; the 53 in the season; each draft class still
to come at its picks' estimated first-year cap numbers (`rookieReserve`, the computer teams' yardstick);
the team's own cushion (`teamCapPlan`).

**A fix found on the way.** In February (OFF_EVAL), whose moves count in the coming league year, the read
counted that year with every deal and a 53-man fill. It now counts the top 51, as the computer teams count
it then (`roomFor`). Nothing called the read, so nothing moved.

**C3 as petitioned (the owner's typed yes asked 2026-12-19).** A new contracts file `capAdvice.ts`:

```ts
/** C3: the money moments the GM briefs the coach at. */
export type CapMoment = "SEASON_END" | "RESIGNING" | "FREE_AGENCY" | "DRAFT" | "CUTDOWN" | "TRADE_DEADLINE";

/** C3: one league year of a team's books, dollars, as the GM counts them. */
export interface CapSeasonBooks {
  season: number;
  /** The league's cap, with the room carried over into it. */
  cap: number;
  /** Deals' cap numbers counted: the top 51 until the first game and every season ahead, every deal from it. */
  pay: number;
  dead: number;
  /** Men under contract that season. */
  men: number;
  /** Each place short of a full roster (51; the roster limit in the season) at a rookie's minimum. */
  fill: number;
  /** Room kept for a draft class still to come. */
  draftClass: number;
  /** `cap - pay - dead`. */
  room: number;
  /** `room - fill - draftClass`: the room after a full roster and the draft class. */
  effective: number;
  /** What the routine restructures could free that season. */
  fixable: number;
}

/** C3: how firm a warning is: information; a problem routine moves fix; one a move would need the coach's second confirm for. */
export type CapWarningLevel = "NOTE" | "CAUTION" | "CONFIRM";

/** C3: one warning. `kind` is franchise's own short name ("OVER_CAP", "FUTURE_CAP", "CUSHION"...), so a new kind needs no contracts edit. */
export interface CapWarning {
  kind: string;
  level: CapWarningLevel;
  season?: number;
  /** Its size, dollars. */
  amount: number;
  /** What it is weighed against, dollars (the routine fixes, the cushion). */
  against?: number;
}

/** C3: the GM's cap briefing to the coach. */
export interface CapBriefing {
  team: TeamId;
  /** The GM speaking. */
  gm: StaffId;
  moment: CapMoment;
  at: CalendarStamp;
  /** Five league years, the first the one the coach's moves count in now. */
  books: CapSeasonBooks[];
  /** Second confirms first, then cautions, then notes; by season within each. */
  warnings: CapWarning[];
  /** The routine restructures of the books' first season, biggest base first: what each frees (they sum to its `fixable`). */
  restructures: { player: PlayerId; frees: number }[];
}
```

and the event `{ type: "GM_CAP_BRIEFING"; payload: CapBriefing }`. Franchise sends it from a day step that
runs only for the coach's team (a new `runSeason` input naming it), before the players' personality step and
the mood step, on each moment's day; a team with no GM gets none. No walk names a coach's team, so every
check and every computer team plays as before. The game's screens show it once the host runs the league
year (§5 step 5).
