# ADR-086: the player draft, compensatory picks, and the year turning over

- **Date:** 2026-10-23
- **Proposed by:** Orchestrator, for `franchise` (order, picks, boards, rosters, the turnover) and
  `attributes` (the draft class) (thread "Player draft"; plan `/mnt/project-files/design/draft-plan.md`)
- **Status:** design ruled by the owner (Q1-Q9, N1-N3, 2026-10-23). Contracts edits C1-C6 and rule change R1 APPROVED by the owner's typed yes (2026-10-23 20:59Z) and made (R1 = Charter Amendment 14). Build in progress.
  Contracts edits C1-C7 and rule change R1 proposed, **not approved**. Nothing built.

> Phase note: Charter §6 places franchise at Phase 4. As with the season shell (ADR-078), the owner
> chose on 2026-10-23 to start the draft early, alongside the salary cap (ADR-085) and aging
> (ADR-087), on the condition that nothing here touches engine, playbook, play-caller or calibration
> measurement code, or moves any sim number.

## Provenance of factual claims — REQUIRED

| Claim | Source | Kind |
|---|---|---|
| The calendar has an `OFF_DRAFT` phase (4 weeks) and no roster cut-down deadline; `seasonDeadlines` holds only the trade deadline | `packages/contracts/src/calendar.ts`; `packages/franchise/src/calendar/clock.ts` `PHASE_WEEKS`, `seasonDeadlines` | COMPUTED (read) |
| `DRAFT_PICK_MADE {team, player, round, pick}`, `PLAYER_RELEASED`, `CONTRACT_SIGNED` exist; no event for compensatory awards or waiver claims | `packages/contracts/src/events.ts:536-546` | COMPUTED (read) |
| `PlayerBio.draft` is `{year, round, pick} \| "UDFA"`; `LeagueRules` has `rosterLimit 53`, `practiceSquadLimit 16`, nothing on the draft or the 90-man offseason limit | `packages/contracts/src/players.ts:75`, `save.ts:49-73` | COMPUTED (read) |
| The season command rebuilds every squad from the world seed each season; no players carry into a second season | `packages/calibration/src/season/main.ts` header, `generatedLeague.ts` | COMPUTED (read) |
| `runSeason` with `through: "YEAR"` walks every day to the last day of `OFF_SUMMER` | `packages/franchise/src/season/runSeason.ts` | COMPUTED (read) |
| `attributes.md` §5 calls for a rookie-class generator in `importer/fictional/` | `docs/design/attributes.md:106` | read (spec) |
| NFL draft: 7 rounds of 32 (224) plus compensatory picks; order: non-playoff teams 1-18 worst record first, then playoff teams by round of elimination, champion 32nd; ties by strength of schedule (easier schedule picks first), then division/conference tiebreakers, then a coin flip | NFL draft order rules, public | REPORTED |
| Compensatory picks: a club that loses more or better qualifying unrestricted free agents than it signs can earn picks in rounds 3-7; the formula weighs average salary per year (APY), snaps and postseason honours; at most 32 a year league-wide and 4 per club; released players do not count; only free agents signed before a spring cutoff count (27 April in the 2027 cycle); since 2017 comp picks can be traded | operations.nfl.com comp-pick announcements; nfl.com 2026 and 2027 comp-pick projections | REPORTED |
| The exact weights of the NFL's comp formula are not public | same | REPORTED |
| Special compensatory picks (Resolution JC-2A, 2020): a club whose minority head-coach or primary football executive candidate is hired away as head coach / GM gets third-round picks in the next two drafts, outside the 32 cap (announcements list 35-37 comp picks in such years) | operations.nfl.com announcements ("36 compensatory draft choices to 17 clubs" etc.) | REPORTED |
| Roster rules: 90 players in the offseason; one cut-down to 53 by 4 p.m. ET on the Tuesday after the last preseason weekend (single cut since 2024); practice squad 16, a 17th if he is an international-pathway player; injured reserve does not count toward 53 | NBC Sports "NFL roster cutdown day 2025" explainer | REPORTED |
| Draft class size (~900 prospects), position mix, class-strength wobble, board blur size, scarcity look-ahead, position values, the comp formula's APY tiers | judgement, tuned in D7 | CHOSEN — provenance NONE |
| Names `DraftPick`, `DraftClass`, `COMPENSATORY_PICKS_AWARDED`, `WAIVER_CLAIMED`, `practiceSquad` | named here | CHOSEN — provenance NONE |

## Conjoined mechanisms

Three things are ruled together: the draft, compensatory picks, and the year turning over. They are
**not separately priceable** in the measurement sense: none moves a sim number (they change who is on
a squad between seasons, not how a play resolves). D7 checks each against its own NFL yardstick.

## Implied scope

- **Trades** (players and picks): the owner ruled (N2) that the trading system must allow
  conditional picks like the real ones (a 3rd that becomes a 2nd on a playing-time condition).
  Pick ownership is built to be traded, and the comp-pick logic is
  what makes the owner's Mac Jones example work (a team keeps a backup it could trade because it
  expects a third-round comp pick when he leaves). Trade AI must value expected comp picks. `unruled`
  (no trade system yet).
- **Waivers in season** (claim order switches from draft order to standings after week 3 in the NFL):
  this ADR builds only cut-day waivers. `unruled`.
- **Injured reserve / PUP / NFI lists** (do not count toward 53): needs the aging thread's injuries.
  `unruled`, ADR-087's territory.
- **Postseason honours** as a comp-formula input: no awards exist yet. `unruled`.
- **Draft headlines and draft grades in the news** (ADR-082): the news desk can read the new events.
  `unruled`.
- **The human's own draft screen** (Q5 b later). `unruled`, UI.

## 1. The owner's rulings (2026-10-23)

| Q | Ruling |
|---|---|
| Q1 | **Seven rounds, 224 picks, plus compensatory picks**, modelled on the NFL's system (§5). "Including a system for awarding compensatory picks is a big deal." |
| Q2 | NFL draft order (§4). |
| Q3 | Blurred grades now: combine numbers public and exact, football skills and growth rate blurred per team, less blur with a better scouting director (§6). |
| Q4 | **Between best-available and need, with scarcity**: weigh how far down the board the best player at a needed position is, how severe the need is, and how steep the drop-off at each position is among players likely to be left at the team's next pick (§7). |
| Q5 | Your staff picks for you until there is a draft screen. |
| Q6 | **Match the official rules**: 90 in the offseason, cut to 53 on cut-down day, practice squads (§8). |
| Q7 | Undrafted rookies sign after the draft. |
| Q8 | Rookie quality tuned to the NFL (checked in D7). |
| Q9 | The league starts with the **real current pick ownership** copied from public records; draft classes are **made up**, built to look like real ones. |

Owner context from the cap thread (2026-10-23): players and coaches are stand-ins for the real NFL
ones, copied in every way except name and likeness.

## 2. The year turns over (D1)

Agreed with the aging thread (ADR-087): one loop. `runSeason`'s day walk (`through: "YEAR"`) carries
the offseason, and each offseason step hooks into it on its date; ADR-087's weekly development step
runs inside the same walk, exactly once per calendar week, so this ADR never calls it.

A new season begins: every player a year older; `PlayerBio.creditedSeasons` goes up by one for each player the cap thread's `earnsCreditedSeason(gamesOnFullPayStatus)` says earned it (games on a 53-man roster until injured reserve exists; ADR-085 K5); players, contracts, injuries, practice squads and
pick ownership carry over. Nobody retires yet (ADR-087: retirement waits for player personality);
players leave only by being cut and staying unsigned. ADR-087 F2 (ruled 2026-10-23): a player
without a team waits up to two seasons (a hidden patience draw until personality exists, older
players shorter), may retire when camps open or when a regular season ends, and retires after two
regular seasons unsigned (`PLAYER_RETIRED`, reason `UNSIGNED`). That step is ADR-087's; the free-agent
pool here only holds players until it removes them.

Dates (on the current placeholder calendar; moved with it):

| When | Step |
|---|---|
| `OFF_EVAL` | draft order for the coming draft fixed from the final standings and playoff results |
| `OFF_RESET_FA` week 1 | compensatory picks awarded for last year's free-agent moves (`COMPENSATORY_PICKS_AWARDED`); offseason roster limit 90 applies |
| `OFF_DRAFT` week 1 | the draft class is announced with its combine numbers |
| `OFF_DRAFT` week 2 | comp-pick cutoff for this year's free-agent signings |
| `OFF_DRAFT` week 3 | the draft (`DRAFT_PICK_MADE` per pick), then undrafted signings up to 90 |
| `PRESEASON` last week, Tuesday | cut-down day: 53 + practice squads; cut players go through waivers |

## 3. The draft class (D2, `attributes`)

About 900 made-up prospects a year (about 260 drafted, several hundred signed undrafted to fill 90-man
rosters, the rest go home). Each has a name, home region, age 21-23, height, weight, combine numbers
in ADR-087 P2's `PlayerBio.combine` (public, exact, frozen at the draft), the same numbers seeding
the hidden `body` in ADR-087 P1's `development` (with growth rate, `snaps` 0, carry empty), and ADR-085 K5's `PlayerBio.creditedSeasons` 0, every
rating on ADR-079's absolute scale, read through ADR-087 P5's shared measurement scales. Growth is
drawn from its own random stream so adding it never shifts names or ratings. Rookies come in below veterans of
the same talent; ADR-087 grows them. Each class's overall strength and its depth at each position
wobble from year to year. Same seed and season → same class.

## 4. The draft order (D3)

NFL rules as in the provenance row. Each team starts with one pick per round of each future draft
it holds; Q9's real ownership replaces that for the drafts already traded into when the league
starts. Compensatory picks go at the end of rounds 3-7 (§5).

## 5. Compensatory picks (D3b)

Modelled on the NFL's system. The NFL does not publish its weights, so the formula below is our
approximation, checked in D7 against real award counts.

1. **Who counts (a "compensatory free agent")**: a player whose contract ran out, who signed with a
   different team as an unrestricted free agent before the spring cutoff, and who was not released.
2. **His value**: his new contract's APY, ranked against every contract in the league, sets a base
   round (3rd for the top band down to 7th); his playing time last season moves it up or down a
   band (honours later, when awards exist).
3. **Net loss**: each free agent a team signed cancels one it lost of equal or lower value, highest
   first. What is left over earns picks, at most 4 per team.
4. **League total of 32**: if more qualify, the lowest-valued are dropped; if fewer, the rest are
   filled with extra picks at the end of round 7, in draft order.
5. Picks are placed at the end of their round, highest value first, and are tradeable once trades
   exist.

Special compensatory picks (JC-2A) are question N1.

## 6. What each team knows (D4, part 1)

Each team holds a board: its own estimate of every prospect's ratings and growth rate. Combine
numbers are exact. Football skills and growth are the truth plus a team-specific error, with less
error the better the team's scouting director. The engine and the draft results always use the
truth; only the choice reads the board. When the full perception system (`perception.md`) arrives,
it replaces the error and nothing else changes.

## 7. How a team chooses (D4, part 2)

For each prospect still on the board, the team works out:

- **Board value**: its graded quality times how much the team values his position (a quarterback,
  pass rusher, left tackle or corner is worth more than a running back of the same grade; specialists
  rarely before day three).
- **Need**: how badly the team needs the position, from its depth chart (who starts, his age, the
  contract running out), from none to severe.
- **Drop-off**: how much worse the best player at his position is likely to be at the team's next
  pick, given what the teams picking in between are likely to take. A steep drop-off makes taking
  him now worth more.

Example, the owner's: the best player left is at a position the team does not need; the second best
fills a need, so he is the pick. If the first needed player is 10th on the board, the best player
wins unless the need is extreme. If an 11th-ranked player at another needed position is the last
good one at his position before the next pick, while the 10th has several similar players behind
him, the 11th is the pick.

## 8. Rosters and the official rules (D5)

- 90 in the offseason; drafted rookies and undrafted signings fill to 90.
- Cut-down day: each team keeps 53 (best at each spot by ADR-087 P5's shared position overall, the depth every formation needs, a young
  fast-growing player counting in his favour), then fills a 16-man practice squad, a 17th only for an
  international-pathway player (none exist yet).
- Close calls in the trim lean the way the head coach leans on starters (ADR-087 F3: incumbent-loyal,
  veteran-leaning or by who looks best), so a coach who trusts veterans keeps one over a rookie.
- Waivers on cut day: newer players (under four credited seasons, ADR-085 K5 `PlayerBio.creditedSeasons`, which the year turn increments) can
  be claimed by other teams in draft order (`WAIVER_CLAIMED`); veterans become free agents at once.
- The league's starting squads gain practice squads (16 each) from the generator.

## 9. Pieces

| # | Piece |
|---|---|
| D0 | This ADR. |
| D1 | The year turns over (§2), with a hook for expiring contracts (ADR-085). |
| D2 | The draft class (§3). |
| D3 | Draft order, pick ownership, compensatory picks (§4, §5); real starting ownership (Q9). |
| D4 | Boards and choosing (§6, §7). |
| D5 | Draft day, undrafted signings, cut-down day, practice squads, waivers (§8). |
| D6 | `season --seasons N`; saves keep picks, classes and practice squads. |
| D7 | NFL check over 20 drafts: positions in round 1, first-round starters in years 1-2, late-round hits, comp picks per year (NFL: 32-37 to 15-17 clubs), cut-day claims. |

## 10. Contracts edits and rule change (proposed, need the owner's typed yes, each by name)

- **C1** `DraftPick { draft: number; round: number; originalTeam: TeamId; owner: TeamId; kind: "REGULAR" | "COMPENSATORY" | "SPECIAL_COMPENSATORY"; overall?: number; condition?: string }` (`league.ts`).
- **C2** `PlayerBio.draft` gains `"PROSPECT"` for a player in a class not yet drafted; `DraftClass { draft: number; prospects: PlayerId[] }`.
- **C3** `LeagueRules` gains `offseasonRosterLimit: 90`, `draftRounds: 7`, `compensatoryPickLimit: 32`, `compensatoryPicksPerTeam: 4`, `cutdown: { phase, week, day }`.
- **C4** `Team.practiceSquad?: PlayerId[]`.
- **C5** events `COMPENSATORY_PICKS_AWARDED { draft, picks: { team, round, kind }[] }` and `WAIVER_CLAIMED { player, from, to }`; `DRAFT_PICK_MADE` gains `overall` and `kind`.
- **C6** `SaveFile.world.draft?: { picks: DraftPick[]; classes: DraftClass[]; freeAgentMoves: unknown[] }` (optional, old saves load).
- (Dropped C7: the `CUTDOWN_DAY` and `COMP_PICK_CUTOFF` deadline ids are franchise calendar data, not contracts.)
- **R1** (Charter §4 rule 1, like ADR-079 R1): the season runner in `calibration` may also call `generateDraftClass` (and its input type) in `attributes`. Nothing else.

Exact wording for the owner's yes: `/mnt/project-files/design/ADR-086-contracts-edits.md` (C1 carries a structured `PickCondition` per N2; C3's fields are optional with NFL defaults). C4 split agreed with ADR-085: this ADR adds the field and fills it at cut-down through the cap code's `signPracticeSquad`; ADR-085 prices it and owns in-season practice-squad moves, injured reserve and street signings.

## 11. Open questions for the owner

- **N1. Special compensatory picks for minority hires (JC-2A): RULED leave out for now**, 2026-10-23
  (card). Revisited with the real-coach importer; `SPECIAL_COMPENSATORY` stays in C1's kinds.
- **N2. Traded picks with conditions: RULED (a)**, 2026-10-23. The condition is carried with the pick
  and settled from the game's own season (playing time, playoff finish, pick swaps). The owner added
  that the trading system must allow such conditions.
- **N3. First comp picks: RULED (a)**, 2026-10-23. Computed with §5's formula from the real 2026
  free-agent moves in the stand-in league's contracts, compared with the NFL's announcement in March.

## 12. Built (2026-10-24)

On PR #31. D1, D3, D4, D5 built in `franchise/src/draft/`; D2 in `attributes/src/fictional/draftClass.ts`.

**The money, with ADR-085's rules** (`draft/money.ts`; prices from `cap/signings.ts`):

- Every pick signs `rookieContract` for its overall pick on draft day; every undrafted rookie signs three minimum years. The cap by season is passed in (`DraftStepsConfig.cap`, ADR-085's forecast); default flat at the rules' cap.
- Cut-down day: a cut ends the deal through `releasePlayer` (bonus and guarantees become dead money; cut-down day is after June 1). A waiver claim hands the claiming team the deal's remaining salaries, not its bonus. Practice-squad players sign `signPracticeSquad`.
- Year turn: last year's practice squads come back on one-year minimum reserve/future deals.
- Credited seasons (ADR-085 K5): at the OFF_EVAL step, everyone on a 53 whose team played 3+ regular-season games earns one (`earnsCreditedSeason`). Simplification until in-season moves and injured reserve exist: the 53 at the season's end stands for the whole season. A player with none kept starts from his draft line. Waivers and practice squads read credited seasons.
- One fix to the cap code, agreed as ADR-085's own rule: a player cut in camp or preseason is owed no salary (base salary is paid in regular-season weeks), only bonuses and guarantees. Before, `releasePlayer` charged camp and preseason cuts their whole season's cap number, which would have left every team about $35M of dead money on cut-down day.
- Saves keep the contracts and dead money (`makeSave` `contracts`, `deadMoney`).

**Waiver order across a save.** The made draft's picks (owners final, `overall` set) stay in `world.draft.picks` until the next season's order is fixed, so a save made between the draft and the end of the next season carries on with the same waiver order (`waiverOrderFrom`). C6's comment says "future" picks; keeping the last made draft is a reading of it, not a new field.

**Not built yet:** expiring contracts at the new league year (`expireContract`) wait for ADR-085's re-signing and free-agent market, or every expiring player would walk; the season command's `--seasons N` waits for ADR-087 P5's position overall in contracts (franchise takes an injected rating meanwhile); D7, the 20-draft NFL check.

## 13. D7, the draft against the NFL (2026-10-31)

`draft-check` (calibration) plays the stand-in league for 20 seasons through the cap check's walk. It sets the results against nflverse's draft picks table: round-1 position groups for 2011-2024, and starter rates by round for 2011-2018. The full report is `packages/calibration/reports/draft-check.md`.

Q8 asked for rookie quality tuned to the NFL, and the retune does that:
- `PROSPECT_TALENT` goes from mean −0.9, sd 0.9 to mean −0.8, sd 0.75.
- `CLAIM_MARGIN` goes from 1 to 8.

After the retune, rounds 1 and 2 start at about the NFL's rate (68% and 49% against 64% and 51%). Rounds 3-7 start a few points under. Waiver claims on cut-down day come to about 30 a year, against real reports of 30 to 41; before the retune it was 140 to 220. Compensatory picks are 32 a year, shared among 20 to 28 clubs.

Two things are left. Round 1 takes too few LBs and TEs and too many DBs (`POSITION_VALUE`). Rounds 3-7 are a touch low.

The draft-day trim to 90 now keeps every position at its roster shape. The cap thread's fill after cut-down also goes by shape now (ADR-085). Before that, a team in cap trouble could go into games short at a position.

## 14. Classes made two years ahead (for ADR-095 §4b), proposed 2026-12-18; H1 APPROVED by the owner's typed yes 2026-12-18 00:54Z

**Why.** ADR-095 §4b (the owner's class grades) grades the two drafts after the coming one all season, from the TRUE value of their players. So those classes must exist long before OFF_DRAFT week 1, where `makeClass` runs today (`draft/steps.ts`, step `draft-class`). This was agreed with the trade thread on 2026-12-18.

**What changes.**
- **When.** The day after draft D, the walk makes class D+2. Class D+1 already exists, made the year before. A league that starts or loads with a class missing makes it on its first walk. On OFF_DRAFT week 1 the coming class is *announced*: its men join `players` as today. Before that they are *held*.
- **Same men whenever made.** A class's draws are keyed by its draft year (`attributes:draft-class/<draft>`), and so are each man's position, talent, combine numbers and ratings, so making a class early draws the same men. The one exception is the name. `drawName` draws in the man's own stream against the names in the league at the time, and a clash costs extra draws in that stream. The first candidate stays where it is. A clash is now re-drawn on a new fork, `name/<id>`, so no later draw moves (the age, with growth off). Names in the league two years before the draft differ from those at OFF_DRAFT week 1, so a man whose name clashed may get a different name than today. Nothing else about him changes.
- **Held prospects never appear in rosters, free agency, retirement, aging or any other scan of `players`.** The holding place is the draft's own part of the league and the save.
- **Not in this step:** college growth between grades, and juniors entering or returning at the January deadline. Each is a later piece in `attributes`, injected like `makeClass`, and built by this thread.

**Contracts edit (needs the owner's typed yes by name).**
- **H1.** `SaveFile.world.draft` gains `heldProspects?: PlayerState[]`, holding the men of classes not yet announced. Their ids are in `classes` as today. The field is optional, so older saves still load: a missing held class is made again on the first walk, from the same draws.

**Provenance.**
| Claim | Source |
|---|---|
| `makeClass` runs at OFF_DRAFT w1 day 1 | COMPUTED: read `packages/franchise/src/draft/steps.ts` lines 49 and 184-191 on main 7c8077b |
| The class seed is keyed by draft year; position, talent and ratings are drawn before the name | COMPUTED: read `packages/attributes/src/fictional/draftClass.ts` lines 90-120 on main 7c8077b |
| 1,748 of 18,000 prospects (20 classes) get a different name or age with the stand-in league's 2,528 names in use than with none | COMPUTED: a scratch script, generateDraftClass with and without usedNames, 2026-12-18 |
| Grades need D+1 and D+2 all season, from the true values; growth and juniors left out of the first cut | REPORTED: the trade thread's note, 2026-12-18 00:36Z, and ADR-095 §4b |
| Day after the draft as the making day | CHOSEN with the trade thread — no provenance beyond that |

## 15. Round 1's positions: each position's scale, the class mix, inside linebackers (2026-12-18)

**Why.** D7 (§13) found round 1 taking too few linebackers (2.8% against 8.1%) and tight ends (0.6% against 2.5%), and too many defensive backs (25.5% against 17.5%). The owner chose to fix the scale first and then re-weigh (card, 2026-12-18 00:54Z). The finding is in `/mnt/project-files/design/draft-round1-positions.md`.

**What was wrong.**
1. *One overall, many scales.* `positionOverall` averages a different set of ratings at each position, so the same talent reads several points apart. In 60 classes the mean overall was 54.1 for tight ends, 58.6 for corners and 52.1 for quarterbacks. The stand-in league's men show the same gap. Boards took an overall point as worth the same everywhere.
2. *Inside linebackers had no need.* The board counted ILB as a backup spot (STARTERS 0, WANTED 1), while the stand-in league lists most inside linebackers as ILB (3.2 a team against 0.6 MLB). A team with four ILBs and no MLB read as overfull at ILB and short at MLB.
3. *The class mix was the roster's, not the draft's.* Classes drew positions in a 53-man roster's proportions: pass rushers 13.2% and inside linebackers 5.7%. Real drafts take about 9.7% and 10.4% once the table's linebackers are split.

**What changes.**
- **Scale (franchise, `board.ts` `positionScale`).** On draft day, each position's overall is shifted so that the men on rosters there average the league's mean. Boards, the consensus, needs and the undrafted scramble all read the scaled overall. The trim past 90 keeps the plain one.
- **Inside linebackers (franchise, `INSIDE_LB`, `draftNeedAt`).** For the draft's need, MLB and ILB are one group whose starters and wanted counts are the two spots' own counts added (one starter, three wanted), so a team with one inside linebacker under the starter line, or fewer than three in all, needs one. The stand-in file has 3.8 a team (COUNTED). A first try with two starters and four wanted made the need fire every year (LB 16% of round 1 over 20 seasons, NFL 7%), so it was dropped. `needAt` itself, which the cap's market also reads, is unchanged.
- **Class mix (attributes, `CLASS_MIX`).** Positions are drawn in the real draft's group shares (2011-2024, all rounds), split within each group by the roster shape. Specialists keep the roster's 3 in 53.
- **Position values re-fitted (franchise, `POSITION_VALUE`)** to the real round-1 shares, on the scaled overall. A first fit on one draft at a time (the stand-in league's rosters, 32 classes a round) did not hold over many seasons, so the values were fitted again over 8-season walks of the draft check, four seeds a round (1,024 first-round picks), with damped steps until every group sat within about a point of its mark. The cap's cut order keeps the old values as its own `CUT_WORTH`, so no cut moves.
- **The real numbers.** nflverse labels many pass rushers "LB". In both the round-1 targets (`draftCheck.ts`) and the class mix, the LB, ILB and OLB picks are split by career sacks a game. Above 0.26 counts as a pass rusher (CHOSEN). Under 16 games, the label decides. Round 1 becomes EDGE 14.6% and LB 7.2%, in place of the labels' 13.7% and 8.1%.

**Provenance.**
| Claim | Source |
|---|---|
| Class mean overall by position (TE 54.1, CB 58.6, QB 52.1, ...) | COMPUTED: 60 generated classes, seed "dx", growth off, main eb7afed, 2026-12-16 |
| Stand-in league: 3.2 ILB and 0.6 MLB a team on rosters; all-men overall TE 60.9, CB 65.2 | COMPUTED: `standin-2026-10-23.json`, 2026-12-16/18 |
| Real all-round mix (QB 4.5, RB 8.8, WR 12.5, TE 5.4, OL 17.0, EDGE 9.7, IDL 9.2, LB 10.4, DB 20.6, ST 1.8) and round-1 EDGE 14.6 / LB 7.2 | COMPUTED: nflverse-data `draft_picks.csv` (release tag draft_picks), 2011-2024, 3,581 and 446 picks, read 2026-12-18 |
| Sack-rate cut 0.26 a game; 16-game floor | CHOSEN — provenance NONE (the cut sorts the listed round-1 men as a football reader would, with a few low-production rushers counted off-ball) |
| Fitted position values | COMPUTED: 8-season draft-check walks, seeds fit-a, fit-c, fit-d, fit-e, 2026-12-18 (harness scratch, not committed) |
| Results below | COMPUTED: `reports/draft-check.md` and `.json`, 20 seasons, seeds draft-check, fit-x, fit-y, 2026-12-18 |

**Results (20 seasons, three seeds; `reports/draft-check.md`).** Round 1 now takes QB 9.9%, RB 5.4, WR 15.6, TE 3.5, OL 17.5, EDGE 14.9, IDL 8.6, LB 7.4, DB 17.4 (the three seeds' mean), against the NFL's 10.5, 4.0, 13.5, 2.5, 20.0, 14.6, 10.3, 7.2, 17.5. Before §15 the same walk gave TE 0.8, LB 2.5 and DB 23.6. How often each round's picks start, and waiver claims, are unchanged by §15. Both are well under the NFL on today's main, and were before this change.

**Seen while fitting.** Under one trial set of values, a team drifted to 5 defensive backs and 5 left tackles and the game stopped: it could not field a dime package (`PersonnelUnavailableError`). The final values ran the 60 seasons above and 32 fitting seasons without it. Nothing yet stops a roster from drifting that way, since the cut-down keeps the best men up to each position's count but cannot keep men the team does not have. Left for its own fix.

## 16. Every team can field a side with the players' switches off (2026-12-18)

**Why.** §15 saw a team run out of defensive backs under a trial set of position values, and the game stopped (`PersonnelUnavailableError`, dime). The owner asked to start on it with the other follow-ups (2026-12-18 12:31Z, "Start on all of them").

**What happened (traced: seed fit-b, the trial values, team T08).**
1. After the draft in the spring of 2030, T08 had 61 men and was far over the coming season's cap. The cap's post-draft check (`complianceCheck` at `LEAGUE_YEAR_DAYS.postDraft`, top 51) cut it to 35. Its cut order keeps a position's last men only down to its starters (`STARTERS`: three corners, a free safety, a strong safety), so five defensive backs were left.
2. By camp the roster was back to 51 and after cut-down at 53, the new men at other spots (five left tackles). The cap's fill the day after cut-down tops a position up to its wanted number only while the roster has room (`complianceCheck`'s second pass), and T08's was full, so nothing put the defensive backs back.
3. With growth and injuries off nobody is hurt, so the players' week, whose emergency signings fill a side a team cannot field (ADR-087 §5.3), never runs. The 2030 season's first dime call found no sixth defensive back.

**What changes.**
- **The side check (franchise, `players/steps.ts`).** With both of the players' switches off, `playerSteps` now returns one step when the season runner brings its lineup rule (`unfilled`). On each week's last day, a team with a game next week that cannot field every personnel group signs a man, exactly as the players' week does with its switches on (`emergencySignings`: the practice squad first, then the street, by the coordinator's read, on a one-year minimum).
- **It keeps the 53 (`holdRosterLimit`).** A team the signing puts over `rosterLimit` lets a man go, as a real team makes room: its weakest by the coordinator's read at its deepest spot (the most men beyond `WANTED`), never the man just signed and never one whose going leaves a side it cannot field. His deal ends as any cut's does (`release`). No waivers run here, so he goes to the street.
- **The cap check (calibration, `capCheck.ts`)**, and so the draft check, passes its lineup rule with the switches off too. A team that can field a side is untouched, so a walk where no team runs short plays exactly as before. The season command with the switches off keeps no people (`runRealSeason`), so it is unchanged.

**Results.**
- The crash replayed (seed fit-b, the trial values, five seasons): before §16 the walk stopped in the 2030 season; with it, T08 signs a corner on the last day of the preseason, lets its fifth left tackle go, starts the season at 53 with six defensive backs, and the walk finishes.
- A walk where every team can field a side plays as before. The step acts only on a day it signs a man, and its draws come from the day's seed, so a day it signs nobody leaves the walk untouched. Checked on the draft check's walk (seed `draft-check`): the same as main event for event over the first three seasons, the spring when three teams cut 22 to 26 men included, and no side-check signing in ten seasons.
- How often the cap's post-draft day strips a team (the same 10-season walk, seed `draft-check`): 21 of 320 team-seasons cut anyone that day. In the walk's second spring (2028) three teams cut 22 to 26 men, and in its third (2029) one cut 18; after that, never more than 5.

**A correction to §15's results.** Checking §16 showed that §15's report (`reports/draft-check.md` and `.json`) does not match the code it was committed with: main's walk, and §15's own commit's, make two waiver claims in the first spring, where the report has one. The same three seeds on main with §16 (20 seasons each) give round 1 QB 10.2%, RB 4.4, WR 15.9, TE 3.5, OL 17.9, EDGE 15.2, IDL 8.2, LB 7.2, DB 17.5, and starter seasons by round 52.5, 23.3, 11.1 and 4.8%, against §15's 52.3, 22.5, 11.5 and 4.9: within the seeds' noise of §15's table, the largest move RB's (5.4 to 4.4). The report is written again with the draft check's next change.

**Left for the cap's own work.** The cut that started it is the cap's: a team coming out of the draft far enough over the cap to cut 26 men, and a cut order whose only floor is a position's starters. Real teams budget for their rookies and cut or rework a few deals. This section only makes sure such a team can still play.

**Amended 2026-12-19: every day of a game week.**
- **Why.** The trade market deals on the second day of a week while a window is open (ADR-095), and since 2026-12-18 every walk the command line starts plays it (ADR-095 §10 step 7). A team can trade away a man it needs on that day. The side check ran on the week's last day, after the games, so the next chance to sign came after the week's game, and the game stopped. Traced on the draft check's walk with the market on and the players' switches off, seed fit-x: on the 2026 season's fourth week, second day, T11 traded its second center for two later picks, and at that week's game it could not field a right guard (`RosterUnavailableError`: tried RG, LG, C).
- **What changes.** The side check runs every day. On a week's last day, after its games, it covers the teams with a game next week, as before; on the days before, the teams whose game is that week (`teamsPlayingNextWeek` reads the next day's week). With either of the players' switches on, the players' week still signs on the week's last day (`emergencySignings`, or injured reserve's moves), and the side check now runs on the days between, last of the players' steps. It still acts only for a team that cannot field a side, and still keeps the 53.
- **Results.** Seed fit-x's 2026 season with the market on: on main before the change the walk stops at T11's fourth-week game; with it, T11 signs a guard on the day after the trade and the season finishes, the only signing on a day before a week's last. A walk where nobody leaves in the week plays as before: the draft check's walk (seed `draft-check`, market off) is the same as main event for event over three seasons with the switches off, and over two with the full rules on (`--ability-rules --growth curve`). The trade market is also being changed so a GM does not deal a man whose going leaves a side his team cannot field (the trade thread's work); the check stays for anything else that takes a man in the week.

**Provenance.**
| Claim | Source |
|---|---|
| T08's roster day by day, the cut of 26, the crash and the replay | COMPUTED: draft-check walk, seed fit-b, a trial set of §15's values, day watcher on T08, 2026-12-18 (harness scratch, not committed) |
| The walk unchanged where every team can field a side | COMPUTED: cap-check walk, seed draft-check, every event of the first three seasons on main 6a3ba35 against the same with §16 (byte-identical), 2026-12-18 (harness scratch) |
| The correction to §15's results | COMPUTED: the first season's events at §15's commit 296e5f9 and on main 6a3ba35 (two `WAIVER_CLAIMED`); `draft-check --seasons 20`, seeds draft-check, fit-x, fit-y, main 6a3ba35 with §16, 2026-12-18 |
| Post-draft cuts by team and season; no side-check signing | COMPUTED: cap-check walk, 10 seasons, seed draft-check, event watcher, 2026-12-18 (harness scratch) |
| The 53-man limit | REPORTED: the league's roster rules (`rosterLimit`, ADR-086 C3) |
| The mid-week trade and the stopped game (T11, seed fit-x), and the replay with the check every day | COMPUTED: cap-check walk with the market and the early classes on, seed fit-x, the 2026 season, day watcher on T11, 2026-12-18; replayed on main 480c245 (stops at the fourth-week game) and with the amendment (one signing, on the fourth week's third day; the season finishes), 2026-12-19 (harness scratch) |
| Walks unchanged where nobody leaves in the week | COMPUTED: cap-check walk, seed draft-check, market off: every event of three seasons with the switches off against main with §16, and of two seasons with `--ability-rules --growth curve` against main 480c245 (byte-identical), 2026-12-19 (harness scratch) |

## 17. The draft check with the players' rules on, and round 1's values refitted under them (2026-12-18; the owner's ruling 2026-12-19)

**Why.** After §15 the draft check still had drafted men starting far less than real ones (starter seasons over seasons on a 53: round 1 about 52%, round 2 23%, against the NFL's 63.5% and 51.2%) and few waiver claims (10 to 20 a year in later seasons, real reports 30 to 41). The owner asked to start on it with §16 (2026-12-18 12:31Z, "Start on all of them").

**What was wrong: the walk, not the draft.** The draft check walked with growth, aging and injuries off, so nobody faded and nobody got hurt. Since the cap's step 14 (#105) teams keep veterans who are worth their pay, and in a walk where nobody fades every veteran stays worth it, so the young men wait. On seed `draft-check` over 10 seasons with the rules off: before #105 (c212f45) rounds 1 to 4-7 started 64.9, 40.2, 25.8 and 12.0% of their seasons and teams made 29 to 55 waiver claims a year; after it (c94ca34) 54.8, 26.9, 16.5 and 5.4%, with claims falling to 6 to 11 a year by the eighth season. With the players' rules on (`--ability-rules --growth curve`) the same walk starts them about as often as real picks.

**What changes.**
- **The draft check takes the players' rules** (calibration, `draftCheckMain.ts`): `--development`, `--injuries` and the season command's aging flags, off by default as before, beside the trade market's flags (on by default in every walk the command line starts, ADR-095 §10 step 7). Its report is now made with the players' rules on.
- **A count of every man on a 53 at week 8** (`week8StarterRate`): by his draft round (the stand-in file's men by their real rounds, `UDFA` for the undrafted), the share who are in their position's first spots on the depth chart (`STARTING`). It is read on the same rule as the cap thread's count of the real league (nflverse weekly rosters and depth charts, 2018-2024), so the two sides measure the same thing; a man out four weeks or more is left out, as the real count leaves out injured reserve (`outFourWeeksBand`, now kept in `draftCheck.ts` for both checks). Beside the rate it counts how many such men a team carries in each round (`week8MenPerTeam`), since a rate alone can look right on too few men. The career check reads it too.
- **Each pick counts at his draft-day position.** The reader kept a man's latest listed position, and with the players' steps on a man signed to fill a side his team cannot field is listed at that spot from then on, which moved picks between groups in round 1's table.
- **Round 1's values refitted with the players' rules on** (franchise, `POSITION_VALUE`; the owner chose to refit now, with aging on, over waiting for the aging rules to be final: card "Refit round 1's position values with aging on?", 2026-12-19 00:02Z). Under aging the §15 values drifted (seeds fit-x and fit-y, 10 seasons: DB 21.9 and 20.6% of round 1, OL 15.9 and 15.0, QB 7.2 and 7.5), so they were fitted again as §15's were: 10-season walks with the rules on, four seeds a round (seeds fit-a, fit-c, fit-d, fit-e; 1,280 first-round picks a round), damped steps (each group's values times (mark / share)^0.15) until every group sat within about a point of its mark. The cap's cut order keeps its own `CUT_WORTH`, so no cut moves.

**Results (20 seasons, three seeds, the players' rules on; `reports/draft-check.md`).** The walk is the one every command line now starts: the trade market and the early classes on (ADR-095 §10 step 7), young men's in-season deals through next season (ADR-085), the side check every day (§16), the market's check that no GM trades away a man his team needs to field a side (ADR-095, PR #149), draft-day trades in every round (ADR-095, PR #151), and the cap's fix to post-draft cuts with futures deals at the season's end (ADR-085, PR #145).
- **Picks start about as often as real ones.** Rounds 1, 2, 3 and 4-7 start 64.5, 54.8, 42.5 and 25.4% of their seasons on a 53 (NFL 63.5, 51.2, 41.0 and 23.9; the same walk with the rules off, seed draft-check, 64.7, 33.1, 20.3 and 10.0). At week 8, on the real count's rule: 74.0, 62.5, 51.3 and 39.9%, undrafted men 43.2% (NFL 76.0, 63.3, 50.8, 35.6, 32.6). Men a team on a 53 at week 8, by the same rounds: 8.3, 7.1, 7.1, 17.2 and 7.3 (NFL 7.85, 6.48, 6.69, 18.04 and 14.76), so rounds 1 to 3 give 14.3 starters a team against the real 13.5.
- **Round 1:** QB 7.9, RB 3.8, WR 14.9, TE 2.9, OL 21.2, EDGE 13.7, IDL 9.3, LB 7.7, DB 18.5% (NFL 10.5, 4.0, 13.5, 2.5, 20.0, 14.6, 10.3, 7.2, 17.5); 9.2 points off in all. On the fit's own four seeds over 10 seasons every group sat within about a point of its mark; over these 20 seasons quarterbacks run low (below) and every other group sits within about a point and a half.
- **The fit holds with the trade market on.** The fit's walks had the market off (it became every walk's default while the fit ran). The same three seeds with it on, before #144 to #149, were 12.1 points off in all against 12.5 with it off, so the values stand.
- **Waiver claims** on cut-down day, from the third draft on: 28 to 80 a year, 52 on average (the rules off: 26; real reports about 30 to 41). Compensatory picks stay at 32 a year.

**Left open.**
- **Round 1 moves on long walks.** On the fit's 10-season walks every group sat within about a point of its mark; over 20 seasons groups move two or three points, and which ones depends on the walk: with the market off, edge rushers and defensive backs ran high and interior linemen low (12.5 points off in all); on this walk only quarterbacks are more than a point and a half off (9.2 in all). One cause is measured: the board's position yardstick (`positionScale`, §15) is read off the men on rosters, and with aging on what those men are worth by position moves. From the walk's first three seasons to its 13th to 15th (seeds draft-check and fit-x, market off), it falls 2.3 to 3.7 points for nose tackles and 0.6 to 1.6 for tackles, and rises about 3 for outside linebackers and 0.9 to 2.0 for safeties. A yardstick measured once, on made-up classes, would hold still; it waits for the aging rules to be final, since growth changes what a class looks like.
- **Quarterbacks** are this walk's biggest miss: 7.9% of round 1 against 10.5%, about 2.5 a year against 3.4 (9.1% on the 20-season walk with the market off, within about a point on the fit's walks). Draft-day trades are not the main cause: real teams do trade up for quarterbacks, into the end of round 1 too (Minnesota in 2014 and Baltimore in 2018, each to the 32nd pick), and this walk has them (PR #151), but the trade thread counted that its draft-day trades add only about 0.3 round-1 quarterbacks a draft (10 seasons, four seeds, on §15's values: 1.80 to 2.12 a draft). Round 1's next fit, on this walk and after any change to the public board (below), should lift them.
- **Undrafted men and hurt men.** Undrafted men are about half as many on the week-8 53s as real ones (7.3 a team against 14.8) and start more often (43.2% against 32.6%). Injured reserve (ADR-085 step 15) is off by default, so men out four weeks or more keep their places (47.0 men counted a team against the real 53.8); real teams fill those places while their hurt men sit on reserve, likely part of the undrafted gap (a guess: the aging thread's runs with injured reserve on carried 10 undrafted men a team, still short of real).
- **Waiver claims** run above the real count (52 a year against about 30 to 41).
- **The public's board.** The media's consensus board (`consensusBoard`) ranks men by grade alone, while teams weigh position (`POSITION_VALUE`), as real big boards do; so our teams' first-round picks sit further down the public board than real ones, and round 1 looks less predictable (the trade thread's count). A board that weighs position changes who teams take, since each choice reads the consensus for who will be gone before the team picks again, so round 1 would be fitted again on it; proposed to the owner as its own step.
- **With the players' rules off, the first season has nobody to sign.** The stand-in league starts with no street free agents and no practice squads when the switches are off, so a team that loses a man it needs in the first season cannot replace him (§16). Main's own draft check stopped this way on seed `draft-check` before PR #149: T11 traded its second center away in the preseason. The market's check (PR #149, merged) now keeps GMs from making such trades.

**Provenance.**
| Claim | Source |
|---|---|
| Starts and claims before and after #105, rules off | COMPUTED: draft-check walk, 10 seasons, seed draft-check, at c212f45 and c94ca34, 2026-12-18 (harness scratch) |
| Round 1 drifting under aging with §15's values | COMPUTED: draft-check walk with `--ability-rules --growth curve`, 10 seasons, seeds fit-x and fit-y, main 6a3ba35, 2026-12-18 (harness scratch) |
| Real week-8 starters by draft round (r1 .760, r2 .633, r3 .508, r4-7 .356, undrafted .326) and men a team on a 53 (7.85, 6.48, 6.69, 18.04, 14.76) | COUNTED: the cap thread, 2026-12-03, nflverse weekly depth charts (depth_team 1, or K, P, LS) and rosters (ACT or INA), 2018-2024; `/mnt/project-files/design/aging-redesign/ab9/joint/starters-by-band.md` |
| The refit's damping (0.15) and stopping rule (about a point) | CHOSEN — provenance NONE (as §15's) |
| Fitted values | COMPUTED: 10-season walks with the rules on, seeds fit-a, fit-c, fit-d, fit-e, three rounds, 2026-12-18 (harness scratch) |
| Results | COMPUTED: `draft-check --seasons 20 --development --injuries --ability-rules --growth curve` (the market on, the default), seeds draft-check, fit-x, fit-y, and the same with the rules off, seed draft-check, on main 18cdc460 with §17 and PR #145 merged in, which is main 0698d4c8's walk (#145 has merged since; of what merged after, #147 is off by default, #148's sheets change nothing with personality off, as measured there and here over three seasons, and #152 is not wired into the computer teams), 2026-12-19 |
| The fit holding with the market on | COMPUTED: the same command, seeds draft-check, fit-x, fit-y, on main c7a293b with §16 and §17, 2026-12-19 (harness scratch) |
| Main's draft check stopping on seed draft-check with the rules off | COMPUTED: cap-check walk with the market on, seed draft-check, the 2026 season, day watcher on T11, main 472c867 and with PR #149 merged in, 2026-12-19 (harness scratch) |
| Real trades to the 32nd pick for a quarterback | REPORTED: Wikipedia, "2014 NFL draft" and "2018 NFL draft" (the 32nd pick of each, a quarterback, taken by a team that got the pick from another), read 2026-12-19 |
| Draft-day trades adding about 0.3 round-1 quarterbacks a draft | COMPUTED: the trade thread, 10-season walks with step 7's full rules, four seeds (40 drafts an arm), main 525c81e before and with its draft-day trades (PR #151), 2026-12-19 (harness scratch) |
| The yardstick's drift by position | COMPUTED: the same walk, seeds draft-check and fit-x, 15 seasons, `positionScale` read off the rostered men after each season, 2026-12-18 (harness scratch) |
| Undrafted men a team with injured reserve on (10.0) | COUNTED: the cap thread on the aging thread's cr1 runs (seeds d5b-t1 and d5b-t2, 2031-2035), 2026-12-03; `/mnt/project-files/design/aging-redesign/ab9/joint/starters-by-band.md` |

## 18. The public's board weighs position, and round 1 refitted on the full walk (2026-12-24; the owner's yes 2026-12-24)

**Why.** The trade thread counted (2026-12-19) that our first-round picks sat far down the media's consensus board: the man taken sat a median 12th among the men left on it, where real picks sat 5th on ESPN's board (2011-21), and the board's best man left went next 5% of the time (real 18%). The board ranked men by grade alone, while teams choose by the grade above replacement times what the position is worth (`POSITION_VALUE`); real big boards weigh position too, ranking quarterbacks and tackles up. A board that weighs position changes who teams take, since each choice reads it for who will be gone before the team picks again (§17, left open). The owner said yes to building it, with round 1 fitted once on it together with the draft-day trades (card "Make the public mock-draft board weigh positions, like real big boards?", 2026-12-24 17:51Z).

**What changes.**
- **The public board weighs position** (franchise, `consensusBoard`). Each man's number is his worth on the teams' own scale, `boardValue` of the public's grade (his rating plus the public's error, the same draw as before), so a quarterback ranks above a back the public grades the same. Every reader only sorts by it: who the others will take before a team picks again (`choose`'s drop-off), the draft buzz, and the draft-day trades' live board. The public weighs position with the teams' own values (CHOSEN: real boards are built from what scouts and teams say, and nothing counts how much the media weigh each position).
- **The public's character mark keeps its size** (ADR-102 step 4, `consensusMarked`, behind the personality switch): its grade points are weighed by the man's position value, the same as marking his public grade before it is weighed (agreed with the personality thread; its test checks it).
- **Round 1's values refitted on the full walk** (`POSITION_VALUE`): the walk every command line starts, with the trade market, draft-day trades in every round and the early classes, and the players' rules on (`--development --injuries --ability-rules --growth curve`). As §17's: 10-season walks, four seeds a round (fit-a, fit-c, fit-d, fit-e; 1,280 first-round picks a round), damped steps (each group's values times (mark / share)^0.15) until every group sat within about a point of its mark. On the new board with §17's values, round 1 was 10.7 points off in all (offensive line 23.4%, edge rushers 12.3, quarterbacks 9.3). Three rounds: 10.7, 7.8 and 3.2 points off in all; in the third every group sat within a point of its mark (quarterbacks 11.2%, offensive line 20.1, edge rushers 14.1, defensive backs 16.8). Against §17's values, quarterbacks (1.478 to 1.545), edge rushers, linebackers and defensive backs come up, and the offensive line (left tackle 1.315 to 1.268, guards 1.082 to 1.043) and receivers (1.168 to 1.137) come down. The fit's rounds ran on the stand-in league before its measured skills (ADR-088 R7, PR #157, which merged while they ran), which move each position's scale (at the first draft, edge rushers +0.7 points, nose tackles +0.7, quarterbacks -0.2); a check round on main's league with the values unchanged (the same four seeds, 10 seasons) came out 2.2 points off in all, every group within a point (quarterbacks 10.5%, edge rushers 13.8, the widest miss), so the values stand.

**Results (20 seasons, three seeds, the players' rules on; `reports/draft-check.md`).** The walk is the one every command line starts, on main as of d962214f (with the trade market's price of a second pick, PR #159, and the stand-in league's measured skills, ADR-088 R7).
- **Round 1:** QB 9.2, RB 3.4, WR 14.2, TE 2.8, OL 19.6, EDGE 15.5, IDL 8.1, LB 8.6, DB 18.5% (NFL 10.5, 4.0, 13.5, 2.5, 20.0, 14.6, 10.3, 7.2, 17.5); 8.8 points off in all, against 9.2 in §17's report, where quarterbacks were 7.9%. The seeds run 6.7 to 14.1 points off each (640 first-round picks a seed, so a group moves a point or two between seeds by chance alone). On the fit's own 10-season walks every group sat within a point; over these 20 seasons interior linemen run low and edge rushers, linebackers and defensive backs high, the same lean §17 traced to the position yardstick moving as the rostered men age (nose tackles' falling, outside linebackers' and safeties' rising; not measured again here). With the rules off, seed draft-check, 15.5 off in all (quarterbacks 15.6%).
- **Picks start about as often as real ones.** Rounds 1, 2, 3 and 4-7 start 63.4, 54.9, 43.7 and 25.6% of their seasons on a 53 (NFL 63.5, 51.2, 41.0 and 23.9; with the rules off, seed draft-check, 61.4, 33.5, 21.5 and 8.7). At week 8, on the real count's rule: 73.7, 62.7, 50.4 and 39.9%, undrafted men 44.7% (NFL 76.0, 63.3, 50.8, 35.6, 32.6). Men a team on a 53 at week 8, by the same rounds: 8.3, 7.1, 7.0, 17.2 and 7.4 (NFL 7.85, 6.48, 6.69, 18.04 and 14.76), so rounds 1 to 3 give 14.1 starters a team against the real 13.5.
- **Waiver claims** on cut-down day, from the third draft on: 36 to 86 a year, 53 on average (with the rules off, seed draft-check: 28; real reports about 30 to 41). Compensatory picks stay at 32 a year.
- **Where picks sit on the public board.** Over the check round (40 drafts on main's league), the man taken in round 1 sat a median 9th among the men left on the public board (three in four within 23rd), and the board's best man left went next 12% of the time; in rounds 2-3 he sat 24th and in rounds 4-7 52nd (real, ESPN's board 2011-21: 5th, 11th and 18%; 14th; 51st). On the board as it was, over the first three drafts of the same seeds on main: 14th (35th) and 6%; rounds 2-3 34th, 4-7 60th.

**Left open.**
- **Round 1 on long walks** (§17, left open) stays open: the fit holds over 10 seasons, while over 20 interior linemen run low (8.1% against 10.3). A position yardstick measured once, on made-up classes, would hold still; it still waits for the aging rules to be final.
- **Round 1 still strays from the public board more than real drafts do** (9th against 5th). Each team's board errs on its own draw, apart from the public's (`boardError`, `consensusBoard`), while real teams and the media watch the same tape and the same combine; the rest of the gap is likely there (the trade thread's reading). A board that shares part of its error with the public's was tried for another purpose (2026-12-05, the aging thread's arm sc1) and set aside, since with it teams cut their own picks at camp three times as often as real teams.
- **The buzz and the draft-day trades' read grade on the plain overall.** On its days the draft buzz (ADR-095 step 5b, `trades/steps.ts`) builds the public board on the plain overall, while draft day's reads each position's scale (§15), so the men it names can differ from draft day's order (the buzz on draft day itself is built from draft day's board). The draft-day trades' read (`draftDayTrades`) takes each team's board and the public's from draft day, but grades the team's needs on the plain overall, so the man it expects a team to take can differ from the man the team takes. Both came before this change; the trade thread carries draft day's scaled rate into both in its next pass on that read, which counts its survival odds and need lift once on these boards.

**Provenance.**
| Claim | Source |
|---|---|
| Our first-round picks' place on the public board before the change (12th, 5%) and real picks' on ESPN's board (5th, three in four within 11th, 18%; rounds 2-3 14th, 4-7 51st) | COMPUTED and COUNTED: the trade thread, 8 drafts (4 seeds x 2) on main with its draft-day build, and ESPN's board 2011-21, 2026-12-19 |
| Places on today's board and the new one | COMPUTED: a scratch logger in `runDraftDay` (the man taken's place among the men left on the public board), the draft-check walk with the market and the players' rules on, seeds fit-a, fit-c, fit-d, fit-e: 3 seasons on main 75e8ff93, and the check round's 10 seasons on 111e7c33, 2026-12-24 (harness scratch) |
| The public weighs position with the teams' values | CHOSEN — provenance NONE |
| The refit's damping (0.15) and stopping rule (about a point) | CHOSEN — provenance NONE (as §15's and §17's) |
| Fitted values | COMPUTED: 10-season walks with the market and the players' rules on, seeds fit-a, fit-c, fit-d, fit-e, three rounds, 2026-12-24 (harness scratch) |
| The check round on main's league (2.2 points off in all) and the measured skills' shift of the first draft's position scale | COMPUTED: the same walk and seeds on 111e7c33 (main 9215598a with this change), the values unchanged; the scale read off both league files' rostered men (`positionScale`), 2026-12-24 (harness scratch) |
| Results | COMPUTED: `draft-check --seasons 20 --development --injuries --ability-rules --growth curve` (the market on, the default), seeds draft-check, fit-x, fit-y, and the same with the rules off, seed draft-check, on 6238b2fe (main d962214f with this change), 2026-12-25 |
| ADR-102 step 4 changing nothing with personality off | COMPUTED: two seasons, seed neutral, trees 75e8ff93 and 3d8455b2 each with this board, the same draft pick for pick and the same draft-check numbers, 2026-12-24 (harness scratch) |
