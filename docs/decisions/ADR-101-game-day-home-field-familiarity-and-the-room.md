# ADR-101: Game day: home field from real causes, familiarity, and the locker room on the field

- **Date:** 2026-12-18
- **Proposed by:** Orchestrator, for `franchise` (familiarity, rest from the schedule, how loud each
  crowd is, the game-day input it builds), `engine` (reading that input through rolls it already
  makes or its spec already names), `narrative` (the weekly reading of the room, built by the
  storylines thread) and `calibration` (the checks). Thread "Upsets and collapses".
- **Status:** proposed. Design only. The owner's answers 1a, 2a, 3a, 4a and 5a of 2026-12-18 12:49Z
  set its direction (§2); questions Q1 to Q5 (§12) are open.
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
- **Scheme fit** (the plan doc's Q4): a play-caller's system favoring certain skills. Designed in a
  later note if the owner says yes. `unruled`.
- **The preseason outlook** (answer 5a) is built with the GM evaluation work, in its own note. Its
  real targets are counted in the plan doc. `unruled` here.
- **Who teams keep.** Our teams keep 56% of last season's snaps (real 68%) and keep the same share
  of their 22 most-used men whatever their record (real good teams keep 75%, bad teams 67%). That is
  a main reason good years don't carry over, and it belongs to the GM evaluation work, not here.
- **Shutting down hurt stars in a lost season** is one possible cause of the real fade (§6.2), a
  coach and GM decision. `unruled`.
- **Weather and altitude** (`match-engine.md` §16.1) and **travel distance and time zones** are not
  counted yet. `unruled`.
- **"Too few really bad teams"** stays on hold, as the owner asked (2026-12-16).

## Subject condition

This note designs a game-day input (§9, G1) and a familiarity record (G2) that nothing uses yet. A
subject appears when the engine's first roll reads a field of the game-day input: the crowd's noise
term in the snap count roll (§4.1), which today reads 0.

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

## 3. What the real counts say, beside ours

| | Real | Ours |
|---|---|---|
| Home team's margin | +2.2 (2021-24: +2.0) | +0.3 |
| Road pre-snap fouls against home | +8% | fouls not in games yet (ADR-093) |
| Snaps kept from last season | 68% | 56% |
| Correlation of keeping men with last season's wins | +0.61 | +0.07 |
| Early-season dip, per 10 points less returning | 1.5 points a game, weeks 1-2 | not modeled |
| Fouls entering on 3+ straight losses | no change (2.7% fewer, ±2.8%) | fouls not in games yet |
| Late-season fade, slope per point of strength | +0.135 (±0.043) | -0.03 (±0.07) |

## 4. Home field from real causes (answer 2a)

The target is a home edge of about 2 points from causes, never a bonus. If the causes come up short,
we find the missing cause.

### 4.1 The crowd

- **How loud:** each stadium has a base level (a dome, a famously loud building), moved by the home
  fans' mood (ADR-096): a losing season quiets the building, a playoff race fills it. That is the
  plan doc's Q2 (a, recommended); with b, every crowd is the same.
- **What it does:** it raises the engine spec's communication checks against the road offense
  (`match-engine.md` §16.3): jumping the count (false starts), hearing the audible, the line's
  protection calls. ADR-091's stem roll and ADR-092's count roll already carry a noise term, which
  reads 0 until this is built. The road offense already uses a silent count, so it has no hard count
  to draw the defense offside (ADR-091); that part of home field is designed.
- **Sized to:** the road gaps that vanished in 2020 without fans: delay of game by the road offense
  1.26 times the home rate, neutral zone infractions drawn by the home hard count 1.62 times (ADR-093
  Table 7); and the pre-snap total, +8% on the road (my count).

### 4.2 The officials' lean

ADR-093 Q5, ruled: the road defense's judgment calls (pass interference, defensive holding, illegal
contact) sit 1.1 to 1.3 times the home defense's. Nothing new here; it counts toward the 2 points.

### 4.3 Rest and travel

- **Rest:** a team with three or more extra days of rest wins by about a point more than usual; the
  side with less rest loses about that much (my count). Franchise turns rest days into a starting
  freshness, which ADR-097's in-game tiredness reads (so this waits for ADR-097).
- **The schedule:** ours plays every game on day 7, so rest differs only around byes. Real seasons
  have 18-19 Thursday and 17-21 Monday games, nearly every team has one short week, and 21% of games
  have a rest gap of 3 or more days. Q5 asks whether to add them.
- **Travel:** distance and time zones are not counted yet (Implied scope).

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

- **Players:** a learning rating. The plan doc's Q3 recommends giving Football IQ, today a
  quarterback-only rating, to every player (a), against a new rating (b) or Awareness (c).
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
personality is built, so nothing changes before then. Whichever thread petitions contracts first
names it (§9, G3).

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
  chooses.

### 6.3 The loop

Losing, fraying and losing more happens in the rooms the storylines break, not in every losing team.
Most of a real collapse plays out in the storylines (trade demands, firings, holdouts), and the
engine part is capped and measured over many seasons before it is switched on.

## 7. One door into the engine

Every cause above reaches the engine through one game-day input, built by franchise before kickoff:

| Field | What it carries | The engine reads it in |
|---|---|---|
| crowd | how loud the home crowd is this game | the noise term of the snap count, stem and communication rolls |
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
- **G3** the room reading (§6.1): one number per team and per group a week, 0 neutral. If the
  storylines thread petitions it first, its name and shape stand.
- **No edit expected** for the schedule's game days (Q5): `CalendarStamp` already carries the day,
  and the engine is calendar-blind; franchise turns rest days into freshness.

## 10. Checks (pass marks set before tuning; real counts; none is a stiff rule)

A calibration command counts the real side from nflverse and ours the same way:

- Home margin about 2 points (2021-24: 2.0), with ADR-093's road ratios and the road pre-snap gap
  (+8%) once fouls reach games.
- Early-season dip: weeks 1-2, about 1.5 points a game per 10 points of returning snaps (±0.5),
  nothing measurable from week 3; no extra dip for a new head coach (within ±0.8).
- Fouls entering on 3+ straight losses: within 3% of the team's other games (pre-snap), within 8%
  (after-the-whistle).
- Late-season fade: slope about +0.135 per point of strength (±0.043).
- Everything switched off: golden games unchanged, same seed, same stream.

## 11. Build steps (after the pocket fix; each its own pull request, behind its own switch, off by default; nothing merges without the owner's yes)

0. The check command of §10, real side first (no game change).
1. The crowd: stadium base and fan mood; the noise terms (with ADR-092's count battle and ADR-093's
   pre-snap fouls).
2. Rest: Thursday and Monday games if Q5 is yes; freshness through ADR-097's tiredness once it is
   built.
3. Familiarity: the record (G2), its growth and resets, the skills, filling ADR-008's chemistry
   table, and the reads of §5.
4. The room: reads the storylines thread's reading (neutral until personality); focus and
   discipline, capped.
5. Re-measure the plan doc's whole table over many seasons and bring the owner anything still off.

## 12. Questions for the owner

Q1 to Q4 are the plan doc's, still open; Q5 is new here.

| Q | Question | Choices | Recommended |
|---|---|---|---|
| Q1 | Which real seasons do we measure against? | a: 2002-2024, scaled to 17 games; b: 2021-2024 only | a |
| Q2 | How loud is each crowd? | a: each stadium's own base, moved by the fans' mood; b: the same everywhere | a |
| Q3 | Which rating sets how fast a player learns? | a: Football IQ for every player; b: a new learning rating; c: Awareness | a |
| Q4 | Add scheme fit (a castoff revived by a new coach)? | a: yes, its own note after familiarity; b: not now | a |
| Q5 | Add Thursday and Monday games, so short weeks and extra rest happen? | a: yes, about as many as the real schedule (each team about one short week a season); b: keep every game on the same day, rest only from byes | a |

## 13. Decision

Pending the owner's answers to Q1 to Q5 and the owner's approval of this design. Contracts edits G1
to G3 wait for their build steps and the owner's typed yes.
