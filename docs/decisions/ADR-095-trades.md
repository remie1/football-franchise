# ADR-095: Teams trade players and picks, on the real calendar, through each GM's own eyes

- **Date:** 2026-11-07
- **Proposed by:** Orchestrator, for `franchise` (trade talks, values, cap moves, the physical) and
  `narrative` (rumors, deadline news, fan demands). Thread "Design the trade system".
- **Status:** design; steps 1-3 built and merged (PRs #77, #80, #83). Step 4's design (§3, §4c)
  from the owner's notes of 2026-12-16 22:36Z-22:59Z. Q1-Q8 ruled by the owner 2026-11-07 14:07Z (all a; Q1, Q2 and Q5 with notes);
  his second round 14:15Z added full offers to the call (Q1), curve templates (Q2), and ruled P1 and
  P2 yes. Contracts edits X1-X4 (§11) approved by the owner's typed yes (2026-11-07 15:28Z: "Yes, make contracts edits X1, X2, X3 and X4") and made. Nothing else is built.
- **Proposal doc (plain words, the questions as put to the owner):**
  https://claude.ai/artifact/GdRrnN3veZoq5uQaczG34u
- **Origin:** the owner, 2026-11-07 13:43Z: *"I just realized that we don't have a trade system yet."*
  No thread planned one; ADR-081, ADR-085, ADR-086 and ADR-094 each left hooks for it.

> Phase note: like ADR-081, ADR-084 and ADR-094, this is franchise and story work started before
> Charter §6 reaches it, on the owner's direction. Nothing here touches the engine, playbook,
> play-caller or calibration measurement code, or moves any sim number or seed. Trades sit behind
> their own switch, off by default, until the many-season check (§10 step 7) passes.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The only trade piece today is the deadline: `LeagueRules.tradeDeadline` = REGULAR_SEASON week 10 day 2 (Tuesday after week 9's games) | `packages/contracts/src/save.ts`; `franchise/src/calendar/clock.ts` `seasonDeadlines` | COMPUTED (read) |
| `TRADE_EXECUTED` exists with payload `{ teams }` only, never emitted | `packages/contracts/src/events.ts` | COMPUTED (read) |
| `DeadMoneyReason` and `ContractEndReason` already carry `"TRADED"` | `packages/contracts/src/players.ts` | COMPUTED (read) |
| Staff attribute `marketSense` ("what a player would fetch in a trade or cost on the open market") exists | `packages/contracts/src/registry.ts` | COMPUTED (read) |
| Traded picks carry a `PickCondition` (PLAYING_TIME, PLAYOFF_FINISH, PICK_SWAP, OTHER); swaps settle in `draftPicks` | `contracts/src/league.ts`; `franchise/src/draft/order.ts` | COMPUTED (read) |
| Weekly GM stance BUY / HOLD / SELL, argued with the head coach | `franchise/src/winNow/stance.ts` (ADR-094 §3-§5) | COMPUTED (read) |
| A GM's guess at a man's change, refreshed at the new league year, cut-down day and after week 9's games | `franchise/src/cap/ahead.ts` (ADR-085 step 13) | COMPUTED (read) |
| Release money (acceleration, post-June-1 split) and restructures | `franchise/src/cap/money.ts` `releasePlayer`, `restructure` | COMPUTED (read) |
| 853 trades in 2016-2025, about 85 a season (50 in 2016, 86-102 since 2018); about 62 players a season | nflverse `nfldata/data/trades.csv`, downloaded 2026-11-07, counted by trade_id | COMPUTED (counted) |
| 38% picks only, 57% players and picks, 5% players only | same | COMPUTED |
| Timing: 17% Feb to mid-April, 42% draft week (20 April to 3 May), 3% May-July, 22% August to 9 September, 16% in the season to the deadline | same, by trade date | COMPUTED |
| Players moved in October-November: 7-9 a year 2016-2018, 21-23 a year 2024-2025 | same | COMPUTED |
| 8.5% of traded picks carry a condition; traded picks are 66% this year's draft, 24% next, 9% two out, 1% three out | same | COMPUTED |
| Last in-season trade each year: the Tuesday after week 9 in 2024 and 2025 (31 October to 5 November since 2016) | same | COMPUTED |
| The list may miss small trades in early years (2016 looks low) | my reading of the counts | CHOSEN (judgment) |
| Trade money: the receiver takes remaining salary and future years; the sender's unamortized bonus accelerates, split after June 1; no salary retention; both clubs under the cap; a tagged man must sign first | NFL CBA as commonly reported; matches ADR-085's release rules | REPORTED (not re-read for this ADR) |
| Voided or changed for a physical: Ballage 2020, Otah 2012 (seven days to pass), Roberts, Harrison 2011 (voided); Lane 2017 (adjusted, picks added); Crosby March 2026 (Ravens backed out, widely doubted as the real reason) | [WPTV](https://www.wptv.com/sports/football/dolphins/kalen-ballage-trade-voided-after-running-back-fails-physical), [CBS Otah](https://www.cbssports.com/nfl/news/jets-trade-for-jeff-otah-is-voided), [CBS Crosby](https://www.cbssports.com/nfl/news/ravens-maxx-crosby-trade-fallout-raiders-nfl-reaction/), [PFN](https://www.profootballnetwork.com/ravens-history-backing-out-trades-maxx-crosby-decision/) | REPORTED (search summaries) |
| The old chart: 3,000 points for pick 1, 590 for pick 32 | my memory of the Jimmy Johnson chart | REPORTED (unchecked; checked at build) |
| Next year's pick traded as about a round lower | widely reported rule of thumb | REPORTED (not counted) |
| One man for picks only, 2016-2025: 140 trades, 128 with a contract found; on the Market curve, median return about 0.002-0.003 of pick 1 under 4% of the cap, about 0.01 at 4-10%, about 0.085 at 10% and over (5 trades); log return = -4.55 + 27.3 x APY share - 0.03 x years left - 0.061 x age, R2 0.38. A check for step 7, not the source (owner, 22:36Z) | nflverse `trades.csv` and `players.csv` with the OTC contracts snapshot of 2026-10-23, counted 2026-12-16 | COMPUTED (counted, first pass) |
| Surplus by slot band over the rookie deal, in cap shares (picks 1-2 .195, 3-5 .161, 6-10 .188, 11-16 .190, 17-24 .114, 25-32 .112, 33-48 .125, 49-64 .089, 65-96 .076, 97-128 .036, 129-160 .035, 161-192 .020, 193-262 .009): rookie years (five in the first round) at the next deal's cap share (none = 0), less the rookie deal's share | OTC contracts snapshot of 2026-10-23 (nflverse `historical_contracts.parquet`), drafts 2011-2018, 2,004 men, counted 2026-12-16 | COMPUTED (counted; real-NFL stand-in until our own drafts are measured) |
| Trades with a player under contract a year, 2016-25, by window: new league year to 19 April 13.7, 20 April to 3 May (draft week) 3.4, May-July 2.6, August to 9 September (camp to cut-down) 18.8, the season to the deadline 13.9, about 52 in all; picks-only 32.3 in draft week and 0.6 before it. A pick's row names the man later drafted with it, so only rows with no pick count as players (an earlier count that took any named man as a player put draft-week trades at 30.4 with players) | nflverse `trades.csv`, counted 2026-12-18 | COMPUTED (counted) |
| Every share, tilt, discount and chance below | none | CHOSEN (tuned at the many-season check) |

## 1. The real rules copied

- **Windows:** the new league year to the trade deadline; picks also trade while the draft runs. No
  trades after the deadline until the next league year. A trade agreed before the deadline may finish
  its physical after it.
- **What moves:** players under contract; picks up to three drafts ahead, compensatory picks included;
  conditions of the kinds `PickCondition` already holds (8.5% of real traded picks).
- **Money:** the receiver takes the rest of this year's salary from the trade day (in the season,
  the weekly checks left of 18) and every later year. The sender takes the unamortized bonus now as
  dead money (`DeadMoneyReason "TRADED"`); after June 1, this year's share now and the rest next year.
  No salary retention; a pre-trade restructure is the only way to send money along. Both clubs must
  be under the cap after the trade.
- **Who can't move:** a tagged man before he signs; a man with a no-trade clause unless he waives it
  (Q6, §7).
- **No rule reads a position** (owner, 2026-11-06).

## 2. Talks start with a call (Q1 a, with the owner's notes)

Computer GMs trade with each other and with the user, and call the user too. A talk moves in steps:
call, asking price, offer, counters (a few rounds), agreed pending the physical, done. Either side
can stop at any step.

Owner (14:07Z): *"a team should be able to reach out and say that they're interested in a player,
or ask if the game player would be interested in one of their specific players."* Owner (14:15Z):
*"they can mention whether they're interested more in trading away a player or trading for a
player, and already have a proposal ready to go. This way, the game player will have a better idea
how to adjust the trade."*

So a call has three shapes: interest only, interest with an asking price, or a full offer. It names
its direction: shopping a player, buying a player, or moving up or down in a draft. With an offer
the GM gives his reasons in plain words, drawn from the terms of his value (§3): help now against
later, salary, this year's pick against next year's. A weak GM's reasons are noisier and can
mislead (his error showing); no GM states numbers. How often a GM leads with a full offer is his own
style, drawn once (open key `tradeStyle`).

Some calls leak (a reporter's chance, ADR-082): "teams have called about X". A team that keeps
getting calls about a man raises his asking price.

## 3. What a player is worth to a team (step 4; owner's notes 2026-12-16 22:36Z to 22:59Z)

The owner's direction, in his words (2026-12-16): front offices *"assign trade values to veteran
players by calculating their 'Net Surplus Value' ... and then matching that dollar figure to an
equivalent draft pick"*; on own players, the endowment effect, sunk cost, information asymmetry, the
"coaching fix" illusion, job security and the new-regime exception (22:36Z, "Your approach to
question 3 is perfect", 22:40Z); and *"I don't want 'analytic vs traditional' to end up looking like
'good gm vs bad gm'"* (22:59Z).

### 3.1 One currency: net surplus value

- **A player.** For each season the team looks ahead (its direction: contend 1, retool 2, rebuild 3;
  a backup one more; at most the years his deal or an expected extension covers), his help at the
  rating the GM expects of him that season (`helpOf`, ADR-085 step 14: his lift to this team's men
  at the market's price of a point) less what this team would pay him that season. Summed, with
  later seasons marked down by the GM's time preference (§4b). The expected rating and its doubt
  come from `aheadView` (`rate`, `changeAt`, `doubtAt`) with the aging the players' steps foresee
  (ADR-087 §12.11 M2): no position aging rule. His injury record joins when the cap's durability read
  lands (ADR-085, after ADR-087's #107).
- **The buyer's cost** is the trade money of step 2 (`tradePlayer`): this season's salary still to
  be paid and later years without the seller's bonus proration. **The seller's** side: his surplus
  to them, the dead money the trade charges and the room it frees.
- **A pick** is worth the same thing: the **Surplus chart** (§4c), what the man a slot usually
  becomes gives over his rookie deal. So a player is matched to picks directly (the A.J. Brown
  case: a surplus equal to pick 18 plus a third-rounder's).
- **Below zero.** An overpaid man's surplus is negative; to move him the seller attaches value (the
  Osweiler case). Nothing extra is built for salary dumps.
- **Rentals.** An expiring deal at the deadline counts only the weeks left (`salaryLeft`), unless
  the buyer means to extend him: then the inside track to re-sign him (his surplus over the market
  on the extension the buyer's re-signing view expects) is added.
- **Compensatory rebate.** A buyer who expects to let an expiring man walk counts the comp pick it
  would likely get (ADR-086 N2), at its pick value a year out.
- **Cash over cap.** A win-now team whose president allows restructures (ADR-085 step 10's leaning)
  counts the room a restructure of the newcomer frees now (`restructure`, `cap/money.ts`).
- **The seat.** Adding him costs the man he pushes off the 53 (ADR-085 step 14's seat's cost).
- **The franchise quarterback (owner's exception, 22:47Z: "We need to make an exception for QB.
  It's just reality.").** A quarterback the GM rates among the league's best carries a scarcity
  premium on top of his surplus, since such men almost never reach free agency (the Watson case).
  Size CHOSEN, tuned at step 7. This and the draft-day ransom (§4c) are the only position rules in
  ADR-095.
- **The week (owner's Q2 a, 22:36Z).** A BUY stance counts this season's help about 25% more, SELL
  about 25% less (CHOSEN; tuned later, with GM traits adding variety).

### 3.2 Each GM's own-player biases (owner's Q3, 22:36Z; ruled "perfect" 22:40Z)

Every GM starts from the same formula for his own men and everyone else's (the "shadow valuation");
these act on top:

1. **"I picked him."** Men he drafted or signed are worth more to him, more the more he spent (pick
   slot, cap share); a struggling one keeps a bounce-back in his eyes (sunk cost). Who brought a man
   in is read from the draft and signing events against the GM's hire date.
2. **The devil you know.** His own men's health and character are known to him; an outside man
   carries unknowns, which a risk-averse GM marks down. The physical (§6) is where they surface.
3. **"Our coaches can fix him."** He expects his staff to lift his own strugglers, and overrates
   outside men with high raw athletic ratings and poor production. The size follows his belief in
   his staff; whether it pays follows the staff's real development ratings.
4. **Job security.** A GM on the hot seat (ADR-094 pressure) holds proven veterans over picks and
   marks the future down more.
- **The new regime.** A newly hired GM has no attachment to the old regime's men: no bonus, a small
  discount on its favorites, fading as they become his over about two seasons (CHOSEN).

### 3.3 Front-office style: Traditional to Analytic (owner, 22:47Z to 22:59Z; analytics is part of the trait, (a))

One permanent GM trait (open key `frontOfficeStyle`, 0 traditional to 100 analytic, its own fork by
his id). It moves together: which objective pick chart he leans on and how flat he sees the rounds
(§4c), his future-pick discount, his draft-day live board, and how much of §3.2 he strips away.

| | Analytic | Traditional |
|---|---|---|
| Biases (§3.2) | mostly stripped: blind evaluation, the clean-slate check ("would we sign him today at his remaining deal?"); a man who fails it is a negative-surplus man he would move | kept in full |
| A man's future | the typical aging curve for his abilities; a veteran above his curve before the deadline is a sell-high candidate | a truer read of each man's own hidden curve through his scouts' and coaches' eyes (the growth redesign gives every man his own curve); keeps the age-defier the analytic GM sells |
| A bad season | read as the numbers say | knows the context (played hurt), expects the bounce-back, often rightly |
| "We can fix him" | discounted | pays when his staff really is good at development |
| Playoff odds at the deadline | point differential and the schedule left, honestly (new: today's read uses the record only) | the record, with optimism, more on the hot seat |
| Churn | trades favorites freely, paying ADR-084's mood and head-coach standing costs | loyalty keeps the room and the coach |
| Picks | trades down for volume, patient with future picks, prices picks sharply | trades up for one great man; 53 seats can make one star beat three Day-2 picks |

**Neither is the better GM (owner, 22:59Z; 23:02Z: balance them).** Each is right about different
things. How they are balanced:

- **The knobs.** Each column's edge has its own size: how much bias the analytic GM strips, how much
  truer the traditional GM's read of each man's own curve is, how often the context read and the
  coaching fix pay, and the mood and coach-standing cost of churn. All CHOSEN, tuned together.
- **The check.** The many-season check (§10 step 7) runs the league with every GM's style drawn as
  usual and again with the styles swapped team for team, so the same teams carry each style. It
  compares analytic-leaning and traditional-leaning teams over decades on wins, playoff trips, cap
  health and the value they gave and got in trades. Balanced means no reliable gap on average
  (the gap within what seeds alone give), and each style has its winning stretches.
- **If one side wins,** its edges are trimmed or the other's raised, never by a rule that makes one
  style lose on purpose.

## 4. What a pick is worth (Q2: a and b combined; owner's corrections 14:20Z and 14:37Z)

Owner (14:37Z): the production and market curves are *"objective curves that all GMs should
consider as part of the blend"*; curves like his two are *"the subjective curves ... every GM gets
assigned one curve as part of their GM profile"*, permanently, added to the blend with the
objective curves and the team's course.

- **Objective (every GM, the same numbers):** the **Production curve**, what the players taken in
  each slot turn into in our league (measured from our own drafts), and the **Market curve**, what
  teams pay each other for picks (counted from real pick-for-pick trades at build). Weighed half and
  half to start (CHOSEN).
- **Subjective (his own):**
  1. **His GM curve**, one of the variations below, assigned when he is made and kept for his career
     (open key `pickCurve`, its own fork `franchise:pickCurve`, by his id). The draw leans on his
     background (ADR-094 §10) but is never fixed by it.
  2. **The team's course**: rebuilding about +10%, contending about -10% on pick value (owner's
     ruling; the 10% is CHOSEN).
  3. **His future-pick dial**: his markdown of next year's pick against this year's (open key
     `futurePickDiscount`, own fork), centered on about a round lower (REPORTED rule of thumb).
  4. **His error**, from market sense and scouting (Q8 a).
- **Combined:** value = 80% objective + 20% GM curve (CHOSEN, tuned), then the course tilt and the
  future-pick dial, then his error. Every GM curve is scaled to the same whole-draft total, so it
  moves value between rounds and never inflates the draft.
- **GM curve variations** (how common each is: CHOSEN): **Top-heavy** (owner's curve 1; common),
  **Middle rounds** (owner's curve 2; rounds 2-4 best), **Top-ten or bust** (rare), **Day two**
  (rounds 2-3), **Late-round finder** (rounds 5-7; rare), **Volume** (every pick near equal; rare),
  **Even-handed** (close to the objective; common).
- **Real numbers behind the shapes:** nflverse `draft_picks.csv`, drafts 2000-2016 (4,372 picks),
  value to the drafting team (`dr_av`) by pick, with our real 2026 rookie scale for cost. Production
  indexed to pick 1 = 100 runs 91 (picks 2-5), 62 (21-32), 38 (49-64), 23 (97-128), 7 (225-262).
  Per rookie dollar it peaks at picks 33-128, about 2 to 2.5 times a top-5 pick, and falls in rounds
  6-7: the real ground of the Middle rounds view. COMPUTED. The old chart's 3,000 for pick 1 and 590
  for pick 32 are REPORTED from memory, checked at build.
- **Expected compensatory picks count** (ADR-086 N2, the owner's Mac Jones example).

### 4b. Owner's additions (14:59Z): class grades, time preference, where a pick lands

- **Draft class grades (objective).** Letter grades for each class as a whole and by position
  group, two drafts ahead (in the 2026 season: 2027 and 2028), read from the TRUE value of the
  players in the class, never from a GM's scouting. A class's grade scales the objective value of
  every pick in its draft. Real spread, COUNTED from nflverse `draft_picks.csv` 2000-2016 (career
  `w_av` summed by class): whole classes sd 6.1% of the mean (best 2006, 26% above the worst, 2009);
  first rounds sd 12.6% (2001's 63% above 2013's). So A about +12%, F about -12%, first-round picks
  about twice that (letter cutoffs CHOSEN). Corrected 2026-12-18: most of this spread is career luck,
  so grades and pick values read our own league's class spread (§5, "Class spread, corrected"). Regraded after each season; prospects get a year of
  college growth between grades, sized so a grade usually holds or moves one step (CHOSEN). Needs
  classes made two years early (today `makeClass` runs at OFF_DRAFT w1, `draft/steps.ts`): asked of
  the draft thread, keeping every existing draw unchanged (new forks). Position grades act only
  through each GM's needs (fit), not as a position rule.
- **Time preference (objective).** Every GM marks down later drafts' picks the same objective amount,
  centered on next year's pick as about a round lower (REPORTED rule of thumb; counted from trades at
  build); the GM's `futurePickDiscount` then moves it a little either way.
- **Where a pick lands (each GM's prediction).** Until a slot is fixed, a GM holds a spread of where
  each team's pick will land: this year's from record, schedule left and his read of the team
  (ADR-094 §3's weekly read extended to every team, same miss sizes); later years drift toward the
  middle, shaded by his read of the roster, cap and coach. His curve values the whole spread. The
  spread ends when `draftOrder` fixes the slot.
- **The window (owner's ruling, 15:14Z).** Until a draft starts, picks in that draft and the two
  after it trade; once it starts it is "current" and the third draft after it opens, so four drafts
  trade over draft weekend; when it ends, three remain. The Browns' March 2026 five-year proposal was
  withdrawn before a vote (REPORTED: [CBS](https://www.cbssports.com/nfl/news/browns-nfl-rule-change-proposal-draft-pick-trades)).
  COUNTED (nflverse trades 2010-2025): 25 trades moved a pick three drafts out, all after that
  spring's draft (1 in May, 24 August-November): allowed on draft weekend, rarely used then.
- **In-year regrades (owner, 15:14Z).** Both graded classes are regraded at college kickoff (our
  week 1), mid college season (our deadline week), end of the college regular season (about week
  14), the underclassmen's entry deadline (mid-January, our playoffs: juniors enter or return, moving
  between classes), the combine (the new league year), and the season's end. College growth is
  spread over these points; the number of early entrants is to be counted at build. Each regrade is
  a news item and moves every pick's objective value in its draft.

### 4c. The charts, the style and the quarterback ransom (owner's notes, 2026-12-16 22:40Z to 22:53Z)

- **The 80/20 stays (owner, 22:53Z).** Style chooses which objective charts fill the 80%; it never
  moves the 80/20.
- **Market chart against the real charts.** Scaled so pick 32 matches, the Market curve agrees with
  the Rich Hill chart within 1-3 points from pick 5 down (5: 468 against 465; 16: 305/304; 64:
  81/78; COMPUTED from the curve; Hill's points as the owner gave them). At the very top it is flat
  (pick 1 about 590 on Hill's scale against his 1,000), because few real trades include picks 1-4.
  Fix: picks 1-4 follow Hill's shape. The Jimmy Johnson chart (3,000, 1,700, 1,000, 590, 270 at
  picks 1, 5, 16, 32, 64, as the owner gave them) becomes a GM curve variation, **Old school**.
- **The Surplus chart replaces the Production chart.** For each slot, what the man taken there
  usually gives a team over his rookie deal, his help less his rookie-scale cost, the first round's
  fifth-year option included (so pick 32 stands above 33), measured from our own league's drafts.
  The objective 80% is Market and Surplus, weighed by style (traditional toward Market, analytic
  toward Surplus; the mix CHOSEN). Top-5 picks fall on it, their rookie deals being dear.
- **Flatness.** Analytic GMs see the rounds closer together; the Volume and Day-two curves are most
  common among them (CHOSEN).
- **Future picks.** The objective 0.43 a year (counted) stays; analytic GMs with a secure job mark
  the future down less, GMs on the hot seat more. Rolling picks forward then happens between them.
- **Live board on draft day.** A GM prices his pick by his own board's tiers (a cliff after the
  last man of a tier) and by his read of the boards of the teams just ahead, the chance his man
  lasts; so a GM can move up one or two spots cheaply. Stronger with analytic style.
- **The quarterback ransom (owner, 22:47Z).** Through the season the news builds the coming draft's
  story from the class grades: quarterbacks who look like top-5 picks and the teams that need one.
  When a team whose need is public calls to move into a slot where such a quarterback should go, the
  seller knows why and asks a ransom over its chart value, in the real 30-50% range (REPORTED, the
  owner's notes), rising with how public the need is and how many needy teams sit behind the slot.
  Needs the draft-buzz petition X5 (§11).

## 5. Computer teams trade among themselves (Q3 a, Q4 a)

Each trade day a few GMs shop or call, more in the windows the counts show (new league year, draft
week, cut-down week, the two weeks before the deadline). A trade happens only when both sides think
they gain by their own eyes. Volume is not set; the counts in the provenance table are the check
(§10 step 7). Draft-day trading moves teams up and down while the draft runs (about 32 pick-only
trades a real year).

**Built (step 5a, 2026-12-18), switched off** (`RunSeasonInput.trades`, `trades/market.ts`; the cap
check's `--trades`):

- Each week's trade day (day 2) while the window is open, a number of calls set by the time of year:
  the real trades with a player under contract in each window (provenance; about 52 a year), spread over our calendar's weeks, times
  three calls a deal (CHOSEN; most calls end with no deal). Sellers and buyers call twice as often as
  teams that hold (CHOSEN).
- A call is about one man. The caller reads only its own side: a shopping team offers the man it values
  least against what he would be worth to a team without its ties to him (§3.2), to a team that could
  fit him under its caps; a buying team asks after the man it wants most among a few teams' men. The
  other side's price comes out in the talk.
- Both sides weigh him in net surplus (§3.1) through their own GM's eyes, stance, biases and style; the
  holder adds a year's markdown on the bonus money a trade pulls forward. Picks are weighed on each
  GM's own chart (§4), landing by each GM's read of record and strength (5c).
- The talk: the caller's offer, a counter, the caller's counter (`ROUNDS`). A payer offers 70%, 90%, then
  all of his limit; a receiver asks 130%, 110%, then exactly its need (CHOSEN). One or two picks a side.
  A man worth less than his pay to his own team goes with picks attached (a salary dump).
- Checks: no-trade clause; both teams under the cap this league year (top 51 before the season, the
  real rule) and next (CHOSEN: GMs do not take on money they cannot fit next spring), keeping room
  before the draft for their picks' rookie deals; a team keeps enough men at a position to field a
  lineup; a full roster lets its lowest man go.
- The physical (§6), the same day for now: the receiving team's strength staff reads clean, concern or
  fail from his injury, misreading up to 30% of the time at the lowest skill (CHOSEN). A concern takes
  15% off his value (CHOSEN): a lower price if one still covers the holder, else void. A fail voids. A
  clean exam is used as cover to walk away 1% of the time (CHOSEN).
- Not yet: player-for-player deals, talks kept between days (X4's `world.trades`), hot-seat pressure,
  the risk and faith inputs and `styleRead` (all at their middles). (Draft-day trading and the ransom
  came in 5b, class grades and landing reads in 5c.)
- First count (stand-in league, cap check, two seeds x three seasons): 50 to 67 trades a year, mean
  about 57, against about 52 real; 0 to 4 voided after the physical. A cap-strapped team now and then
  ends a spring thinner than without trades (the lowest roster 45 and 52 against 75 and 75, in two of
  six seasons; without trades the lowest already reaches 53 in another). For step 7.

**Built (step 5b, 2026-12-18), with the market's switch** (`trades/draftDay.ts`; the draft's
`onTheClock` hook, which `runSeason` sets when `trades` is on):

- The draft buzz (X5, `DRAFT_BUZZ`): when the class is announced and on the eve of the draft, the 48
  prospects the media's consensus board ranks highest, each with a projected range (his place, plus or
  minus two and a quarter of his place), and each team's positions with a need of 0.5 or more
  (`needAt`). All CHOSEN. With classes made two years early, told at each regrade moment too (5c).
- Trading up: when a pick comes on the clock, each team with a pick in the next eight weighs the man it
  wants now. Its survival read: the chance he is gone before its turn, from his place on the consensus
  board against the picks to go (about even when they match; spread two places). At a 25% chance or
  more it calls. It will pay up to its own chart's worth of the pick on the clock, times how much
  better the man is than what waiting is worth (him if he lasts, else the best left), at most 1.5
  times. It offers its next pick alone or with one more of its picks (this draft's later ones or the
  next two drafts'); the holder takes the cheapest that gives at least its own chart's worth of the
  pick. One offer, no counters: the clock is running. Two trade-ups a team a draft at most. All CHOSEN.
- The quarterback ransom (§4c): a quarterback the buzz has in the top five, wanted by a team the buzz
  says needs one: the holder asks 30% over its chart, up to 50% with three or more needy teams behind
  (REPORTED range); the needy team's urgency may rise as far.
- First count (stand-in league, three seasons): 13 to 22 draft-day trades a year, against about 32
  picks-only trades in real draft weeks; most in the first two rounds; no quarterback ransom came up.
  Real teams also trade down to gather picks and trade on day three more than ours: for step 7.

**Built (step 5c, 2026-12-18), with the market's switch and the draft's `classesAhead`**
(`trades/reads.ts`; the cap check's `--classes-ahead`):

- Class grades (§4b). A class's true strength is its men's value by their true grades (the draft
  board's own measure, value over a replacement man), its best 224 for the whole class and its best 32
  for the first round, over the league's average class. The average is our own generator's: 24 sample
  classes made by the walk's own class maker, never put in the league (about half a second, once a
  walk). A first-round pick moves by the first round's strength, a later one by the whole class's.
- The public grade is the truth seen through a fog that clears. At each regrade moment (college
  kickoff = week 1, mid college season = week 9, the end of the college regular season = week 14, the
  underclass entry deadline = the playoffs' second week, the season's end, the combine = the new league
  year) the error shrinks, from the class's own spread at its making to a quarter of it at the combine,
  keeping 0.8 of the last error so a grade moves a step at a time. Every GM reads the same grade: it is
  the objective part. All sizes CHOSEN. Our classes do not grow in college, so what moves a grade is the
  league learning the class, not the men changing. Position grades still act only through each GM's
  needs on draft day.
- The draft buzz (X5) is now told at each regrade moment too, for the coming draft, once its class is
  made: the season-long story the quarterback ransom reads.
- Landing reads (§4b). Each GM guesses where each team's picks land in a round: its record so far plus
  the games left at its strength (the meeting's truth measure, `teamStrength`), moved in log-odds by his
  miss at ADR-094 §3's sizes (sd 0.6 at read skill 25, 0.45 at 85; one draw per GM, team and draft, so
  he holds an opinion). The record counts only in the season that sets that draft's order; between a
  draft and the next camp the guess is strength alone. Later drafts take the same guess, drawn toward
  the middle by the landing spread. This replaces last season's standings, with or without classes
  made early.
- Counts. Our classes against the real spread (60 classes each, our own measure against career value
  in the real one): whole classes sd 7.4% (8.8% with growth on) against 6.1% real; first rounds 6.1%
  (6.5%) against 12.6% real. Our first rounds vary about half as much as real ones, our whole classes a
  little more: the generator's class wobble (ADR-086, the draft work) is the place to look, not here.
  Stand-in league, cap check with trades, three seasons on two seeds: 58 to 97 trades a year with
  classes made early, 60 to 88 without (draft day included); two seasons on one seed, draft-day trades
  25 against 32 without.
- Class spread, corrected (2026-12-18, the draft thread's check). Most of the real spread above is career
  luck, not class strength: with the men shuffled among classes within each pick slot, the real first
  round still varies 11.3% (1994-2016: 11.5% real, 11.6% shuffled). A class's own strength varies about
  0-6% in the first round (upper bound about 9-12%) and about 2% whole (upper about 5%). Ours, before the
  draft and so with no career luck, varies 7.1% whole and 6.0% in the first round with growth off, mostly
  the class maker's year wobble (without it 3.3% and 3.7%): our classes vary more than real ones, and the
  owner chose to keep the wobble as it is (the draft thread's card, 2026-12-18 12:56Z). The trade code
  reads our own league's spread throughout: a class's
  letter is in units of our classes' own spread (`classGrade(strength, sd)`, sd from `classNorm`), and
  one class number moves every pick alike (`classMultiplier` no longer doubles first-round picks; the
  market reads the two-number path, first round and whole class, so play is unchanged).

## 6. The physical (Q5 a, P1 yes, P2 yes)

1. An agreed trade waits for the receiving team's physical, at most seven days. He stays with his
   old team until then.
2. The exam reads the public injury and part of what is hidden (ADR-087 §7: lasting cost of old
   injuries, body wear). P1: the team's head trainer and strength staff (`STRENGTH`) read it for now;
   their rating sets how much is seen. A team doctor role may come later.
3. Results: clean, concern, fail. A concern or fail lowers the receiver's expected availability or
   years.
4. The receiving GM re-values and chooses: go ahead, ask to adjust (less in return, a PLAYING_TIME
   condition on a pick, or more from the sender, as in the Lane deal), or cancel. The sender answers
   an adjust with yes, a counter, or no.
5. P2 (the Crosby case): a GM whose value of the deal has fallen since it was agreed (stance flipped,
   losses) may cancel on a concern as cover. Only when the exam found something. Costs: a ledger move
   between the two GMs (new move `BACKED_OUT_OF_TRADE`, a free string, CHOSEN size) and news that
   doubts the reason.
6. After a void: nothing moved and no cap change. The finding leaks with a chance; when it does, every
   other GM's availability guess for him drops. His body is unchanged. His view of his team takes a
   hit (ADR-084 move `TRADE_VOIDED_SENT_BACK`, free string). News and podcast stories either way.

## 7. Players, coaches and fans (Q6 a, Q7 a)

- **No-trade clauses:** copied from real contracts for the stand-ins; made-up players rarely get one,
  by their own negotiation (ADR-085 §4). Contracts edit X3.
- **Trade requests:** a later step, from personality and playing time.
- **The head coach** lobbies through ADR-094's weekly argument; trading a man he backed already costs
  the relationship (ADR-084, −2).
- **News:** rumors, deadline headlines and fan trade demands (the podcast thread's ask), all from the
  trade events.

## 8. The user's seat

Trade decisions carry authority `GM` (Iron Rule 6). Owner's answers to step 6's questions, 2026-12-18
12:25Z: 1 a, 2 a, 3 a, 4 b.

- **Same rules (1 a).** The computer side weighs the user's proposals exactly as it weighs another
  computer team's (§3, §4, its GM's biases and style), and the league checks them the same way (both
  caps this year and next, the no-trade clause, picks held in tradeable drafts, enough men left to field
  a lineup). Its counters change picks only, as in step 5a: 30% over even, then 10%, then even. It ends
  the talk after seven offers in all.
- **GM patience (2 a).** An offer worth less than 60% of what it asks ends the talk: the GM hangs up.
  Three of those with one team in four weeks and its GM takes none of the user's calls, and makes none,
  for two weeks from the last. Each deal done with a team in the last eight weeks makes its GM a quarter
  likelier to ring the user, up to twice. All sizes CHOSEN.
- **Offers expire (3 a).** An offer or a price to the user stands three days, then lapses. The deadline
  closes the window behind every open talk, so on deadline day they end that day.
- **The GM's seat.** Computer GMs ring the user from the market's calls (step 5a): about one of the
  user's men or one of theirs, which way they lean, and, as often as each GM's `tradeStyle` says (an
  open key on his ratings, center 50, sd 20, CHOSEN), with a full offer and reasons in plain words,
  never numbers. At most six such calls wait on the user at once, one a team. The user rings any team to
  ask its price for men or picks, or with a full offer, and answers each talk: accept, counter, ask the
  price, or decline. An agreed deal goes to the physicals (§6): a computer team that fails a man voids
  it (cold feet allowed); its concern takes 15% off him and it asks for new terms or voids; the user's
  own staff's concern is the user's to weigh.
- **The coach's seat alone (4 b).** The team's computer GM trades as any GM does, but brings each
  agreed deal to the user before it is made: approve it, or veto it, which costs a point of the GM's
  view of the user (ADR-084's `OVERRULED_GM`, within its weekly cap). One held deal with a team at a
  time; a held deal lapses after three days like any offer. This replaces "the user argues the stance"
  (the weekly argument of ADR-094 still runs).
- **Talks that end (X6).** Every talk that ends with no trade, the user's and the computer teams',
  is told (`TRADE_TALKS_ENDED`: no deal, a lowball, lapsed, the window closed, the coach's veto, voided
  after the physicals), by the team that ended it when one did, and the user's are kept with how they
  ended.
- **Not yet.** The user's team makes no draft-day trades, in either seat, until the draft-day screen
  (the computer teams trade around it); conditional picks; the head coach lobbying the user about one
  trade (ADR-094 §5's weekly argument stands in).

Text first; the trade screen comes with the UI phase.

## 9. Saves

Open talks, pending physicals and leaked findings are saved (X4), so a save made mid-talk reloads the
same talk. Step 6a keeps the talks with the user's team in `LeaguePeople.trades`, saved as
`world.trades`: open ones, and ended or finished ones for eight weeks, which is each GM's memory of the
user (Q2 a). Each ended talk is saved with who ended it, why and when (X6, §11), so a GM's patience
with the user carries over a save.

## 10. Build order

1. Contracts edits X1-X4 (typed yes each).
2. Trade money (sender and receiver, June-1 split) and the trade window, with tests. **Built**
   2026-11-07: `franchise/src/trades/money.ts` (`tradePlayer`, `salaryLeft`) and `trades/window.ts`
   (`tradeWindowOpen`, `tradeableDrafts`). The both-under-the-cap check goes with the market (step 5),
   which knows every piece of a trade.
3. Pick values: the objective curves, the GM curves, the blend, class grades, time, where a pick
   lands, with tests. **Built** 2026-11-07: `franchise/src/trades/pickValue.ts`. COUNTED from nflverse
   `trades.csv`: the Market curve v(n) = exp(-0.08 (n-1)^0.78), fitted to the 338 two-team picks-only
   trades of 2011-2025 with every pick in that year's draft and numbered (each side's total matched,
   typical miss about 10%); the time preference 0.43 a year, fitted on the 106 such trades with a later
   draft's pick at its round's middle (next year's mid-first = this year's 44th pick, mid-second = 82nd:
   "about a round lower" holds). The Production curve v(n) = exp(-0.045 (n-1)^0.75) is fitted to the
   real NFL's `dr_av` by pick (drafts 2000-2016), a stand-in until our own drafts are measured. GM
   curve shapes and shares, the dial (patient under 1, hurried over 1, leaning with the win-now lean)
   and the landing spread are CHOSEN. Draws: `franchise:pickCurve` and `franchise:futurePickDiscount`,
   by the man's id; nothing calls them yet, so no existing draw moves. The background lean (§4) waits
   for the market step.
4. Player value to a team (§3), the Surplus chart, the top of the Market chart, the Old school curve
   and the style trait (§4c). Unblocked 2026-12-16 (cap step 14, the growth curve, retirement and the
   cap follow-up merged). **Built** 2026-12-16, called by nothing yet (step 5 calls it), so no game
   moves: `trades/style.ts` (`frontOfficeStyle`, fork `franchise:frontOfficeStyle`), `trades/playerValue.ts`
   (`netSurplus`, `biasFactor`, `styleRead`, `pickUnitDollars`, `equivalentPick`), `trades/valueOf.ts`
   (`seasonsAheadFor`, `playerTradeValue`: the seasons through the GM's eyes, `helpOf`, the step-2 costs),
   and in `trades/pickValue.ts` the Market top on the modern chart's step, the Surplus chart (replacing
   Production), the style's Market weight (0.7 traditional to 0.3 analytic), the Old school curve, the
   style-leaned curve draw, the dial's style term and the hot-seat hurry. A pick unit in dollars is the
   first pick's surplus (19.5% of the cap, real stand-in). Left for step 5's wiring: who brought a man
   in (records against the hire date), the risk, faith and pressure inputs, and `styleRead` (it needs a
   man's typical change beside his own curve's). The durability read joins when the cap adds it.
5. Computer-to-computer talks on the calendar, draft-day trading with the live board and the
   quarterback ransom, the physical. **5a built** 2026-12-18, switched off: the talks on the calendar
   and the physical (§5). **5b built** 2026-12-18 with the same switch: the draft buzz, trading up on
   draft day and the quarterback ransom (§5). **5c built** 2026-12-18: class grades on the classes the
   draft makes two years early (ADR-086 §14) and each GM's landing reads (§5).
6. The user's talks (text). **6a built** 2026-12-18, used only when `trades.user` names the user's team
   and seat (§8): `trades/book.ts` (the book, the GMs' patience, the save mapping), `trades/talks.ts`
   (the desk, `tradeDesk` with `call`, `answer` and `talks`; `openToUser`, `holdForCoach`,
   `talkUpkeep`), `trades/steps.ts` (the day steps, moved out of `market.ts`, with the talks' daily
   upkeep), and in `market.ts` deals of any shape, players and picks either way (`executeDeal`), and
   the hooks to the user. With no user every number is as before (cap check with trades and classes
   made early, two seeds, two seasons each: the same output). 6b (the game host's Trades view and
   commands, a contracts petition) and 6c (the text screen) wait until the host runs a full league year
   (today it plays the games only).
7. The many-season check against the counted figures above. **Built** 2026-12-18: the trade check
   (`calibration` `trade-check`: one line a season on the career check's walk, `--grade` against
   `REAL_TRADES`, nflverse 2016-25, with the style comparison over seeds played as drawn and with every
   style flipped), and the tuning it asked for:
   - GMs keep their trade traits for life (`trades/traits.ts`); before, each season redrew them.
   - The GM habits of §3.2 wired into a man's value (`trades/habits.ts`): risk aversion (a trait held
     for life), faith in his own coaches, hot-seat pressure (ADR-094's `gmPressure`), sunk cost, the
     coaching fix, the traditional GM's truer read of his own men's growth; the analytic GM reads his
     playoff odds partly from points margin (measured on our engine: game sd 33.6, strength sd 8.3).
   - The market: a depth floor (no trade leaves a team unable to field a lineup), the buyer weighs the
     street's best man at the position, swaps, the open market's two reads of a pick (what giving it
     costs, what taking it gives), a payer opens with his cheapest pick of the next draft (real one-man,
     one-pick trades: 64% the next draft's), the least a team takes is a last-round pick of the draft
     after next, 3.5 calls a deal (CHOSEN, tuned to the real trades with a player).
   - Draft day: the team on the clock weighs its own man before moving down; no team sells its pick
     for less than the open market pays (the Market chart, COUNTED); a pick sent back evens out this
     draft's picks only.
   - A crash the ten-season runs found: the street's minimum past the CBA's last season needs the cap.
   The grade (`calibration/reports/trade-check.md`): 4 seeds of 10 seasons under the AB9 tuning's rules
   with the growth curve, each played with the styles as drawn and flipped, and 2 seeds with the market off
   as the baseline. 12 of the 14 counts land in the real range, among them trades a season 76.9 (real
   85.3), trades with a player 60.1 (52.4) in every window, swaps 7.9 (7.3) and first-round picks traded
   before the draft 10.9 (10.7). Two do not, both follow-ups: picks-only trades on draft day, 16.9 a draft
   against 32.1 (short in rounds 2 to 7), and one man for picks alone, 42.9 a season against 26.4 (our
   player trades never sent a pick back the other way). The two styles came out even on all five reads
   (wins, playoff places, cap used, dead money, trade value got less given), so neither is the better GM.
   **On by default** since the owner's answer (2026-12-18): every walk the command line starts (the cap,
   career, trade, draft, mood, meeting and playing-time checks) plays the market with the classes made
   two years early (`moneyFlags.ts` `withTradesOn`); `--no-trades` turns the market off and, with it,
   `--no-classes-ahead` the early classes. A walk started from code or a test plays neither unless it
   asks.
   **Follow-up: picks sent back** (2026-12-18). A team receiving picks for a man may send one of its own
   later picks back as the deal's small change: in each draft, the one it values least among those that
   may even the pick out, a later round of the same draft or the same round or later of the next draft
   (`market.ts` `evensOut`, CHOSEN reach). Every trade now sends something each way (real 2016-25: 851 of
   853 trades; the other two are draft-day rows missing a side): a team paid to take a man sends a pick
   back, and a team pays to move a man only up to what cutting him would cost (`savingOverCut`: his
   guaranteed pay, and in the season the rest of this season's pay). The user's desk refuses an offer in
   which one side sends nothing. Calls a deal back to 4 (CHOSEN). On 4 seeds of 2 seasons: one man for
   picks alone 32.9 a season (real 26.4, range 13-36), picks both ways 10.5 (17.6), trades with a player
   51.0 (52.4), every window still in range; the grade counts trades where one side sends nothing (real
   0, ours 0). Still off: our one-man-for-picks deals use two picks 25% of the time (real 12%), and the
   pick sent back comes from the same draft 36% of the time (real 84%).
   **Fix: no GM trades away the side he fields** (2026-12-19). The draft thread's walk (rules off, seed
   fit-x) crashed in week 4: a team with two centers, one left guard and no right guard played its backup
   center at guard, traded him, and could not field a side at the next game. The market's counts by listed
   position (`canSpare`: the starters at his position and his group's floor) let him go. The market now
   takes the walk's own lineup test (`TradeStepsConfig.unfilled`, the players' steps' `unfilled`, which
   fills each spot from the men who can play it): a computer GM shops, asks after or sends back in a swap
   no man whose going leaves a side he can field today unable to play (`keepsSide`), agrees no deal that
   would (`sidesHold`), and a full roster never lets such a man go. A team already unable to field a side
   loses nothing by the test, as with `canSpare`. The cap check's walks pass the test whether the players'
   steps run or not; `runSeason` hands the market the players' test when it has none. At the user's desk
   the computer side is asked; the user's own team is the user's call (the owner, 2026-12-18: warnings,
   never a block a real league would not make).
   **Follow-up: draft-day trades** (2026-12-19; the draft-day design doc's changes 1 to 4 and three real
   behaviors, owner's yes 2026-12-19 00:08Z). Our teams made 17.3 picks-only trades on draft day against
   the real 32.1 (2016-25), short after round 1. Changes (`trades/draftDay.ts`):
   - Phone time on the draft clock: any team whose pick is within an hour of the real draft clock may
     call (`DRAFT_TRADES.phoneMinutes`; `DRAFT_CLOCK` 10, 7, then 5, and 4 in round 7: six picks back in
     round 1, fifteen in round 7), in place of the eight-pick window; no limit on trade-ups a team (was
     two).
   - A true read of whether his man lasts: the survival read counted from our own drafts (the chance each
     pick before its turn takes him, by his place on the consensus board among those left and how deep
     into the draft it is), and the read of its best man left follows the same chances down its own
     board, in place of "everyone picks in the media's order". Counted on today's boards: it is refit
     when the draft's boards change.
   - Next year's pick on the market marked down once (the Market chart's yearly markdown, about a round),
     not again for doubt about where it lands (`takenShare` stays for picks two drafts off).
   - Know who's ahead: a pick whose team the public sees needing a man's position counts for more in the
     read (`needLift`, COUNTED from our drafts: 3.3 times in rounds 1-3, 1.95 in rounds 4-7, for men below
     the first 25 left), the league's mean kept at one pick.
   - Move up as late as is safe (`waitsAPick`): a team with picks to go lets this one pass while the chance
     the team on the clock takes its man, times what losing him costs, is less than what moving up a pick
     later saves.
   - A pick today over next year: the team on the clock counts next year's pick at `today` (0.6) of its
     worth and its price; teams offer next year's picks alone (REAL: 82 of 83 coming picks in draft-day
     trades of 2016-25), at most one in a deal.
   - **The price, changed from the design doc** (which kept the price rules): both sides price on the
     Market chart. The team moving up pays at most the pick's price on the Market chart times its read of
     its man (was its own chart's worth), and gives its next pick and up to two more (was one more).
     Neither side haggles over a small gap (`draftSlack`: 1.75% of the price or one of the draft's last
     picks, whichever is more). Of the deals that work, the simplest tier goes, the cheapest to the caller
     of those with each pick in it counting the gap. Why: every GM's own chart is flat after round 2 (the
     surplus a pick brings over its rookie pay weighs most there: at pick 102 the surplus chart reads 0.24
     of pick 1, the Market chart 0.03), so a team moving up on its own chart never gave two of this draft's
     picks for one; it swapped two for two (80% of our deals in rounds 2-3, real 13%) or reached for next
     year's picks, and rounds 2-7 stayed near a third of real.
   The worry line rose from 0.25 to 0.4 and the phone time is an hour, not the doc's 80 minutes (both
   CHOSEN, tuned with the gap's share and `today` against the real counts on 4 seeds of 2 drafts). On 4
   seeds of 10 seasons with step 7's rules (before = main 525c81e): picks-only trades on draft day 17.3 a
   draft before, 34.3 after (real 32.1, range 24-41): round 1 6.4 and 6.3 (5.3), rounds 2-3 5.8 and 11.8
   (12.8), rounds 4-7 5.1 and 16.1 (14.0), with next year's pick 2.5 and 6.2 (7.6); jumps a median 6, 11
   and 12 picks (real 5.5, 8, 13.5); 12% of the teams that moved up did so three times or more (real 11%);
   sellers got a median 1.00 of the Market chart's price in every round group (real 1.00 to 1.04; before
   1.02 to 1.03). Trades a season 75.0 and 93.3 (real 85.3); 14 of the grade's 15 counts in the real range
   (13 before); the league's health and shape the same. The style check (drawn and flipped) leans
   traditional on wins on main already (-0.13 a season, standard error 0.045; here -0.12, 0.047; step 7's
   code -0.03, 0.14), and the draft-day deals move under 0.001 of pick 1 a team-season between the styles,
   so the lean is not this change's and wants its own look. Time the same (439 s against 433 s for two
   seasons of one seed side by side). Still off: jumps bunch at the phone time's edge (rounds 4-7: the
   middle half all at 12 picks, real 8 to 25); three picks for one is common early (round 1 46%, real 25%;
   rounds 2-3 43%, real 10%); next year's pick is the round got or later where real teams give the round
   got or one better, and our teams never give next year's pick alone (real: 11% of the deals in rounds
   4-7); one man for picks alone stays high (39.4 before, 39.8 after, real 13-36), a drift of the
   picks-sent-back follow-up over ten seasons.
   **Follow-up: the second pick** (2026-12-24; owner's yes 18:01Z). One man for picks alone was the grade's
   one count out of the real range after the draft-day follow-up: 39.8 a season against 26.4 (range 13-36,
   2016-25), with picks both ways 10.4 against 17.6. Our teams sent two picks in 26% to 29% of the first
   kind (real 12%), most often a seventh-rounder with next year's seventh or sixth, where real teams sent
   one pick and took a later one back. Every GM's own chart is flat late (on a typical GM's, pick 230 is
   worth 0.023 of pick 1 and the draft's last pick 0.0225), so two late picks were often the cheapest way
   to meet a small price. Now the second pick in a package costs its payer his own worth of the coming
   draft's last pick on top (0.018 to 0.027 of pick 1 by his style): one pick fewer to use or to deal
   later, and one more piece to agree on; the receiver's ask counts the open market's worth of that pick on
   top (`SECOND_PICK` in `trades/market.ts`, CHOSEN as one last pick: the unit, not fitted). A man with one
   pick carries one pick. Two tries before it, on 4 seeds of 2 seasons (main 75e8ff93): the open market's
   worth of the last pick (0.00128, under a tenth of any GM's own) moved nothing (alone 40.1 to 40.0, two
   picks 26% to 23%); the GM's own worth on a man with a pick too cut player swaps from 7.0 to 4.1 a season
   (real 7.3), so the cost stays on picks. On 4 seeds of 10 seasons with step 7's rules (before = main
   3d8455b2): one man for picks alone 40.3 a season before, 33.2 after (real 26.4, range 13-36), picks both
   ways 10.3 and 13.8 (real 17.6), two picks in 30% and 13% of the first kind (real 12%); one man and picks
   50.6 and 47.0 (real 44.0); player swaps 7.6 and 8.8 (real 7.3); trades a season 91.3 and 88.3 (real
   85.3); every one of the grade's 15 counts in the real range (14 before); draft day and the windows about
   the same; the league's health the same (summers under 53 men 0 and 1, T27 at 51 in 2027; dead money
   10.1% and 10.0% of the coming cap; seasons over the coming cap 15.5% and 15.3%). The style check (drawn
   and flipped, 4 seeds of 10 seasons) stays even on all five measures: wins +0.03 a season for the
   analytic GMs (standard error 0.04; main a6d89ff -0.03, 0.03), playoff places -0.004 (0.011), cap used
   and dead money next year 0.000 and -0.002 of the cap, trade value got less given +0.005 of pick 1
   (0.009); the analytic side won more games in 36 seasons of 80, the traditional in 42; the flipped run's
   health the same (no summer under 53 men, dead money 10.0%, over the coming cap 16.4%). Still off: the
   season's trades with a player stay high (17.9 and 18.1, real 13.9, in range), and a pick sent alone is a
   seventh-rounder more often than real (49% of them, real 40%).
   **Follow-up: the read on the media board** (2026-12-25; counted once on the draft thread's final boards,
   as agreed when draft-day trades were built). The draft's public board now weighs each position's value
   as the teams do, and round 1's position values are refit on it (ADR-086 §18). Changes:
   - The read grades men as the draft does. The draft picks with each man on his position's scale
     (`draftRate`, ADR-086 §15), but the draft-day trades' read (which man a team takes, what it needs) and
     the draft buzz read the plain overall, so the man the read expected a team to take was not always the
     man it took (the draft thread's find). The draft now shows a trade hook its own grade
     (`OnTheClockView.rate`), and the buzz days read the same (`trades/steps.ts`); the character read stays
     on the plain overall, as the draft's does.
   - The need lift counted again (`needLift`): a team the public sees needing a man's position took him 3.7
     times as often as the rest in rounds 1-3 and 3.4 times in rounds 4-7 (eight seeds' two drafts, the
     picks traded on the day left out; 3.2 and 3.2 with the day's trades held off), about as much at the
     top of the board as further down (3.1 to 4.4 by place in rounds 1-3). First counted on the raw board
     and the plain overall: 3.3 and 1.95, below the first 25 left only. With the board weighing position
     value, what parts a team's pick from the board is mostly need, at the top too, so the 25-place cut is
     gone.
   - The survival read holds and stays as counted. Within the phone time, where the read says under 20%
     (9% on average) a team's own man went before its turn 8% of the time in rounds 2-7, and where it says
     20% to 40% (26%) he went 24% (31,335 team-picks); round 1 reads a few points low (13% and 34% went
     where it says 11% and 28%), and a count with the day's trades held off reads it a little high (9% and
     23%).
   - The worry line from 0.4 to 0.5 (CHOSEN). On the media board a team's own man sits higher among the men
     left, so the read sees him in more danger: picks-only trades on draft day rose from 32.5 a draft on the
     raw board to 42.5 on the media board (real 32.1, range 24-41), and to 45.5 with the need lift at every
     place (4 seeds of 2 drafts); 0.5 makes 32.0 there.
   On 4 seeds of 10 seasons with step 7's rules (before = main a9f11234, the media board): picks-only
   trades on draft day 42.5 a draft before, 31.5 after (real 32.1, range 24-41): round 1 8.3 and 7.0
   (5.3), rounds 2-3 15.6 and 12.5 (12.8), rounds 4-7 18.6 and 12.0 (14.0), with a later draft's pick 7.4
   and 4.8 (7.6); trades a season 101.0 and 91.5 (real 85.3); first-round picks traded before the draft
   12.8 and 11.4 (10.7); round 1's positions about the same (quarterbacks 3.75 and 3.92 a draft, edge
   rushers 4.33 and 3.92, defensive backs 5.80 and 6.25). 14 of the grade's 15 counts in the real range
   before and after: draft day was the one out before; after, one man for picks alone sits just over the
   top (35.6 before, 36.5 after, range 13-36; 33.2 on the raw board in the second pick's runs), a move
   inside the runs' noise (a standard error of about one a season). The league's health the same (two
   summers under 53 men each, the lowest 51 and 50; dead money 10.3% and 10.1% of the coming cap; seasons
   over the coming cap 17.2% and 16.2%). Four more seeds played after give the same: draft day 30.0 a
   draft, one man for picks alone 36.4. The styles (§3.3, each seed played as drawn and flipped): on the
   first 4 seeds analytic GMs won 0.21 more games a season than traditional ones after (standard error
   0.06; before -0.09, 0.08), though the day's deals move no value between them (under 0.0006 of pick 1 a
   team-season) and the gap does not grow with how far a GM leans; the 4 more seeds gave +0.05 (0.14), and
   all 8 are balanced on every measure (wins +0.13, 0.08; playoff places +0.02, 0.02; trade value got less
   given -0.009, 0.006), so the first 4 read as the runs' noise. Still off: next year's pick in draft-day
   trades (4.8 a draft, real 7.6; `today` was tuned on the raw board), rounds 4-7 a little short (12.0,
   real 14.0) and round 1 a little busy (7.0, real 5.3), and one man for picks alone (above).
8. News, rumors, fan demands (`narrative`).

## 11. Contracts edits (approved 2026-11-07 15:28Z, made)

- **X1** Trade events: `TRADE_CALL` (direction, pieces asked about), `TRADE_OFFER` (pieces, reasons),
  `TRADE_AGREED`, `TRADE_PHYSICAL` (result), `TRADE_ADJUSTED`, `TRADE_VOIDED` (reason, pretext flag);
  `TRADE_EXECUTED` grows to `{ tradeId, pieces, capMoves }`.
- **X2** Types `TradePiece` (player or pick, from, to, any condition) and `TradeTalk` in `league.ts`.
- **X3** `PlayerContract.noTradeClause?: boolean`.
- **X4** Save: open talks, pending physicals, leaked findings.

Open keys with no edit: `pickCurve`, `futurePickDiscount`, `frontOfficeStyle`, `tradeStyle` (step 6a) on a GM's ratings; ledger moves as free strings.

- **X5 (proposed 2026-12-16; owner's typed yes 2026-12-18 01:08Z, "Yes, make contracts edit X5"; made):**
  a draft-buzz news item, so trades and the news read one story of the coming draft: event
  `DRAFT_BUZZ { draft, prospects: { player, position, from, to }[], needs: { team, positions }[] }`,
  the prospects seen as early picks with their projected range of overall picks, and the teams seen to
  need a position. A public read, not the truth. Needed by the quarterback ransom (§4c), step 5b.
- **X6 (proposed 2026-12-18 12:40Z; owner's typed yes 13:34Z, "yes to X6"; made):** how a talk ended,
  so the GMs' patience survives a save and the news can tell it: `TradeTalk.ended?: { by?: TeamId;
  reason: TradeTalkEndReason; at: CalendarStamp }` with `TradeTalkEndReason` = `"NO_DEAL" | "LOWBALL"
  | "EXPIRED" | "WINDOW_CLOSED" | "VETOED" | "VOIDED"`, and an event `TRADE_TALKS_ENDED { talk, teams,
  by?, reason }`. It answers §12's later item: the computer teams' talks that end with no trade are told
  too.

## 12. Open questions and later items

- **Later (owner, 2026-11-07 15:41Z):** a news event for talks that end without a deal (both walk
  away, or the window closes). Not in X1; a small contracts petition when the news needs it. Made as
  X6 (§11), 2026-12-18.


None. W was ruled by the owner 2026-11-07 15:14Z: the newest draft opens when the draft starts (§4b).
