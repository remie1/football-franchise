# ADR-101: Game day: home field from real causes, familiarity, and the locker room on the field

- **Date:** 2026-12-18
- **Proposed by:** Orchestrator, for `franchise` (familiarity, rest from the schedule, how loud each
  crowd is, the game-day input it builds), `engine` (reading that input through rolls it already
  makes or its spec already names), `narrative` (the weekly reading of the room, built by the
  storylines thread) and `calibration` (the checks). Thread "Upsets and collapses".
- **Status:** proposed. Design only. The owner's answers 1a, 2a, 3a, 4a and 5a of 2026-12-18 12:49Z
  set its direction (§2); the owner answered Q1 to Q5 (§12) at 13:50Z the same day (1a, 2a with real
  stadiums matched to ours, 3b, 4a, 5a), and at 23:49Z ruled that stadiums mirror what real crowds do
  to visiting teams, which is the same everywhere (§4.1, §4.4).
- **Plan doc (plain words, with the real counts and the questions as put to the owner):**
  https://claude.ai/artifact/DkbZDYaschkj7Ro2NL8V7F
- **Origin:** the owner's research ask of 2026-12-16 ("why the best teams win too often") and the
  owner's answers of 2026-12-18 12:49Z, quoted in §2.

> Phase note: nothing here touches engine, playbook, play-caller or calibration measurement code,
> or moves any number or seed. Engine and play code stay frozen while the pocket fix (ADR-089) is
> measured; every build step of §11 comes after it, behind its own switch, off by default.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| Real home margin +2.24 a game (2002-2024), 2.03 (2021-2024); 2020 +0.14 against 2.33 in the other seasons; 2019 near 0 | nflverse `games.csv`, my count 2026-12-18 (plan doc, "What the measurements found") | COMPUTED |
| Real rest: home side 3+ days more rest wins by 3.30, within 2 days 2.25, road side 3+ days more 1.20 | nflverse `games.csv` rest columns, 2002-2024, my count | COMPUTED |
| Real schedule 2021-2024: 18-19 Thursday and 17-21 Monday games a season; 32-38 weeks of 4 days' rest or less a season, spread over 26-32 teams; 21% of games have a rest gap of 3+ days between the teams | nflverse `games.csv` weekday and rest columns, my count | COMPUTED |
| Our schedule plays every game on day 7 of the week, so rest differs only around byes | `franchise/src/schedule/buildSchedule.ts:29` (`GAME_DAY = 7`) | COMPUTED (read) |
| Our home margin +0.31 (injuries and growth on), +0.25 (both off) | 40 single seasons on main 948690e, seeds spread-1 to spread-20, my count | COMPUTED |
| Road teams draw 7% more flags; neutral zone infractions by the road defense 1.62 times, delay of game by the road offense 1.26 times, both gone in 2020 without fans; road defense pass interference 1.14, defensive holding 1.11, illegal contact 1.29, which stayed | ADR-093 §6.4 and its real-numbers page, Table 7 | REPORTED (ADR-093, computed there) |
| Road pre-snap fouls 2.33 a team-game against 2.15 at home (+8%), all fouls +6%, after-the-whistle fouls +14%; in 2020 pre-snap +5%, all +7% | nflverse play-by-play 2013-2024, my count | COMPUTED |
| The engine spec's crowd noise: noise adds +10, +20 or +25 to the communication checks (snap count jumps, audibles, protection calls, the defense's adjustment calls), mostly against the road offense | `docs/design/match-engine.md` §16.3 | COMPUTED (read) |
| Crowd noise is not built; every noise term reads 0 | `engine/src/game/stem.ts:25`, `:64` | COMPUTED (read) |
| The engine already reads passer-receiver chemistry (ADR-008): 0-100, 50 neutral; anticipation moves by (level - 50) / 5, so ±10 against a target of 55; +5 accuracy at 65 or more; the back-shoulder throw's -10 below 65 is wired but dormant | `engine/src/tunables.ts` (`chemistry`), `engine/src/chemistry.ts`, `resolve/anticipation.ts` | COMPUTED (read) |
| Nothing fills the chemistry table today, so every pair reads 50 | grep of `franchise/src`, `calibration/src`, `host/src` for `ChemistryTable`: no producer | COMPUTED (read) |
| Seats on a staff: head coach, OC, DC, special teams coordinator; no position coach holds a seat | `franchise/src/staff/tables.ts:9` | COMPUTED (read) |
| Teaching is a coach rating ("Playbook install rate") and today sets how fast a DC's players learn his disguises | `contracts/src/registry.ts:292`; ADR-075 §4.5 (owner Q4, 2026-10-16) | COMPUTED (read) |
| Football IQ is a quarterback-only rating; Awareness and Discipline belong to every player | `contracts/src/registry.ts:68`, `:72`, `:130` | COMPUTED (read) |
| A foul is rolled `d100 + Discipline ÷ 5` against its family's number; personal fouls add Volatility | ADR-093 §3, §8 (line 315) | REPORTED (ADR-093's design; built in part) |
| In-game tiredness is designed (ADR-097 §4.1) and not built | ADR-097 §6 | COMPUTED (read) |
| Real continuity, 2014-2024 (352 team-seasons): returning snap share 68% (10th to 90th percentile 53% to 80%), 60% with a new head coach; correlation with last season's wins +0.61; +0.75 wins next season per 10 points of share beyond last season's record; +0.4 points a game beyond the closing line per 10 points over a season (+0.6 in weeks 1-4); weeks 1-2 play 1.5 points a game per 10 points (±0.5) below the team's own level, nothing measurable from week 3; a new head coach adds +0.4 (±0.8), no dip of its own | nflverse snap counts 2013-2024 and `games.csv`, my count 2026-12-18 | COMPUTED |
| Real losing streaks (6,270 team-games, 2013-2024): entering on 3+ straight losses, pre-snap fouls 2.7% fewer (±2.8%), after-the-whistle fouls 3.4% fewer (±5.8%), all fouls 1.8% fewer (±1.8%), turnovers 1.7% fewer (±3.6%) than in the team's other games that season, the streak games left out of the comparison | nflverse play-by-play 2013-2024, my count | COMPUTED |
| Real late-season fade (2002-2024): second half (weeks 11+) minus first (weeks 1-8), bottom fifth -1.16 (±0.59) points a game, top fifth +1.53 (±0.62); slope +0.135 (±0.043) per point of strength; the closing line expects a little more than happens (-0.095 ±0.040) | nflverse `games.csv`, my count | COMPUTED |
| Our league, 4 runs of 6 seasons (seeds d5b-t1 to d5b-t4, growth and injuries on, the young-man lineup looks on): returning share 55% (43% to 68%); correlation with last season's wins +0.07; continuity predicts nothing (+0.05 wins per 10 points); fade slope -0.03 (±0.07) | `runCapCheck` walk on main 948690e, my count | COMPUTED |
| A season's point margin is about 40% team strength in ours and about 70% in real football | worked out from the spread of season margins and of single games (reliability), not counted game by game | COMPUTED (derived) |
| Real preseason win totals (2003-2020) miss by 2.76 wins (2.93 in 17-game terms) | nflverse nfldata `win_totals.csv` | COMPUTED |
| The road offense against the home offense in the same games, a team-game, with fans (2013-2024 without 2020) and in 2020 without fans: delays of game 1.41 and 1.03 times; false starts 0.96 and 1.16; illegal formation, shift and motion 1.07 and 0.97; too many men and illegal substitution 1.10 and 0.95; the road defense jumping (offside, neutral zone, encroachment) 1.22 and 0.94 | nflverse play-by-play 2013-2024, my count 2026-12-18 | COMPUTED |
| Building to building (a building is a home team in its stadium): odd seasons against even seasons, road false starts r +0.12, road delays of game r -0.07, the road defense jumping r +0.39 (and +0.30 between seasons with fans and 2020); the home edge in points shows no spread between buildings beyond chance (2002-2024) | same, and `games.csv` with each team-season's strength fitted | COMPUTED |
| Late in the season (week 9+), with each team-season's strength and form fitted: a home team at .600 or better entering plays +0.64 points (±0.58) above its usual home edge, one at .400 or worse -0.01 (±0.58); playoffs +0.67 (±0.93); division games -0.84 (±0.35); night games -0.08 (±0.45). Road delays of game against the home team's: contending home team 1.48 times, losing 1.26, playoffs 1.57, division games 1.27 against 1.50 in the rest | `games.csv` 2002-2024 and play-by-play 2013-2024, 2020 left out, my count | COMPUTED |
| Verified crowd-noise records: Arrowhead Stadium (Kansas City) 142.2 dBA on 29 September 2014, Lumen Field (Seattle) 137.6 dBA on 2 December 2013, both Guinness record attempts | Guinness World Records news, 2 October 2014 | REPORTED |
| College stadiums' own home edges are mostly chance (156 stadiums, 2005-2023: split-half r 0.148) | Wharton Sports Business, 2024 | REPORTED |
| Every size, cap and threshold in §4 to §8 | — | CHOSEN, provenance NONE; tuned against §10 |
| The names of the new fields and events (§9) | — | CHOSEN, provenance NONE |

## Conjoined mechanisms

Three things are designed here, and each has parts that are separately priceable:

- **Home field:** the crowd, rest and travel (the officials' lean is ADR-093's, ruled and built
  with the officials). Measured alone and together: crowd alone, rest alone, both, each beside
  ADR-093's lean.
- **Familiarity:** knowing the system and knowing each other. The real counts show no early dip for
  a new head coach beyond what the men explain, so the system part is expected to be small; that
  is a finding to confirm, not an assumption. Three arms: system alone, teammates alone, both.
- **The room:** its discipline side and its focus side. Three arms, against two different real
  counts (fouls on losing streaks; the late-season fade).

Every arm also runs with its switch off, where the golden games must not move.

## Implied scope

- **ADR-097 §4.5's continuity cost** (the coaches weigh what a substitution costs on jobs that work
  in step) is the in-game face of knowing each other. When both are built it should read the pair
  familiarity of §5.2 rather than a fixed cost. `unruled`.
- **Position coaches** hold no seat today. If seats are added, a position coach's Teaching would set
  his own group's learning (§5.3). `unruled`.
- **Scheme fit** (the plan doc's Q4): a play-caller's system favoring certain skills, so a castoff
  can be revived by a new coach. Ruled yes (Q4 a, 2026-12-18): its own note after this one, built
  after familiarity.
- **The preseason outlook** (answer 5a) is built with the GM evaluation work, in its own note. Its
  real targets are counted in the plan doc. `unruled` here.
- **Who teams keep.** Our teams keep 56% of last season's snaps (real 68%) and keep the same share
  of their 22 most-used men whatever their record (real good teams keep 75%, bad teams 67%). That is
  a main reason good years don't carry over, and it belongs to the GM evaluation work, not here.
- **Shutting down hurt stars in a lost season** is one possible cause of the real fade (§6.2), a
  coach and GM decision. `unruled`.
- **Weather and altitude** (`match-engine.md` §16.1) and **travel distance and time zones** are not
  counted yet. `unruled`. Each team's stadium as data (a made-up name and its build, §4.4) waits for
  what reads it: weather and the stadium scenes (ADR-099).
- **"Too few really bad teams"** stays on hold, as the owner asked (2026-12-16).

## Subject condition

This note designs a game-day input (§9, G1), a familiarity record (G2) and a learning rating (G4)
that nothing uses yet. A subject appears when the engine's first roll reads a field of the game-day
input: the crowd's noise term in the snap count roll (§4.1), which today reads 0.

## 1. Need

Over 23 real seasons our best team turns out fine (13.7 wins with injuries on, real 14.5). What is
off (plan doc, "What the measurements found"):

1. **Upsets are blowouts.** Half of real games are decided by one score; one in six of ours. That is
   engine work, handed to the pocket-fix work as targets, not this note.
2. **There is no home field:** +0.3 points against a real +2.2.
3. **Good years don't carry over** (correlation 0.16, real 0.34), mostly because a season in ours is
   more luck than strength (item 1's cause), partly because our teams don't keep their good men.
4. **Nothing in a game knows that men are new together, or that a room is broken.** Real teams that
   changed a lot start slow, and a few real rooms break each season.

This note covers items 2 and 4, the owner's answers 2a, 3a and 4a.

## 2. The owner's answers (2026-12-18 12:49Z)

> "1. A 2. A 3. A, but also the players and assistant coaches should have skills that impact how
> quickly they're able to get on the same page 4. A, also this should be woven into our interactive
> storylines. Allow options to surface that allow the player coach to make decision that either
> reduce the amount of harm from a fraying locker room, or even increase the unity and
> effectiveness. [...] 5. A. We should find ways for all of these various outcomes to happen."

| Q | Answer | Where |
|---|---|---|
| 1 | a: measure first | the plan doc's counts; §10 here |
| 2 | a: home field through real causes, never a points bonus | §4 |
| 3 | a: familiarity, plus player and assistant-coach skills that set how fast it grows | §5 |
| 4 | a: the room touches only focus and discipline, plus choices in the storylines | §6 here; the room itself and the choices are the storylines thread's (split agreed 2026-12-18) |
| 5 | a: the preseason outlook from what people can see | the GM evaluation work |

The second round, on §12's questions (2026-12-18 13:50Z):

> "1. A 2. A, see what you can find out about crowd noise at real stadiums and try to match them up
> to our stadiums 3. B 4. A 5. A"

On the stadium findings (2026-12-18 23:49Z):

> "We should be mirroring the real-time effects of stadiums on visiting teams, not necessarily the
> perceived causes of those effects. So, if you say that the crowd effect is equal everywhere then
> our game should reflect that."

## 3. What the real counts say, beside ours

| | Real | Ours |
|---|---|---|
| Home team's margin | +2.2 (2021-24: +2.0) | +0.3 |
| Road pre-snap fouls against home | +8% | fouls not in games yet (ADR-093) |
| Road delays of game against the home offense's | 1.41 times (2020 without fans: 1.03) | no crowd yet |
| Road false starts against the home offense's | 0.96 times (2020: 1.16) | no crowd yet |
| How much one stadium's crowd differs from another's | too little to measure in 12 seasons | every stadium the same |
| Home edge in division games | 0.84 points smaller (±0.35) | not modeled |
| Snaps kept from last season | 68% | 56% |
| Correlation of keeping men with last season's wins | +0.61 | +0.07 |
| Early-season dip, per 10 points less returning | 1.5 points a game, weeks 1-2 | not modeled |
| Fouls entering on 3+ straight losses | no change (2.7% fewer, ±2.8%) | fouls not in games yet |
| Late-season fade, slope per point of strength | +0.135 (±0.043) | -0.03 (±0.07) |

## 4. Home field from real causes (answer 2a)

The target is a home edge of about 2 points from causes, never a bonus. If the causes come up short,
we find the missing cause.

### 4.1 The crowd

What the real counts show, the road offense against the home offense in the same games (play-by-play
2013-2024, a team-game; 2020, without fans, kept apart as the check):

| | With fans | 2020, no fans |
|---|---|---|
| Delays of game | 1.41 times | 1.03 |
| False starts | 0.96 times | 1.16 |
| Illegal formation, shift, motion | 1.07 | 0.97 |
| Too many men, illegal substitution | 1.10 | 0.95 |
| The road defense jumping (offside, neutral zone, encroachment) | 1.22 | 0.94 |

So the crowd works through the snap count, and the pattern is the silent count's. Noise sends the
road offense to a silent count, which protects it from false starts but slows it down (more delays of
game, more substitution and formation slips) and leaves it no hard count to draw the home defense
offside. The home offense keeps its cadence, so the road defense jumps more, and the home offense pays
with a few more false starts of its own. (An earlier draft of this note had noise raising the road
offense's false starts; the counts say otherwise.)

- **What it does in the engine:** it sets how strongly the silent count binds the road offense and
  how loud the communication checks of `match-engine.md` §16.3 are against it (the audible, the
  line's protection calls, the play clock). ADR-091's stem roll and ADR-092's count roll already carry
  a noise term, which reads 0 until this is built; ADR-091's silent count on the road is designed.
- **The same in every stadium** (the owner's ruling, 23:49Z): the game mirrors what real crowds do to
  visiting teams, not the reasons people give for it. The counts can't tell one building's crowd from
  another's (§4.4), so every home crowd has the league's effect, the table above.
- **Mood and occasion:** by the same ruling they don't change the crowd's effect either, because the
  counts can't show them. Late in the season a contending home team's edge runs +0.64 points (±0.58)
  above its usual and a losing one's -0.01 (±0.58), each team's strength and form held fixed;
  playoffs +0.67 (±0.93); night games -0.08 (±0.45). Road delays of game run 1.48 times the home
  team's in contenders' buildings, 1.26 in losing teams', 1.57 in the playoffs. None clears its
  margin of error; if a longer count ever shows one, it goes in then.
- **The road team that comes every year:** division games carry 0.84 points (±0.35) less home edge,
  and road delays of game there run 1.27 times the home team's against 1.50 in other games. A road
  team's knowledge of the building, from its visits in recent seasons, shrinks the crowd's effect on
  it (with §5's familiarity).
- **Sized to:** the table above, and the 2020 check: with the crowd off, every ratio near 1.

### 4.2 The officials' lean

ADR-093 Q5, ruled: the road defense's judgment calls (pass interference, defensive holding, illegal
contact) sit 1.1 to 1.3 times the home defense's. Nothing new here; it counts toward the 2 points.

### 4.3 Rest and travel

- **Rest:** a team with three or more extra days of rest wins by about a point more than usual; the
  side with less rest loses about that much (my count). Franchise turns rest days into a starting
  freshness, which ADR-097's in-game tiredness reads (so this waits for ADR-097).
- **The schedule:** ours plays every game on day 7, so rest differs only around byes. Real seasons
  have 18-19 Thursday and 17-21 Monday games, nearly every team has one short week, and 21% of games
  have a rest gap of 3 or more days. Q5 a (ruled): add them, about as many as the real schedule, each
  team about one short week a season.
- **Travel:** distance and time zones are not counted yet (Implied scope).

### 4.4 Real stadiums, and ours (the owner's ask to match real stadiums to ours)

Each of our teams stands in for a real team by slot (T01 to T32, ADR-079), so each of our stadiums is
modeled on its real counterpart's building. Its name is made up later with team identity (ADR-099);
the real names below are the source only, and real data reaches the league file only through the
stand-in importer (Iron Rule 7).

What real stadiums show:

- **Records:** the two verified crowd-noise records are Guinness record attempts: Arrowhead Stadium
  (Kansas City) 142.2 dBA on 29 September 2014 and Lumen Field (Seattle) 137.6 dBA on 2 December
  2013. Other published stadium figures mix peaks, averages and fans' phone readings, so they can't
  be compared with each other.
- **The counts can't tell buildings apart:** a building's road false starts in odd seasons predict
  its even seasons at r +0.12, its road delays of game at -0.07, and the home edge in points shows no
  spread between buildings beyond chance over 2002-2024. A college study (Wharton, 156 stadiums,
  2005-2023) found the same: split-half r 0.15, "likely due to chance".
- **Famous buildings don't stand out:** Kansas City's visitors false start the least of any building
  (0.93 of average after shrinking for chance), Seattle's a little more than average (1.07). Roofs
  don't sort them either: fixed-roof buildings sit at or below average, retractable roofs a little
  above.
- **The one steady building signal belongs to the home quarterback:** how often the road defense
  jumps at a building holds from odd to even seasons (r +0.39) and survives the empty 2020 season
  (r +0.30), so it is the home offense's hard count (ADR-092), which travels with the quarterback, not
  the building.

So a stadium's loudness is reputation, and its effect on visiting teams is the league's crowd effect,
the same in every building. That is what the game plays (the owner's ruling, 23:49Z): every stadium's
crowd has the same effect, and no record, roof or reputation changes it. Our stadiums still copy their
real counterparts' build (open air, fixed roof or retractable roof), which weather reads once it is
built (Implied scope).

The real columns are each building's factor against the average building (1.00), after shrinking for
chance, 2013-2024 without 2020; they are the evidence for the ruling, not inputs to the game.

| Slot | Our team | Real team | Real building | Build | Verified record | Road false starts | Road false starts and delays |
|---|---|---|---|---|---|---|---|
| T01 | Baltimore Phantoms | BAL | M&T Bank Stadium | open air | - | 1.02 | 1.03 |
| T02 | Cincinnati Comets | CIN | Paycor Stadium | open air | - | 1.08 | 1.03 |
| T03 | Cleveland Foundry | CLE | Huntington Bank Field | open air | - | 1.05 | 1.04 |
| T04 | Pittsburgh Gargoyles | PIT | Acrisure Stadium | open air | - | 1.09 | 1.05 |
| T05 | Houston Firebirds | HOU | NRG Stadium | retractable roof | - | 1.05 | 1.02 |
| T06 | Indianapolis Racers | IND | Lucas Oil Stadium | retractable roof | - | 1.04 | 1.01 |
| T07 | Jacksonville Tarpons | JAX | EverBank Stadium | open air | - | 0.98 | 1.00 |
| T08 | Tennessee Sound | TEN | Nissan Stadium | open air | - | 1.06 | 1.03 |
| T09 | Buffalo Rangers | BUF | Highmark Stadium | open air | - | 1.07 | 1.04 |
| T10 | Miami Surf | MIA | Hard Rock Stadium | open air | - | 1.00 | 1.00 |
| T11 | Boston Blizzard | NE | Gillette Stadium | open air | - | 1.01 | 1.00 |
| T12 | New York Corsairs | NYJ | MetLife Stadium | open air | - | 0.97 | 0.99 |
| T13 | Denver Rush | DEN | Empower Field at Mile High | open air | - | 1.06 | 1.02 |
| T14 | Kansas City Marshals | KC | Arrowhead Stadium | open air | 142.2 dBA (2014) | 0.93 | 0.98 |
| T15 | Los Angeles Barons | LAC | SoFi Stadium | fixed roof | - | 0.97 | 0.99 |
| T16 | Las Vegas High Rollers | LV | Allegiant Stadium | fixed roof | - | 1.02 | 1.02 |
| T17 | Chicago Hellhounds | CHI | Soldier Field | open air | - | 1.00 | 1.00 |
| T18 | Detroit Motors | DET | Ford Field | fixed roof | - | 0.96 | 1.00 |
| T19 | Milwaukee Stars | GB | Lambeau Field | open air | - | 0.94 | 0.99 |
| T20 | Minnesota Centurions | MIN | U.S. Bank Stadium | fixed roof | - | 1.01 | 1.01 |
| T21 | Atlanta Wolves | ATL | Mercedes-Benz Stadium | retractable roof | - | 1.10 | 1.04 |
| T22 | Carolina Rapids | CAR | Bank of America Stadium | open air | - | 0.99 | 1.00 |
| T23 | New Orleans Krewe | NO | Caesars Superdome | fixed roof | - | 1.00 | 1.00 |
| T24 | Tampa Bay Breakers | TB | Raymond James Stadium | open air | - | 0.95 | 0.98 |
| T25 | Dallas Wranglers | DAL | AT&T Stadium | retractable roof | - | 1.08 | 1.04 |
| T26 | New York Empire | NYG | MetLife Stadium | open air | - | 1.02 | 1.01 |
| T27 | Philadelphia Founders | PHI | Lincoln Financial Field | open air | - | 1.09 | 1.06 |
| T28 | Washington Sentinels | WAS | Northwest Stadium | open air | - | 1.00 | 1.01 |
| T29 | Arizona Scorpions | ARI | State Farm Stadium | retractable roof | - | 1.04 | 1.02 |
| T30 | Los Angeles Outlaws | LA | SoFi Stadium | fixed roof | - | 1.00 | 1.00 |
| T31 | Seattle Squall | SEA | Lumen Field | open air | 137.6 dBA (2013) | 1.07 | 1.04 |
| T32 | San Francisco Tremors | SF | Levi's Stadium | open air | - | 0.95 | 0.97 |

Two teams share a building in New York and in Los Angeles. A generated league's teams take the same
32 buildings by slot.

## 5. Getting on the same page (answer 3a)

### 5.1 Knowing the system

Each man has a grasp of his play-caller's system, 0 to 100, offense or defense, 50 being a typical
starter in his second year with that caller. It grows fastest in camp, then week by week in practice
and with snaps. It reads in the communication checks of §4.1 (audibles, protection calls, the
defense's adjustment calls) and in the assignment rolls a play already makes. The real counts give
it a small job: a new head coach adds no early dip beyond what his men's newness explains.

### 5.2 Knowing each other

Pairs of men who share a job on the field: the passer and each target, the linemen passing off
stunts, the secondary calling coverages. A pair's level grows with snaps together, fades slowly
apart, and starts fresh when a man arrives.

- **The passer and his targets:** ADR-008's chemistry table, which the engine already reads
  (anticipation, the +5 accuracy at 65 or more) and nothing fills. Franchise fills it from this
  record. No contracts edit is needed for it.
- **Linemen and the secondary:** the protection and coverage calls of §16.3, read by pair level.

### 5.3 The skills that set how fast it grows (the owner's addition)

- **Players:** a new learning rating (Q3 b, ruled 2026-12-18): how fast a man picks up a new system
  and new teammates. Every player has it, with no position rule, and it sets the growth of §5.1 and
  §5.2. Made-up players roll it; no free real stat measures it, so stand-in players roll it too until
  one turns up (CHOSEN). Contracts edit G4.
- **Coaches:** Teaching ("Playbook install rate"), the unit's coordinator's: the OC for the offense,
  the DC for the defense, the special teams coordinator for his units. Teaching already sets how fast
  a DC's players learn his disguises (ADR-075 §4.5); the sensitivity report must show its two jobs
  separately.
- **Leaders and the edgy coach** (the storylines thread's traits): a leader in a good room speeds up
  his own group's familiarity; an edgy coach installs faster when the room accepts him and slower
  when it doesn't. The storylines thread owns the traits; these formulas are the only place they
  reach the field, so nothing is counted twice (split agreed 2026-12-18).

### 5.4 Reset rules (named, so the storylines thread's choices can cite them)

- **R1 New play-caller:** the system part resets partly. A caller from the same coaching tree keeps
  more of it (staffs carry their lineage); a stranger's system keeps less.
- **R2 A man changes teams:** his pairs start fresh; he brings only what carries over from his old
  system.
- **R3 Time apart:** an injury or a benching fades his pairs slowly.

### 5.5 How big

Sized to the real counts: a team returning 53% of its snaps plays about 4 points a game below one
returning 80% in the first two games, and the gap is gone by about the third game. Over a season the
part beyond visible talent is small: about 0.4 points a game per 10 points of returning snaps, most of
it in the first four weeks. Its bigger effect on carry-over needs our teams to keep their good men
first (Implied scope).

## 6. The locker room on the field (answer 4a)

### 6.1 The input

One reading of the room per team and per group each week, built by the storylines thread from
personality, leadership, the coach's edge and the user's choices. It reads neutral (0) until
personality is built, so nothing changes before then. The storylines thread's ADR-102 step 1 (pull
request #143, merge pending) names it: `LOCKER_ROOM_READ`, a team's room and each group's reading,
-100 to 100 with 0 neutral, once a team a week in the season; no event, or a missing group, reads 0
(§9, G3).

### 6.2 What it changes: only focus and discipline

- **Discipline:** a broken room lowers each man's effective Discipline in the coach's leash
  (ADR-072) and in the foul roll (ADR-093). The real counts cap this: across the league, teams
  entering a game on three or more straight losses commit no more fouls than in their other games
  (pre-snap fouls within 3%), so losing alone must not move it. Only a broken room does (a feud, a
  unit against its coordinator, the wrong mix of leaders), a few rooms a season.
- **Focus:** a split room slips the mental rolls a little (a blown assignment, a missed call). With
  young men getting snaps, injuries, stars shut down and midseason firings, it has to produce the
  real late-season fade: bad teams about 1.2 points a game worse in the second half, good teams about
  1.5 better (slope +0.135). Ours shows none yet, with the young-man lineup looks already on.
- **A united room** works the other way, smaller. Belief never adds speed or strength.
- **Players against an assistant:** his unit's reading drops, so his unit plays sloppier: a real cost
  on the storylines thread's "the players want your coordinator fired" card, whichever way the user
  chooses. Backing him costs only the room: the president never fires a coordinator the head coach
  backs (the owner's Q6 b in the storylines thread, 2026-12-18).

### 6.3 The loop

Losing, fraying and losing more happens in the rooms the storylines break, not in every losing team.
Most of a real collapse plays out in the storylines (trade demands, firings, holdouts), and the
engine part is capped and measured over many seasons before it is switched on.

## 7. One door into the engine

Every cause above reaches the engine through one game-day input, built by franchise before kickoff:

| Field | What it carries | The engine reads it in |
|---|---|---|
| crowd | the home crowd's effect on the road team this game: the same in every stadium, less for a road team that knows the building (§4.1) | the noise term of the snap count, stem and communication rolls |
| each man's system grasp | §5.1 | communication checks, assignment rolls |
| each man's room shifts | focus and discipline (§6) | mental rolls; the leash and the foul roll |
| each man's freshness | rest and travel (§4.3) | ADR-097's starting tiredness |

Pairs travel in ADR-008's chemistry table (passer and targets) and in the same input for the other
pairs. Absent input, or a neutral one, reads exactly as today, the way ADR-008's table did when it
was added: the golden games must not move.

## 8. What stays

The depth chart, morale and its labels, the head coach's leanings, ADR-094's young-man looks and
hot-seat shake-ups, ADR-093's officials and ADR-097's tiredness design. This note adds inputs to
them; it changes none of their rules.

## 9. Contracts edits (proposed; each needs the owner's typed yes at build)

- **G1** the game-day input, on the game's inputs:
  `GameDayContext = { crowd: number; men: Readonly<Record<PlayerId, ManReadiness>>; pairs?: PairTable }`,
  `ManReadiness = { system: number; focus: number; discipline: number; freshness: number }`, where
  `system` is 0 to 100 with 50 neutral (as ADR-008's chemistry) and the other three are signed shifts
  with 0 neutral. Absent = today.
- **G2** the familiarity record in saves (franchise-owned): each man's grasp of his current system,
  and pair levels by job. Absent = everyone neutral.
- **G3** the room reading (§6.1): taken by ADR-102 step 1 (pull request #143) as
  `LOCKER_ROOM_READ { team; room; groups: Partial<Record<PositionGroup, number>> }`, each reading
  -100 to 100 with 0 neutral. This note only reads it; no edit of its own.
- **G4** a learning rating for every player in the attribute registry (the next schema version),
  read by franchise's familiarity growth (§5.3). Every player must carry every active rating (ADR-079
  Q3, held by `generate.test.ts`, `rate.test.ts` and `standinPocketFeelFile.test.ts`), so the build
  step draws it for every made-up man and writes it into the committed stand-in league file in the
  same change. ADR-102's three player ratings take schema version 6 in its step 2 (agreed with the
  storylines thread, 2026-12-18); G4 takes the next free version after the pocket fix.
- **No edit expected** for the schedule's game days (Q5 a): `CalendarStamp` already carries the day,
  and the engine is calendar-blind; franchise turns rest days into freshness.

## 10. Checks (pass marks set before tuning; real counts; none is a stiff rule)

A calibration command counts the real side from nflverse and ours the same way, against the 23
seasons 2002-2024 scaled to 17 games (Q1 a), or the seasons a count has where it starts later:

- Home margin about 2 points (2021-24: 2.0), with ADR-093's road ratios and the road pre-snap gap
  (+8%) once fouls reach games.
- The crowd's road-against-home ratios of §4.1 with fans, all near 1 with the crowd switched off (the
  2020 check); the same effect in every building; division games about 0.8 points less home
  edge.
- Early-season dip: weeks 1-2, about 1.5 points a game per 10 points of returning snaps (±0.5),
  nothing measurable from week 3; no extra dip for a new head coach (within ±0.8).
- Fouls entering on 3+ straight losses: within 3% of the team's other games (pre-snap), within 8%
  (after-the-whistle).
- Late-season fade: slope about +0.135 per point of strength (±0.043).
- Everything switched off: golden games unchanged, same seed, same stream.

## 11. Build steps (after the pocket fix; each its own pull request, behind its own switch, off by default; nothing merges without the owner's yes)

0. The check command of §10, real side first (no game change).
1. The crowd: one league-wide effect and the road team's knowledge of the building; the noise terms
   (with ADR-092's count battle and ADR-093's pre-snap fouls).
2. Rest: Thursday and Monday games (Q5 a), each team about one short week a season as in the real
   schedule; freshness through ADR-097's tiredness once it is built.
3. Familiarity: the record (G2), the learning rating (G4), growth and resets, the coaches' Teaching,
   filling ADR-008's chemistry table, and the reads of §5.
4. The room: reads the storylines thread's reading (neutral until personality); focus and
   discipline, capped.
5. Re-measure the plan doc's whole table over many seasons and bring the owner anything still off.

## 12. Questions for the owner (answered 2026-12-18 13:50Z)

Q1 to Q4 came from the plan doc and Q5 from this note.

| Q | Question | Choices | Recommended | Answer |
|---|---|---|---|---|
| Q1 | Which real seasons do we measure against? | a: 2002-2024, scaled to 17 games; b: 2021-2024 only | a | a |
| Q2 | How loud is each crowd? | a: each stadium's own base, moved by the fans' mood; b: the same everywhere | a | a, refined at 23:49Z: mirror the real effects, which are the same in every stadium (§4.1, §4.4) |
| Q3 | Which rating sets how fast a player learns? | a: Football IQ for every player; b: a new learning rating; c: Awareness | a | b (§5.3, G4) |
| Q4 | Add scheme fit (a castoff revived by a new coach)? | a: yes, its own note after familiarity; b: not now | a | a |
| Q5 | Add Thursday and Monday games, so short weeks and extra rest happen? | a: yes, about as many as the real schedule (each team about one short week a season); b: keep every game on the same day, rest only from byes | a | a |

## 13. Decision

Q1 to Q5 are answered (§12). Pending the owner's approval of this design. Contracts edits G1, G2 and G4
wait for their build steps and the owner's typed yes; G3 is ADR-102's.
