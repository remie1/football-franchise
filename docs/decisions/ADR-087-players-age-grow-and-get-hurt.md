# ADR-087: players age, grow and get hurt

- **Date:** 2026-10-23
- **Proposed by:** Orchestrator, for `franchise` (development, aging, injuries), with small parts in
  `attributes` (starting values) and `calibration` (the season runner hands each week's players to
  the game and reports who played)
- **Status:** design ruled by the owner (Q1-Q8, 2026-10-23 18:28Z; follow-ups F1-F3, 20:49Z).
  Contracts edits P1-P6, S1, C1, E1-E5 and D1 approved by the owner's typed yes (2026-10-24
  02:39Z). D1-D4 built and D5a measured 2026-10-24 (PR #35; §11); both switches off by default.
  §12 (aging by ability, with no positions) accepted 2026-11-07, with contracts edits P7, E6, P8
  and W1 approved by the owner's typed yes (2026-11-06 23:20Z; confirmed 2026-11-07 12:15Z).
  NEW-1 and NEW-2 approved by the owner's typed yes (2026-11-14 00:44Z): NEW-1 landed with AB8,
  and NEW-2 is its own step, AB-L.
- **Works with:** "Player draft" (ADR-086: the year turnover, rookies), "Salary cap and contracts"
  (ADR-085: cuts, free agents, injured reserve, replacements; real-player stand-ins), ADR-079
  (absolute ratings, physical ratings pinned to measurements), ADR-080 (coaches), ADR-075 (players'
  `disguise` growth, T7), ADR-078 (calendar), Spec #11 `coaching-staff.md` §4.4 (this ADR builds its
  `DevelopmentTick`), Spec #14 `player-personality.md` (retirement, later), `perception.md`.

> Phase note: Charter §5 places franchise at Phase 4. The owner chose on 2026-10-23 to design this
> now, alongside the ADR-073 tuning, on the same condition as the other parallel threads: nothing
> here touches engine, playbook, play-caller or calibration test-league code, or moves a measured
> number while it is switched off. Taking a player out *during* a game needs the engine and is
> held (§5.2).

## Problem

Today a player is the same player forever. His ratings are minted once (ADR-079) and never move;
he never improves, never declines, never gets hurt. A franchise game needs a 22-year-old corner
who becomes a star, a 31-year-old running back who loses a step, a starter who misses six weeks
and the backup who plays well in his place.

## Provenance of factual claims — REQUIRED

| Claim | Source | Kind |
|---|---|---|
| `PlayerBio.age`, `PlayerBio.weightLb`, `PlayerCondition.injury` (`kind`, `weeksRemaining`, `playable`, `inGamePenalty`), `INJURY_OCCURRED`, `PLAYER_RETIRED`, `CONTRACT_SIGNED`, `PERCEPTION_UPDATED` exist | `packages/contracts/src/players.ts`, `events.ts`, read 2026-10-23 | COMPUTED (read) |
| No package reads `condition.injury`, `condition.stamina` or `inGamePenalty` today | `grep` over `packages/*/src`, 2026-10-23 | COMPUTED (read) |
| `setAttr` rounds every rating to a whole number | `packages/contracts/src/registry.ts` | COMPUTED (read) |
| The registry has 56 active ratings: 15 physical, 29 skill, 11 mental (including `volatility` and `discipline`), 1 knowledge | `registry.ts` | COMPUTED (read) |
| `TrueAttributes` is documented as read only by engine, attributes and calibration | `players.ts` | COMPUTED (read) |
| `contracts.md` §10 lists "any modifier table, target number, or formula" as deliberately absent from contracts | `docs/design/contracts.md` §10 | COMPUTED (read) |
| The generator keeps each player's measurements in `FictionalProvenance.measurements` (typed `unknown` in contracts); it draws each player's numbers from one random stream in a fixed order (measurements, age, ratings, name, draft slot) | `packages/attributes/src/fictional/generate.ts` | COMPUTED (read) |
| Speed, agility and jumping map from one measurement each (speed: 4.22 s = 99, 5.60 s = 0 on a straight line, about 0.72 points per hundredth); strength from bench and weight; acceleration and mobility blend speed and agility plus a per-player offset that is not stored; firstStep, pursuit, power, anchor, armStrength, kickPower and puntPower are drawn like skills | `derive.ts`, `profiles.ts` | COMPUTED (read) |
| Depth charts are ordered once, at generation, by attributes' `overallAt`; nothing re-sorts them. The lineup builder throws `RosterUnavailableError` when it cannot fill a spot; kicker, punter and returner share one pool, so losing the only K or the only P alone stops the game | `generate.ts`, `calibration/src/league/snapshot.ts` | COMPUTED (read) |
| The calendar year is 52 weeks: camp 3, preseason 3, regular season 18, playoffs 5, offseason 23 (4+5+4+4+6); the offseason lengths are placeholders. No preseason games are scheduled | `franchise/src/calendar/clock.ts`, `LeagueRules.weeksPerSeason`, `buildSchedule` | COMPUTED (read) |
| `runSeason` walks day by day to the end of `OFF_SUMMER` only with `through: "YEAR"`; the season command passes no `through`, so it stops at the start of the offseason | `runSeason.ts`, `calibration/src/season/realSeason.ts` | COMPUTED (read) |
| `GameResolver` returns only a `GameResult`; the resolver is built once before the season from fixed squads; season runs build no coaching staff (`makeSave` writes `staff: []`); the season command hands every event to the news desk | `runSeason.ts`, `realSeason.ts`, `main.ts`, franchise save code | COMPUTED (read) |
| Saves store players, but `--load` rebuilds squads from the world seed; resuming replays saved results without calling the resolver; `SaveFile` has no place for events | ADR-079 "Save and load", `realSeason.ts`, `runSeason.ts`, `contracts/src/save.ts` | COMPUTED (read) |
| Spec #11 designs a weekly/offseason `DevelopmentTick`; ADR-075 T7 grows players' `disguise` through it, driven by the defensive coordinator's `teaching` (ADR-075 Q4), in windows spring ~1/4, camp ~1/2, season ~1/4, with no growth in a week a player does not practise (Q7) | `coaching-staff.md` §4.4, ADR-075 | COMPUTED (read) |
| Spec #14 has no retirement section yet | `docs/design/player-personality.md` | COMPUTED (read) |
| Peak ages differ by position (running backs earliest, quarterbacks and kickers latest) | public aging-curve studies of NFL production | REPORTED (approximate; checked in D5b against nflverse snap counts by age) |
| Most NFL injuries happen in games, practice is second, injuries away from football are rare | NFL Injury Surveillance summaries, public | REPORTED (approximate; D3 measures what free data allows) |
| A torn ACL or Achilles commonly costs speed or burst after return, more for older players; a broken hand usually does not; ACL and Achilles returns take about 9-12 months | sports-medicine return-to-play literature, public | REPORTED (approximate; sizes CHOSEN in D3's table) |
| Most NFL careers end without an announced retirement: the player is not signed again | common reporting on NFL careers | REPORTED (approximate; not measured here) |
| Every number in this note's examples and splits (weekly step sizes, the 75/25 aging split, how much a coach adds, how much an ACL costs) | chosen for illustration | CHOSEN — provenance NONE; tuned in D5 |

## 1. The rulings

| # | Owner's answer (Q1-Q8 2026-10-23 18:28Z; F1-F3 20:49Z) | Where |
|---|---|---|
| Q1 | **(b) No ceiling.** "Many things affect how a player grows ... a hidden growth rate, performance, playing time, practice, coaching, and potentially storylines ... none of it ever hits any ceiling other than an attribute hitting 99." | §2. No hidden ceiling or potential; 99 is the only cap. Spec #11's "potential" term is dropped. |
| Q2 | **Ratings change every week**, with larger jumps over the offseason and training camp. A variable from age and experience lets young players improve faster. Injury is a lasting physical modifier depending on the injury (a broken hand doesn't slow a receiver; a torn ACL does). Age weighs more in the offseason because so much time passes. | §3 (weekly), §2.2 (learning rate), §4.1 (aging weighted to the offseason), §5.4 (lasting marks) |
| Q3 | (a) Playing time helps a little. | §2.3 |
| Q4 | (a) Coaches matter, small. | §2.3 |
| Q5 | **Injuries at any time**: in games (highest risk), in practice (second), and away from football in any week, offseason included. | §5. Game injuries are drawn at the final whistle until the engine can take a player off mid-game (§5.2). |
| Q6 | (a) A serious injury can leave a lasting mark. | §5.4 |
| Q7 | **(b) Retirement waits for player personality.** | §6. No general retirement rule; F2 below covers players nobody signs. |
| F1 | **No slope.** "Once a player starts climbing in age, their physical skills start to diminish. Also, young age and inexperience are two major aspects for a player's ratings going up ... once they head into the middle section of their career ... they won't continue to improve as fast ... These two effects help to create a natural curve." Most players don't last 20 years, and after 10 most struggle to keep a roster spot, let alone the game time it takes to improve. | §2.3: no slope; the natural curve comes from aging and the learning rate. The 20-year check (D5b) checks that the league does not drift upward. |
| F2 | **An unsigned player waits up to 2 seasons for a call, then retires; how long depends on his personality.** | §6.1 |
| F3 | **Starters follow the coach's personality**: some stick with incumbents even when a rookie behind them is improving, some lean to any veteran, some are cold and calculating and re-order every week by who looks best. The situation matters, for the owner's own coach as well: open competition for a spot hurts less when a player goes from starting to benched; a starter who returns from injury to find his backup has taken the job is hurt less than one suddenly demoted; a sudden mid-season demotion for no reason can strain the relationship. The same for the owner's team and computer teams. | §3.1. The relationship strain is ruled but waits until players hold views of their coach (ADR-084's later step with Spec #14); this build moves morale and records every change (E5) so the strain can be applied then. |
| Q8 | (a) Off by default until the owner has seen the checks. | §9, D5 |

## 2. Getting better and worse: no ceiling

### 2.1 What each player carries (all hidden)

- **Growth rate**: his own, fixed for life. How much he gets out of what he does. A high growth
  rate turns the same practice, snaps, coaching and workouts into bigger gains, and later slows his decline
  because he keeps adding while his body loses.
- **Experience**: *career snaps* (hidden, they feed his smarts). His credited seasons in the league
  are public and live on his bio (ADR-085 K5, `PlayerBio.creditedSeasons`, which the cap and draft
  threads use for minimum salaries and waivers); development reads them from there.
- **Unshown progress**: ratings are whole numbers, but a week's change is a fraction of a point.
  The fraction is kept per rating and the rating moves when it adds up to a whole point, so small
  weekly steps are never rounded away.
- **His body now**: 40, 3-cone, vertical, bench. His weight is the public listed weight on his bio,
  which changes as he trains.

There is no ceiling. A rating climbs as long as what he does keeps pushing it up, and stops at 99.

### 2.2 Learning rate: age and seasons

Each week's gains are scaled by a learning rate built from age and credited seasons. It is
highest for a young player in his first seasons (a rookie learns fastest), falls through the
mid-20s, and is low but never zero for a veteran.

D5b tuning round 1 (2026-11-01) set the speeds (`LEARNING_RATE`): about 0.58 of the full rate for a
rookie of 22, 0.28 in his second season, 0.19 in his third, and close to the floor, 0.15, from his
fourth. Most of a career's learning comes in the first two seasons. The first speeds (full until 22,
then slowly down to 0.1) let players keep climbing through their mid-20s, about twice the real
league's rise by age, and the stand-in league's average rose 4.4 points in 20 seasons.

### 2.3 What moves each rating

Every rating belongs to one group (all 56 active ratings, plus `disguise` when ADR-075 adds it):

| Group | Ratings | What moves them |
|---|---|---|
| **Body** | speed, agility, jumping, strength | only his body: age, workouts, injury (§4, §5.4). So his ratings and his 40 always agree, as ADR-079 requires |
| **Body plus practice** | acceleration, mobility, firstStep, pursuit (follow speed and agility), power, anchor (follow strength) | the change in his body, plus a smaller share of the practice, play and coaching gains below |
| **Own curve** | armStrength, kickPower, puntPower, stamina, durability | grow a little while young (workouts, practice); hold late (arm into the late 30s, kicking leg into the 40s); stamina fades in the 30s; durability falls with age and repeat injuries (§5.4) |
| **Skills** (29) | accuracy, route running, coverage, blocking, catching, tackling and the rest; `disguise` when it exists | the inputs below; fade slowly in the 30s as learning slows and the body declines |
| **Smarts** | awareness, reaction, decision making, pocket patience, poise, play recognition, instincts, vision, patience, football IQ | the inputs below plus career snaps directly: they keep rising slowly into the 30s, which keeps the clever old safety on the field after his speed has gone |
| **Not moved yet** | volatility, discipline | they are personality; they wait for Spec #14 |

The inputs, each week:

| Input | Example | Notes |
|---|---|---|
| **Practice** | the default week of reps; heaviest in camp and OTAs | a player who doesn't practise (injured) gets no practice gain that week; a limited one gets part. Later the owner's weekly practice plan (install vs reps vs rest) becomes the knob: more reps, more growth and more practice injuries |
| **Playing time** (Q3) | a starter gains a little more than a backup | from the game's report of who played (§10) |
| **Performance** | a corner who wins his matchups gains a little more in coverage; one beaten repeatedly gains less and can slip | from the same report |
| **Coaching** (Q4) | the best staff against the worst is worth about one rating point a year at the full learning rate; with D5b's speeds (§2.2) that is about 0.6 of a point in a rookie's year and 0.3 in his second, so coaches still matter, a little (the `COACHING` table itself is unchanged) | the coordinator on his side of the ball, through his `development` skill (special teams coordinator for K, P, LS). For `disguise`, the defensive coordinator's `teaching`, in ADR-075's windows (spring ~1/4, camp ~1/2, season ~1/4), as the owner ruled there |
| **Storylines** | a mentor taking a rookie under his wing; a player distracted by a contract fight | later, through a channel the story side can write to (its own petition) |
| **Morale** | an unhappy player develops a little slower | later: Spec #14 §3 makes morale a development-rate modifier; not in this build |
| **Wobble** | a small random step each week | from the season seed, so the same seed always gives the same careers |

**No slope near the top (F1).** Every point costs the same wherever a rating stands. What keeps the
league from climbing into the 90s is the natural curve the owner described: the learning rate is
high only while a player is young and new, falls through the middle of his career, and his body
declines with age; and few players keep a roster spot, let alone the snaps that drive growth, past
about ten seasons. The 20-year check (D5b) shows the spread of ratings year by year to confirm it.

### 2.4 Spec #11's development tick

This is Spec #11 §4.4's `DevelopmentTick`. Kept: the coordinator's effect, age, snap experience.
Dropped by Q1: potential. Deferred: the head coach's effect, position coaches (ADR-080 left them
out), scheme fit and Spec #11 §5's style match, each plugging into the coaching input later.
ADR-075 T7 (players' `disguise` growth) plugs into this same week as a skill, as above.

### 2.5 Starting values

**Real-player stand-ins** (the owner's cap-thread ruling: copy the real current NFL in every way
except name and likeness), from free data only:
- *copied*: age, credited seasons, career snaps, listed weight, current injuries, injury history (which sets
  `durability`);
- *estimated*: his body today (his combine or pro-day numbers aged forward from when he tested, by
  §4's curves; for a player who never tested, a typical body for his position, size and age,
  refined by public tracking speeds where they exist); his growth rate (from how his playing time
  and production rose year to year for his age; a rookie or second-year player with no record
  gets a draw typical for his age and draft slot).
Because §4's curves set every veteran's starting speed, they are tuned in D5 before stand-ins are
built.

Where these come from in the stand-in league file (PR #32, `packages/attributes/leagues/standin-2026-10-23.json`,
as of 7d4024c): age and listed weight in the bio; credited seasons in `provenance.creditedSeasons`;
combine drills in `provenance.measurements`, with drills he never ran filled by his position's
average and listed in `provenance.ratings[id].imputed` (those are aged as averages, not as his own
numbers); career snaps, games played over the last five seasons, reserve status and his latest
2026 injury in `provenance.history[playerId]`. Known gaps: snaps before 2012 are missing, so older
veterans' career snaps run low; "games missed" counts healthy scratches as missed, so durability
reads only the games missed while on an injury report or a reserve list; a player on a reserve list
starts out with a length drawn from the reserve type (IR, PUP, NFI, designated to return), and his
latest injury report sets the body part where it is recent enough not to have healed.

**Made-up players** (the generator and the draft thread's prospects): growth rate drawn; career
snaps 0 for rookies, from age for generated veterans; body from the measurements the generator
already draws.

## 3. Every week, all year

Every player has a development week once a calendar week, 52 a year, in order. Aging always follows
the calendar (§4.1), the same for everyone. What else the week holds depends on the time of year
and on whether he is with a team that is still playing:

| When | What the week holds besides aging |
|---|---|
| Offseason: evaluation, free agency, draft (13 weeks) | workouts (strength, weight, and small body gains while young), away-from-football injuries |
| Offseason: rookies and OTAs (4) | practice reps (skills, larger for rookies), coaching, practice injuries, workouts, away injuries |
| Offseason: summer (6) | light workouts, away injuries |
| Training camp (3) | the heaviest practice of the year: the biggest skill moves, coaching, most practice injuries, away injuries |
| Preseason (3) | practice and away injuries (practice only, since no preseason games are scheduled yet) |
| Regular season (18) and playoffs (5) | practice, playing time, performance, coaching; game, practice and away injuries |
| After his team's season ends (missed the playoffs, or knocked out) | as the early offseason: workouts and away injuries; no practice, snaps or coach |
| A free agent, all year | the same: workouts and away injuries only |

The season loop runs these weeks itself; the draft thread's draft day, undrafted signings and trim
to 53 happen inside the same loop at their dates, so no week ever runs twice.

### 3.1 Who starts: the coach's style and the situation (F3)

Each week every team sets its depth chart, a COACH-authority decision (Iron Rule 6). Each
coordinator ranks the players on his side by how good he thinks they are; the head coach decides,
leaning the way his personality leans. An improving rookie can win a job and a declining or injured
starter can lose one, but how quickly depends on the coach.

**His leanings.** Every head coach has three, set by his personality type with some variation of his
own (the type-to-leaning mapping is proposed, not ruled):

| Leaning | What it does | Strongest in (proposed) |
|---|---|---|
| **Sticks with the incumbent** | the starter keeps the job until someone is clearly better, not just a little, even while a rookie behind him improves | players' coach, quiet |
| **Leans to veterans** | any veteran (incumbent or newcomer, star or journeyman) gets the nod over a younger player of about the same level | demanding, quiet |
| **Plays who looks best** | cold and calculating: re-orders every week by who looks best right now | cerebral |

A fiery coach (proposed) has his own habit, read from his personality type rather than a fourth leaning: a quick hook, benching a starter after one bad game.

**Who looks best** is the coordinator's read: the player's recent form (his last four weeks' game
grades from the who-played report, P4, and his weekly practice grades, so a backup who seldom plays
is still seen; the practice grade is made by the depth-chart step itself, so it exists with
`--injuries` alone) and his ratings as the coordinator judges them. Until scouting
exists, that judgement is the true rating seen through a blur set by the coordinator's
`talentEvaluation`, the same blurry lens ADR-080 Q6 uses for hiring; perception replaces it later.
When the head coach starts a player over his coordinator's pick, ADR-084 §5.1's move "start a player
over his pick" applies to the coordinator's view of him.

**Open competition.** A spot is open when the coach says so: at camp, when his coordinator rates two
players there as close; at any time for a coach who plays who looks best, since on his team every
spot is open all season and his players know it (the owner: open competition "can be normal").
Incumbent-loving coaches rarely open a spot. A battle ends when the coach names a starter.

**The situation, and how the player takes it.** Each change is labelled by what the player himself
can see: his own recent form, his injury, and whether the spot was declared open. The coach's private
read does not set the label, so a coach who misjudges and benches a starter in good form has made a
sudden demotion, whatever he thought.

| Situation | Example | How much it hurts the player who loses the spot |
|---|---|---|
| **Open competition** | the two players in a declared battle swap weeks | little (ruled: less than a sudden demotion) |
| **Injury cover** | the starter is hurt and his backup moves up | none |
| **Starter returns** | the starter is healthy again and takes his job back from the backup | little, for the backup (proposed) |
| **Kept after injury** | the starter comes back and his backup, who played well, keeps the job | some (ruled: less than a sudden demotion) |
| **Benched for form** | a starter whose own form has dropped over recent weeks loses the job | moderate (proposed) |
| **Sudden demotion** | mid-season, no declared battle, a healthy starter whose own form has not dropped is benched | a lot, and it can strain his view of the coach (ruled) |

Also proposed: the player who gains a spot gets a small lift; the sizes are scaled by each player's
`volatility` rating (the registry's "rate morale moves in both directions").

**Feelings, now and later.** In this build each change moves the player's morale (`MORALE_CHANGED`,
already in contracts). That per-change hit is a placeholder: Spec #14's weekly need terms (playing
time, role clarity, positional competition, which is exactly the open-battle case) replace it when
player personality is built. The strain on his view of the coach is ruled (F3) but needs players to
hold views, which ADR-084 left for its later step with Spec #14; every change is recorded (E5) so that
system applies the strain when it exists.

**The owner's team.** He has no staff record and is not rated (Spec #11 §1; ADR-084 V1), so his
leanings come from his own personality: ADR-083's main trait, read the same way as a computer head
coach's type, with no personal variation. Until ADR-083 is built, his team uses even leanings (the
middle of all three). His coordinators' reads are blurred like everyone's. While the staff sets his
chart the decision is recorded as made by the computer for him; once he can set his own chart in the
game he decides, and the same labels and feelings follow from his choices.

## 4. Aging

### 4.1 More of it in the offseason

Each position has a yearly aging amount (how much the body loses at each age past its peak). About
**three quarters of it lands in the 23 offseason weeks** and a quarter is spread thinly over camp,
preseason, season and playoffs (CHOSEN, tuned in D5). It follows the calendar for everyone: a free
agent and a champion of the same age lose the same amount in a year. Each phase's share is divided
by that phase's length, so changing the calendar's placeholder week counts does not change how much
a player ages in a year.

### 4.2 The body ages through its measurements

ADR-079 pins physical ratings to measurements. Aging moves the measurements, and the ratings follow
by the change, so each player's own quirks from generation (acceleration and mobility carry one)
survive.

Example: a running back runs a 4.45 at 24 (speed 82). Past his position's peak his 40 slows, mostly
over each offseason: 4.47 at 28 (81), 4.51 at 29 (78), 4.57 at 30 (74).

Workouts can still add a little at any age, but the gain shrinks as he gets older. Before his
position's peak it can take a few hundredths off his 40 or add to his vertical; past the peak it is
smaller than what age takes away, so speed, agility, jumping and strength mostly fall. Nothing caps
them except 99; it is the body getting older.

Each position gets a peak age and decline speed, checked in D5b against real careers. A high growth
rate offsets part of the decline (§2.1); the body still ages.

## 5. Injuries, at any time

### 5.1 Three settings

| Setting | When | Risk |
|---|---|---|
| **Game** | every game (regular season and playoffs; preseason once preseason games exist) | highest; depends on snaps, position, `durability`, age, and a recent return from injury |
| **Practice** | every week with practice: OTAs, camp, preseason, in season | second; heaviest in camp; depends on position, `durability`, age, the week's workload |
| **Away from football** | every one of the 52 weeks, for every player, free agents too | rare |

Rates and lengths by position come from free real data where it exists (nflverse weekly injury
reports, including practice participation; published NFL injury summaries for the game/practice
split). D3 lists every number with its source or marks it CHOSEN.

### 5.2 Game injuries: at the final whistle for now

The owner ruled games the highest risk, and game injuries are in from the start. Taking a player off
*during* a game (he limps off in the second quarter, the backup finishes) needs the match engine to
stop using him partway, an engine change that would move measured numbers. So until the engine
work and the pocket fix (backlog 100) are done, a game's injuries are drawn at the final whistle
from who played and how much, at the same rates, and count from the next game. When the engine can
do it, the draw moves inside the game and replaces this; season totals should barely change.

### 5.3 How long, playing hurt, and next man up

Length bands, in weeks lost:
- **day to day** (0): he plays, slightly worse;
- **short** (1-3);
- **long** (4-8; injured reserve once the cap thread adds it);
- **major** (9 or more). An ACL or Achilles takes about 9-12 months: one torn in February can still
  keep him out in November; one torn in June costs the whole season.

Injuries are public, as on real NFL injury reports: who is hurt, how, and for about how long. What
an injury will cost him for good (§5.4) is hidden.

*Playing hurt*: each kind of injury lowers the ratings that body part uses while it heals (an ankle
lowers speed and agility, a hand lowers catching). He plays that week with those ratings lowered;
the game itself is unchanged.

*Next man up*: the injured player comes off the depth chart until healed. Before every game the team
checks it can field every spot. If it cannot (all three quarterbacks hurt, or the kicker or the
punter out), it signs an emergency stand-in that week, so the season never stops. Injured reserve,
real replacement signings and their money belong to the cap thread (ADR-085), which replaces this
stopgap.

### 5.4 Lasting marks (Q6, and Q2's "depends on the injury")

Each kind of injury carries its own lasting effect, applied when he returns:

| Kind (examples) | Lasting effect |
|---|---|
| Broken hand, sprained ankle, most muscle strains | none: he comes back as he was |
| Torn ACL | 40 and 3-cone a little slower for good, vertical a little lower |
| Torn Achilles | larger: acceleration and firstStep lower, 40 slower, vertical lower |
| Repeated injuries of the same kind | `durability` lower |

The same tear costs an older player more (older bodies come back slower), and it adds to the loss
he is already taking from age: a 29-year-old back who tears his ACL ends up much slower than a
23-year-old with the same injury. Sizes are CHOSEN in D3 from the return-to-play literature and
tuned in D5.

## 6. Retirement: waits for personality (Q7)

No general retirement rule in this ADR. When player personality (Spec #14) is built, the choice to
retire will come from the player's needs, body and contract (`franchise-calendar.md`'s retirement
windows, spring-bonus pressure), through `PLAYER_RETIRED`. Spec #14 has no retirement section yet;
whoever designs personality writes it.

### 6.1 Players nobody signs (F2)

A player without a team (released, contract run out, or never signed) waits **up to two seasons**
for a call, then retires. How long he waits depends on his personality. He may decide at two moments
each year: when camps open (the calendar's late-retirement window) and when the regular season ends.
His patience is counted from the day he became unsigned (kept in the free-agent record, ADR-085; until that exists, in S1's step memory); he retires at the first of those moments
after it has run out, and in any case once two regular seasons that began after he became unsigned
have ended. He retires with `PLAYER_RETIRED`, reason `UNSIGNED` (E4).

Until player personality is built, every personality sheet is the flat placeholder (ADR-079 Q7), so
his patience is a hidden draw between none and two seasons, stored on his personality sheet (P6) and
replaced by his needs once Spec #14 says which of them set it. The draft and cap threads use the same
rule for their free-agent pool.

## 7. Hidden information

Growth rate, unshown progress, today's body and an injury's lasting cost are hidden truth, kept in
`TrueAttributes` (P1), not in the public bio. The bio keeps a frozen public combine record (P2),
since real combine numbers are public; it never changes after the draft. Listed weight and
injuries are public, as in the NFL.

The rating-change events (E1, E3) carry true values and are **truth-layer events**: kept for
calibration, saves and franchise's own checks, filtered out before the news desk and never shown in
the UI or read by computer teams' decisions. Fans, the news and other teams learn of changes only
through perception (`PERCEPTION_UPDATED`) once it is built; until then the news writes no
"breakout" or "lost a step" stories.

Four franchise steps of ADR-087's first build read true ratings until perception exists: the development week, the injury
draws (true `durability`), the coordinators' read for the depth chart (§3.1, through their blur) and
the morale step (true `volatility`, §3.1). D1 names all four in the `TrueAttributes` reader comment. The unsigned-retirement check (§6.1) reads
only the personality sheet. A fifth reader came with §12: the own-choice retirement review's
rating-fall term (§12.4.3), added to the comment as NEW-1 (§12.10) after the owner's typed yes on
2026-11-14. The five are ADR-087's readers. Other ADRs' franchise steps read true ratings too and the
comment does not name them: the ADR-081 meeting's truth side (`meeting/strength.ts`,
`meeting/projection.ts`), ADR-085 step 13's money-ahead judging (`cap/ahead.ts`), ADR-094's former
players as coaches (`staff/formerPlayers.ts`) and ADR-096's mood (`mood/steps.ts`). That gap is older
than NEW-1; NEW-5 (§12.10) proposes the rewording.

## 8. Contracts edits this needs (each needs the owner's typed yes)

| Id | Edit | Why |
|---|---|---|
| **P1** | `TrueAttributes.development?: { growth: number; snaps: number; carry: Partial<Record<string, number>>; body: { forty: number; cone: number; vertical: number; bench: number } }` (optional; absent = the player never changes, today's behaviour) | §2.1, §4. Prospects carry `growth` and `body` |
| **P2** | `PlayerBio.combine?: { forty?: number; cone?: number; vertical?: number; bench?: number }`, frozen at the draft | the public record (§7) |
| **P3** | `Injury` gains `setting: "GAME" \| "PRACTICE" \| "AWAY"`, `band: "DAY_TO_DAY" \| "SHORT" \| "LONG" \| "MAJOR"`, `since: CalendarStamp` | availability, reports, lasting marks |
| **P4** | `GameParticipation { player; team; snaps: { offense; defense; special }; contests: { attr; won; lost }[] }`, returned with each game | who played and how (§10) |
| **P5** | **an amendment to `contracts.md` §10**, which today keeps formulas out of contracts: the measurement scales (4.22/5.60 s, 6.50/8.10 s, 22/44 in, the strength formula) and the position profiles with their overall (which ratings each position leans on), as data with small readers beside `getAttr` | the generator, the draft's class maker and franchise (aging, depth-chart sort, the draft's trim) all need the same scales and overall; each domain may import only contracts, so it is one shared copy or several. These are ADR-079's ruled anchors, which rarely change; any change to them would come back to the owner as a contracts edit. The aging curves and injury table, which D5 tunes, stay in franchise |
| **S1** | `SaveFile.world.development?: { events: FranchiseEventEnvelope[]; depthMemory: unknown }` | every event the development, injury, depth-chart and retirement steps emitted (truth-layer and public) and the emergency signings' `CONTRACT_SIGNED`, plus the step memory: what §3.1 needs (open battles, who started before an injury, each starter's weeks in the job, the last four weeks' grades) and when each free agent became unsigned, so a loaded season carries on exactly (§10). `depthMemory` is franchise's own shape, typed `unknown` like the other open save slots |
| **E1** | `RATINGS_CHANGED { team?: TeamId; changes: { player; attr; from; to }[]; body?: { player; measure: "forty" \| "cone" \| "vertical" \| "bench" \| "weightLb"; from; to }[] }`, truth-layer: one per team per week, plus one for free agents; whole-point rating moves and body changes from practice, play, coaching, workouts and aging (injury marks are in E3, not here); the week is the envelope's `at` | every change on the event stream (Iron Rule 3); about 1,700 events a year (33 × 52) |
| **E2** | `INJURY_OCCURRED` gains `setting`, `band`, `game?: GameId`; public | when, where and how bad |
| **E3** | `INJURY_HEALED { player; lasting: { attr; from; to }[]; body?: { measure; from; to }[] }`, truth-layer | the one record of a lasting mark |
| **E4** | `PLAYER_RETIRED` gains `reason?: "UNSIGNED"`, and its `timing` gains `"SEASON_END"` (the camp-opening moment uses the existing `"LATE"`) | an unsigned player retiring (§6.1); later personality-driven retirements leave the reason out or add their own |
| **C1** | `StaffState.lineup?: { incumbent: number; veteran: number; form: number }` (0-100 each), drawn for computer head coaches from their personality type by `buildStaff` on its own random stream (existing coaches unchanged) | the coach's three leanings (§3.1). The owner's team reads ADR-083's main trait instead |
| **E5** | `DEPTH_CHART_CHANGED { team; position; up?: PlayerId; down?: PlayerId; situation: "OPEN_COMPETITION" \| "INJURY_COVER" \| "STARTER_RETURNS" \| "KEPT_AFTER_INJURY" \| "FORM" \| "SUDDEN" }`, `POSITION_BATTLE_DECLARED { team; position; players: PlayerId[] }` and `POSITION_BATTLE_ENDED { team; position; starter: PlayerId }`, public; each is a COACH-authority decision, `decidedBy` NPC unless the owner set it | why each change happened, for morale now and players' views of the coach later |
| **P6** | `PersonalitySheet.patience?: number` (0-2 seasons), the placeholder until Spec #14's needs set it | §6.1 |
| **D1** | `contracts.md` wording for the above; the `TrueAttributes` reader comment (§7's four franchise readers of truth; NEW-1 adds a fifth, §12.10); `contracts.md` §3 truth-layer note; the `contracts.md` §10 amendment (P5) | documents |

No change to `GameResult` or the engine's types.

§12 adds P7, E6, P8 and W1 (§12.2.2, §12.4.1, §12.3.7, §12.8), and lists the further edits as
NEW-1 to NEW-5 (§12.10). NEW-1 and NEW-2 were approved by the owner's typed yes on 2026-11-14.
§12.13 adds G1 and G2 (the owner's typed yeses 2026-11-27 and 2026-11-28).

## 9. Build plan

| Step | What | Moves sim output? |
|---|---|---|
| D1 | contracts P1-P6, S1, C1, E1-E5, D1, on the owner's typed yes naming each | no |
| D2 | the development week: a pure function in `franchise/src/players/` (players + week → changed players + events): learning rate, the inputs and groups of §2.3, aging with the offseason split, workouts. Generator draws the growth rate from its own random stream and fills the new fields only when development is switched on. Tests: same seed gives the same events; nothing past 99; an old player loses more over the offseason than over the season; a free agent and a rostered player of the same age age equally; every active rating is in exactly one group; the generated league is unchanged with the switch off | no (not called yet) |
| D3 | injuries: three settings, length bands, kinds, playing-hurt penalties, lasting marks (tests: a hand injury leaves the 40 alone, an ACL does not), emergency signings; rates measured from free data first, every number listed with its source | no (not called yet) |
| D4 | wire it in (§10); the weekly depth chart by each coach's style, with its labels and morale effects (§3.1), on whenever either switch is on, since either one changes who can play; unsigned players retiring (§6.1), on with either switch wherever there are free agents; switches `--development` and `--injuries`, both off by default | season runs only, and only when switched on |
| D5a | single-season checks, available after D4: a season's injuries by setting and position against real ones; how far players move in a season; the starter-vs-backup gap (Q3 says "a little"); ADR-079 R5's win spread re-measured in three arms (development alone, injuries alone, both). If the spread moves, a retuned team-strength setting applies only with the switches on, or lands with Q8's default flip | season runs only |
| D5b | the 20-year check, once the draft thread's year turnover (ADR-086) and the cap thread's cuts and free-agent pool (ADR-085) exist: whether the ratings spread stays like today's year after year (F1's natural curve; any drift is tuned through the learning rate, the aging curves and the playing-time share, never a slope, and reported to the owner), roster ages, peak ages and career lengths by position against the NFL, and how often unsigned players retire after one season or two. Run on the generated league until the stand-in importer exists. Then, on the owner's yes, both switches on by default (Q8) | season runs only |
| later | injuries during the game (engine, §5.2); preseason games; the weekly practice plan; storyline effects; morale slowing development; the strain a sudden demotion puts on a player's view of his coach (ruled F3, needs players' views); retirement with personality; head coach and position coaches; scheme fit and style match | engine held |

## 10. How it plugs in (for builders)

The draft thread built the shared season walk on PR #31 (`franchise/src/season/people.ts`, agreed
2026-10-23); this ADR plugs into it.

- **One loop.** `runSeason` takes `people` (`LeaguePeople`: teams, players, picks, classes,
  `freeAgents`, `staff?`) and `daySteps`. Steps run once for every calendar day the clock passes,
  games or not, after that day's games and before the clock moves on or the run stops. Development
  is a `DayStep` that acts on each week's last day; the depth chart and injury steps are DaySteps
  too. The year turn (age +1, credited seasons) is the draft thread's `runYears`. Nobody else calls
  the development week. With `--development` or `--injuries` on, the season command runs
  `through: "YEAR"`; with both off it stops where it does today.
- **Staff**: `people.staff`, built inside franchise from the season seed with its own `buildStaff`
  (calibration's permitted imports do not change).
- **Emergency signings** come from `people.freeAgents`. Before each game the season runner, which
  owns the lineup rules (`snapshot.ts`'s fallback chains), checks each team can be fielded; if not,
  the team signs the best fit from the free agents, recorded with `CONTRACT_SIGNED`. Until the cap
  thread's pool fills `freeAgents`, calibration seeds it at season start with players made by its
  permitted `generateLeagueRosters` from a reserve seed.
- **The resolver** receives the current `people` (its third argument), skips unavailable players,
  takes the playing-hurt penalties off that week's copies of their ratings, and returns
  `{ result, extras }` with the who-played report (P4) in `extras`; steps read it from `ctx.games`.
  Calibration's season runner builds the report from the match events (it may read the engine,
  ADR-012); franchise reads only the report and never parses engine-shaped play events (Iron Rule 1).
  P4 is needed for performance and for §3.1's form and labels, so it is part of D1.
- **Depth chart**: coordinators' reads use P5's position overall plus form; the draft's trim uses the
  same overall.
- **Randomness**: coach leanings are drawn once by `buildStaff` (C1) and patience once when a player is created (P6), each on its own stream; every weekly draw (development, injuries, practice grades) is forked from the
  season seed by week and player, so a resumed run draws exactly what a straight run would.
- **Saves.** With either switch on, a save stores `people` as they are that day (players, current
  depth charts, emergency signings), every event the steps and the emergency signings emitted, and the step memory (S1).
  `--load` uses those people instead of rebuilding from the seed; `stepsDoneThrough` stops a resumed
  run repeating a day; resuming re-emits those saved events up to the save day. The saved games'
  inputs are not needed again: each day's steps have run by the time a save is made. `readSave`'s
  check replays without the steps. The save-and-load check (stop at week 9, load, finish) must give a
  byte-identical season with both switches on.
- **Truth-layer events** are filtered out in the season command's event hook before the news desk,
  and the game viewer never loads them.

## 11. Build notes (D1-D4 built, D5a measured, 2026-10-24)

Built as §9 and §10 lay out, with these choices the design left to the build (CHOSEN unless marked):

- **Street free agents.** Until the cap thread's pool fills `freeAgents`, calibration's season runner
  starts each switched-on season with three made-up reserve squads (`FA1`-`FA3`, from the world seed's
  own `/free-agents` stream), less each position's best man wherever a backup stands behind him: 114
  players, specialists included (`reservePool`).
- **Emergency signings** happen on the last day of a week for teams with a game the next week (in
  the week before the playoff field is set, every team; never in the offseason), after that day's
  injuries. The side's coordinator picks by his blurred read (`readBlur`, the depth chart's read),
  not by true ratings (§7). One-year minimum; neither the 53-man limit nor the cap is checked (the
  cap thread's in-season signings replace this stopgap). The lineup check asks for a kicker or a
  punter by name before the snapshot would let one stand in for the other, so a hurt kicker brings
  in a kicker.
- **Practice-squad call-ups before street signings** (Orchestrator's ruling, 2026-10-24). A team
  short of a player calls up the best fit man on its own practice squad (`Team.practiceSquad`) first,
  as real teams do, by the same coordinator's read (one listed at the position first, then anyone,
  listed there from now on): he moves to the roster and that position's depth chart, a
  `CONTRACT_SIGNED` one-year minimum like the street signing (a called-up squad player signs a
  standard deal; no new event or field). Only when nobody on the squad is fit does the team sign off
  the street, with one exception (build choice, for the Orchestrator to confirm): for a kicker,
  punter or long snapper, a specialist off the street comes before a squad man of another trade
  (squad at the position, street at the position, squad anyone, street anyone), so a hurt kicker
  brings in a kicker while there is one to sign. Read literally, the ruling had 16 of spread-17's 20
  kicking signings (`--injuries`) go to men who were not specialists (a defensive tackle kicking)
  while the street's three kickers and three punters sat unsigned; with the exception it is 11 of
  20, all from week 7 on, once those six are signed (only 8 of the 32 squads carry a specialist). A
  bigger street, or letting the punter kick, would close that; neither is built. Why: the stand-in
  league makes about 90-100 emergency signings a season (the made-up league 49), the 114-man street
  ran dry, and `player-checks --league` crashed on seed spread-17 in the playoffs (T32 could not
  field a right guard). With a switch on, the stand-in loader gives each team its practice squad from
  the file (`provenance.practiceSquad`, the file's order; switched off, none, so those runs are
  unchanged); spread-17 with `--injuries` now plays through, with 115 call-ups and 6 street signings
  (those specialists). `player-checks`
  keeps a called-up man in his file group (practice squad) but counts him in the like-for-like
  injury tables from his call-up on, as it counts a street signing, and reports the call-ups among
  the emergency signings; like a street signing's, his injuries are filed under the position he held
  at camp. The loader refuses a squad entry that is not of status "practice" in the file, so the two
  agree. The generated league has no practice squads yet (cut-down day fills them, but the season
  runner does not run it), so it signs from the street byte for byte as before and its D5a numbers
  do not move. Where a contract book is kept, the call-up ends the man's live practice-squad deal
  with that team at the call-up day, reason `EXPIRED` (the draft thread's suggestion): no dead-money
  charge, since a squad deal has no bonus, and no event of its own, the `CONTRACT_SIGNED` tells it.
  His new minimum is then his one live deal: `liveContract` finds it, a later `release` ends it, and
  `teamCapTotal` counts one deal for him that season (an ended deal stops counting in the league
  year it ends, so the squad deal's pay is not counted at all, and the minimum counts in full, as
  every in-season signing does here). With no live squad deal for him with that team on the book,
  nothing more changes; street signings are unchanged. A truer reason, such as `PROMOTED`, would be
  an edit to `ContractEndReason`, which the cap thread owns, and needs the owner's typed yes; it is
  not done. Calibration keeps no book, and nothing that keeps one calls players up yet.
- **The players' signings take the year's one cap** (2026-10-31, after main's draft part 2, ADR-086,
  came in). An emergency signing's one-year minimum is priced by the players' steps' own `cap`
  (`PlayerStepsConfig.cap`, ADR-085's forecast); when they have none, `runSeason` gives them the cap
  it shares for every deal the year signs (since PR #44): `draft.cap`, else the league year's
  (`leagueYear.cap`, ADR-085 step 5), and with neither it is flat at the rules' cap, the draft's
  default (`flatCap`). `players.steps.test.ts` checks the order: the league year's cap when the draft
  has none, the draft's when it has one, and the players' own over both.
  Up to the CBA's last season (2030) the minimum is the CBA's table and the cap moves no number;
  past it the table grows with the cap, and the signing used to stop there ("needs the cap"), so a
  league with both the players' steps and the draft now runs past 2030. With the draft part 2,
  `runSeason` with both does keep a book and call up the squads cut-down day fills (the bullet above
  predates it); `players.draft.test.ts` plays two such seasons and checks what the call-ups own.
  Six snags found when the two met, and with the league year, sat in the draft's code; the draft
  thread fixed them in PR #44: the year turn (`turnYear`) left a squad man's practice-squad deal open
  beside his reserve/future deal; cut-down day dropped a squad a team started with (the stand-in
  league's); the free agents' order after a save and load was not a straight run's; the compensatory
  formula's league averages counted ended deals; undrafted rookies were credited a season or two
  too many; and the draft did not take the league year's cap.
- **The who-played report** credits a snap to every player a play card names and to the offence's
  quarterback on every scrimmage play (a run card does not name him). Kicks credit the kicker or
  punter and the returner only: the engine has no coverage or return units yet.
- **The stand-in league** (ADR-088) runs with `--injuries` but refuses `--development` until its
  players get growth rates and bodies (§2.5); without them none of them would change. (Since
  "Stand-in records, step 1" below, it runs with both.)
- **The game injury rate** stays at its MEASURED per-snap value (`INJURY_RATES.game.perSnap`, fitted
  on franchise's model season with NFL snap counts). It is not refitted to the real sim's per-game
  total, for the reason below.
- **Saves.** `--load` reads the switches from the save and refuses them on the command line. As on
  main before this build, an `--out` file written after `--load` differs from a straight run's only
  in its `league` header's staff lists (a loaded save carries the staffed teams); the season, its
  events and its players match.

**Proofs.** `pnpm verify` passes. With both switches off, `season --seed homie-1 --out` and
`--stop-after 9 --save` are byte-identical to main (ba1f0e3). With both on, a week-9 save and load
carried to the end of the league year gives a save identical in every field to a straight run's,
every rating change and injury included.

### D5a: one season with the switches (`reports/player-checks.md`)

20 seasons per arm on ADR-079 R5's seeds, generated squads, caller v7 (the default). The `off` arm is
today's league: its 2.81 win spread is below R5's 3.02 because R5 was measured with an older caller.

| | Win spread | Best | Worst | 13+ wins | 4 or fewer | Better record wins |
|---|---|---|---|---|---|---|
| NFL 2021-24 | 3.05 | 13.8 | 2.8 | 10.0% | 14.0% | 74.0% |
| off | 2.81 | 14.5 | 2.6 | 6.4% | 8.8% | 71.3% |
| development | 2.93 | 14.7 | 2.5 | 10.3% | 8.1% | 71.7% |
| injuries | 2.78 | 14.4 | 3.3 | 8.6% | 7.2% | 70.9% |
| both | 2.62 | 14.3 | 3.3 | 7.0% | 5.3% | 69.3% |

- **Win spread.** Against `off` on the same seeds: development +0.12 (1.8 standard errors), injuries
  -0.03 (0.5), both -0.19 (2.6); the better record wins 2.0 points less often with both (3.0
  standard errors), and neither switch alone moves it beyond luck. So with both on the league is a
  little more even, further from the NFL. §9 lets the retuned team-strength setting apply either with
  the switches on or with Q8's default flip; the build takes the default flip, since D5b re-measures
  the spread over 20 years with the draft and the year turnover, which a single season cannot show.
- **Injuries against the NFL**, like for like (players on a team, begun between his team's games, per
  team interval, football injuries only): time-loss 1.83 a team-game against 2.02 (the real seasons
  ran 1.87-2.16; ours 1.70-1.96), with illness and accidents 1.91 against 2.09, day-to-day 0.73
  against 0.78. Lengths match (short / long / major 58.5% / 18.8% / 22.6% against 57.9% / 19.2% /
  22.9%), and so do players out 4+ games with an injury begun in the season (8.9 a team against 9.4).
  By position, quarterbacks (0.067 against 0.062) and linemen (0.344 against 0.341) match; linebackers
  (0.147 against 0.277), backs, tight ends and defensive backs are low, defensive linemen and
  receivers high. The mix follows the snaps the sim gives each group (16 games measured, snaps per
  team-game against the NFL's 2019-2024: QB 1.22×, RB 0.98×, WR 1.23×, TE 0.85×, OL 1.15×, DL 1.34×,
  LB 0.64×, DB 1.01×, K/P 1.22×; all 1.05×): it plays about 75 downs a team against the NFL's about
  63 and has no kick-coverage or return units, and its defence fields more linemen and fewer
  linebackers. Weighted for special teams, the exposure comes out about equal, so per snap the sim
  hurts about 10% fewer players than the measured rate. The likeliest reason is age: the generated
  squads (ADR-079) average 24.2 years, with 33.5% aged 21-22 and 2.4% aged 31 or more, against the
  real 2026 rosters' 26.3, 6.8% and 10.4% (the stand-in league file), and older players get hurt
  more. So the per-snap rate is left as measured. The made-up league's youth also inflates the
  league-wide rise below; D5b should run on the stand-in league, with real ages, once its players
  have growth records (§2.5). Players out 4+ weeks by any onset come to 10.5 a team against 15.5: the
  sim has no preseason games (about half of the 6.2 new injuries a real team has at week 1) and starts
  every league healthy (no carry-over from a previous season, 1.7, or the non-football list, 0.4).
- **How far players move in a year** (position overall, start of camp to the end of the league year,
  development arm, starters / backups): 21-22 +3.4 / +2.7; 23-24 +2.1 / +1.7; 25-26 +1.2 / +1.0;
  27-28 +0.7 / +0.5; 29-30 +0.1 / -0.1; 31-32 -0.9 / -1.1; 33+ -1.7 / -2.0. Injuries alone move
  ratings by a few hundredths (lasting marks).
- **Starters and backups.** The gap (11.3 points at camp) widens a little over the year with growth
  alone (+0.35) and hardly with both (+0.08), since hurt starters' backups play and grow. Q3's "a
  little" holds. Over one year the whole league rises (starters +1.9, backups +1.6) because nobody
  leaves, no rookies arrive and the made-up league is young; D5b checks the steady state.
- **Depth charts and the street.** With injuries on, about 49 emergency signings a season (1.5 a
  team), 27 injury covers and 25 starter returns per team-season, about 4 position battles per team,
  and 16-28 unsigned players retiring a season from the street pool.

**Left for D5 tuning** (from the build's reviews): away-from-football injuries are 11.2% of a year's
time-loss; the recent-return risk factor also counts day-to-day knocks; `SKILL_FADE` is the same for
every position; weight keeps its fraction; a team on a playoff bye keeps the previous week's
starters; the coordinators' views of players (ADR-084's later step) are not built.

### Stand-in records, step 1 (2026-10-24)

§2.5 for the stand-in league, first step, on the Orchestrator's rulings. Built in attributes'
importer (`importer/real/development.ts`): `pnpm --filter @ff/attributes standin-development` writes
the records into the league file from the file alone (no raw data, no name table), taking off any
earlier ones first, so a second run changes nothing; `import-real` calls the same step. The file's
new top-level `startingDevelopment` key records the version, seed, as-of date, every constant used,
the teams whose latest injury report had no game statuses, and per player how growth was set and
where a copied injury came from (ADR-088 Q5's guess flags). A test fails with "re-run
standin-development" when the code's constants move.

- **Body**: the four drills he was rated from (his drill, else his position's average, else the
  fallback; the one fill in `rate.ts`), so his 40 and his speed agree for all 2,528. Not aged forward
  from when he tested: that waits for §4's curves to be tuned (D5b), and goes in one place, the fill
  (`fillMeasurements`), before both the ratings and the body read it, so they keep agreeing (§2.3);
  since it moves ratings it comes with a re-rate (`import-real`), not in `standin-development` alone.
  Players who never tested keep their position's average, not one set by size and age.
- **Growth** is drawn (`drawGrowth`, the made-up league's lognormal), and **patience** too
  (`drawPatience`), each on `createRng("standin", "attributes:real:development").fork(<id>)`, split
  "growth" / "patience" / "injury": no season in the seed, so growth stays fixed for life. Step 2
  estimates growth from playing time.
- **Career snaps**: offence + defence + special teams from `provenance.history`. They include every
  2026 game played by the snapshot (`snapsThrough`: at most 7 a team; 24 teams had played 6, 6 had
  played 5 and 2 had played 7), which a run then plays again; nothing reads the total yet.
  **Combine record**: only the drills he ran (1,340 players). **Durability**: unchanged (step 2).
- **Today's injuries** (327): injured reserve 227, designated to return 52, PUP 21, non-football 5,
  and active players Out 20 and Doubtful 2 on their team's latest report. Left out: Questionable
  players (23 active; they would play hurt, and the report gives no penalty), the other lists (R40/R49,
  3), the practice squad. Weeks are CHOSEN placeholders, drawn flat: injured reserve 11-15, designated
  to return 1-4, PUP and non-football 1-8, Out or Doubtful 1-3. The kind is `real:<body part>`, or
  `real:reserve-<list>` without one, so no lasting mark or repeat rule fires on it; non-football is
  AWAY, the rest GAME. `since` is the first day of the previous league year's summer: franchise's
  healing skips the week an injury is stamped in, so this way a w-week injury keeps him out of exactly
  the run's first w weeks (calibration's `standInDevelopment.test.ts`; a camp week 1 stamp would cost
  a week more). The snapshot was a Friday: 25 of 32 teams' latest report has no game statuses yet, so
  the 22 Out or Doubtful come from 7 teams (recorded in the file).
- **What the copied injuries do**: little in a game. The 305 on reserve lists are not on the 53
  (the loader leaves `Team.reserve` out), and the 22 actives heal within camp. They change camp and
  preseason practice, growth and the depth chart. His injury history beyond today's is not copied
  (franchise's injury memory starts empty).
- **Calibration**: the stand-in loader reads each record only with its switch: development off drops
  the growth record, patience and combine record; injuries off drops the copied injury. So both off,
  the league is the old file's to the byte, and `--injuries` alone grows nobody, as before. A file
  whose records are of a version the loader does not know (`startingDevelopment.version`) is refused,
  so a later step's new record cannot reach a switched-off run unnoticed. With
  development on, a file without records is refused ("no growth records; run standin-development"),
  and the old refusal is gone. A switched-on stand-in run plays the file's season, 2026 (its ages and
  injuries are that season's, and one season has no year turn); a different `--season` is refused.
  Switched off, the season is the default, 2027, as before. With development on and injuries off,
  reserve players practise and grow.
- **Checks**: `player-checks -- --league <file>` plays every arm in 2026 on the stand-ins, keeps
  its seasons under a fingerprint that includes the file's sha256, and writes
  `reports/player-checks-standin.md`: players counted by roster group (the 53, practice squad,
  reserve lists, street), the players who started hurt (copied, so no INJURY_OCCURRED), and the
  growth rates' scale on the 53 at camp. Its injury tables count the 53 and the street, the people
  the generated league's count (it has no practice squad or reserve lists; the stand-ins' practise
  with their teams and get hurt, about 13% of all injuries in a one-seed smoke run); their injuries
  are in the roster-group table alone. Its starters are who the engine fields from each real depth
  chart (11 personnel, base and nickel defences, the specialists: 26 a team), since the generated
  league's starters-per-position table never starts an inside linebacker (`ILB`), which 25 of the 32
  real charts list. The generated league's report is unchanged.

**Proofs.** Taking the new keys off the rewritten file and writing it the same way gives back the
file before, byte for byte (sha256 3a9ae152…d3d3). With both switches off, `season --seed homie-1
--league <file> --out` is byte-identical on the old file with main's code (e23bf69), the old file
with this code and the new file with this code, and so is `--stop-after 9 --out` on the old and new
files. Rated from the same inputs, `rateStandIns` gives the same bytes before and after the fill
moved out of it. Rendered from D5a's cached seasons, the generated league's `player-checks` report is
the committed one but for its code fingerprint. The tests pin the two "as before" claims by sha256
(the stripped file's bytes in attributes; the players a switched-off run reads in calibration), check
that the step changes nothing on any player but its four records, and play a switched-on stand-in
run twice to the same events.

#### One season on the stand-ins (`reports/player-checks-standin.md`)

20 seasons per arm on the same seeds, every arm in 2026, code and file fingerprinted `19e18924e0ef`
(735c08b; the later contract-book change, 5e34b8f, does not reach calibration, which keeps no book).

| | Win spread | Best | Worst | 13+ wins | 4 or fewer | Better record wins |
|---|---|---|---|---|---|---|
| NFL 2021-24 | 3.05 | 13.8 | 2.8 | 10.0% | 14.0% | 74.0% |
| off | 2.79 | 14.7 | 3.3 | 9.4% | 6.6% | 70.7% |
| development | 2.82 | 13.9 | 2.5 | 7.5% | 7.8% | 70.5% |
| injuries | 2.49 | 13.8 | 3.1 | 5.5% | 5.0% | 68.5% |
| both | 2.51 | 13.7 | 3.6 | 5.9% | 4.8% | 68.2% |

- **Win spread.** Against `off` on the same seeds: development +0.04 (0.5 standard errors), injuries
  -0.30 (3.7), both -0.28 (2.9); the better record wins 2.2 and 2.5 points less often (3.6 and 3.1).
  Unlike the generated league (injuries -0.03), on the stand-ins injuries alone even the league out:
  across the 32 teams, wins with injuries regress on wins without them with slope 0.64 (a strong team
  loses about 0.4 of a win per win above average). Starter age does not explain it (correlation with
  the change -0.11). Not yet understood; a candidate, unverified: on real rosters a team's quality sits
  in its starters more than in its depth, so losing starters costs strong teams more. It goes to the
  team-strength retune with D5b, which for the stand-ins cannot be a hidden boost (ADR-088 Q8).
- **Injuries against the NFL**, like for like: time-loss 1.88 a team-game against 2.02 (generated
  league 1.83), any cause 1.97 against 2.09, day-to-day 0.76 against 0.78; lengths 57.7% / 19.2% /
  23.0% against 57.9% / 19.2% / 22.9%; out 4+ games begun in season 9.5 a team against 9.4. By
  group (NFL in brackets): QB 0.079 (0.062), RB 0.141 (0.174), WR 0.275 (0.256), TE 0.102 (0.124),
  OL 0.348 (0.341), DL 0.262 (0.260), LB 0.208 (0.277), DB 0.429 (0.494), K/P 0.035 (0.028). The
  older league adds 0.05 a team-game, as the age reading above expected; the per-snap rate stays as
  measured. Out 4+ by any onset is 11.1 against 15.5 (no preseason games; the reserve lists' players
  start hurt off the 53).
- **How far players move** (development arm, starters / backups): 21-22 +2.9 / +2.5; 23-24 +2.1 /
  +1.9; 25-26 +1.3 / +1.2; 27-28 +0.8 / +0.6; 29-30 +0.2 / 0.0; 31-32 -0.8 / -0.9; 33+ -1.8 / -1.9:
  close to the generated league's, a little smaller at 21-22. Growth on the 53 at camp: median
  0.989, sd of ln(growth) 0.255.
- **Starters and backups.** The 26 fielded starters average 69.8 at camp and the rest of the 53
  63.4, a 6.4-point gap that narrows to 6.0 (development) and 5.9 (both). The league rises less in a
  year than the generated one (starters +0.8, backups +1.2, against +1.9 and +1.6): real rosters are
  older.
- **Depth.** With injuries on, about 91 emergency signings a season, 85 of them practice-squad
  call-ups and about 6 street specialists; 24-26 unsigned street players retire a season; about 3.5
  position battles, 24.5 injury covers and 23 starter returns per team.

### D5b: the 20-season check, rulings and pass lines (2026-10-31)

Recorded before any graded run, as the D5b plan requires
([plan](https://claude.ai/artifact/Wtajcwp83CP5EMi9WUswWb)). The tools are PR #57: the many-season
walk (`runCapCheck` with `players`), the watch-only reader (`careerCheck.ts`), the real side
(`nfl-careers`, `NFL_CAREERS`, `reports/nfl-careers.md`), the `career-check` command and the grader
(`careerGrade.ts`, whose `CAREER_BANDS` table is the source of truth for every line below).

**The owner's answers (decision cards, 2026-10-31 21:05-21:07Z).**

| Card | Answer | What it sets |
|---|---|---|
| Drift | Loose: 3 points | The average overall on the 53s stays within 3 points of year 0 every season 2029-45 (GATE). The mean of 2036-45 within ±1.0 is reported only. The pooled within-group spread keeps its own line, 2036-45 within ±10% (GATE). |
| Close | Close | League mean age ±0.5 years, 31-and-over share ±3 points, peak usage age per group ±1.5 years, expected career ±20% (GATE). |
| Old | Hold until teams cut sooner | The 34-and-over share (at most the NFL's + 2 points) and reaching 10 seasons (±3 points) block the switch-on (GATE). The fix is teams valuing players on next season's expected rating when they keep, cut and re-sign: the salary-cap thread's step 12, on `expectedOverallChange(player, { starter })`, which this ADR's first tuning PR adds to franchise `players/`. No retirement rule by age (Q7 stands). |
| Even | Fix first, block below 2.75 | The win spread, mean of 2029-45, must be at least 2.75 (GATE); the NFL band 2.75-3.35 is reported. The fix comes from roster building, cuts and how differently players grow, never a hidden boost to the real rosters (ADR-088 Q8); for the made-up league, a wider spread of team quality used only when growth is on. |
| Rookies | Yes, with a draft re-check | Draft-class talent (`PROSPECT_TALENT`) may be tuned together with growth; every such change re-runs the draft check (D7) with the draft thread. |
| Aged | Real veterans only | "Everyone aged once" ages the stand-in league's veterans only (a new league file, the old one kept). The made-up league stays as it is, so ADR-089's final records stand. |

**Expected availability, beside `expectedOverallChange` (2026-11-07).** For the same cap decisions,
franchise `players/` has `expectedAvailability(player, { at, starter, history })`: of the
regular-season games left from `at` (all of the next season from the playoffs and the offseason),
how many he is expected to be fit for, that share, and the chance he misses none. It is worked out
without draws, week by week from his injury today, with the injury step's own chances (games at a
starter's 65 snaps or a backup's 24, CHOSEN; practice; away from football; his durability, age and a
recent return), its own spread of weeks out and the schedule's own spread of byes (of 32 teams, 4 a
week in weeks 5-10 and 2 a week in weeks 11-14), and the tests hold it to the real step's mean over
19,200 walked seasons a case. An injury from `at`'s own week was drawn after that week's game, which
he played, so a caller after a week's last day passes the next week. Nothing calls it yet, and its
risk reads his listed position's group until the owner's 2026-11-06 ruling (risk by depth-chart spot)
is built.

**Two more answers after tuning round 1 (decision cards, 2026-11-01 01:54Z).**

| Card | Answer | What it sets |
|---|---|---|
| Spread | The league file as loaded | The pooled within-group spread's line (2036-45 within ±10%, GATE) is measured from the league file as loaded: its 53s before the walk signs anyone, 7.28 on the 23 October file, so the line runs 6.55-8.00. Not from year 0's week 8 (about 7.6-7.7), whose spread carries the stopgap kickers (backups rated 24-42, and a few punters) the walk signs for injuries; that value is shown beside it, not graded. The Drift rows keep year 0 (the card did not ask about them). |
| Floor | Keep floor; judge growth vs season one | The win spread's 2.75 stays the GATE for the switch-on. A growth or draft-talent tuning round is judged on keeping the later seasons as spread out as season one: the mean of 2029-45 at least season one's spread on the same seeds, both switches on (reported; a shortfall inside the seeds' noise is "can't tell"). Season one itself is near 2.5 with both switches on (20 seeds, `reports/player-checks-standin.md` as recorded on 2026-10-24, code `19e18924e0ef`: off 2.79, growth 2.82, injuries 2.49, both 2.51; that record has since been made again, §12.9's AB-L note), so the rest of the gap to 2.75 waits on how the engine turns team strength into wins and on roster building, outside this ADR's tuning. |

**Readings the Orchestrator recorded with the six answers of 2026-10-31 (CHOSEN; told to the owner
2026-10-31, no objection).**

- **A gross miss fails.** A row is "can't tell" only when its value is in band or outside it by no
  more than 2·√(SE_sim² + SE_ref²). Further out it fails, however wide the reference's error.
- **Rookie** means a player's first season on a team, matching nflverse's years of experience
  (seasons since entry). "No credited season" is reported beside it.
- **Week-8 league rows** (mean age, 22 or under, 31 and over, 34 and over, rookies, undrafted) are
  graded against the latest three real seasons, 2022-24, because the undrafted and young shares fall
  steadily across 2018-24 and our own 2026 start fails the seven-season mean. Group mean ages keep
  2018-24.
- **Careers are also graded by position family and league-wide** (QB; RB-WR-TE; OL-IDL-EDGE;
  LB-CB-S; K-P-LS), beside the per-group rows, because single small groups (kickers, punters,
  snappers, quarterbacks) can only catch a gross miss.
- **Draft rows** (ADR-086 D7 was judged by reading): starter rate by round band (1, 2, 3, 4-7)
  within ±0.10 of `NFL_DRAFT` (GATE); ever a starter within ±0.10 and the round-1 shares, reported.
- **Tuning limits:** a backup who only practices keeps at least 60% of a starter's yearly gain
  (today about 70%); `LEARNING_RATE.floor` stays above 0; no slope or cost that depends on rating
  level; `WOBBLE`, `GROWTH`, `COACHING` and `PATIENCE` are not tuned; one knob family per PR; rows
  still out after six rounds are reported, not forced. After the veterans are aged once, the aging
  tables freeze; any later change goes to the owner.
- **The flip** is recommended only when every GATE row passes or is "can't tell", including the Old
  rows, so switching growth and injuries on by default also waits on the cap thread's step 12.

**Known before the first run.** The 2026 file has 13% of the 53s aged 31 or over against about 10%
in every real season since 2018 (unexplained; checked before grading). Peak usage age, measured the
same way on both sides, is 24-26 for every real group, earlier than the aging curves' peaks (25-30):
it reads when teams hand out snaps, not true ability. Coaches now change between seasons (ADR-084's
carousel) and each team holds its end-of-season meeting (ADR-081); the walk runs both whenever a
switch is on.

**Tuning round 1: the learning rate (2026-11-01).** The first knob family, alone in its PR. The
first speeds let men keep improving through their mid-20s, so by 2032 a 29-year-old on the 53s rated
3-6 points above the file's 29-year-olds and the average had risen 3.6 points (seed t2). The new
speeds (§2.2) hold that rise to about 1.4 points by 2032 on seeds t2 and t4, with the year's moves
the development tests now pin (a starter's core skills: rookie of 22 about +2.5, second year +1,
26 +0.7, 28 +0.4, 29 +0.2, 32 -1.1, 34 -1.9; a backup keeps about 70% of a starter's gain, inside
the 60% limit). Alone, they narrow the spread within each position group (about 5.4-5.8 by 2032
against the Spread line's 6.55), because fast and slow developers now drift apart less: the next knob family,
the draft classes' spread of talent (Rookies card, with a draft re-check), is what widens it. Nothing
changes with both switches off.

**Tuning round 1: the class talent (2026-11-07).** The second knob family, alone in its PR, set on the
market after ADR-085 step 13 as agreed with the cap thread. With growth on, draft classes draw talent
from `PROSPECT_TALENT_WITH_GROWTH` {mean -1.5, sd 1.15} instead of `PROSPECT_TALENT` {-0.8, 0.75}, from
the same draw, so names, positions and ages stay; with growth off nothing changes. Measured with and
without on the four tuning seeds (20 seasons, both switches on, one build: main 2e295a9), graded with
the D5b bands (pass 1, coach-style arms not played):

| Row (mark) | Without | With | Real or line |
|---|---|---|---|
| Pooled within-group sd, 2036-45 (GATE) | 5.94 FAIL | 7.52 PASS | 7.28, line 6.55-8.00 |
| Mean overall on the 53, 2036-45 (REPORT) | 68.1 | 66.6 | year 0 66.4 |
| Starter-backup gap (GATE) | FAIL from 2033 | PASS every year | 4.34 ±1.0 |
| Undrafted share (GATE) | 32.2% FAIL | 24.6% PASS | 25.7% ±4 |
| Share 31+ / 34+ (GATE) | 8.7% / 2.2% | 10.5% / 3.0% | 10.1% / 2.9% |
| Mean age, league (GATE) | 26.06 | 26.31 | 26.27 ±0.5 |
| Career, league-wide: expected / reach 10 (GATE) | 3.79 / 6.8% FAIL | 4.21 / 9.3% PASS | 4.95 ±20% / 11.8% ±3 |
| Win spread, 2029-45 (GATE, at least 2.75) | 2.51 | 2.65 | 2.75 |
| D7 starter rate, rounds 1 / 2 / 3 / 4-7 (GATE) | .686 / .619 / .522 / .373 | .716 / .639 / .553 / .361 | .635 / .512 / .410 / .239 ±.10 |
| Ratings of 99 (GATE) | FAIL, 52-94 a league | FAIL, 52-97 | year 0 41.5, +3 |

The draft re-check (Rookies card): with growth on, drafted men from round 2 on start too often with or
without the change (round 3 about .52-.55 of their seasons on a 53, against .41 real), so the miss is
growth's, not the class's; the change moves each round band by at most 0.03. The 99s and the win spread
miss both ways too. Those three wait for the aging redesign (ability groups), which changes how men
grow and fade, and are graded again on its runs. Rows: the project's `design/d5b/class-talent-tune.md`.

### Measurements for the owner's aging rulings (2026-11-06; rows version 5)

The owner ruled on 2026-11-06:
- nothing in aging may be based on listed position;
- count the 53 like the NFL (men out 4+ weeks off it);
- compare our signed-again rate by age with the real one;
- report a later window (2033-45) beside the graded one;
- measure injuries by age;
- match the made-up rookies' ages later.

This step only measures. Nothing the sim does changes. The reader (`careerCheck.ts`) now writes rows version 5 (`CAREER_ROWS_VERSION` 5, `CAREER_CHECK_VERSION` 5, so every cached seed is played again). The grader (`careerGrade.ts`) adds nine rows, every one REPORT. The real side is the nfl-careers additions committed just before this step (REAL, totals only).

**The real side (REAL, totals only; 2025 is never read).**
- `nfl-careers` adds the rookies' ages at week 8 (2018-24, mean 22.67 in whole years), the reserve/retired list by age (a lower bound: 0.2% at 25 and under up to 3.0% at 33 and over), and exits by age for Y = 2016-22: back on a 53 in Y+1 or Y+2 (88% at 26 and under down to 72% at 33 and over) and starters on no team's list in either of the next two seasons (0.7% up to 21.2%). OverTheCap's signed-again rates sit beside them, REPORTED (counted by the salary-cap thread).
- `injury-rates` adds injuries by age, body-part class and depth-chart spot (2019-24; `reports/injury-rates.md`).
  - Risk per snap, against each band's own position mix: 0.99, 0.96, 1.04, 1.20 and 1.01 from 25 and under to 33 and over. It is flat but for 31-32, against the injury tables' guessed 4% a year past 26 (`injuryTables.ts`, CHOSEN).
  - Time out does not lengthen with age for soft-tissue or joint injuries. At 31 and over two small classes stay out longer: concussions (out 4+ weeks 26-30% against 16-18%, 54 cases) and back, neck, torso and other (42-48% against 30-36%, 86 cases). Slower healing goes in only where this count shows it.
  - A later concussion keeps a man out 4+ weeks 26% of the time against 16% for the first one seen, once quick relapses (which may be one concussion counted twice) are set apart.
  - The spot recount reads the weekly roster's `depth_chart_position`, which is the listed position in its fine form, so no group's rate moves by more than 0.005 per 1,000 snaps. The fine spots' own rates (per 1,000 snaps: corner 1.37, free safety 0.94, tackle 1.04, guard 0.78) are what the owner's by-spot ruling can use. A man moved on game day, such as a safety at corner in the nickel, is not seen.
- `standin-recount` (new) counts the stand-in file's 53s the way the real week-8 53s are counted, and runs the importer's roster rules (copied) on real 2024 weekly rosters. Of the file's +2.8 points aged 31 and over against real 2024 week 8 (13.0% against 10.2%), the import method makes 0 to +0.5, the snapshot date -0.4 to -0.2, and the rows themselves +2.6 to +2.9. A check that uses no birth dates agrees: 10.2% of the file's men have 9 or more years in the league, against 7.7-8.1% in 2022-24. The file stays as it is.

**What the reader adds.**
- **The 53 counted like the NFL (`week8Nfl`).** Week 8's 53s without the men whose unhealed injury was drawn LONG or MAJOR (4+ weeks), as the real count leaves out injured reserve.
  - Beside it, `week8NflWeeksLeft` leaves out the men with 4+ weeks still to go.
  - `nflCount` gives how many men were left out each way, and every team's size before and after.
  - CHOSEN: the band at the draw stands in for the 4-week IR line. The weeks-left variant is shown so the choice can be judged: the grader's `nfl-count` row sets each NFL row's league reading on the variant, and on the whole 53s, beside the band reading the row is graded on. It also shows the men each reading leaves out and the smallest and largest teams.
- **Group shares and rookie ages.** Each group's 22-or-under, 31+ and 34+ shares, and the rookies' ages (first season in the league) on the week-8 53s.
- **Signed again within two years (`market.expiries`).** For each deal that ran out at the league year after season Y (`CONTRACT_EXPIRED`) worth at least 1.5% of the cap, the reader records:
  - his age in Y;
  - whether he signed any deal but a practice-squad one, with any team, between Y's OFF_EVAL (re-signings and tags come before the expiry) and two league years on;
  - whether he signed within one league year.

  Readings (all CHOSEN, matching OverTheCap's line):
  - APY is the deal's cap hits over its real years. It is divided by `capForecast(seed)` for the league year the deal was signed in.
  - A man who retires first counts as not signed.
  - An early extension (a deal signed before the window that runs past Y) counts as signed.
  - Some league-file deals have their early years cut. The stand-in importer keeps a real deal's years from the file's season (2026) on, but stamps the deal signed in its real year. So the deal's mean cap hit covers only its later years, which are mostly the higher ones, and it is divided by an earlier year's cap. That overstates its share, and deals near the 1.5% line get in that OverTheCap's line would likely leave out.
    - Each such deal is flagged (`ExpiryRecord.t`). The grader leaves flagged deals out of the rates (CHOSEN) and shows them apart in one reported check.
    - They run out mostly in 2026-28, so they overstate the 2026-28 cohorts. The graded window (2029 on) holds few of them. A file deal the importer estimated at its yearly average is flagged too, because the reader cannot tell the two apart.

  The open deals live in the reader's state, so they carry across checkpoints.
- **The roster way (`exits`).** Of the men on a final-week 53 in Y:
  - `backOnA53`: those on a 53 on day 1 of some regular-season week of Y+1 or Y+2;
  - `startersGone`: the starters (50%+ of the snaps, the real side's line) on no team's list in either season;
  - `retiredNextYear`: those who retired within a year, each way. The window opens on Y's final day itself, since the cohort is read before that day's players' steps, so a retirement at Y's season end belongs to Y. It closes before Y+1's final day.

  Both 53s are counted like the NFL: the final-week 53 and the 53s of Y+1 and Y+2 leave out the men out 4+ weeks (`nflRosterIds`), as the real side's credited seasons and 53s leave out injured reserve. "On no team's list" reads every status, injured men included, as the real side's does. The credited-season cross-check (`credited.week18`) still counts the whole 53.
- **Retirements (`retirements`).** Each season's retirements by age, credited seasons and group, split three ways:
  - the unsigned rule;
  - his own choice while signed: a deal of his was live when he retired (`liveAt`), or ended RETIRED that season. Only for a man with no deal in the book is the team he had when the season began used;
  - his own choice while unsigned.

  The unsigned-wait report and the careers' retired exits now count the unsigned rule only (reason UNSIGNED).
- **Availability by age (`availability`).** On day 1 of each regular-season week, the men on a 53, and of them those out with an injury they cannot play on.

**What the grader adds.** All nine rows are REPORT, and none of them moves the flip:

| Row | Compared with | Notes |
|---|---|---|
| share-31-group, share-34-group | By group: 2022-24's season mean and 2018-24 pooled | REAL |
| signed-again | OverTheCap's REPORTED rates by age (`OTC_SIGNED_AGAIN`): deals that ran out 2016-22, n 959, recounted 2026-12-25 (SEs 1 to 4 points in its note; the first count, n 1,799, read every deal by its planned last season) | Age on September 1 of Y; the sim's age in Y and in Y+1 are both shown, as from before the convention was known |
| back-on-53, starters-gone | `exitsByAge` | REAL, Y 2016-22 |
| retired-signed | `retiredList` | REAL, a lower bound |
| rookie-age | `weekEight.rookieAge` | REAL, 2018-24 |
| availability | Nothing | The sim's alone: no real availability by age is merged yet |
| nfl-count | The band reading (`week8Nfl`) | The NFL rows' league readings on the weeks-left variant and the whole 53s, the men left out, and the team sizes (`nflCount`) |

The grade windows gain `later: [2033, 2045]`. Each early check now has a reported later-window check beside it:
- the league and group week-8 rows;
- peak usage;
- the win spread and win r;
- the other reports;
- every new row.

A smoke grade uses the run's own seasons for all three windows.

**What this changes in the GATE rows.** The NFL comparison rows now read `week8Nfl`, not the whole 53s. These are:
- mean age, league and by group;
- 22 or under, 31+ and 34+;
- rookies (and the earlier no-credit reading beside it);
- undrafted.

So the existing GATE rows now read different men than before. With injuries on, the men out 4+ weeks are left out. Rows written before version 5 have no `week8Nfl`, so they grade as no data on those rows instead of falling back to the whole 53s. The drift rows (overall each year and late, pooled sd, gap, the 95s and 99s) and the coach-style rows still read the whole 53s (`week8`). With injuries off nobody is hurt, so the two pictures are the same.

**Smoke proof (2026-11-07, played again after the review fixes).** The run was seed d5b-t1 (tune set, index 1), both switches on, 3 seasons (2026-28), with the documented `career-check` command and `--seasons 3`.
- Timing: 187 s of play (seasons 53, 67 and 65 s; 188 s wall). Grading with `--smoke` took about 1 s.
- All 44 grader rows came out. The 9 new rows are all REPORTED, and 109 checks are later-window checks.
- The review fixes changed only what the roster way, signed again and the retirement split read. The week-8 pictures, the counts below and every older row come out as before.

The sim's totals (ours, measured):

| Measure | 2026 | 2027 | 2028 |
|---|---|---|---|
| Men on the week-8 53s | 1,702 | 1,715 | 1,719 |
| Left out by the NFL count (band LONG or MAJOR) | 169 | 207 | 184 |
| Left out, weeks-left variant | 134 | 160 | 143 |
| Deals of 1.5%+ that ran out | 157 | 158 | 191 |
| Of them, league-file deals with their early years cut (`t`) | 99 | 76 | 76 |
| Retirements by the unsigned rule | 0 | 303 | 988 |

- Team sizes: 50-58 before the NFL count, 42-53 after.
- The `nfl-count` row, 2026-28 means:
  - The band leaves out 187 men a league-season and the weeks-left variant 146.
  - The NFL rows' readings barely move between the band, the weeks-left variant and the whole 53s:
    - mean age 26.35, 26.37 and 26.39;
    - 31+ 13.0% on all three;
    - rookies 19.4%, 19.1% and 18.6%;
    - undrafted 26.8%, 26.5% and 25.6%.
- Expiries: 3,813 more were under the line, and none was unmatched.
- Of 2026's deals (followed two league years), 99 of 157 are league-file deals with their early years cut, so the rates read the other 58. Of those 58, 51 were signed again (88%), 47 of them within one league year, and 7 men retired first.
  - The cut deals alone come to 82%, and all 157 together to 84%.
  - In the league file, the cut deals that run out from 2029 on number 95 (58 in 2029, 28 in 2030, 9 in 2031), of the 181 file deals that run out then.
- Signed again, by age in Y, cut deals left out, against OverTheCap (REPORTED). These are small cells (8 to 27 deals each):
  - 26 and under: 0.96 (0.94);
  - 27-28: 0.75 (0.89);
  - 29-30: 0.83 (0.86);
  - 31-32: 0.80 (0.71);
  - 33 and over: 0.86 (0.58).
- 2026's final-week 53s, counted like the NFL, held 1,490 men (the whole 53s: 1,763). Of them, 70% were back on a 53 within two seasons (real 85%). Starters gone was 81 of 594, 14% (real 4%).
- Retirements: none came by choice, since no build retires a man by choice yet. By any way (the unsigned rule), 68 of 2026's 1,490 men retired within the year.
- Availability: 85.5% of man-weeks on a 53 were available.
- Rookies' mean age (whole years): 22.99, against the real 22.67.

A smoke grade is never a graded report, so these numbers judge nothing.

With both switches off nothing in the game changes. The reader and grader only watch, `capForecast` is pure, and no file outside `packages/calibration/src/season/` (and its tests) changes.

## 12. Aging by ability, with no positions (amendment, 2026-11-07)

**Status:** Accepted 2026-11-07. It carries out the owner's rulings R1-R4 (2026-11-06, §12.0) and
his answers to its six questions (2026-11-07 12:15Z, §12.12).
- Contracts edits: P7, E6, P8 and W1 only. The owner approved them by typed yes on 2026-11-06 23:20Z
  (*"yes on edits P7, E6, P8 and W1"*) and confirmed them on 2026-11-07 12:15Z (*"Edits P7, E6, P8
  and W1 are approved"*). They are built as step AB0 (§12.9).
- Anything else that touches `packages/contracts` is listed as NEW-1 to NEW-5 (§12.10). Each NEW edit
  needs the owner's own typed yes. NEW-1 (Q3) and NEW-2 (Q4) were chosen on 2026-11-07 and waited for
  their typed names, which the owner typed on 2026-11-14 (*"Yes on NEW-1 and NEW-2"*). NEW-1's line landed with
  AB8; NEW-2 was built as AB-L on 2026-11-14, its own PR (§12.9, the AB-L note). NEW-3 is not made (Q5); NEW-4 is not asked; NEW-5, a comment fix, is asked with a later step.
- Growth edits G1 and G2 (§12.13): the owner's typed yeses 2026-11-27 20:08Z and 2026-11-28 16:47Z; built switched off with §12.13. G3 is not made.

This section replaces §2.4's age profiles by position, and §6.1's "unsigned only" retirement, wherever
growth is on.

How to read the numbers. Every number carries one label:
- **REAL** — counted from real NFL data, with its source.
- **MEASURED** — counted in our sim or in the scratch model; the run is named.
- **CHOSEN** — a design pick.
- **GUESS** — a starting value that tuning will move.

The REAL sources are:
- the nflverse cache, through `pnpm --filter @ff/calibration injury-rates` (`reports/injury-rates.md`, PR #69);
- `nfl-careers` (`reports/nfl-careers.md`, `NFL_CAREERS`);
- the week-8 rookie count in that same report.

The MEASURED sources are:
- "toy": the scratch model, variant D. Its report is `/mnt/project-files/design/aging-redesign/curve-model-report.md`, and the model's files (its code, and the tables it wrote in `out/`, with version 1's in `out/v1/`) are kept beside it in `/mnt/project-files/design/aging-redesign/model/`. The model files cited below (`model/...`, `check.ts`, `cohort.ts`, `model.ts`, `fast.ts`, `ninety9.ts`, `options.ts` and `out/tables.md`) are in that folder, not repository paths. The code's imports name the worktree it ran in, so it does not run from there as it stands;
- "grade": `/mnt/project-files/design/d5b/class-talent-tune-with.md`, the 20-season check on main plus class talent, 4 tune seeds.

Code paths are checked against main at 760b8f6, plus the class-talent commit 5253037.

This text is the amendment's second draft, which applies a review of the first (against the rulings, the code and the numbers). Each finding, whether it was applied and why, is in `/mnt/project-files/design/aging-redesign/draft2-revisions.md`.

### 12.0 Rulings this section carries out

R1 (owner, 2026-11-06). Nothing in aging, growth or retirement may depend on a player's listed position (`bio.position`).
- A position is what a team plays a man at.
- A position's overall formula (`positionOverall`, `POSITION_PROFILES`) may be used only to *judge* a man. It must never set how he ages.

R2 (owner, 2026-11-06). Injury risk may follow the spot his team plays him at, which is the depth chart. It never follows his listed position.

R3 (owner, 2026-11-06). Retirement by his own choice is in. It supersedes Q7 and the Old card's "Q7 stands". A man who is not signed still retires when nobody signs him in time (§6.1, unchanged).

R4 (owner, 2026-11-06). The 12 ability groups are accepted (plan doc, "Aging by ability: the plan"). The steeper technique fade from 31 is his pick, and goes in as an option to try in tuning. "Smarts from playing slow" is his pick too, as an option; the fit makes it part of the base set on the ability path, because the fitted smarts curve needs it (§12.2.4), and a test run without it sits beside (AB9-T2, Q2).

R5 (this section). With growth off, every output stays byte-for-byte what main makes today. With growth on, the new rules are built behind options that default to the old rules, so each build step can prove it changes nothing until it is switched on.
- R1-R3 are already ruled, so no new yes is needed to make them the growth-on rules. The defaults become `ability` / `spot` / `choice` with growth on at AB11 (§12.9), when AB9 and AB10 are done and graded.
- Until then `position`, `group` and `unsigned` stay only as comparison arms.
- The only owner yes still open here is Q8's: switching growth and injuries on by default (ADR-087 §9, D5b; "The flip" under the D5b tuning limits).

### 12.1 Switches

Each new rule is an option. Each option defaults to today's rule while it is built, so it is inert until AB11 makes the new rules the growth-on default (R5).

| Option | Lives in | Values (default first) | What it picks |
|---|---|---|---|
| `aging` | `PlayerStepsConfig.aging`, its own optional field (franchise `players/steps.ts`); also the `generateLeagueRosters` / `generateDraftClass` options (attributes) | `"position"` \| `"ability"` | Profiles by position (§2.4), or the ability curves (§12.2). In attributes: today's rookie and specialist ages, or §12.5's ages. |
| `injuryRisk` | `PlayerStepsConfig.injuryRisk`, its own optional field (`injuries` is a boolean, `config.injuries === true`, and stays one) | `"group"` \| `"spot"` | Today's `byGroup` by `POSITION_GROUP[bio.position]` with the age rule from 26, or §12.3's spot and age factors, marks and healing. |
| `retirement` | `PlayerStepsConfig.retirement`, its own optional field | `"unsigned"` \| `"choice"` | Today's unsigned-only rule, or §12.4 added on top of it. |
| `growth` (§12.13, added 2026-11-28) | `AgingOptions.growth`, so `PlayerStepsConfig.growth` and the expected walk's options | `"standard"` \| `"curve"` | Today's growth, or each man's own hidden curve (§12.13). An aging option: it acts only with `development` on and `aging: "ability"`. |

Each option does nothing unless its parent switch is on:
- `aging` only acts with `development` on;
- `injuryRisk` only acts with `injuries` on;
- `retirement: "choice"` acts with either switch on. Its age and injury inputs simply read neutral when the other switch is off.

How the options reach the code and the checks:
- **Calibration.** It takes `--aging ability`, `--injury-risk spot` and `--retirement choice`, and one shorthand, `--ability-rules`, which sets all three. These go on `season`, `career-check` and `player-checks`.
- **Records.** `PlayerMemory.switches` (franchise `players/types.ts`, not contracts) gains optional keys `aging?`, `injuryRisk?` and `retirement?`. `steps.ts` writes each only when it is not the default, so a save made at the defaults is byte-identical to main's.
- **Carrying on.** The season command restores only `development` and `injuries` from `memory.switches` today (`calibration/src/season/main.ts`, about lines 185-188). It reads the three new keys too, and so does career-check's resume, so a `--load` carries on under the same rules instead of falling back to the defaults.
- **Cache.** The options join the career-check cache key, next to the build fingerprint.
- **Old saves.** A save without the options loads under today's rules.

### 12.2 A. Ability groups and curves (variant D)

#### 12.2.1 What it does

Each rating belongs to one of the 12 ability groups. Each group has its own age curve.

Each player carries one number per group, fixed for life: how many years earlier (minus) or later (plus) than usual that ability starts to fade. A running back then fades early because his game leans on speed and quickness. A quarterback lasts because his game leans on passing and smarts. No line of the rule reads his listed position.

**The loss in a year.** Starting from his age `a` and his own shift `s` for the group:

```
yearsPast = min(cap, max(0, a − start − s + wear))      // wear: §12.3.6, body groups and DURABILITY only
loss      = per × yearsPast
```

Gains (learning, workouts, the own-curve gains) are scaled by growth as today, and are not shifted. Losses read at the shifted age. A man two years "late" (s = +2) therefore starts fading later, and at any given age he fades more gently. Wear pushes the other way: more contact taken means more years past, so a man who has taken heavy contact fades as if he were older.

**Curves (variant D, re-fitted 2026-11-07 after the review; all CHOSEN).** The starts and pers are fitted in the toy (`model/fit.ts`, coordinate descent, 3 sweeps) against REAL targets read through the toy's own bias: each row's target is REAL + (toy today − sim today), so the curves are not tuned to cancel the toy's own errors. The caps (8, and 10 for SMARTS) are CHOSEN, the plan's guesses; the fit does not move them. The model's arithmetic was checked against `expectedOverallPath` on today's rules (`check.ts`: worst error 0.0000 over 1,496 player-years where no clamp binds); that checks the arithmetic, not the fit. Loss, fit seed / check seed (MEASURED, toy): **D 49.0 / 54.5**, A 83.9 / 84.0, B 59.6 / 65.1, C 66.7 / 72.5. The first draft's values (63.4 / 79.1 for D) came from a toy whose "today" rookies were a year young and which was graded on raw REAL; the model's report keeps them beside its version 1.

| Group | Ratings | Start (age) | Per year past | Cap (years) |
|---|---|---|---|---|
| SPEED | speed; and, as the "follows" weights in `body.ts`: acceleration .7, mobility .6, firstStep .7, pursuit .6 | 25 | 0.00731 s on the 40 | 8 |
| QUICKNESS | agility; the agility share of acceleration .3, mobility .4, firstStep .3, pursuit .4; elusiveness (follows quickness .6, speed .3); yac (.4/.4) | 23 | 0.012 s on the cone | 8 |
| SPRING | jumping | 28 | 0.1582 in on the vertical | 8 |
| STRENGTH | strength; power and anchor (follow strength 1) | 28 | 0.206 bench reps | 8 |
| ARM | armStrength | main's `OWN_CURVES.armStrength` | — | — |
| LEG | kickPower, puntPower | main's `OWN_CURVES` | — | — |
| STAMINA | stamina | main's `OWN_CURVES.stamina` | — | — |
| DURABILITY | durability | main's `OWN_CURVES.durability`, plus wear (§12.3.6) and marks (§12.3.4) | — | — |
| TECHNIQUE | passBlock, runBlock, footwork, sustain, pullSkill, passRush, runStuff, powerMove, finesseMove, blockShed, tackling, zoneCoverage, manCoverage, press, ballSkills, routeRunning, releaseWR, catching, catchInTraffic, spectacularCatch, ballSecurity, disguise | 29 | 0.19775 rating points | 8 |
| PASSING | accuracy, touch, release, improvisation | 33 | 0.625 pts | 8 |
| KICKING | kickAccuracy, puntHangTime | 30 | 0.58594 pts | 8 |
| SMARTS | the 11 in `GROUP_MEMBERS.SMARTS` | 26 | 0.35156 pts | 10 |

How the groups relate to today's tables:
- The four body groups replace the `AGING_PROFILES` peak and per-year numbers.
- The four rating groups replace `SKILL_FADE` and `SMARTS_FADE`.
- ARM, LEG, STAMINA and DURABILITY keep main's `OWN_CURVES` as they are, with the shift read on the loss side only.
- volatility and discipline stay FIXED (personality, Spec #14).

**The other rules that move with `aging: "ability"`** (all CHOSEN, fitted in the toy with the curves):
- **Learning floor** 0.08. Main's `LEARNING_RATE.floor` is 0.15.
- **Workout age** `WORKOUT_AGE` [[22, 1], [25, 0.1], [28, 0]]. Main runs [[22, 1], [25, .6], [28, .35], [32, .2], [36, .1]].
- **Smarts from snaps** 0.45 per 1,000 snaps. Main's `SMARTS_SNAPS` is 0.6.
- **Passing from snaps.** The PASSING snaps term (0.15 per 1,000 snaps) applies to accuracy, touch, release and improvisation, as in the toy (`model.ts` `withPassingSnaps`, `fast.ts` `wPassSnaps`). None of them takes the smarts snaps term.
- **Smarts from playing slow** on, c = 0.2 (§12.2.4). It is part of the fitted set, not an extra.
- **Leaving SKILL.** elusiveness and yac move from SKILL to QUICKNESS. They keep full learning and get no technique fade.

**The SMARTS row and slow smarts go together.** The fit set the SMARTS fade start at 26 only because slow smarts adds smarts back while the legs go. A typical starter's awareness, a year at each age (MEASURED, toy, `model/smartsyear.ts`, entering at 22, growth 1):

| Rules | at 24 | at 26 | at 28 | at 30 | at 32 | at 34 | sum 26-35 |
|---|---|---|---|---|---|---|---|
| today (QB) | +1.42 | +1.28 | +1.26 | +0.96 | +0.36 | −0.20 | +6.5 |
| D as fitted (slow smarts 0.2) | +0.98 | +1.35 | +1.17 | +0.98 | +0.63 | +0.03 | +7.4 |
| D's rows with slow smarts 0 (never fitted) | +0.98 | +0.83 | +0.12 | −0.59 | −1.29 | −2.00 | −7.6 |
| B as fitted (no slow smarts) | +0.91 | +0.75 | +0.74 | +0.74 | +0.44 | −0.16 | +4.4 |

So D's SMARTS row is never used with slow smarts off: that mix would make a starter's smarts fall from 28, against the plan's approved "fades late (as today)" and the owner's "reading defenses and throwing keep improving". A man who does not play gets no slow-smarts gain, so a career backup's smarts do fall from about 28 under D; that is reported in AB9.

**Variant B, the fitted set without slow smarts** (CHOSEN, toy fit; used only for AB9-T2): SPEED 27 / 0.00731; QUICKNESS 22 / 0.009; SPRING 31 / 0.09492; STRENGTH 31 / 0.17578; TECHNIQUE 29 / 0.35156; PASSING 29 / 0.5; KICKING 30 / 0.58594; SMARTS 31 / 0.3 (cap 10); passing snaps 0.3; smarts snaps 0.45; learning floor 0.06; workouts [[22, 1], [25, 0.3], [28, 0]].

#### 12.2.2 The per-player number (P7)

Contracts, `packages/contracts/src/players.ts` (edit P7, approved):

```ts
/** ADR-087 P7: the 12 ability groups (names only; the curves live in franchise). */
export const ABILITY_GROUPS = [
  "SPEED", "QUICKNESS", "SPRING", "STRENGTH", "ARM", "LEG",
  "STAMINA", "DURABILITY", "TECHNIQUE", "PASSING", "KICKING", "SMARTS",
] as const;
export type AbilityGroup = (typeof ABILITY_GROUPS)[number];

export interface PlayerDevelopment {
  // ...growth, snaps, carry, body (unchanged)
  /** ADR-087 P7: years earlier (minus) or later (plus) than usual each ability starts to fade, fixed
   *  for life. Missing, or a group missing, reads 0 (typical), so old saves and files load. */
  fadeShift?: Partial<Record<AbilityGroup, number>>;
}
```

The type pins go in `contracts/test/development.test.ts`, which imports the helpers from `contracts/test/typePins.ts` (that file holds helpers only, not pins):
- `fadeShift` is an `OptionalKeys` member;
- `typeof ABILITY_GROUPS` is the 12-name tuple, in this order (a union has no order, so the order is pinned on the tuple); `AbilityGroup` is its element type.

#### 12.2.3 The body clock and the spread

How each player's shifts are drawn:
- The four body groups share one clock draw `c`. For a body group `g`: `s_g = sd_g × (√ρ·c + √(1−ρ)·e_g)`, with ρ = 0.5 (CHOSEN).
- Every other group: `s_g = sd_g × e_g`.
- `c` and `e_g` are standard normals. The combined z for each group (`√ρ·c + √(1−ρ)·e_g` for a body group, `e_g` for the rest) is clamped at ±2.5 (CHOSEN), as the toy does (`cohort.ts` `drawDeltas`). Cutting `c` and `e_g` one by one would let a body group's z reach ±3.54 (about 0.7-1.2% of draws past ±2.5, MEASURED by two reviewers' quick simulations), and test 4 would fail.
- Each `s_g` is stored rounded to 2 decimals (CHOSEN; keeps saves small and diffs readable).

The spreads `sd_g` (all CHOSEN, from the plan doc's guesses):

| Groups | sd (years) |
|---|---|
| SPEED, QUICKNESS, SPRING, STRENGTH | 1.5 |
| ARM, LEG | 2 |
| TECHNIQUE | 1 |
| STAMINA, DURABILITY, PASSING, KICKING, SMARTS | 1.5 |

Where the draws come from:
- **Made-up players.** `packages/attributes/src/fictional/development.ts` `withDevelopment(player, rng, start)` adds a fork `rng.fork("aging")`, with one sub-fork per group name and one for `"clock"`. A fork by label never moves the existing `"growth"`, `"snaps"` and `"patience"` streams, so every other value stays as it is. The draw runs only when the generator's `aging` option is `"ability"`. Otherwise `fadeShift` stays absent.
- **Real veterans.** `packages/attributes/src/importer/real/development.ts` draws theirs the same way, on a new `"aging"` fork beside growth, patience and injury. No real data shows a man's own clock. `STARTING_DEVELOPMENT_VERSION` goes to `"standin-development/2"`. `stripStartingDevelopment` also strips `fadeShift`.
- **The loader.** `packages/calibration/src/season/standInLeague.ts` `KNOWN_STARTING_DEVELOPMENT` adds `/2`. `forSwitches` already drops the whole growth record with development off, so `fadeShift` goes with it. `assertGrowthRecords` checks that every growth record has all 12 shifts when `--aging ability` is set. The refusal test in `calibration/test/standInDevelopment.test.ts` (about lines 48-51) uses `"standin-development/2"` as its unknown version; in AB2 it moves to a version the loader does not know (for example `/99`).
- **Later versions.** Each step that changes what the records hold bumps the version, so the loader never reads records it does not know: `/3` at AB7 (P8's `injuryHistory`, §12.3.7), written only when the file has a `pastInjuries` block; a file without one stays `/2`, whose records it holds byte for byte; and `/4` for AB10's new league file (§12.9).

#### 12.2.4 "Smarts from playing slow" (option `slowSmarts`)

While his legs fade and he keeps playing, a man's smarts gain a little extra.

**Rule.** In each game week, each SMARTS rating gains
`c × (yearly SPEED+QUICKNESS rating loss, net of gains) × playShare / gamesPerSeason`.
- `playShare` is his snaps over a starter's 65 a game (`EXPECTED_STARTER_SNAPS_PER_GAME`; capped at 1). His snaps are all of his week's snaps, on every side (`PlayerWeek.snaps`), not the side share `PlayerWeek.playShare` that coaching reads (AB3 review fix; `development.ts` `slowSmartsShare`). So a kicker with 10 snaps gets 10/65, about 0.15, and a starter who played 58 snaps in all gets 58/65, not 1.
- `c` = 0.2 (CHOSEN, fitted in the toy as the yearly form). The toy gives a starter `c ×` the speed and agility rating points he lost that year; the weekly form spreads it across game weeks so it follows play.
- **On the ability path, `c` defaults to 0.2**: the base (AB3's default with `aging: "ability"`, and AB9-T1) is variant D as fitted. With `aging: "position"` the rule does not exist, so this changes nothing on the default path.
- **The off arm is AB9-T2.** It sets `c` = 0 and swaps in variant B's whole fitted set (§12.2.1), never D's rows with `c` = 0.

**Lives in** `packages/franchise/src/players/development.ts` `abilityWeekInputs` (read by `developOne` and `expectedWalk`), beside `weekInputs`, with the yearly loss in `aging.ts` `legLossYear`. `bodyWeek` returns this week's slice in seconds, inches and reps, not a year's rating loss, so the rule computes the yearly loss itself: `abilityYear` plus the set's own workout ages (`abilityWorkoutsYear`, a full year's share) for his age, turned into speed and agility points by `body.ts` `bodyScale`. (The toy nets the same workout ages at the year's own share of workout weeks, 1.0625 for a team that misses the playoffs; the gap this leaves is in the AB3 note.) It makes no draws, and it is skipped when `c` = 0.

#### 12.2.5 The steeper technique fade from 31 (option `techniqueKnee`, tuning only)

The re-fit puts the TECHNIQUE fade start at 29, the owner's age, but its slope is gentle: 0.198 points a year past (CHOSEN, fitted), 1.6 at the cap. The owner asked for "from 29, steeper from 31".

**The option.** It adds a knee: a second slope `perAfterKnee` from `knee` = 31 (CHOSEN, the owner's age).
- Start 29 (the fit and the owner agree).
- `per` before the knee: 0.19775 (CHOSEN, fitted).
- `perAfterKnee`: a GUESS of 0.6. Tuning sets it.

The default is off. Tuning arm AB9-T3 turns it on. It is judged on the peak-usage and decline rows (§12.2.8).

#### 12.2.6 What goes with `aging: "ability"`

- **`AGING_PROFILES`.** These are the eight profiles by position (RB 25 … QB 30, KICKER 30), with `MAX_YEARS_PAST_PEAK` 8, in `developmentTables.ts` at about lines 238-273. They are no longer read on the ability path. The table is deleted at the flip (AB11), not before.
- **The position argument.** It is threaded through four calls in `development.ts`:
  - `yearOfAging(position, age)` (lines 122-128);
  - `bodyWeek(position, age, growth, withTeam, phase, rules)` (146-157);
  - `developOne` passing `player.bio.position` (line 289);
  - `expectedWalk` passing `p.bio.position` (line 461).

  On the ability path these become `abilityYear(age, shift, wear, curves)` and, as built in AB3, `abilityBodyWeek(age, development, growth, withTeam, phase, rules, ability, wear)` (`players/aging.ts`): growth, the fitted set and his wear are handed in. Neither takes a position. A test greps the ability path's module for `bio.position` and fails if it appears (§12.2.7, test 1).
- **The weekly inputs.** `steps.ts` `playerWeeks` (line 148) picks two growth inputs by his listed side, `sideOf(p.bio.position)`: which coordinator's `development` skill coaches him (`coordinator(..., SIDE_SEAT[side])`, OC, DC or STC), and which side's snaps make up his `playShare` (lines 149-170). So a man listed WR who returns kicks gets no special-teams share. Today `bio.position` is also his chart key, so no output differs yet, but it is a read R1 bars. On the ability path:
  - his side comes from the chart key that lists him this week (the same `spotOf` as §12.3.1; K, P and LS mean special teams);
  - a man on no key takes the side where most of his snaps came this week (ties: offense, then defense, then special; CHOSEN), and a man with no snaps and no key takes a share of 0, as a man with no snaps does today, and no coordinator, which is new: today he still takes his listed side's coordinator (worth at most about 0.6 of a point a year either way at learning rate 1, worked out from the CHOSEN COACHING constants; AB3 note). Whether a man on the practice squad should keep a coordinator is a question for AB9;
  - the coordinator and `playShare` both follow that side.

  Retirement's "lost his job" input (§12.4.3) counts starts by the same rule. With `aging: "position"` the line stays as it is.
- **Specialists two years older.** In the made-up league, `generate.ts:168` makes `21 + (specialist ? 2 : 0) + …`. With `aging: "ability"`, the made-up age follows §12.5 for every man, with no specialist term.
- **Overall when judging.** `overallWithCarry` (`positionOverall` at `bio.position`) stays. It only *judges* a man, which R1 allows. Nothing in the ability path reads it to set a curve.
- **Growth off.** `aging` is ignored. Every byte is unchanged (§12.9).

The money thread owns the money side's position rules: `cap/value.ts` `legacyRuleAge(age, position)` (line 98), `ageFactor` and `termFor(age, position)`. This section does not touch them. It does give `expectedOverallChange` / `expectedOverallPath` an `aging` option, so that thread can read ability-based paths when it is ready (§12.11, note M2).

#### 12.2.7 Tests (franchise unless marked)

1. **No position.** `players.aging.test.ts`:
   - two men identical in every rating, record and shift, but with different `bio.position`, get identical deltas for 20 years;
   - the same two men, on the same chart key with the same snaps, get the same `PlayerWeek` from `playerWeeks`, and the same deltas when the whole week runs through `playerSteps` (so the coordinator and the share are covered, not only the development-week level);
   - a man listed WR who is on no chart key and took most of his snaps on special teams gets a special-teams share and the special-teams coordinator's coaching;
   - a source grep finds no `bio.position` or `POSITION_GROUP` in `players/aging.ts`.
2. **Curve shape.** Each group's loss is 0 at `start + shift`, climbs by `per` a year, and stops at `cap`. A shift of +2 equals the same man two years younger on the loss side, and changes nothing on the gain side. Wear: with `wear` > 0 a body group's or durability's years past go up, and more contact never lowers any group's loss.
3. **Missing reads typical.** A record without `fadeShift`, or with one group missing, equals one with zeros.
4. **Body clock** (attributes `development.test.ts`). Over 20,000 draws: each body group's sd is about 1.5 (a little under, from the clamp); pairwise correlations are about 0.5 (±0.03); nothing lies past ±2.5 sd (the combined z is clamped, §12.2.3); all 12 groups are present; draws are the same for the same seed.
5. **Streams unmoved** (attributes `generate.test.ts`, `draftClass.test.ts`). With `aging: "position"`, the league and the class are deep-equal to main. With `"ability"`, everything except `fadeShift`, the age (§12.5) and the fields that follow age is deep-equal to main. In the made-up league those fields are `bio.draft.year` (`draftFor` sets it to season − max(0, age − 22), `generate.ts` about line 132) and `development.snaps` (career snaps come from seasons since that year, or from age for the undrafted: `fictional/development.ts` `seasonsPlayed`). The test asserts that they are recomputed from the new age, not that they are unchanged.
6. **Importer** (attributes `standinDevelopment.test.ts`). It writes all 12 at `/2`. A second run changes nothing. Strip removes them. The calibration loader's refusal test uses a version it does not know (§12.2.3).
7. **Slow smarts.** With `c` = 0 there is no change. With `c` = 0.2, a man losing 1 point of legs a year at a starter's share gains 0.2 smarts points over the season, and a man with no snaps gains 0.
8. **Technique knee.** Off equals the fit's curve. On, the slope changes at 31.
9. **Rewrites.** In `players.development.test.ts`:
   - line 505 (the RB at 40 example) and line 521 ("each position's decline") become "each ability group's decline" plus test 1;
   - line 137 pins the sha256 of `GROUP_MEMBERS` (the same digest as calibration's `RATING_GROUP_DIGEST`). It is left as it is, since `GROUP_MEMBERS` does not change (test 11). A separate pin is added for the ability membership table, matched to calibration's `ABILITY_GROUP_COPY` digest;
   - lines 372 and 604 (the backup's about-70% share) are re-checked on both paths.
10. **Expected path.** `expectedOverallPath` with `aging: "ability"` matches `developOne` run over the same man and years. (The toy's `check.ts` matched `expectedOverallPath` on today's rules only, worst error 0.0000 over 1,496 player-years, MEASURED; it says nothing yet about an ability path, so this test is new work.)
11. **Calibration copy pin.** Calibration adds `ABILITY_GROUP_COPY` with its own digest, beside `RATING_GROUP_COPY` / `RATING_GROUP_DIGEST` (`careerCheck.ts`). `GROUP_MEMBERS` itself is left unchanged, so its digest stays.

#### 12.2.8 How the 20-season check judges it

The toy is read as a change from its own baseline, never as a forecast by itself. "Projected" = the sim today (MEASURED, grade) + (toy D − toy today), with toy today's rookies at the sim's 22-24 (`model/out/project-D.md`, 6 leagues, seed 23). It is a GUESS until AB9 measures it. "Rules only" holds the rookie ages equal on both sides (toy D − toy today with real rookie ages), so it shows what the curves alone do.

**Foresight** (AB3 review). The toy's league ranks men by overall plus 3 years of change expected under the rules being tested, each man's own shifts included (`cohort.ts` `runPosition`). So the toy D and projected D columns assume teams that foresee D's curves and each man's shifts. The sim under `--aging ability` does not: `cap/ahead.ts` still foresees by the position path, with no shifts (§12.11 M2). The gap is large for some men (a typical RB at 26 expects +0.14 over 3 years on the position path against −1.59 under D; a QB at 32, −1.60 against +0.83; MEASURED, AB3 note). Unless the money thread gives AB9 an arm or switch that passes the run's aging options to `cap/ahead.ts`, AB9 reports this confound beside every row it compares with a projection.

| Row (CAREER_BANDS) | Today (grade, MEASURED) | Real (REAL) | Toy D / projected D (toy MEASURED; projection GUESS) | Expected direction |
|---|---|---|---|---|
| peak-usage (GATE) | QB 28, RB 26, WR 28, TE 29, OL 29, EDGE 29, IDL 29, LB 27, CB 29, S 27 | 24-26 for every group (`NFL_CAREERS`) | Toy D: QB 30, RB 25, WR 26, TE 27, OL 29, EDGE 26, IDL 29, LB 26, CB 26, S 26. Projected: QB 27, RB 24, WR 25, TE 27, OL 27, EDGE 25, IDL 27, LB 23, CB 26, S 23 | Down 2-4 years for most groups. Inside ±1.5 years for RB, WR, OL, EDGE, IDL, LB; QB, TE and CB still late; S may land early |
| at99 (GATE) | 51.75-97 a league (2036-45 mean 87.5) against the gate 44.5 | — | Toy today 79.8, toy D 38.6. The toy's today is about 0.91× the sim's, so D projects to about 42 in the sim, close to the gate; D + O2 about 36 | Down, but likely needs O2 (AB9-T4) for room; §12.6 |
| share-31-group (REPORT) | LB 11.1% vs 4.7%; LS 17.3% vs 41.1% | REAL as shown | LB: toy 9.9%, projected 11.2% (rules only +0.1). LS: toy 27.0%, projected 27.9% | LB unchanged and still out; LS better but still short (§12.7) |
| age-group (GATE) | fails on one group | — | — | Re-measure |
| careers / reach 5 (GATE) | league 0.299 vs 0.448 (already failing) | 0.448 | Rules only: down in every group, 2-11 points (league, man-weighted: 39.0% → 31.4% in the toy) | **Down: a risk of variant D.** Lower and earlier peaks mean men lose their spots sooner. AB9 must report it; the market thread's exits (M4) are the other side of it |
| decline size from 30 | — | QB loses 2-4 snap-share points a year, CB 12-14 | The curves alone cannot match the size: the sim gives about 1.17 snap-share points per overall point (MEASURED, sim, build 3b3c7b2006e9cb1a, no class talent; `model/simusage.ts`). Spearman of the group order: today 0.41, D 0.35 | Order not better than today; size still short; report it |
| league age (GATE: mean, 31+, 34+, pooled sd) | mean 26.31, 31+ 10.5%, 34+ 3.0%, pooled sd 7.52; all PASS today | per `NFL_CAREERS` (2022-24 graded: 26.27 / 10.1% / 2.9%) | Toy, today → D: mean 26.28 → 25.96, 31+ 12.2% → 12.7%, 34+ 3.5% → 4.8%. Projected: mean about 26.0, 31+ about 11.0%, 34+ about 4.3% | Mean down a little, 31+ up a little, 34+ up about 1.3 points. These are passing GATE rows; 34+ (at most NFL + 2 = 4.9%) could come close to failing. The lower floor may also shrink the pooled sd |

New measure-only rows (AB1, reader v6), all measure-only:
- ability-group means by age;
- 99s by rating, by ability group and by age;
- the spread of team overall and how it carries from year to year (§12.6).

### 12.3 B. Injuries

#### 12.3.1 Risk follows the depth-chart spot (`injuryRisk: "spot"`)

**Today.** `gameInjuries` and `weekInjuries` (`players/injuries.ts`, lines 259 and 282) read `POSITION_GROUP[p.bio.position]`, and so does `expectedAvailability` (`players/availability.ts`, line 380). The chart (`players/depthChart.ts`) is rebuilt each week by `bio.position`, so a charted man's spot is his listed position today. The rule below is about where the risk *comes from*: it gives the same answer now, and it stays right once teams play men away from their listed position.

**The spot** is the `Position` key on this week's chart that lists him: QB, RB, FB, WR, TE, LT, LG, C, RG, RT, DE, DT, NT, OLB, MLB, ILB, CB, FS, SS, K, P, LS.
- A man on two keys takes the first in chart order (CHOSEN).
- A man on no key (practice squad, unsigned, out injured) takes factor 1 and the league-wide kind mix (CHOSEN).
- Practice injuries and the kind mix both use the spot's group (LT/LG/C/RG/RT → OL, and so on), from the same chart key, never from `bio.position`.
- `expectedAvailability` follows the same rule. Under `injuryRisk: "spot"`, a caller that passes no spot gets the chart key that lists him, or, on no key, the no-key rule (factor 1, the league kind mix). It never falls back to `POSITION_GROUP[bio.position]` (`availability.ts` line 380 today).

**Spot factor** = today's group `byGroup` × (the REAL per-1,000-snap rate at that fine position ÷ the REAL group rate). This keeps today's fitted group levels and splits them inside the group. All inputs are REAL (`reports/injury-rates.md`); the factors are computed from them.

**What the REAL rates count.** They are counted by fine listed position: nflverse's `depth_chart_position` holds the man's position in its fine form (CB, FS, SS; T, G, C; DE, DT, NT; OLB, ILB, MLB), not the game-day depth chart (`injury-rates.md`, "By depth-chart spot"). Men moved on game day are not seen. So the owner's "recount by depth-chart spot" split the groups into fine positions; it did not see where men actually played. The sim applies them by the chart key his team gives him, which is what R2 asks for.

| Spot | REAL rate per 1,000 snaps, by fine listed position (nflverse `depth_chart_position`; men moved on game day not seen) | Factor |
|---|---|---|
| QB | .876 | .85 |
| RB | 1.839 | 1.60 |
| FB | 1.345 | 1.17 |
| WR | 1.320 | 1.22 |
| TE | 1.118 | .99 |
| LT/RT | 1.039 | .97 |
| LG/RG | .783 | .73 |
| C | .810 | .76 |
| DE | 1.061 | .98 |
| DT | .924 | .85 |
| NT | 1.200 | 1.10 |
| OLB | 1.020 | .88 |
| ILB | 1.022 | .88 |
| MLB | .912 | .78 |
| CB | 1.372 | 1.21 |
| FS | .936 | .82 |
| SS | 1.042 | .92 |
| K | 1.877 | 1.21 |
| P | .645 | .42 |
| LS | .613 | .40 |

The K, P and LS counts are small (48 / 18 / 15 injuries; REAL). Their factors are reported, but get no weight in the grade.

**Lives in** `injuryTables.ts` `INJURY_RATES.game.bySpot` (new, beside `byGroup`) and `injuries.ts` `spotOf(chart, player)`. `availability.ts` `expectedAvailability` gains a `spot?` option; with none it reads his chart key as above. The money thread decides when its callers pass one (§12.11, M3).

#### 12.3.2 The age factor, measured and smoothed

**REAL.** Injuries per snap, observed over expected (against each band's listed-group mix: each band's player-games at each listed group's all-ages rate), by age band (25 and under, 26-28, 29-30, 31-32, 33 and over): 0.99 / 0.96 / 1.04 / 1.20 / 1.01, with SE ±.02 / .02 / .04 / .06 / .07. Player-games in each band: 63,653 / 39,280 / 14,548 / 7,056 / 4,354.

**Today (GUESS).** `riskFactor` in `injuries.ts` uses `1 + 0.04 × max(0, age − 26)`. At 33, with durability's own fall, that comes to about 1.28 × 1.10 ≈ 1.41, against REAL 1.01-1.20.

**Smoothing (CHOSEN method on REAL inputs):**
1. Pool the bands with too few men to stand alone:
   - 28 and under: (63,653 × .99 + 39,280 × .96) / 102,933 = 0.98;
   - 29-30 stays 1.04;
   - 31 and over: (7,056 × 1.20 + 4,354 × 1.01) / 11,410 = 1.13.
2. Put the knots at the pooled bands' middles: (27, 0.98), (29.5, 1.04), (32.5, 1.13). Join them with straight lines, flat outside.
3. Divide each knot by the typical man's durability factor at that age, from `OWN_CURVES.durability` through `exp(−0.02 × (d − 65))`. Those factors are 1.000, 1.021 and 1.087. Durability's own fall already raises an older man's risk, and this keeps it from being counted twice.

Knots used: (27, 0.98), (29.5, 1.02), (32.5, 1.04), flat outside. These are CHOSEN, computed from REAL. Tuning may move each knot by up to one SE, and only on the reader's injuries-by-age row.

**Level refit.** Over the REAL age mix, today's factor averages about 1.05 and the new one about 0.99 (computed). So the spot path gets its own level, `INJURY_RATES.game.bySpot.perSnap`, refit by the existing season-run fitting test and expected to sit about 5-6% above today's `perSnap` (.00132, fitted). Today's `INJURY_RATES.game.perSnap` is not touched, so the group path is unchanged (§12.3.5, test 9).

#### 12.3.3 Slower healing only where measured

**REAL, 31+ against younger** (Kaplan-Meier share out 4+ weeks):

| Class | 31+ | Younger | Distance | Cases (31+) |
|---|---|---|---|---|
| Back / neck / ribs / other | about 43.9% | 33.2% | about 1.9 SE | 86 |
| Concussion | about 27.9% | 17.1% | about 1.7 SE | 54 |

Both classes sit under 2 SE (two-sample SE: 5.75 points for back and the rest, 6.34 for concussion; REAL counts from `injury-rates.md`, computed the same way for both rows). Soft-tissue and joint injuries show no slowing with age, so none is added.

- **Back / neck / ribs / other: proposed, on the spot path only, as a tuning arm the grade can drop.** It is the larger gap of the two, but under 2 SE, so it is a judgment call against the plan's "only where the full count shows it"; AB9 reports the arm with it and without it.
  - At 31 and over, the LONG and MAJOR week buckets of `INJURY_KINDS.back` and `.ribs` (and any kind in that class) are multiplied by m = 1.57, and the buckets are renormalized (`pickWeighted` divides by the total).
  - Why 1.57 (computed from REAL): multiplying two buckets by m and renormalizing multiplies the *odds* of 4+ weeks by exactly m, whatever the kind's own base share. The REAL odds ratio is (43.9/56.1) ÷ (33.2/66.8) = 1.57. A plain share ratio (1.32) would move back's own 4+ share (47.7% of its time-loss draws, 33.7% of all draws) only about 1.15-1.19×, and ribs' about 1.17-1.21×.
- **Concussion: not yet.** Let the repeat rule (§12.3.4) carry the older men's longer absences, since older men have more priors, then measure on AB1's concussion-length row. Add an age term only if a gap stays.

**Lives in** `injuryTables.ts`, as `HEALING_BY_AGE: { from: 31, classes: ["back", "ribs", ...], longMajorOdds: 1.57 }`, a table only the spot path reads. `injuryRisk` is threaded through `gameInjuries`, `weekInjuries` and `healWeek` into `drawInjury` and `lastingMark`, which read it only on the spot path.

#### 12.3.4 The concussion mark and the repeat rule

**REAL.** Out 4+ weeks:

| Concussion | Share | Cases |
|---|---|---|
| First seen | 16.0% | 452 |
| A later one, with quick relapses set apart | 26.3% | 77 |
| A quick relapse | 55% | 12 (too few to model) |

By age band, the shares run 17.5 / 16.0 / 17.8 / 25.7 / 30.3%.

**Repeat rule (spot path only).** In `drawInjury`, a concussion's LONG and MAJOR week buckets get:
- × 0.61 when `priorOfKind` = 0;
- × 1.14 when `priorOfKind` ≥ 1.

The buckets are then renormalized, so each multiplier scales the odds of 4+ weeks: m = [t/(1−t)] ÷ [s/(1−s)].
- s is the table's own share: `INJURY_KINDS.concussion.weeks` is SHORT .761 / LONG .084 / MAJOR .155, so 23.9% of time-loss draws are out 4+ weeks (16.9% of all draws once the 29.3% day-to-day share is counted). The time-loss share is the one to use, since the REAL spells are time-loss spells.
- t is the REAL target: 16.0% for the first seen, 26.3% for a later one with quick relapses set apart. That gives m = 0.61 and 1.14 (computed).
- This puts the spot path's concussion lengths on the REAL ones. The pooled 4+ share falls from the table's 23.9% to about the REAL pooled 18.3% (REAL: (452 × 15.97% + 89 × 30.45%) / 541 spells, `injury-rates.json`), depending on the sim's mix of first and later concussions. The group path keeps the table as it is.

`priorOfKind` counts `PlayerMemory.injuries` of the same kind, plus P8 history (§12.3.7).

**Mark.** A new `CONCUSSION_MARK = { minBand: "DAY_TO_DAY", ratings: { durability: −1 } }` (CHOSEN size) in `injuryTables.ts`, read by `lastingMark` only on the spot path. `INJURY_KINDS.concussion` itself is not changed: `lastingMark` reads `INJURY_KINDS[kind].lasting` with no switch today (`injuries.ts` line 331), so a mark added there would change every `--injuries` run on the default path. The mark sits on top of today's `REPEAT_DURABILITY` {0, 1, 2, 3} and `MARK_AGE` scaling, so a repeat leaves more. Its size gets no REAL anchor (none exists), so the reader reports durability by number of concussions.

**Marks on the ability path** (AB3 review fix). A lasting mark that moves his body (a slower 40 or 3-cone) moves the ratings that follow the body. With `aging: "ability"` those followers are `ABILITY_FOLLOWS` (elusiveness and yac follow too, §12.2.1), the same ones the development week uses, so a mark and a year of age that move the same measure move the same ratings. With `aging: "position"` the marks keep `FOLLOWS`, so the default path is unchanged (`steps.ts` hands `healWeek` the followers; `injuries.ts` `lastingMark`).

#### 12.3.5 Tests (injuries)

1. **No position.** Two men differing only in `bio.position`, on the same chart key, have identical risk, kind mix and lengths, and identical `expectedAvailability` (with a spot passed and with none). One man moved from key WR to key CB takes CB's factor.
2. **Off-chart.** The factor is 1 and the kind mix is the league's.
3. **Spot table.** Every `Position` key has an entry.
4. **Age factor.** It hits the knots, is flat outside, is continuous, and equals today's when `injuryRisk: "group"`.
5. **Refit.** The season-run fitting test re-pins `perSnap` on the spot path, and holds the league rate within its band.
6. **Healing.** At 31+, the odds of 4+ weeks for back and ribs rise 1.57× (exact, from the buckets). At 30 there is no change. Concussion gets no age term. On the group path nothing changes.
7. **Repeat.** Over 50,000 time-loss concussion draws on the spot path, the first-concussion 4+ share is about 16.0% and the repeat share is about 26.3% (±1 pt). On the group path the table's 23.9% stands.
8. **Mark.** On the spot path a concussion leaves a durability mark of −1 × `markScale`, larger on a repeat. On the group path it leaves none, as today.
9. **Unchanged.** Every `players.injuries` / `availability` test passes unchanged on the group path, including `healWeek` (the mark, the repeat weights and the 31+ healing live in tables only the spot path reads).

#### 12.3.6 Wear from mileage (contact taken)

**Existing records.** Nothing counts contact today:
- `PlayerDevelopment.snaps` counts all snaps, and snaps alone would wear quarterbacks and linemen like running backs;
- P4 `GameParticipation.contests: { attr, won, lost }[]` is handed back after each game, but not kept.

**New counter, with no contracts edit.** `PlayerMemory.contact` goes in franchise `players/types.ts`. It is a running count of contact taken, saved through S1's `depthMemory: unknown` like the rest of `PlayerMemory`, and it starts at 0 for everyone. It is kept only with `aging: "ability"`, so a default-path save is unchanged; AB1's measure of contact per snap reads the participation rows in calibration, not this counter.
- `CONTACT_RATINGS` (CHOSEN) is runBlock, passBlock, sustain, anchor, power, passRush, powerMove, blockShed, runStuff, tackling, ballSecurity, catchInTraffic, elusiveness, yac.
- **Counting contests, not ratings.** P4's participation credits one contest once for every rating its roll names (`calibration/src/season/participation.ts`, `attrsOf` and `credit`), and `playerWeeks` merges contests by rating. So a carrier's break-tackle contest (elusiveness + power, `engine/src/tunables.ts` about lines 2966-2972) would count 2 while the tackler's counts 1 (tackling; strength is not listed). That tilts the count by role. AB1 therefore groups `CONTACT_RATINGS` into roll sets: ratings that appear together in one contact check's terms on the same side (for example {elusiveness, power, yac} for a carrier; {tackling} for a tackler). Each week, `playerSteps` adds, for each roll set, the largest `won + lost` among its ratings, and sums across sets. That is a lower bound on contests and never counts one contest twice. The roll-set table lives in franchise; a calibration test (calibration may read the engine, ADR-012) walks the engine's contact check profiles and fails if a contact check names two listed ratings from different sets on one side.
- It never reads `bio.position`. It reads what he did on the field.

**Effect.** `wear = perContact × max(0, contact − free)` years. It is added to the years past of SPEED, QUICKNESS, SPRING, STRENGTH and DURABILITY (§12.2.1: `a − start − s + wear`), so more contact makes him fade as if he were older.
- `free` = the median career contact at age 27 (MEASURED in AB1 first).
- `perContact` is a GUESS, set in tuning so that the top tenth of contact takers by age 30 run about 1 year ahead.

**Order of work.** AB1 measures contact per snap by spot before any effect lands, as information only. `perContact` is then set in tuning as planned (AB9-T5). Contact taken is what a man does at the spot his team plays him, which R1 allows; it is the approved "wear from mileage" piece, so it is not dropped for following spot.

**NEW-4 (not asked now).** A contact count on the growth record (contracts) is needed only to seed real veterans' past contact, or for `expectedWalk` to see it. Real veterans start at 0, like everyone. The cost is that the oldest real men are under-worn at league start; this is reported.

#### 12.3.7 Real veterans' injury history (P8)

Contracts, `packages/contracts/src/players.ts` (edit P8, approved):

```ts
/** ADR-087 P8: one past injury, public like an injury report. */
export interface InjuryRecord {
  kind: string;          // the importer's kind, e.g. "real:knee" (franchise maps it)
  weeks: number;         // game weeks missed
  since: CalendarStamp;  // when it started
  healed: CalendarStamp; // when he was back
}
export interface PlayerCondition {
  // ...stamina, morale, injury? (unchanged)
  /** ADR-087 P8: injuries before the league's first day, oldest first. Absent = none known. */
  injuryHistory?: InjuryRecord[];
}
```

The type pins go in `contracts/test/development.test.ts` (helpers from `typePins.ts`): `injuryHistory` is optional, and `InjuryRecord` has exactly these four keys.

**Importer.** `packages/attributes/src/importer/real/` (the one module allowed to touch real data, Iron Rule 7) builds the records.
- **The source today has no history.** `history.ts` `CareerHistory.injury` is one line, `{ week, part, status }`: the latest listing on the snapshot season's injury report (`buildHistory` keeps each man's last row, and the importer reads only that season's injuries file). It has no weeks missed, no start or healed dates and no past seasons, so `InjuryRecord[]` cannot be built from it. `standin-development` reads the league file alone, so it cannot build them either.
- **So AB7 adds an in-place command, `standin-injuries`** (`importer/real/injuriesMain.ts`; the command is `injuriesCommand.ts`), shaped like `standin-officials`. It fetches, or reads a kept, injuries snapshot in `data-cache/real/injuries/<date>/` (the schedule, and for each season from 2019 to the file's the injury reports, weekly rosters and snap counts, each file's sha256 in a manifest). It joins the snapshot to the file's stand-ins through the players' sealed table, which it reads and never writes, and refuses a table whose stand-in names do not agree with the file's for every man. It builds spells by the definitions `injury-rates` counts them with ("Time-loss injury (spell)", "Games missed, weeks out"). Those rules live in calibration, which the importer may not import, so they are copied into `importer/real/injuryRules.ts` and pinned on both sides by one made-up fixture (`attributes/test/fixtures/injury-spell-rules.json`; both sides' tests hold its sha256, and calibration's reads it by path, as its tests read `attributes/leagues/`). `import-real` does not refetch the league: it builds the same block when the cache holds an injuries snapshot of the file's season, and otherwise says to run `standin-injuries`.
- **It writes the file's `pastInjuries` block** (`standin-injuries/1`), before `officiating`: each stand-in's records keyed by stand-in id, with the snapshot's date, the cut (`through`), the manifest's sha256, the counts and the method. Not `provenance.history`: the season command writes the league's provenance into every `--out` file, so spells there would move switched-off and group-path stand-in runs once the file is regenerated.
- **What a record is.**
  - Football and illness spells; the non-football list is left out.
  - Only regular-season games before the file's `snapshotDate` are read. A game on that date is not: the copied injuries were fetched that day, before it ended.
  - Every chain with a link in the file's own season is left out ("drop", Orchestrator ruling D1). The sim replays that season from camp, so its real weeks 1-7 have not happened yet in the sim. A record of them would count twice: as a prior and in that season's retirement review, then again when the sim replays those weeks and can hurt the same men. The spell running at the cut is `condition.injury` when the copy rule took it.
  - Chains (ruling D4):
    - a spell running at a season's end continues into the next season's only when that one starts at his first game of the season;
    - a spell he left a roster in continues into his next spell of that season, with the same team or another, only when it starts within `CHAIN_LEFT_WEEKS` = 4 calendar weeks of his last missed week, 4 included (CHOSEN; the same-team case confirmed by the Orchestrator, AB7 review finding 11: a man let go while hurt and signed again by the same team while still out has the same injury, and the 4-week window bounds both cases alike);
    - no chain crosses a week he played or was healthy on the 53;
    - two or more spells on two teams that overlap in time are one link, one span from the earliest start to the latest end (the Orchestrator's ruling on AB7 review finding 10). Its weeks out are the latest end less the earliest start, in calendar weeks with byes counted. Its start, its first week for the season-end rule into it, its class and the first part of its kind come from the earlier-starting spell. Its end type, its team and its last missed week, which chain it to his next spell, come from the spell that ends last (on a tie, the longer). When two of its spells start the same week, its start index for the season-end rule is read from the one whose team sorts first (rare: it needs a doubled first week on two teams). Spells that only touch (one starts the week the other ends) do not overlap: the later one chains after leaving, or does not. Three or more merge one after another into one span, and each merge is counted.
  - Kind is `real:<body-part class>` (17 classes, "/" written "-"), never report text: the first link's class, or the first known later link's when that is `other` or `unknown`.
  - Weeks are calendar weeks out (byes count), summed over a chain (ruling D3).
  - `since` is the first missed week, and `healed` the week he was back ({season, PLAYOFFS, 1, 1} past week 18). So every record heals before the league's first day, and no stamp is moved.
- `standin-development`, which reads the file alone, writes P8 from the block (`condition.injuryHistory`, after `injury`, oldest first, absent for a man with none) at `standin-development/3`. A file with no block is written at `/2`, byte for byte as before. `stripStartingDevelopment` strips it. Only kind, weeks and dates cross over. No name or real id crosses; the file stays keyed by stand-in id.
- Durability set from history is not built at AB7 (ruling D6). There is no measured rule, and `attributes.values.durability` is read on every path; it is left for its own decision.

**Loader.** `standInLeague.ts` knows `/3`. `forSwitches` keeps `injuryHistory` only when injuries are on and `injuryRisk` is `"spot"`; otherwise it strips it, in the same PR (today it strips only `condition.injury`).

**Franchise.** Only with `injuryRisk: "spot"`, and only when `people.playerMemory` is absent, it seeds `PlayerMemory.injuries` from `injuryHistory` once, mapping `real:<part>` to its own kinds with a mapping table in `injuryTables.ts`. Unknown parts go to "other", which is never drawn and never a repeat; seeding runs in `runSeason` before any day step.
- Why only on the spot path: a seeded entry is a prior, so the first in-game injury of the same kind would take `REPEAT_DURABILITY`, and a recent healed stamp raises risk ×1.3 (`injuries.ts` `heal` lines 485-505, `recentlyBack` lines 182-189). On the group path that would change a stand-in `--injuries` run at default options and break inertness proof 2.
- The same mapping table is applied to the copied current injury (`real:<part>` in `condition.injury`) when it heals into memory on the spot path, so `priorOfKind` and `REPEAT_DURABILITY`, which compare kinds as strings, count a copied concussion and a seeded one as the same kind. On the group path the copied injury heals under its `real:` kind, as today.

**Tests:**
- the importer's output has no free text beyond the kind;
- a second import run changes nothing;
- seeding happens once, and a reload does not double it;
- with `injuryRisk: "group"` nothing is seeded and a stand-in `--injuries` run equals main's;
- a man with one past concussion draws a repeat-weighted next one (§12.3.4);
- a copied current concussion and a seeded past one count as the same kind once it heals (spot path).

#### 12.3.8 How the 20-season check judges injuries

| Row (CAREER_BANDS, or reader v6 new) | Judged against |
|---|---|
| `availability` (REPORT) | AB1 merges the REAL share of game weeks missed by age: 19.5 / 18.3 / 17.8 / 18.9 / 14.7% (REAL; flat with age). Today's sim runs 87.1 / 83.8 / 79.6 / 77.6 / 78.5% available, falling with age (MEASURED, grade; the definitions differ, so AB1 aligns them before judging). The spot and age factors should flatten the sim's fall. |
| Injuries per snap, by age and by spot (new, measure-only, v6) | The REAL ratios and rates above |
| Concussion 4+ week share, first and repeat (new) | 16.0% / 26.3% |
| Durability by number of concussions (new, report) | — |
| Contact per snap by spot (new, measure-only) | — |

### 12.4 C. Retiring on his own (`retirement: "choice"`)

#### 12.4.1 The news (E6)

Contracts, `packages/contracts/src/events.ts:812-816` (edit E6, approved):

```ts
/** ADR-087 E4/E6: `reason` "UNSIGNED" = nobody signed him in time (§6.1); "OWN_CHOICE" = he chose
 *  to retire (§12.4); absent = his own choice (saves before E6). `team` = the team he left, absent
 *  for a free agent. `timing` "SEASON_END" = when the regular season ends; camp opening is "LATE". */
| { type: "PLAYER_RETIRED"; payload: {
    player: PlayerId;
    timing: "IMMEDIATE" | "SLOW" | "LATE" | "SEASON_END";
    reason?: "UNSIGNED" | "OWN_CHOICE";
    team?: TeamId;
  } }
```

`reason` stays optional, so old saves and tests still read. Calibration's `careerCheck.ts` already counts any reason other than "UNSIGNED" as his own choice, split into `ownSigned` and `ownUnsigned`, so its counting stands. It will read `team` instead of working it out.

The type pin: `reason` is `"UNSIGNED" | "OWN_CHOICE" | undefined`.

#### 12.4.2 The three moments

These follow `franchise-calendar.md` §5's windows: the review is immediate, the opening of free agency is slower, and camp is last.

| Timing | When (franchise calendar) | Why there | Share of the year's chance |
|---|---|---|---|
| IMMEDIATE | OFF_EVAL w1 d7 | After `creditSeason` (w1 d1), before the cap is set (w2 d1) and before teams re-sign (w3 d1) | about 0.5 (CHOSEN) |
| SLOW | OFF_RESET_FA w1 d2 | The day after the new league year (w1 d1), before the first free-agent signing; a test asserts the order | about 0.25 (CHOSEN) |
| LATE | TRAINING_CAMP w1 d1 | Before `retirementMoment`'s unsigned check (`unsigned.ts`), so his own choice comes first | about 0.25 (CHOSEN) |

The shares split one yearly chance `p` so that the three together give `p`: at moment *k*, `1 − (1 − p)^{share_k}`.

#### 12.4.3 The chance model

The model is a logistic one: `logit p = a(age) + Σ terms`. Every input is his own record, never `bio.position`. The terms below are GUESSES for starting points; tuning sets them.

| Input | Term | Start value |
|---|---|---|
| Age | `a(age)`: a table by age band, started from the REAL retired-list rates (25 and under 0.20%, 26-28 0.50%, 29-30 1.28%, 31-32 2.32%, 33 and over 2.95%; REAL lower bound, NFL reserve/retired list, Y 2021-24). AB9 fitted it, with b₃, on the men with a deal for the coming season: 0.25 / 0.74 / 1.85 / 3.48 / 4.95% (§12.14, §12.18) | logit of those rates |
| A long injury this year | + b₁ if he had a LONG or MAJOR injury this league year (public, as on his injury report). A lasting mark is not read: marks are truth-layer (`INJURY_HEALED`; contracts `players.ts` about line 118 keeps an injury's lasting cost hidden), so reading one would be a second truth read under NEW-1. The mark still acts through durability and the rating-fall term | b₁ = 0.7 |
| Rating fall | + b₂ × max(0, last review's overall − this one), in points. The overall is `overallWithCarry` at the profile his team charted him at most last season, or his best profile if he was not charted. The same profile is used both years. It only judges him (R1). Last review's overall is stored in a new franchise-only `PlayerMemory.lastReview` (no contracts edit), written at each IMMEDIATE moment. It reads true ratings: **NEW-1** | b₂ = 0.15 a point |
| Years in the league | + b₃ × max(0, credited seasons − 6). REAL by years: 0.09 / 0.20 / 0.41 / 1.37 / 3.54% (0, 1-2, 3-5, 6-9, 10+). AB9 set b₃ = 0.025 with the age table (§12.18) | b₃ = 0.15 |
| Lost his job | + b₄ if he started (50%+ of his side's snaps) the season before and did not this season, from starts kept in `PlayerMemory.starts` (new franchise field, no contracts edit). His side comes from the chart key that lists him, else where most of his snaps came (§12.2.6), never `bio.position` | b₄ = 0.6 |
| Money ahead | − b₅ × ((cash still owed on his deal, less this league year's bonuses already earned) ÷ the cap) (§12.9, the AB8 money-thread follow-up). Signed men only; free agents take 0 | b₅ = 4 |
| Any age | floor: p ≥ 0.05% (a young man may leave out of nowhere) | 0.05% |

The draws come from `rng.fork(\`retire/${season}/${timing}\`)` and then a fork by player id. This is deterministic, and it is independent of list order.

**Lives in** new `packages/franchise/src/players/retirement.ts` (`retirementChance`, `ownRetirements`). `playerSteps` (`steps.ts`) calls it on the three days, before the unsigned step on the LATE day.

#### 12.4.4 The money path

The money code already has a "retired" option: `cap/money.ts` `releasePlayer(c, at, { reason: "RETIRED" })` at line 105. It books a `DeadMoneyCharge` with reason RETIRED, ends the contract with ContractEndReason RETIRED, and sends no `PLAYER_RELEASED`. Nothing calls it yet.

The work splits in two, because `release(book, dead, player, team, at)` (`draft/money.ts` line 71) reaches only the contract book and the dead money.
- **`retire(book, dead, player, team, at)`** goes in `draft/money.ts`, modeled on `release` (which uses `liveIndex`). It books only the money: it calls `releasePlayer(c, at, { reason: "RETIRED" })`, pushes the charges to `dead`, ends any later deal he holds with the same team, and returns the charges and events. It sends no `PLAYER_RELEASED`.
- **`retirement.ts` `ownRetirements`** does the rest: it takes him off the team's roster, depth chart, practice squad and reserve, and off `freeAgents`; it calls `forget`; and it sends `PLAYER_RETIRED { reason: "OWN_CHOICE", team, timing }`.
- **`forget`** (`players/unsigned.ts` line 173) is private today. It is exported and extended to drop `unsignedSince` (which `unsignedDay` drops on its own today) and the new memory fields (`contact`, `starts`, `lastReview`).

When the dead money lands, following `transactionYear` / `isAfterJune1`:
- IMMEDIATE (OFF_EVAL) books into the next league year, all of it before June 1;
- SLOW books in the new league year, before June 1;
- LATE (camp) falls after June 1, so the dead money splits over two years.

Not modeled: the clawback of a signing bonus (`ContractYear.springBonus.clawbackOnRetirement`) is the money thread's.

Money tests (`cap.money` / `draft` tests):
- each moment books the right years;
- a man with a later deal ends both;
- the team's cap room goes up by the cap hit less the dead money;
- no `PLAYER_RELEASED` is sent.

**Send the money thread this shape first** (§12.11, M1). Build AB8 only after its answer.

#### 12.4.5 Tuning targets and how the check judges it

| Row | Target | Today (grade, MEASURED) |
|---|---|---|
| `retired-signed` (REPORT) | By his own choice while signed, within a year of a final-week 53: 0.20 / 0.50 / 1.28 / 2.32 / 2.95% (REAL, lower bound; ≤25, 26-28, 29-30, 31-32, 33+). Tuned to these rates as they are (owner, 2026-11-07 Q6: quiet exits after being let go are already covered by §6.1's two-season unsigned rule, so no allowance above the list) | 0 (no own choice exists) |
| `back-on-53` (REPORT) | 88.1 / 85.3 / 80.4 / 74.1 / 72.4% (REAL; ≤26, 27-28, 29-30, 31-32, 33+) | 0.740 pooled vs 0.854 |
| `starters-gone` (REPORT) | 0.68 / 1.74 / 8.08 / 11.60 / 21.18% (REAL; ≤25, 26-28, 29-30, 31-32, 33+) | 0.186 pooled vs 0.037 |
| OverTheCap signed again (reported beside back-on-53) | 97 / 95 / 88 / 79 / 66% (REPORTED by the cap thread, recounted 2026-12-25; the first count read 94 / 89 / 86 / 71 / 58%) | — |
| New, measure-only (v6) | Retirements by moment, and by years in the league | — |

**Caution.** The sim already over-exits: starters gone is 0.186 against 0.037, and back on a 53 is 0.740 against 0.854 (MEASURED, grade). Those exits come from the market and cut-downs, not from retirement.
- Own-choice retirement adds exits, so it is tuned on `retired-signed` alone, never to close the exit gaps.
- **A change from the plan the owner saw.** The plan named two tuning targets: the retired list by age, and "all exits by age together matching the real league". The second moves to the cap and market thread (§12.11, M4), because the sim already has too many exits and retirement can only add more. It was put to the owner as Q6, and he agreed (§12.12).
- With retirement on alone, `back-on-53` and `starters-gone` should move a little the wrong way. That is expected, and the report says so.

#### 12.4.6 Tests (franchise `players.retirement.test.ts`)

1. **No position.** The same man under two `bio.position` values, on the same chart key, gets the same chance, the same starts count and the same last-review overall.
2. **Floor and order.** The chance is at or above the floor at 22. It rises with age, injury, rating fall, years and a lost job, and falls with money ahead.
3. **Same seed.** The same seed gives the same retirements. Shuffling the roster order changes nothing.
4. **Moments.** Each one fires on its day, never with `retirement: "unsigned"`. On the LATE day the unsigned step still runs after it.
5. **Signed vs free agent.** A signed man goes through `retire()` (money tests above) and `ownRetirements` removes him from his team. A free agent leaves `freeAgents` and sends `team` absent. `forget` drops all his memory, `unsignedSince` included.
6. **Old rule unchanged.** All `unsigned.test.ts` tests pass unchanged.
7. **Tuning helper.** Over a fixed toy roster, the yearly chance by band hits the `a(age)` table when every other term is 0.

### 12.5 D. Rookie ages for made-up classes (`aging: "ability"`)

**REAL** (rookies on week-8 53s, 2018-24): 20 and under 0.2%, 21 12.8%, 22 31.5%, 23 35.4%, 24 16.6%, 25 2.9%, 26 and over 0.6%. The whole-year mean is 22.67. With fractional ages, drafted rookies average 23.01 and undrafted 23.63, about 0.6 older.

The pooled target averages two levels (REAL, `NFL_CAREERS.weekEight.rookieAge.perSeason`; noted in the AB4 review of the refit). By season the whole-year mean is 22.41-22.56 in 2018-21 (22.48 pooled, 1,066 rookies) and 22.90-22.95 in 2022-24 (22.92 pooled, 825). The 22.67 that the fit lands on is neither: the recent NFL sits about 0.25 years over it. No change to the fit is asked. AB9 reads the rookie-age row's ±0.3 band knowing this: the recent level sits 0.25 over the target, near the band's top.

**Today.**
- The draft class draws `age: 21 + rng.int(0, 2)` (`draftClass.ts`, the last draw per prospect).
- The made-up league draws its own way (`generate.ts:168`).
- Undrafted men without credited seasons get `seasonsIn` = age − 22 (`cutdown.ts`).
- Ours: rookies' mean 22.995; share of the league 22 or under 5.5% vs 7.1% (MEASURED, grade, row share-22).

**New draw.** It applies with `aging: "ability"` and growth on only. Sim ages go up one at camp (`turnYear`), so draft day is a year under week 8. The class's draft-day shares and ρ (`ROOKIE_AGE`) are a latent the fit sets, not REAL numbers (the orchestrator's rulings below): 20 4.6%, 21 14.3%, 22 26.5%, 23 28.1%, 24 13.9%, 25 12.6% (mean 22.702), with ρ 0.78. Both are CHOSEN (fitted by AB4b's refit on the week-8 53s of the steady-state class, 2028; §12.9's AB4b note). AB4b first fitted the first made-up class (2027): 20 4.9%, 21 16.1%, 22 30.0%, 23 29.2%, 24 12.1%, 25 7.7% (mean 22.506), with ρ 0.70. AB4 drew REAL's week-8 shares a year younger for the whole class instead (20 13.0%, 21 31.5%, 22 35.4%, 23 16.6%, 24 2.9%, 25 0.6%, the ≤20 sliver folded into 20), with ρ 0.57.

How it is drawn:
- The old `rng.int(0, 2)` draw is still made and thrown away, so every later value in the stream is unchanged.
- The new age comes from the prospect's `development` fork, under a new `"age"` label.
- The undrafted are made older by linking age to talent, so the less talented (who go undrafted) run older. A Gaussian copula takes `z_age = −ρ·z_talent + √(1−ρ²)·e`, mapped through the shares above. ρ started at 0.3 (GUESS). AB4 fitted 0.57 so that, after the draft, the undrafted signees averaged 0.62 older than the drafted. AB4b fitted 0.70 together with the shares, so that the first class's rookies on the week-8 53s land on REAL's shares and its 0.62 gap, where REAL counts them; its refit took 0.78 on the 2028 class. The tests check the chosen ρ; they do not tune it.
- The made-up league's starting rosters draw their rookies-to-be through the same copula on a table of their own (`ROOKIE_AGE_ON_53`, the orchestrator's second ruling below): REAL's week-8 shares, copied (20 and under 0.2%, 21 12.8%, 22 31.5%, 23 35.4%, 24 16.6%, 25 2.9%, 26 and over 0.6%; they sum to 1 as rounded), at the league's first day, which is their age through week 8, with its own ρ 0.46 (CHOSEN, fitted to the 0.62 gap at week 8 of the league's first season). Their older men keep today's spread with the specialist term dropped (§12.2.6). That makes made-up specialists younger at league start, which the share-31-group row will show for K/P/LS.

**What it moves (computed, GUESS-level estimates):**
- the rookie-age row: mean toward 22.67, share 22 or under up about 1.8 points;
- age-league about −0.05 years;
- D7 slightly up, since younger rookies learn faster under `learningRate`;
- the undrafted row: older, as is real.

**What AB4 measured against those estimates (AB4 review, 2026-11-08).** The source is the smoke: career-check d5b-t1, arm `both`, 3 seasons, `--aging ability`, on AB4 and on aging-r3 (e7f2164). The rows are read from the week-8 53s counted like the NFL, with r3 in parentheses. The §12.9 AB4 note has the rest. The first two estimates are contradicted:
- The rookie-age row. Rookies on week-8 53s average 22.14 in 2027 and 22.10 in 2028 (22.95, 23.01), against REAL 22.67. That is further from REAL than r3, on the young side, where the GUESS said "toward 22.67". The league's share 22 or under is 15.2% and 17.3% (8.7%, 5.8%) against REAL 8.85%: up 6.5 and 11.5 points, not about 1.8 (MEASURED).
- Age-league is 26.01 and 25.70 (26.16, 26.04) against REAL 26.18. That is −0.15 and then −0.34 against r3, falling with each class, not about −0.05. Over a 20-season walk the fall would build (MEASURED).
- D7, the starter rate by round band 1 / 2 / 3 / 4-7, over the walk's three drafts (96 to 331 player-seasons a band, one seed). It reads 0.708 / 0.552 / 0.495 / 0.290 (0.688 / 0.490 / 0.475 / 0.302) against REAL 0.635 / 0.512 / 0.410 / 0.239. That is up in rounds 1-3 and slightly down in 4-7, within one seed's noise (MEASURED).
- The undrafted row: measured only after the draft. In calibration's `rookieAges.test.ts`, the undrafted signees on the offseason 90s, a year past draft day, run 0.631 older than the drafted (MEASURED), against REAL 0.62 (fractional ages on week-8 53s). So this is not yet on REAL's own basis. The career-check record carries no drafted/undrafted split of rookie ages, so the week-8 row cannot show the gap. The undrafted share did not move: 27.4% and 26.7% (27.4%, 26.8%), against REAL 27.4% (MEASURED).

Why the first two go the wrong way: the REAL shares above are those of rookies still on a 53 at week 8, and most of those men were drafted (1,442 of 1,891). AB4 draws the shares for the whole class of 900. The link then makes the drafted men about 0.6 years younger than the class mean: 21.05 on draft day at ρ 0.57, against the class's 21.66 (MEASURED, AB4 tuning run).

**Decided by the orchestrator, 2026-11-08: (b), re-target now.** The AB4 review left two ways open before AB4 merged: (a) take the builder's deferral, so that AB4 merges as built and AB9 carries the re-targeting as AB9-R1; or (b) re-target now, as an AB4 follow-up. The orchestrator chose (b). The reason recorded: REAL's shares and the 0.62 gap are counted on week-8 53s, so the sim must be fitted on the same basis; the class's draft-day shares are a latent the fit sets, not REAL numbers. AB9-R1's list is folded into AB4, and AB9 no longer carries it. Amendment AM-AB4-1 below is superseded.

**Decided by the orchestrator, 2026-11-08, on AB4b's two flags: fitted on the steady-state class (2028), and the made-up league's own table.**
- R1, the steady-state class. The class's table is fitted on the walk's 2028 class, not on its first, 2027. The reason recorded: the 2027 draft is the first made-up draft and has no compensatory picks; from 2028 on every draft has them, as every real draft behind REAL's numbers does, so every later class looks like 2028's, and the 20-season grade's windows read those classes. AB4b's run b2 showed it: 2027's rookies on the 53 were 65% drafted, 2028's 73%, REAL's 76% (1,442 of 1,891). The 2027 class is recorded as the first draft's known exception (MEASURED, §12.9's AB4b note); the table is not split by year.
- R2, the made-up league's own table. The generator's rookies-to-be all start on a 53, with no cut-down, so they carry the ages of rookies already on a 53, not a whole class's draft-day latent. They draw from `ROOKIE_AGE_ON_53`: REAL's week-8 shares (copied), with a ρ of its own fitted so that at week 8 of the league's first season the undrafted rookies run 0.62 older. The class maker keeps `ROOKIE_AGE`; `drawRookieAge` keeps its streams and takes the table as a parameter.

**AB4b: AB9-R1's list, done in AB4 (2026-11-08).** The numbers are in §12.9's AB4b note.
- The draft-day shares and ρ are fitted together, so that the rookies of the walk's first made-up class on the week-8 53s, counted like the NFL, land on REAL's whole-year shares (the ≤20 sliver folded into 21) and on its 0.62 gap. The fit read the career check's own walk (the stand-in league, growth and injuries on, the real engine) to week 8 of its second season, on 24 seeds a run. It replayed each prospect's own talent and age draws, and modelled keeping against talent, status and age, since keeping reads age a little (a younger man is kept a little more often: his growth ahead counts in the cut-down's judging). The result was confirmed by runs at the rounded values, on seeds the fit never saw. (The refit, under R1 above: the same fit on the 2028 class, read at week 8 of the walk's third season, on 48 seeds.)
- ρ is re-fitted with the shares: 0.70, then 0.78 on the 2028 class.
- The made-up league's rookies-to-be are re-measured. Under the class's draw, since every one of them starts on a 53, they ran older than REAL's week-8 rookies (MEASURED: 23.58 at week 8 of the league's first season, against 22.67); under their own table (R2 above) they read 22.71 on the same 8 leagues, the undrafted 0.66 older (MEASURED). The draft-free check pins what the fitted table gives (COMPUTED), not a REAL target.
- The week-8 reader carries a drafted/undrafted split of rookie ages (`RosterPicture.rookieAgeByDraft`, rows version 7, check version 7; the guard refuses version-6 records), and the grader reads the 0.62 on REAL's own basis (the rookie-age row). The refit adds the drafted share of the rookies there, against REAL's 76.3%, from the same counts (no version bump).

**Tests** (attributes `draftClass.test.ts` and `generate.test.ts`; calibration `rookieAges.test.ts` and `leagueRookieAges.test.ts`):
- over 20 classes of 900 (`DRAFT_CLASS_SIZE`), the shares sit within ±1 pt of the fitted ones;
- every non-age field is deep-equal to main;
- under `aging: "position"` the whole class is deep-equal to main;
- on the week-8 53s counted like the NFL, the first made-up class's rookies sit on the fitted table's MEASURED 2027 values (AB4b moved this test from the after-draft gap to REAL's own basis; the refit reads the 2027 class against its own MEASURED values, the first draft's known exception, since the walk to the 2028 class it is fitted on takes about 5 minutes a seed). It holds the 2027 reading, not the fit: AB4b's first table passes it too. The fitted values are held by `draftClass.test.ts`'s literal pin of `ROOKIE_AGE`; behaviorally only the draft-free check tells the refit's ρ from AB4b's, and it does not see a share moved at the same ρ (the AB4 review of the refit, 2026-11-08). This test lives in calibration, the only package that may both make a class (`generateDraftClass`, a permitted surface under ADR-086 R1) and run the draft and the season after it (`runSeason`); franchise imports only contracts, and attributes cannot run the draft. A draft-free check sits beside it in attributes: prospects below the round-7 talent cut run older by what the fitted table gives (COMPUTED, 1.73 years at the refit's table);
- the made-up league's own table (`ROOKIE_AGE_ON_53`): pinned, its shares within ±1 pt among the rookies-to-be, each drawn exactly on his `"age"` fork, and the undrafted older at the league's start (`generate.test.ts`); at week 8 of the league's first season, on four leagues, its rookies at REAL's mean and the undrafted about 0.62 older (calibration `leagueRookieAges.test.ts`).

**Amendment AM-AB4-1: the draft-free check's target.** Proposed by AB4 and put in this form by its review, 2026-11-08. **Superseded by the orchestrator's ruling (2026-11-08):** the draft-free attributes check now pins what the fitted shares and ρ give (COMPUTED), not a REAL target. The record of the proposal follows.
- The conflict. The plan asks for two things: prospects below the round-7 talent cut about 0.6 older, and the undrafted signees 0.62 older after the draft. One ρ cannot give both. Below the cut are the undrafted who sign, but also those who go home, and those are the least talented and the oldest.
  - At the fitted ρ 0.57, the below-cut gap is 0.939 (MEASURED, 20 classes, seeds `rookie-age-1` to `-20`) and 0.933 (MEASURED, by numerical integration of the copula against the shares).
  - At ρ 0.36, the below-cut gap is 0.592, but the after-draft gap is only 0.393 with each man's `e` integrated out (0.382 as drawn). These are MEASURED: the same integration, and the AB4 tuning run's prospects.
- Proposed: the after-draft gap (REAL 0.62) is the fit's target, as §12.5's "How it is drawn" says. The draft-free check holds the below-cut gap at 0.85-1.02 at ρ 0.57 (CHOSEN; `draftClass.test.ts`), not about 0.6.
- The review's alternative, not built: compare a signee-like middle band (talent ranks 225 to 700 of 900) with the top 224. This also misses 0.62: 0.707 at ρ 0.57 (MEASURED, by numerical integration). The draft does not take the top 224 by talent draw: the drafted average talent z 1.11 and the undrafted signees −0.03 (MEASURED, AB4 tuning run). So no talent-rank band in attributes stands in exactly for the draft.

### 12.6 E. The 99s, D7 over-starting and the win spread

| Problem | Today (grade, MEASURED) | What in this redesign should move it | What else exists | What to measure (AB1, v6) |
|---|---|---|---|---|
| Ratings of 99 | 51.75-97 a league (2036-45 mean 87.5) against the gate 44.5 | The lower learning floor (0.08) and fewer late workouts, which stop strength climbing into the late 20s (strength 99s 35.4 → 7.2 a league in the toy). Toy (MEASURED, toy, v2; `ninety9.ts` via `options.ts`): today 79.8; C 65.3; C+O1 43.2; D 38.6 (D already has O1's early end to workouts); D+O2 (smarts snaps halved, 0.45 to 0.225) 33.0. Like for like, D cuts the toy's 99s from about 80 to 39. The toy's today is about 0.91× the sim's 87.5, so D would be about 42 in the sim (GUESS), just under the 44.5 gate, and D+O2 about 36 (GUESS). | O2: a tuning arm (AB9-T4), likely needed for room. O3 / O4 (toy 12.2 / 17.7) act like a ceiling on ratings. They clash with Q1/F1's "no ceilings", so they are not proposed; the owner would have to ask. | 99s by rating, by ability group and by age; and the share of 99s that are smarts (under D, smarts are the largest source: 14.0 of 38.6 in the toy) |
| D7 over-starting | .716 / .639 / .553 / .361 against .635 / .512 / .410 / .239 (REAL) | The lower floor and fewer workouts slow mid-round men's growth. Younger rookies (§12.5) push slightly the other way. Exits that open jobs come from the market. | Class talent (5253037) is already the lever. Re-check D7 whenever peaks move. | D7 by round, with starts by age |
| Win spread / win r | 2.651 < 2.75; r 0.029 vs 0.40 (REAL) | Each man's own clock gives teams more lasting differences, so a team of late faders stays good longer. Small, and it may not be enough. | The money and market threads (keeping a good team together) | The spread of team overall, and its year-to-year r, beside win spread |

**Risks to watch:**
- **Drift.** D lowers the typical starter's overall at 30 by 1-4 points against today (MEASURED, toy, `out/tables.md`; QB −0.9, RB −4.0, OL −4.1, IDL −3.4). The lever is class talent, with a D7 re-check.
- **Careers.** Reach 5 falls 2-11 points in the toy, like for like (§12.2.8). It is already a failing GATE. AB9 reports it beside M4.
- **Pooled sd.** The lower floor shrinks the passing pooled sd (7.52 today, MEASURED). The check is the passing rows.
- **The backup's share.** The backup ≥60% limit (`players.development.test.ts` lines 372 and 604) is re-checked.
- **One knob family per PR.** The tuning limits recorded with the owner's D5b answers (ADR-087 §11) say one knob family per PR. Variant D moves the curves, the learning floor, the workouts, smarts and passing from snaps, and slow smarts together, because the fit chose them together and the SMARTS row only works with slow smarts (§12.2.1). AB3 lands them as one fitted set. That is an exception to the limit, so it is put to the owner in Q2 rather than flagged only here. Each part keeps its own constant, so tuning can split them later.

### 12.7 F. Long snapping

**The problem.** There is no snapping rating. The LS profile in `contracts/src/measures.ts` `POSITION_PROFILES` has core passBlock and sustain ("There is no snapping rating"). So a snapper ages like a blocker.
- REAL: LS 31+ is 41.1%, the oldest group.
- Today: 17.3% (MEASURED, grade).
- Toy D: 27.0% (MEASURED, toy); projected 27.9% in the sim (GUESS, §12.2.8). Better than today, still well short.

**What a fix needs: NEW-3** (registry, contracts, not approved).
- Add a `longSnapping` rating through `registry.ts` `A(id, name, groups, category)`, an `{ op: "add" }` migration, special teams, KICKING ability group.
- Put it in the LS profile.
- The engine does not read it (no snap-quality play exists), so it would only shape who is charted and how snappers age.

The toy says such a rating moves snappers the wrong way at first (31+ falls from 27.0% to 20.9% with snapping weighted 1/3, and to 19.1% at 1/2; MEASURED, toy): a new skill rating learned young makes young snappers look good.

**Owner, 2026-11-07 (Q5): wait until bad snaps are part of the game.** Report LS as a known miss.

**Inside linebackers (NEW-2, same footing).** Real inside linebackers are as young as running backs. Theirs rate 3 of 8 core ratings in smarts, which hold up.
- Swapping gapDiscipline → acceleration in the INSIDE_LB profile takes the toy's LB 31+ from 9.9% to 5.4% under D (MEASURED, toy). Read as a change, that is about 11.2% → 6.7% in the sim (GUESS; REAL 4.7%): closer, but still about 2 points over. Swapping instincts → agility as well gives a toy 2.5%, about 3.8% projected.
- The profile is a contracts table, and it changes output with growth off (charts, drafts, overalls), so it cannot land inert.

**Owner, 2026-11-07 (Q4): change it now.** NEW-2 lands as its own step, AB-L, after AB0 and before the AB9 panels, once the owner types its name. The owner typed it on 2026-11-14 (*"Yes on NEW-1 and NEW-2"*), and AB-L was built the same day as its own PR (§12.9, the AB-L note). It is not inert: it changes how inside linebackers are scored by the overall, charted, drafted and kept with growth off too. `PROFILES` in `attributes/src/fictional/profiles.ts` is `POSITION_PROFILES`, so made-up linebackers would be generated from it as well. As built (option A, the owner's choice: *"Keep creating them as today"*, on a decision card, 2026-11-14 02:44Z), every caller of `rateAttributes` (the made-up league, draft classes and the real importer) keeps drawing gap discipline at the core tier for MLB and ILB, so no man's ratings move. The overall moves, and with it chart order and what follows it: a made-up league's slot ids and, with growth on, the growth record, career snaps, patience and, under aging "ability", fade shift and rookie age drawn on the id's fork (§12.9, the AB-L note). Before its PR, what moves was measured: the nine reference runs, the golden and pocket game digests, ADR-089's corpora, the career check, player-checks, and the inside linebackers on the stand-in league's charts as a run rebuilds them. The 12 attributes pins that moved are re-pinned in the same PR, and no golden, season-path or pocket pin moved. The stand-in league file itself does not change: its charts are ESPN order, it holds no overall, and its ratings were drawn at import through `rateAttributes`, which option A leaves as it was. The threads whose records move (the AB-L note lists them) are to be told before it merges, and its PR text lists every re-pinned value.

### 12.8 G. W1: the `docs/design/contracts.md` wording

Add to the ADR-087 list (about lines 222-230, after P6 and C1):

> - P7 `ABILITY_GROUPS` / `AbilityGroup` (the 12 ability groups, names only) and `PlayerDevelopment.fadeShift?: Partial<Record<AbilityGroup, number>>` (in `players.ts`): for each ability, how many years earlier (minus) or later (plus) than usual it starts to fade, fixed for life; missing, or a group missing, reads 0. Drawn by the generator, written by the importer for real veterans, read by franchise's development step; the curves stay in franchise.
> - P8 `InjuryRecord { kind, weeks, since, healed }` and `PlayerCondition.injuryHistory?: InjuryRecord[]` (in `players.ts`): injuries before the league's first day, oldest first, public like an injury report; absent = none known. Written by the importer only; franchise seeds its own injury memory from it once.

Update the two shapes in the §3 code block, so it does not go stale:
- line 120, the `TrueAttributes.development` shape comment: `{ growth, snaps, carry, body: { forty, cone, vertical, bench }, fadeShift? }`;
- lines 171-174, `PlayerCondition`: add `injuryHistory?: InjuryRecord[];  // ADR-087 P8: injuries before the league's first day, oldest first`.

Replace the events line (about line 439, the E4 text) with:

> - E4/E6 `PLAYER_RETIRED { player, timing, reason?, team? }`: `reason` "UNSIGNED" = nobody signed him in time (ADR-087 §6.1), "OWN_CHOICE" = he chose to (§12.4), absent = his own choice (saves before E6); `team` = the team he left, absent for a free agent; `timing` IMMEDIATE (the review), SLOW (free agency opens), LATE (camp opens) or SEASON_END.

### 12.9 H. Build plan

Every PR follows these rules:
- small, one step at a time;
- off by default, or acting with growth on only;
- tests in the same PR (Iron Rule 8);
- an inertness proof in the PR text.

**Inertness proof** (every step from AB1 on; AB-L is not inert and re-pins instead):
1. **Growth off.** With growth off, these are byte-identical to main:
   - `season --seed homie-1 --out` → `season.json`;
   - `--stop-after 9 --save` / `--load`;
   - the stand-in league as a switched-off run reads it: the loader pin `PLAYERS_BEFORE_RECORDS_SHA256` (`calibration/test/standInDevelopment.test.ts` lines 34 and 44-45), plus season runs from that file with the switches off. The file's own bytes do change at AB2 and at AB7's custody run (the importer writes `fadeShift`, then `pastInjuries` and `injuryHistory`, whatever the switches), so the file itself is reviewed as a data diff;
   - the golden 50 / 100 game digests.

   The diff is empty.
2. **Growth on, defaults** (AB1 to AB10; AB11 is the step that changes them). With growth on and the new options at their defaults, the event stream is identical to main's for the same seed (`season --development --injuries`, events compared), and the career-check rows are equal.
3. **Contracts.** The contracts tests and type pins pass. `pnpm -r build` and `pnpm -r test` are green.

**Rebased onto 2241964 (2026-11-08).** AB0 to AB5 were rebuilt on 2241964: PR #73's head (d8ad413) with main merged at 24a79aa, which brings PR #86 (the stand-in league's 2026 rookies on their real deal lengths: 301 estimated deals, their years only) and PR #78 (the league file's officiating block, the 17 copied crews). Each step's commits were picked again in order; AB2's two also carry the pins of the regenerated league file (below). This note is written at AB0 but describes the whole rebuilt stack through AB5: read at a lower step, its parts on later steps (AB2's pins and AB2's note below, the note on the rebase onto d8ad413 that comes with AB3's review fixes, AB4's bullet, AB5's rows and runs) describe commits above that step. The note on the rebase onto d8ad413 (after AB3's review fixes, below) stands as written; its hashes are the old base's. MEASURED, 2026-11-08:
- **Conflicts.** Two in code, each resolved by keeping both sides' imports and nothing else: calibration `season/standInLeague.ts` at AB2 (AB2's `ABILITY_GROUPS` beside main's crew types) and `season/main.ts` at AB3's review fixes (AB3's `agingOf` beside main's `standInOfficialsLine`). In `standinDevelopment.test.ts` both sides' constants were kept.
- **The league file was not merged.** At AB2 main's file was taken (sha256 `c58c68ba…`) and `standin-development` wrote it at `/2` (`e9852a70…`); a second run changes nothing. Against main's file the data diff is the fade shifts alone: 2,528 of 2,528 men gain `development.fadeShift`, and the version, `basis.fadeShift` and `constants.fadeShift` change. Each man's shifts are the old `/2` file's, since they are drawn by id. The officiating block is main's to the byte. Two pins move with the file, each in the AB2 commit that needs it, so that every AB2 commit passes its tests: `standinOfficialsFile.test.ts`'s `FILE_BEFORE_OFFICIALS_SHA256` is the new file without its block (`e5cd6230…`, against main's `d9102480…`), in AB2's first commit, which writes the file; and `FILE_AT_V1_SHA256` is main's file (it was `bb55709a…`), in AB2's review fixes, which add that test. `FILE_BEFORE_RECORDS_SHA256` holds as main set it. The picks keep their messages, so the `/1` hash in AB2's note below and in both AB2 commit messages (`bb55709a…`), and the `/2` hash in its first (`1153f45f…`), are the old base's.
- **The nine reference runs did not move.** On 2241964 the nine runs of proofs 1 and 2 give the old base's bytes: A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; D `a6798279…`; C `036372a3…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`. The rebuilt AB5 gives the same nine.
  - The stand-in runs D and E did not move with #86. The season command's stand-in league plays without the file's deals (its people carry no contracts), so the deal lengths reach only the cap-check walk.
  - Nor did #78 move them. They now play the file's crews (D carried one winter into 2027, E as they stand in 2026; the run's log says which), and no game reads a crew until ADR-093 step 2.
- **What changed meaning: the career check's rows.** The walk plays the file's deals, so #86 moved the default rows. The 2-season check of d5b-t1 (arm `both`) gives v6 rows `20dc5eee…` at AB1 on the new base, against the old base's `7ee56f89…` (v5: `84241dcb…`, against `dcf754c5…`).
  - For example, the re-signings at the end of the 2026 league year fall from 461 to 199, since the 2026 rookies no longer come off one-year deals; the expiring deals the reader follows fall from 308 to 276.
  - At 2027 week 8 the mean overall is 66.62 (old base 66.67), the pooled sd 7.90 (7.88), the mean age 26.20 (26.26) and the win spread 2.96 (2.69).
  - The reader is still inert on the new base: AB1's rows with its own paths taken off are 2241964's v5 rows to the byte, and AB5's rows with the split taken off and the version set back are AB1's.
  - So the v6 baseline (4 tune seeds × 20 seasons, build `6b118e35f8d06440`, on the old file) no longer stands for the new base, as the earlier note said it did for d8ad413. AB9's grade needs a baseline played on the new base: on main's file (`c58c68ba…`) at AB1, or on its `/2` regeneration (`e9852a70…`) from AB2 on. At the default aging the two give the same rows (the line above: AB5's rows, played on `/2`, are AB1's, played on main's file, once the split and the version are set aside).
- **At AB4: the fitted table's classes did not move.** The refit's 24 confirm seeds (`ab4r-conf-1` to `-24`, 3-season walks under `aging: "ability"`, the code's table) were played again on 2241964's file as AB2 regenerates it (`/2`, `e9852a70…`; `aging: "ability"` refuses main's own file, which has no fade shifts) and read beside the confirm: paired by seed for the mean, the drafted and undrafted means, the gap and the drafted share, unpaired for the whole-year bins. Every row is within 2 SEs of the confirm's, so there was no refit.
  - 2028: rookie-age 22.672 (confirm 22.670), the gap 0.651 (0.682) and the drafted share 72.4% (72.8%). The drafted share stays inside the grader's ± 5 points of REAL's 76.3% (71.3-81.3%), as the confirm's did.
  - 2027: 22.682 (22.679), 0.742 (0.725) and 65.7% (66.4%). The drafted share is outside the ± 5 points, as the confirm's was: the first draft's known exception.
  - `rookieAges.test.ts`'s two seeds read 22.71 and a gap of 0.78 (old base: 22.68 and 0.88). That is inside its bands, which stand, since their centers are the confirm's 2027 values. On the new base the mean's band is nearer ± 2.5 two-seed SEs than ± 3: the 24 seeds' seed-to-seed sd of the mean read 0.067 there, against 0.058 on the confirm, which is within noise of it, so the band was kept; the test's comment says so.
  - `leagueRookieAges.test.ts` plays made-up leagues, which neither PR reaches. It reads what it read on the old base: 2,078 rookies, 22.68 and 0.60.

| Step | What | Where | Off / inert by | Rows it should move (when switched on) |
|---|---|---|---|---|
| AB0 | P7, E6, P8 types, and W1 wording; type pins | contracts, docs | Optional fields only; nothing reads them | none |
| AB-L | NEW-2 (§12.7): the INSIDE_LB profile swaps gapDiscipline for acceleration, and the generator keeps drawing gapDiscipline at the core tier for MLB and ILB (option A, the owner's choice on a decision card, 2026-11-14 02:44Z). The owner's "yes on NEW-2" was typed 2026-11-14; built 2026-11-14 as its own PR (the AB-L note) | contracts `measures.ts` `POSITION_PROFILES` (`3dc78ff`, the step's one contracts edit, `src` or test); attributes `fictional/profiles.ts` (`DRAWN_AT_CORE`, `isDrawnAtCore`) and `generate.ts` `rateAttributes`; attributes tests (the overall's own tests among them); calibration `reports/player-checks*` brought up to date first, then regenerated | **Not inert**: with growth off too, inside linebackers' overall changes, and with it every chart that sorts by it (the generator's depth order, the weekly depth step, cut-down day, draft boards) and what scores men by it: the emergency fills and retirement reviews, the money path (the league year's market, values and cap casualties through its `rate`, and the GMs' look-ahead, `cap/ahead.ts` `expectedOverallPath`), the staff meeting's team strength and projection (`meeting/strength.ts`, `meeting/projection.ts`) and the mood steps (`mood/steps.ts`). Made-up ratings do not change, and nor does the stand-in league file (its charts are ESPN order, and it holds no overall). Re-pinned: 12 attributes constants in 7 tests; no golden, season-path or pocket pin moved; its PR text lists every re-pinned value | LB share 31 and over (toy D 9.9% → 5.4%, about 11.2% → 6.7% in the sim, GUESS); with growth off, inside linebackers' overalls and charts (MEASURED: in run A one team's MLB pair swaps; run D does not move) |
| AB1 | Reader v6 (`CAREER_ROWS_VERSION` 6, `CAREER_CHECK_VERSION` 6), measure-only rows: ability means by age; 99s by rating / group / age; injuries per snap by age and spot; concussion lengths; contact per snap by spot (counted by roll sets, §12.3.6, from the participation rows; information only); team-overall spread and r; availability's REAL reference merged and aligned. Re-run the baseline on the 4 tune seeds | calibration | Reads only; the season output is unchanged | none (baseline) |
| AB2 | Draw `fadeShift` (generator, under `aging`); importer `/2` with the `"aging"` fork, `injuryHistory` kept out until AB7; loader knows `/2`; the loader's refusal test moves to an unknown version | attributes, calibration loader | `aging: "position"` leaves it absent; `forSwitches` drops it with development off (loader pin unchanged); the file is reviewed as a data diff | none |
| AB3 | Variant D as one fitted set (Q2): the ability curves, learning floor, workouts, smarts and passing snaps, slow smarts at c = 0.2, elusiveness/yac move; variant B's set kept as the T2 arm; `techniqueKnee` off; `playerWeeks` side from the chart key on the ability path; `expectedOverallChange/Path` `aging` option | franchise `players/aging.ts` (new), `curves.ts` (new), `development.ts`, `steps.ts` (`PlayerStepsConfig.aging` and the resume), `body.ts` and `injuries.ts` (the followers a change of body moves), `types.ts`, `index.ts`; `developmentTables.ts` unchanged as built (the ability set lives in `aging.ts`); calibration: the `--aging` / `--ability-rules` flags, `PlayerSwitches.aging` through `realSeason.ts` and `capCheck.ts` to `buildStandInLeague`, the generated league, the reserve pool and the walk's draft classes (the callers of attributes' `generateLeagueRosters` and `generateDraftClass`), and the career-check cache key (AB2 note) | `aging: "position"` default | peak-usage, at99, share-31-group, careers/reach 5, decline order, passing rows, D7 (re-check) |
| AB4 | Rookie ages and the specialist rule dropped; AB4b (the orchestrator's ruling on §12.5, 2026-11-08): the draft-day shares and ρ fitted together to REAL's week-8 53s, and the week-8 reader's drafted/undrafted split (rows and check version 7); AB4b's refit (the orchestrator's rulings on AB4b's flags, 2026-11-08): the class's table fitted on the steady-state class (2028), the made-up league's own table (`ROOKIE_AGE_ON_53`), and the grader's drafted share | attributes `draftClass.ts`, `generate.ts`, `development.ts` (the draw and both tables); calibration `rookieAges.test.ts` and `leagueRookieAges.test.ts`, `careerCheck.ts` and `careerGrade.ts` (the split and the drafted share), `careerCheckRun.ts` (the version) | `aging: "position"` (the reader's split is a new field: the rows are equal but for it and the version; the refit's rows are AB4b's to the byte) | rookie-age (with the drafted/undrafted gap and the drafted share), share-22, age-league, undrafted, D7 (slight). MEASURED in the AB4b smoke (one seed, 2027 and 2028): rookie-age 22.69 and 22.57 (REAL 22.67); share-22 10.0% and 10.7% (AB4 15.2% and 17.3%; REAL 8.85%); age-league 26.09 and 25.98 (r3 26.16 and 26.04). MEASURED in the refit's confirm (24 seeds): 2028 rookie-age 22.67, the gap 0.68 (REAL 0.62), drafted share 72.8% (REAL 76.3%); 2027, the first draft's known exception, 22.68, 0.73 and 66.4%; 2029 (8 seeds) 22.71, 0.68 and 69.8%. The made-up league's week-8 rookies (16 leagues): 22.69, the gap 0.64 (AB4b's table, 8 leagues: 23.58 and 1.20). §12.9's AB4b note and its refit |
| AB5 | Injury risk by spot (chart key; `expectedAvailability` with no spot reads the chart key), the new age factor, the spot path's own `bySpot.perSnap` refit | franchise `injuries.ts`, `injuryTables.ts`, `availability.ts` (`spot?`) | `injuryRisk: "group"`; `INJURY_RATES.game.perSnap` untouched | availability, injuries per snap by age/spot |
| AB6 | Concussion mark (`CONCUSSION_MARK`) and repeat weights; back/ribs healing at 31+ (`HEALING_BY_AGE`); `injuryRisk` threaded through `gameInjuries`, `weekInjuries`, `healWeek`, `drawInjury`, `lastingMark`; wear (`PlayerMemory.contact` by roll sets, kept only with `aging: "ability"`; `perContact` 0 until tuned) | franchise | `injuryRisk: "group"` reads none of the new tables (`INJURY_KINDS` unchanged); wear 0 | concussion rows, availability 31+, durability by concussions |
| AB7 | P8 history: a new in-place command, `standin-injuries`, builds spells from past injury reports, weekly rosters and snap counts into the file's `pastInjuries` block (`import-real` builds the same block when its cache has the snapshot); `standin-development` writes P8 from it at `/3`; the loader knows `/3` and keeps it only with injuries on and `injuryRisk: "spot"` (`forSwitches` drops `injuryHistory` otherwise, and `stripStartingDevelopment` drops it too, so a second `standin-development` run changes nothing; both pinned); franchise seeds memory once on the spot path; the kind mapping also covers the copied current injury | attributes importer, calibration loader, franchise | Stripped unless injuries are on with `injuryRisk: "spot"` (loader pin unchanged; the committed file is unchanged at the build, and the custody run regenerates it as a data diff) | stand-in league's injuries by age in years 1-3 |
| AB8 | Retirement by choice (after M1's answer); `retire()` money path; E6 sent | franchise `retirement.ts`, `draft/money.ts`, `steps.ts` | `retirement: "unsigned"` | retired-signed; back-on-53 and starters-gone (slightly worse, expected) |
| AB9 | 20-season grade: `--ability-rules` on the 4 tune seeds; tuning arms T1 base (variant D as fitted, slow smarts on), T2 slow smarts off (variant B's whole fitted set), T3 `techniqueKnee`, T4 O2 (smarts snaps halved), T5 wear on, T6 back/ribs healing off; then pass 2 on the 12 grade seeds (`career-check -- --grade --pass 2`). | calibration (runs only) | Runs only | all of the above |
| AB10 | Real veterans aged once at league start under the ability curves: a copy of the curves in attributes, pinned by digest against franchise's; the tables freeze for this (D5b tuning limits) | attributes importer | Writes a new stand-in league file at `/4` (the Aged card: "a new league file, the old one kept"); `standin-2026-10-23.json` is left unchanged, so every run on it is unchanged | stand-in league's ages and ratings (on the new file) |
| AB11 | The new rules become the growth-on defaults: `ability` / `spot` / `choice` (already ruled, R1-R3); `AGING_PROFILES` and the position path deleted. Lands when AB9 and AB10 are done and graded. Growth off is still unchanged; switching growth and injuries on by default stays Q8's, for the owner | franchise, attributes, calibration | Growth off unchanged | the whole card |

The order is AB0 → AB1 → AB2 → AB3 → AB4 → AB5 → AB6 → AB7 → AB8 → AB9 → AB10 → AB11, with AB-L after AB0 and before AB9.
- AB-L lands once the owner types "yes on NEW-2", at any point after AB0 (typed 2026-11-14; built the same day as its own PR, on top of AB1 to AB8); the AB9 panels wait for it, AB1 to AB8 do not. The steps after it prove inertness against main with AB-L in it (the AB-L note's reference runs).
- AB4 and AB5 may run in parallel after AB3.
- AB8 waits on M1.

**AB1 built (2026-11-07; rows version 6).** The reader (`careerCheck.ts`, pieces in `careerAging.ts`) and the grader's measure-only rows (`careerGrade.ts` `agingRedesignRows`, every one REPORT with no band; no GATE row reads them). Records of check version 5 are refused beside version 6 (`checkRecordVersion`). The definitions it fixed:
- **Ability groups.** `ABILITY_GROUP_COPY` (CHOSEN, pinned by `ABILITY_GROUP_DIGEST`; AB3's franchise table must match it and adds the pin). Each of the registry's 57 ratings sits in one group. The four follow ratings (acceleration, mobility, firstStep, pursuit) sit in SPEED, their larger share. elusiveness and yac sit in QUICKNESS because §12.2.1's "Leaving SKILL" moves them there, not by share (yac's two shares are tied, .4/.4). `disguise` is listed in TECHNIQUE, as §12.2.1 and `GROUP_MEMBERS.SKILL` list it, but it is no player rating. A group's mean for a man is the plain mean of the group's ratings he has (CHOSEN); body groups are read on ratings, the combine measures shown apart.
- **Spot.** The first chart key in contracts' `Position` order that lists him in that game; off the chart, the spot he last played at this season, else `bio.position` (CHOSEN). LT/RT read the real side's T, LG/RG its G. The tables are pinned by tests: each spot's group equals the REAL fine spot's group, `REAL_SPOT_OF` in full, and the specialist spots are the REAL K/P group (K, P, LS).
- **Roll sets** (MEASURED from `DEFAULT_TUNABLES` and the pass-rush and blitz rolls, 2026-11-07; a test walks the term lists and a played game's opposed checks, and a second test fails if two sets are linked by one check): carry {elusiveness, power, yac}; tackle {tackling, blockShed} (the STALK block's defender rolls both, so §12.3.6's example {tackling} grows); rush {passRush, powerMove}; protect {passBlock, anchor}; runBlock; runStuff; traffic {catchInTraffic}; sustain and security {ballSecurity} count 0 today (MEASURED: sustain is named only in secondLevelClimb, a roll against a target number, and ballSecurity in no opposed check; participation credits opposed checks only; a test plays a game and finds both at 0). Contact a game = Σ over sets of the largest won + lost. `CONTACT_ROLL_SETS_DIGEST` pins the table for AB6's franchise copy.
- **Contact by spot** reads regular-season games only (CHOSEN). **Contact at 27** (AB6's `free`): of the men aged 27 in a season with a regular-season snap, the median of each man's contact over every game of the walk with a who-played report (regular season and playoffs, as AB6's counter in playerSteps will count every week with games; the walk plays no preseason games) through that season; the walk's own entrants apart (a league-file man's count starts at the walk's start, as AB6's counter starts at 0). AB6's `free` is the entrants' median in the later window, 2033-45 (CHOSEN: in the early window the only entrants aged 27 came in at 24 or older).
- **Injuries per snap and per player-game** (aligned with `reports/injury-rates.md`): GAME and PRACTICE (AWAY left out, as illness and the non-football list are), SHORT/LONG/MAJOR, regular season, counted after a game he played (his team's last game at or before the injury's week is one he took a snap in), at that game's spot and age. K, P and LS by spot are left out of the age rows. The sim also counts injuries after a team's last game, which the real side cannot see (CHOSEN). Observed / expected uses the sim's own spot-group rates.
  - **The snap bases differ.** REAL snaps are PFR's offense + defense + special teams for all eleven men on every kick (special teams are about 17% of REAL snaps). The sim credits special-teams snaps to the kicker, punter and returner alone, so its snaps hold no coverage or return-unit snaps, and a man who plays only on special teams has no snap and no player-game. The rates per player-game beside the per-snap rates do not lean on snap counts, but their base differs as well: the sim's player-games hold no special-teams-only game (29.3 and 29.4 men with a snap a team game in the smoke's two seasons, MEASURED, K/P in; against REAL 40.3: 128,891 player-games over 3,198 team games, K/P left out). The REAL per-player-game reference is afterPlayed over player-games (computed from REAL counts: 2,709 over 63,653 at 25 and under). The report's own per player-game (0.0444 at 25 and under, REAL) also counts injuries after a game healthy and not played.
  - K, P and LS are marked "not comparable" on the spot row: the sim's kicking snaps are the kick and punt alone, and it credits the long snapper none.
- **Availability, aligned.** For each team game, of the men on its 53 or a reserve list: a game week is one he played, was healthy on the 53 and did not play, or missed hurt (any setting, illness included, no snap); a healthy reserve man is not counted; K/P/LS by spot left out. REAL reference: "missed for injury", any cause, 19.5 / 18.3 / 17.8 / 18.9 / 14.7% (2019-24). **The denominators differ:** the sim makes no reserve-list moves (`Team.reserve` is never filled), so its game weeks are bounded by the 53 (50.5 a team game in each season of the 2-season smoke on d5b-t1, MEASURED), while REAL counts the active 53 and its reserve lists (59.5 a team game: 190,231 game weeks over 3,198 team games, REAL). The row therefore also shows game weeks and weeks missed hurt per team game (REAL 59.5 and 11.16; the sim 50.5 and 7.1 in 2026, 50.5 and 8.2 in 2027, MEASURED, same smoke). The older `availability` row keeps the sim's own day-1 reading.
- **Concussions, split two ways.** By every earlier draw (franchise `priorOfKind`'s reading, the split AB6's repeat rule works on): later = after any concussion of his earlier in the walk (day to day, camp, playoffs and away all count; the league file's current injuries do not). The real side's way: later = after an earlier time-loss football concussion of a regular season counted here. One gap stays: a camp concussion that costs regular-season games is a real spell but is stamped in camp here, so it counts on neither side of the second split. Shares out 4+ weeks by the draw's length, against REAL 16.0% (first, n 452), 30.4% (every later one, n 89) and 26.3% (later, quick relapses apart, n 77). The sim has no quick-relapse split, so its later count holds any quick relapses. By age against the concussion class's REAL 17.5 / 16.0 / 17.8 / 25.7 / 30.3%.
- **Reference SEs** are Poisson (√count over snaps or player-games) or binomial on the real counts (CHOSEN). All are lower bounds: injuries and game weeks cluster by man, and Kaplan-Meier spells are censored.
- **Rookie-cut** (the salary-cap thread's request, 2026-11-07; REPORT). New draft picks not kept at their first regular-season week 1, by round 1-7. Not kept = not on his drafting team's 53 or reserve lists. A pick on another team's 53 or reserve lists whose drafting team never released him counts kept (a trade; the walk emits no `TRADE_EXECUTED`). The sim side reads the walk:
  - the `DRAFT_PICK_MADE` events stamped in OFF_DRAFT of season S-1 (team and round from the event; class S);
  - each `PLAYER_RELEASED` by the drafting team stamped before S's week 1, day 1;
  - the teams' `roster`, `reserve` and `practiceSquad` lists in the people at REGULAR_SEASON week 1, day 1, as the day starts (the watch step runs before that day's steps).
  REAL (counted by the cap thread from nflverse weekly rosters with OverTheCap rounds, 2022-24 classes; constants, not re-run): R1 0/95, R2 1/96, R3 0/116, R4 1/106, R5 3/119, R6 25/126, R7 37/120 not kept. The real count puts a pick traded before week 1 under "another team" (not kept), and its picks are only those seen on some list in the season. The row also shows each round's practice-squad, let-go-and-elsewhere and no-team counts. Beside them is the median gap, the not-kept pick's overall at his listed position less the weakest overall his drafting team charts at that key on its 53 that day (CHOSEN reading, to a tenth). The walk's first season has no row: its class was drafted before the walk. First reading (MEASURED, one class, the 2-season smoke on d5b-t1, class 2027): not kept R1 0/32, R2 0/32, R3 2/32, R4 5/32, R5 8/32, R6 9/32, R7 15/32, against REAL 0-3% in rounds 3-5. One class of one seed; the 4-seed baseline gives the first real reading.
- **Not done in AB1: the 4 tune seeds' 20-season baseline re-run** (only short smokes on d5b-t1). It is the blocking first step before AB2: the AB2 to AB5 tuning reads these rows against it.

**AB2 built (2026-11-07; `standin-development/2`).** Each man's fade shifts are drawn, and the stand-in league file carries them. Nothing reads them yet (AB3), so no row moves. The definitions it fixed:
- **One draw, two callers.** `fictional/development.ts` `drawFadeShift(rng)` with its table `FADE_SHIFT` (CHOSEN: §12.2.3's ρ, clamp, sds and 2 decimals). The made-up players (`withDevelopment`) and the real veterans (`importer/real/development.ts`) both call it on the man's `"aging"` fork.
- **Fork labels.** Under `"aging"`: `"clock"` for the body clock `c`, and one fork named for each group (`"SPEED"` … `"SMARTS"`) for its `e_g`. The made-up player's `"aging"` fork hangs off his development stream (`development/<player id>`, under the generator's `attributes:fictional` root or the class's `attributes:draft-class/<draft>` root). The veteran's hangs off `createRng("standin", "attributes:real:development").fork(<stand-in id>)`, beside `"growth"`, `"patience"` and `"injury"`. A fork is made by its label alone and takes nothing from the stream it hangs off (contracts' `createRng`), so no growth, snaps, patience or injury draw moved. Tests pin the layout, and show that a man's shifts do not depend on the order players are drawn in or on what was drawn before.
- **Stored form.** All 12 keys, in `ABILITY_GROUPS` order. Each is `sd_g × clamp(z, ±2.5)` rounded to 2 places, with −0 written as 0, so the record in memory is the record a JSON file reads back. No position is read: two men who differ only in `bio.position` get the same shifts (tested on both callers).
- **The generator option.** `generateLeagueRosters` and `generateDraftClass` take `aging?: "position" | "ability"` (attributes' `AgingOption`, default `"position"`). It acts only with `development` on. At `"position"` the league and the class are what they were: `WITH_RECORDS` pins the sha256 of the whole development-on output (two leagues, two classes) as MEASURED at a7a6a66, before the option, and the default, `"position"` and `"ability"` with `fadeShift` taken off must each give it. At `"ability"`, taking `fadeShift` off gives the `"position"` output, every field. A further test pins the layout by value: growth, career snaps and patience are `drawGrowth`, `careerSnaps` and `drawPatience` on the man's `"growth"`, `"snaps"` and `"patience"` forks, under either option. These tests sit in `development.test.ts`, beside the development-on output they compare against, not in `generate.test.ts` / `draftClass.test.ts` (§12.2.7 test 5). AB4 adds the age there.
- **The league file at `/2`.** All 2,528 stand-ins carry all 12 shifts, whatever the switches. The file's `startingDevelopment` key also records how they were drawn, as it does for the other drawn records (ADR-088 Q5): `basis.fadeShift` (one line) and `constants.fadeShift` (`FADE_SHIFT`). A second `standin-development` run changes nothing. The data diff, MEASURED on the file:
  - It adds exactly those three things and changes the version. With them taken off and the version set back, the file is the `/1` file to the byte (sha256 `bb55709a…`; a committed test in `attributes/test/standinDevelopment.test.ts` pins this, so a regeneration that moved any other record fails).
  - Each group's sd is within 2 standard errors of CHOSEN sd × 0.989 (the shrink computed from the CHOSEN ±2.5 clamp: the sd of a clamped standard normal, 0.9887 by numerical integration; LEG −1.8 and KICKING −1.9 SEs are the widest).
  - The body pairs correlate 0.478-0.513, mean 0.493, against CHOSEN ρ 0.5 (0.499 once clamped, computed by numerical integration of the clamped bivariate normal; the clamp barely moves it, and 0.493 is within noise of 0.499). The other 60 pairs have mean −0.009 and largest |r| 0.055.
- **The loader.** `KNOWN_STARTING_DEVELOPMENT` holds `/1` and `/2` (a `/1` file still loads; with no shifts it plays as `/2` does at the default aging). The refusal test's unknown version is `/99`.
  - `forSwitches` leaves the shifts out unless development is on with `aging: "ability"`. That is a little more than §12.2.3's "development off": at the default aging, a growth-on run reads the very records `/1` had, and `--out` (which writes the loaded players) stays the same bytes.
  - `assertGrowthRecords` asks for all 12 shifts, each a finite number, only with `aging: "ability"`.
  - The loader pin `PLAYERS_BEFORE_RECORDS_SHA256` is unchanged.
- **Plumbing left to AB3.** AB2 puts `aging` on the loader's `StandInSwitches` alone, which the check reads, and on the two attributes generators. Not yet built:
  - the calibration `--aging` / `--ability-rules` flags (§12.1);
  - `PlayerSwitches.aging` through `runRealSeason` and `runCapCheck` to the generated league, the reserve pool and the walk's draft classes;
  - franchise's `PlayerStepsConfig.aging`, `PlayerMemory.switches` and the resume;
  - the career-check cache key: a run with `--aging ability` must not share a fingerprint folder with one at the default.

  So no season or check command yet draws or reads a shift (`standin-development` draws them and writes them to the league file, as `import-real` would). A flag that drew shifts which no step reads, and which a `--load` would then forget, would be worse than none. It comes with the curves.

  A trap AB2 leaves for AB3: with development on, `forSwitches` drops the shifts at any `aging` but `"ability"`, and today's callers (`realSeason.ts`, `capCheck.ts`) pass `PlayerSwitches`, which has no `aging`. If AB3 put `--aging ability` on franchise's `PlayerStepsConfig` and not also on the switches given to `buildStandInLeague`, the stand-in league would lose every shift, `assertGrowthRecords` would skip its shift check, and the ability path would read all zeros with no error. So AB3 adds a test that a stand-in run with `--aging ability` reaches `playerSteps` with all 12 shifts on every man, and that a `/1` file is refused with `--aging ability`. Its `--aging` parser accepts only `"position"` or `"ability"`; `buildStandInLeague` already refuses any other value (`assertAging`, added in the AB2 review), so a misspelling cannot play the position path silently.
- **Inertness, as taken in the AB2 review (2026-11-07).**
  - Proof 2's career-check rows (MEASURED): `career-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seed-set tune --index 1 --seasons 2` (d5b-t1, arm `both`), once at a7a6a66 on the `/1` file (build `6b118e35f8d06440`) and once on the review tree on the `/2` file (build `732b0029141dc692`). The two records are equal field by field, the header apart (fingerprint, league sha256, seconds); the rows' sha256 is `7ee56f89…` on both. The reviewer's own run (seed `ab2-rt`, 2 seasons, arm `both`, on d316c69) found the same. So the walk (`runCapCheck`: seasons, draft classes, the offseason) plays `/2` at the default aging exactly as `/1`, and the AB1 baseline on the 4 tune seeds, played on a7a6a66 with the `/1` file while AB2 was built, stands for `/2` at the default aging.
  - Grading that baseline: AB2 moves both halves of the career-check fingerprint, the source and the league file's sha256, so from an AB2-or-later tree the baseline is graded with `--build 6b118e35f8d06440` and that build's cache folder copied in (AB4b: from AB4b on, rows and check version 7, the guard refuses these version-6 records, so the baseline is graded from a version-6 tree, such as b3b6500, with `--build 6b118e35f8d06440` and that folder copied in there. The AB4 review of the refit found the old instruction failing: on 096dab9 the grade exited 1 on the version with a stack trace, and on b3b6500 it exited 0 (MEASURED by the review). From its fixes on, the grade prints the refusal as one line naming that route and exits 1 (MEASURED on the four baseline records)). The grader names the league file the rows were played on, as their records name it, and the tree's file beside it when the two differ; it refuses rows played on two league files (`careerGrade.ts` `gradedLeague`, added in the review, with tests).
  - Caches and records AB2 moves: career-check's and player-checks' keys (both hash the source and the league file's sha256, so player-checks on the made-up league moves too, on the code alone); the ADR-089 pocket step 1-3 arm caches (the source only, never the league file; a pocket re-run on AB2 replays them, about 15, 25 and 57 minutes). Four committed report files name the `/1` file's sha256 `bb55709a…`: `reports/player-checks-standin.{md,json}` and `reports/standin-recount.{md,json}`. `cap-check.*` and `draft-check.*` name only the file's path. The four stay as records of when they were made.
  - On the final tree: the builder's first pair of season runs began while two AB2 source files were still being saved, so its run A may not have played the committed code. Run A (`season --seed homie-1 --out`) and run E (the stand-in league, `--development --injuries --out`) were played again on the committed d316c69 by the reviewer. A, D (the stand-in league, switches off) and E were then played on the review-fix tree. Each run matched the base every time: A `63febe8b…`, D `a6798279…`, E `a3b82c8b…` (MEASURED, sha256 of the out file).

**AB3 built (2026-11-07; behind `aging: "ability"`).** Variant D as one fitted set, played only with development on and `aging: "ability"`. At the default (`"position"`) every output is main's to the byte (the inertness proof at the end of this note). What it built:
- **Franchise.**
  - `players/aging.ts` (new) holds the ability path. It reads no listed position. A test greps it, and the ability path's own inputs in `development.ts` (`weekInputs`, `abilityWeekInputs`, `slowSmartsShare`), for `bio.position` (dotted or bracketed), any `position` name outside comments and strings, `POSITION_GROUP`, `sideOf(` and `AGING_PROFILES`. A twin test runs one man listed at each of the 22 positions for 20 years.
    - The options: `AgingOptions` (`aging`, `abilityCurves`, `techniqueKnee`, `smartsSnaps`), read once by `abilityRules`, which throws a `RangeError` on a value the options do not take.
    - The two sets. `ABILITY_CURVES.D` and `.B` are §12.2.1's numbers (CHOSEN, fitted in the toy). D's equal the toy's `fit-D.json` params, every one.
    - `TECHNIQUE_KNEE`: knee at 31 (CHOSEN, the owner's), `perAfterKnee` 0.6 (GUESS).
    - `SMARTS_SNAPS_HALVED`: 0.225, O2's value (§12.6, half of D's 0.45). A test pins it; the flag takes any value.
    - The groups. `ABILITY_GROUP_MEMBERS` is calibration's `ABILITY_GROUP_COPY` key for key, so the two give one sha256, `ABILITY_GROUP_DIGEST` `35bf298a…`. Franchise's test pins the literal, and calibration's test reads that literal and checks it equals its own digest (test 11).
    - `ABILITY_FOLLOWS` is body.ts `FOLLOWS` plus elusiveness (speed .3, agility .6) and yac (.4 / .4), "Leaving SKILL" (the weights CHOSEN). On the ability path a lasting mark moves them too (§12.3.4).
    - The curves: `yearsPast`, `fadeLoss` (with the knee), `abilityYear`, `abilityWorkoutsYear`, `abilityBodyWeek`, `abilityLearningRate`, `legLossYear`, `slowSmartsWeek` and `abilityRatingDeltas`.
    - The side rule: `SPOT_ORDER`, `SPOT_SIDE`, `chartSpots` and `weekSide`.
  - `players/curves.ts` (new): `curveAt`, `weeklyShare` and `workoutShare`, moved out of `development.ts` unchanged so `aging.ts` can use them without an import cycle. `development.ts` re-exports `curveAt` and `weeklyShare`.
  - `development.ts`: `DevelopmentWeekInput` and `ExpectedChangeOptions` take `AgingOptions`. With `aging: "ability"`, `developOne` and `expectedWalk` call the ability functions in place of `bodyWeek` / `ratingDeltas`. They use the same wobble stream in the same order. `weekInputs` takes the set's learning floor and smarts snaps. Slow smarts' share is `slowSmartsShare(snaps)`, his snaps over 65 (§12.2.4).
  - `body.ts`: `changeBody(player, delta, follows = FOLLOWS)`, with a `Follows` type. `injuries.ts`: `lastingMark`, `heal` and `healWeek` take the followers, `FOLLOWS` when none is given.
  - `steps.ts`:
    - `PlayerStepsConfig extends AgingOptions`, and `playerWeeks(people, ctx, reports, aging = "position")`.
    - `playerSteps` checks the options, and plays the ability path only with development on.
    - It writes `aging`, `abilityCurves`, `techniqueKnee` and `smartsSnaps` into `PlayerMemory.switches` (`types.ts`) only when they act and are not the default. A `smartsSnaps` equal to the set's own (0.45 in D and in B) is dropped, so it plays and records as plain `ability`.
    - On the ability path it hands `healWeek` `ABILITY_FOLLOWS`.
  - `index.ts` exports `ABILITY_CURVES`, `ABILITY_GROUP_MEMBERS`, `TECHNIQUE_KNEE`, `abilityRules` and their types.
- **Calibration.**
  - `season/agingFlags.ts` (new) holds the flags:
    - `--aging position|ability`;
    - `--ability-curves D|B`;
    - `--technique-knee`;
    - `--smarts-snaps <n>` (points per 1,000 snaps, 0 or more; O2 is 0.225);
    - `--ability-rules`.

    A value a flag does not take is refused. The three tuning flags are refused off the ability path, and `--ability-rules` is refused beside `--aging position`. The defaults are dropped, so a run at the defaults passes exactly what it passed before. `agingLabel` names the options for cache keys and file names: `ability`, `ability-B`, `ability-knee`, `ability-smarts0.225`, joined with hyphens. `--smarts-snaps` at the set's own value is dropped first (`SET_SMARTS_SNAPS`, a copy of the sets' 0.45 that a test pins to franchise's source), so `--smarts-snaps 0.45` is plain `ability`: one label, one fingerprint, one cache folder.
  - `season` (`main.ts`) takes the flags. It refuses them with `--load`, since the save's own options come back from `PlayerMemory.switches` (`agingFromRecord`, which refuses a value it does not know). It refuses `--aging ability` without `--development`. Both refusals, and the players a fresh run or a `--load` plays under, are `seasonAging` and `seasonPlayers`, which are tested. `--out` records `aging` (the settled options) beside `playedBy` when they are not the default.
  - `career-check` (`careerCheckMain.ts`, `careerCheckRun.ts`) takes the flags for a run and for `--grade`. With them, the default report is `career-check-pass<N>-<label>.md`.
    - The label joins the fingerprint (`add("aging", label)`), only when it is defined.
    - The checkpoint and the record carry `aging` when it is not the default.
    - A resume takes the checkpoint's options and refuses others. It also checks them against the people's `playerMemory.switches`. The seed, arm, seasons and build are checked first, so a checkpoint for another run is refused before its people are decoded.
    - A cached record played under other options is refused.
    - `--grade` reads the rows' own options (`gradedAging`). It refuses rows played under options other than those asked for, and rows that mix options. With `--build` and no aging flags it takes the rows' options and names the report from them. The graded report names the options (an **Aging** line, and `aging` in the JSON). The builds listing printed when seeds are missing shows each build's label.
  - `player-checks` (`playerChecksMain.ts`, `playerChecksRun.ts`): the flags act on the arms with development on (`agingActsOn`, `armSwitches`), and are refused when no chosen arm has development on (`agingForArms`). Those arms cache to `<arm>-<label>-<seed>.json`, and the report is `player-checks[-standin]-<label>.md`, with `aging` beside `code` in its JSON.
  - `PlayerSwitches extends AgingSwitches` (`realSeason.ts`, `agingOf`). So the options reach:
    - `buildStandInLeague` (AB2's trap);
    - the generated league (`generatedLeague.ts`);
    - the reserve pool;
    - `runCapCheck`'s draft classes (`capCheck.ts` `draftClassOptions`, what `makeClass` hands `generateDraftClass`);
    - franchise's steps.
  - `careerAging.ts`: its doc now says both sides of the digest are pinned.
- **Tests** (as after the review fixes).
  - Franchise `test/players.aging.test.ts` (new, 41 tests):
    - §12.2.7 test 1: the twin test over all 22 positions; the same chart key and snaps through `playerWeeks` and `playerSteps`, whatever he is listed at; the WR on no key with most of his snaps on special teams; the side rule; the grep.
    - Test 2: the curves' shape for every fade of both sets. The +2 shift equals two years younger on the loss side, for the body groups (`abilityYear`) and, through `abilityRatingDeltas`, for every rating group and own curve. It changes nothing on the gain side at 23-26, where workouts and the own curves still gain (the body week with and without the team, and the ratings' learning and own-curve gains). Wear.
    - Tests 3, 8, 9 and 10.
    - Test 7, slow smarts: the rule's level (c = 0, and 0.2 points over a season for a starter losing a point of legs a year), and through the development week. There the share is his snaps over 65 (65, 80, 32.5 and 10 snaps, against play shares of 1, 0.5 and 0.2), none in set B, and the leg loss nets the year's workouts at 24-27.
    - The fitted sets' numbers, every one, deep-equal to §12.2.1, §12.2.5 and O2 (§12.6).
    - The toy's typical starter: `expectedOverallPath` a year at a time from 21 to 38 at QB, RB, LT and K, within 0.005 points of the toy's variant D (`test/fixtures/typical-starters-D.json`, MEASURED from the toy's own code).
    - The week's rules: the smarts override (O2's 0.225 against D's 0.45 over a year), the learning floor (a veteran's practice gain at 34 is about 0.08 / 0.15 of the position path's), each rating group's `per` past its start, durability's wear from 30, and a man on two chart keys.
    - Lasting marks with `ABILITY_FOLLOWS`, directly, through `healWeek`, and through `playerSteps` on both paths.
    - Test 11's franchise pin; the options and the default path; determinism; a season on the ability path that stops at week 9, goes through JSON and resumes to the straight run.
  - Calibration `test/agingFlags.test.ts` (new, 15 tests):
    - the flags, labels and records, `--smarts-snaps` at the set's own value, and the `SET_SMARTS_SNAPS` copy pinned to franchise's source;
    - `seasonAging` and `seasonPlayers` (the season command's refusals and the players a `--load` plays under);
    - `armSwitches` and `agingForArms` (player-checks: the development and both arms carry the options, off and injuries do not);
    - the copy pin;
    - AB2's trap: a stand-in run with `--aging ability` reaches `playerSteps` with all 12 shifts on every man, and none at the default;
    - a `/1` file is refused through `runRealSeason` and through `runCapCheck`;
    - the walk's draft classes: `draftClassOptions` carries `aging: "ability"` under the option and nothing at the default, and a class drawn from it has all 12 shifts on every prospect, none at the default. (As first built, this note claimed a test that did not exist; the review fixes added it.) The made-up league draws shifts.
  - Calibration `test/careerCheckRun.test.ts` (extended, 25 tests): the fingerprint, the arm input, the checkpoint and resume, and the cache; `gradedAging`; each build's aging label; a checkpoint for another build refused before its people are decoded; and the people's switches checked on a resume, refused and resumed.
  - Smoke-checked only: the command lines' argument parsing, and the report names in `careerCheckMain.ts` and `playerChecksMain.ts`.

The choices it fixed (CHOSEN unless marked):
- **The side** (§12.2.6) is read off the team's chart as it stands when the week's growth runs: before the week's own chart rebuild, the moment the position path reads `bio.position`. A man listed at two keys takes the first in `SPOT_ORDER`.
  - A man on no key with no snaps this week (the practice squad, or anyone else off every key) takes no coordinator and a share of 0, as §12.2.6 says. On the position path such a man still takes his listed side's coordinator's coaching in practice. On the ability path he reads as a neutral coach (skill 50, no points either way; `COACHING.neutral`), so a practice-squad man under a good coordinator learns a little less than today, and under a poor one a little more (at most about 0.6 of a point a year either way, worked out from the CHOSEN COACHING constants at learning rate 1, for a coordinator rated 100 or 0: `(skill − 50) × 1.0 / 80`). AB9 may want to give him a coordinator by the side he practices at; nothing records that side today.
  - A man on no key with snaps takes the side where most of them came (ties: offense, then defense, then special).
- **Slow smarts' share** is §12.2.4's: his snaps that week on every side (`PlayerWeek.snaps`) over 65, capped at 1 (`slowSmartsShare`). As first built it read `PlayerWeek.playShare` (his side's snaps over the busiest man's on that side), which gives a starter on a side that ran under 65 snaps a full share and a specialist several times his 10/65. The review fixes moved it to the spec's rule. The expected path gives a starter 1 a game either way, so the toy check does not move.
  - Every week with a game counts, playoffs included. So a playoff starter gains a little more than `c ×` his yearly leg loss: each extra game week adds `1/gamesPerSeason` of it.
- **Passing from snaps** (`passingSnaps`, × growth, not × the learning rate) goes to accuracy, touch, release and improvisation for any man with snaps. No position is read, so a man who never throws gains them too. Only judging him at QB reads them.
- **The own curves** (ARM, LEG, STAMINA, DURABILITY) gain at his age × growth, as today. Where the curve at his age is a loss, the loss is read at his shifted age (`age − shift`, plus wear for DURABILITY). It is 0 if the shifted age still gains.
- **Wear** is 0 for every man (`NO_WEAR`) until AB6 counts contact.
- **Injuries' lasting marks** move the path's own followers (§12.3.4): `ABILITY_FOLLOWS` on the ability path, so elusiveness and yac follow a mark that slows his 40 or 3-cone as they follow age; `FOLLOWS` on the position path. (As first built both paths kept `FOLLOWS`.)
- **The technique knee** (§12.2.5) is read at his effective age: the knee sits at 31 + his TECHNIQUE shift, as the start sits at 29 + it. The years past the knee share the fade's 8-year cap. So with the knee on, the yearly loss at the cap is 0.19775 × 2 + 0.6 × 6 ≈ 4.0 points, against 8 × 0.19775 ≈ 1.58 with it off (worked out from the CHOSEN and GUESS numbers). AB9-T3 grades the knee as read this way.
- **Slow smarts below the floor.** The yearly leg loss comes from `bodyScale`, which has no floor. So a man whose agility or speed rating already sits at 0 keeps earning slow smarts for loss his ratings no longer show. Under D at shift 0, a typical starter's agility reaches 0 by the camp of 33 at OL and NT, 34 at DT, 35 at LS and 37 at K and P; his speed by 38 at OL and 39 at NT; a QB's and an RB's neither by 38 (MEASURED, the ability body walked week by week, growth 1, every snap). After that an OL starter still gains about 0.2 × 5.94 ≈ 1.2 points a year on every SMARTS rating from agility alone (MEASURED; the cone's fade is at its cap from 31). Kept as built, since the toy has no floors and §12.2.4 reads `bodyScale`, so this is the fit's own rule. It is a flag for AB9's 99s-by-rating row: smarts are D's main source of the 99s left. Reading §12.2.4's "rating loss" literally would be a tuning change, to be judged against the fit.
- **The money side stays on the position path** (M2). `cap/ahead.ts` calls `expectedOverallPath` with no `aging` option, so cap values do not move with `--aging ability`. That thread decides when to pass it.
  - **This is a confound for §12.2.8's projections.** The toy's league (`cohort.ts` `runPosition`) ranks men by overall plus 3 years of change expected under the rules being tested, each man's own shifts included. So "projected D" assumes teams that foresee D's curves and his shifts. The sim under `--aging ability` does not: its teams foresee by the position path, with no shifts.
  - The gap is large. A typical starter's expected change over 3 years, position path against D (MEASURED, `expectedOverallPath`, shift 0): RB at 26 +0.14 / −1.59; WR at 26 +1.47 / −0.58; DE at 26 +2.02 / −0.35; QB at 30 +0.04 / +1.79; QB at 32 −1.60 / +0.83; WR at 32 −10.45 / −5.72. Teams will keep young body-led men on stale hopes and let aging QBs and WRs go on the old curves.
  - So the peak-usage, 31+ and reach-5 rows cannot be read against the projections as the curves' effect alone. This thread asks the money thread, through the Orchestrator, for an AB9 arm or switch in which `cap/ahead.ts` passes the run's aging options to `expectedOverallPath` (§12.11 M2). Until then AB9 reports this confound beside every row it compares with a projection.
- **The made-up league's ages** (`generate.ts`'s specialist term, two years older from the listed position) are left to AB4, as the plan has it. So the homie-1 smokes under `--aging ability` below still carry that one position term.
- **`--ability-rules`** is built now, as the shorthand for `--aging ability` alone. AB5 adds `--injury-risk spot` to it and AB8 `--retirement choice`.

Where it departs from the plan:
- **`developmentTables.ts` is unchanged.** The ability path's numbers live in `aging.ts` (`ABILITY_CURVES`, `TECHNIQUE_KNEE`, `ABILITY_GROUP_MEMBERS`), beside the rules that read them. So the position path's tables file stays the same bytes until AB11 deletes `AGING_PROFILES`.
- **Test 9's rewrites.**
  - Lines 505 (the RB at 40) and 521 ("each position's decline") of `players.development.test.ts` stay as the position path's pins, since that path is still the default and still played. Their ability-path counterparts are in `players.aging.test.ts`: each ability group's decline starts at its own age, plus test 1.
  - Lines 372 and 604 (the backup's about-70% share) are re-checked on the ability path there. Technique shares are 0.62-0.75 at 22-24 at WR, CB, LT, DE and SS (MEASURED, 16 men; the position path gives 0.65-0.74).
  - The quarterback's passing share falls with age on the ability path: 0.67, 0.60 and 0.55 at 22, 23 and 24, against 0.72, 0.71 and 0.71 on the position path (MEASURED, 16 men). The passing snaps go to the man who plays, and the learning beside them shrinks toward the lower floor. The test pins the direction: below the position path, falling, above 0.45 (a CHOSEN test bound). AB9 should read the backup-quarterback rows with this in mind.
- **The body week's signature.** It is `abilityBodyWeek(age, development, growth, withTeam, phase, rules, ability, wear)`, against the plan's `(age, development, withTeam, phase, rules)`. It takes his growth, since the workouts scale by it as `bodyWeek`'s do, and the rules read from the options. §12.2.6 now names the built signature.
- **Slow smarts' yearly leg loss** (`legLossYear`) nets a full year's workouts at the set's own workout ages (`abilityWorkoutsYear`). The plan named main's `yearOfWorkouts`, but the set's workout ages are part of the fit; §12.2.4 now names what was built. The toy nets the same ages at the year's own workout share, 1.0625 for a team that misses the playoffs. The two differ only while workouts are above 0 (to 28).
  - On the typical starter's overall: at most 0.0017 points a year (the toy check below).
  - On each SMARTS rating, which takes `c ×` the leg loss whole, the gap is larger: 0.008 a year at shift 0 (an MLB at 24, growth 0.6), 0.013 with fade shifts (QUICKNESS −1 or all four body groups −2, growth 1, at 24) and 0.028 at the spread's far edge (an RB with QUICKNESS −4, growth 1.2, at 23). (MEASURED, `legLossYear` against the toy's share, ages 22-28, growth 0.6-1.2, QB, RB, WR, LT, MLB and CB, five shift sets.)

**The toy check** (MEASURED, 2026-11-07). `expectedOverallPath` with `aging: "ability"` against the toy's variant D on its typical starter: talent 0.6, entering at 21, every snap, camp to camp, grouped by `ROSTER_SHAPE`. Each was read at shift 0 and averaged over the toy's `SPREAD` with its 7-node Gauss-Hermite.
- **Peaks are equal in all 13 groups, both ways.** Peak here is the typical starter's overall peak (`paths.md`'s Peak column), not §12.2.8's peak-usage ages. With the spread: RB, WR, CB 26; EDGE, LB, S 27; TE 28; OL 29; IDL 30; QB 34; K, P, LS 31.
- **Worst yearly difference.**
  - 0.0017 points at shift 0 (QB at 25), from the workout share above.
  - 0.028 with the spread (RB at 37): the earliest QUICKNESS nodes take agility below 0, which franchise clamps and the toy does not. Every other group is 0.004 or less.
- **The harness on today's rules** gives 0.0000, apart from the clamps the toy lacks.
- **The bound is for the typical clock to 37.** Past 37, and for early body clocks, franchise's floor of 0 on agility and speed (which the toy lacks) gives more than 0.1 points a year, always in a year where the toy's agility is below 0. The clamp is meant.
  - Entering at 22 (REPORT §4's own entry, `tables.md`), the year at 38 gives RB 0.228 and CB 0.056 with the spread.
  - Entering at 21, one man with all four body groups 2 years early gives RB 0.29 at 37. One with QUICKNESS 4 years early (near the spread's outer node) gives RB 0.22-0.59 a year at 35-37 and CB 0.32-0.89 at 36-37. (MEASURED, shift set by hand, no spread.)
- **Entering at 22** the check gives the same peaks, franchise against the toy, in all 13 groups, and the same worst differences to 37: 0.0017 at shift 0; with the spread, RB 0.028, CB 0.009 and 0.004 or less elsewhere (MEASURED). (LB's peak at shift 0 is 28 there on both sides, against 27 entering at 21.)
- **Re-run after the review fixes** (MEASURED, 2026-11-07): every number above is unchanged, since slow smarts' share is 1 for the expected path's starter under either reading.

**Smokes** (MEASURED, homie-1 and d5b-t1, 2026-11-07; one seed each, so these show that it runs, not what it does to the league). Each was played again after the review fixes (slow smarts' share and the marks' followers move ability runs); where a number moved, the first-built one follows in brackets.
- **Season.** `season --seed homie-1 --development --injuries --aging ability` played the year (champion Marlow Rattlers, against Port Royal Peaks at the default). The made-up league still makes specialists two years older from their listed position (`generate.ts`, left to AB4), so these homie-1 numbers carry that one position term; the d5b-t1 ones (the stand-in league) do not.
  - The week-9 save records `{"development":true,"injuries":true,"aging":"ability"}`, and `--load` carries on under it.
  - Carried on to week 12, the save gives the straight run's `world.players` and `depthMemory` exactly, and the same 5,191 non-staff events. Only the staff world's argued courses and stances differ, which the save does not carry. That gap is older than AB3: it is on the default path too.
  - Mean true overall at week 9, ability against position: 64.15 / 64.20 at 24 and under, 63.54 / 63.59 at 25-28, 62.87 / 62.89 at 29-31, 62.31 [62.30] / 62.28 at 32 and over.
  - After the fixes: the `--out` file names `"aging":{"aging":"ability"}`; a week-9 save carried on to the season's end gives the straight run's `players` and `season` exactly; `--smarts-snaps 0.45` gives the plain `ability` save byte for byte; `--load` with an aging flag and `--aging ability` without `--development` are refused.
- **Career-check.** `career-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seed-set tune --index 1 --seasons 3 --aging ability` (d5b-t1, arm `both`) played in 378 s, under build `0bc33befc3d7ca47`, a folder of its own; the record carries `"aging":{"aging":"ability"}`. Week-8 numbers, ability against the default (the 2-season run above):
  - 2026: mean overall 66.43 / 66.45, pooled sd 7.65 / 7.64, mean age 26.53 / 26.53.
  - 2027: 66.49 / 66.67, sd 7.77 [7.75] / 7.88, age 26.25 / 26.26, win spread 2.66 [2.68] / 2.69.
  - 2028 (ability only): 66.42 [66.61], sd 7.69 [7.60], age 26.10 [26.19], win spread 2.10 [2.44].
  - The ability-group means of the men aged 32 in 2027 (the reader's plain group means): SPEED 43.2 [43.5] / 45.6, QUICKNESS 31.7 [32.0] / 35.1, TECHNIQUE 32.4 [32.6] / 31.2, SMARTS 35.1 [35.5] / 35.7. The legs fade sooner, as variant D means them to.
  - Re-played after the fixes in 339 s, under build `c246d32ca840b7f3` (first built: 378 s, `0bc33befc3d7ca47`).
- **Player-checks.** `player-checks -- --seeds 1 --arms development --aging ability` played spread-1 in 54 s, cached as `development-ability-spread-1.json`, and wrote `player-checks-ability.md` (win spread 2.66). After the fixes: the same win spread, its JSON names `"aging":{"aging":"ability"}` beside `code`, and `--arms off,injuries --aging ability` is refused. Its reports and caches were then deleted, as were the career-check folders.

**Inertness** (MEASURED, against de6ea07 in a separate worktree, the same commands; re-run on the review-fix tree, every value the same).
- **The nine season runs are byte-identical**, each also matching AB2's reference where AB2 took it. The sha256 of each out or save file:
  - A, growth off: `63febe8b…`
  - B, `--stop-after 9 --save`: `66108c69…`
  - B, `--load`: `8f7f112a…`
  - D, the stand-in league, growth off: `a6798279…`
  - C, `--development --injuries`: `036372a3…`
  - E, the stand-in league, `--development --injuries`: `a3b82c8b…`
  - F, growth on, `--save`: `e1dafb12…`
  - F, growth on, `--load`: `5cb45b6f…` on the old base; `329818b2…` from d8ad413 on, where main moved it (the rebase note below)
  - G, `--development` alone: `4a51db00…`
  - Added at the review fixes: H, `--injuries` alone, `6af36ba1…`; and C typed with `--aging position`, `036372a3…` (C's own).
- **The 2-season career-check** of d5b-t1 (arm `both`) gives rows sha256 `7ee56f89…` on both trees: builds `732b0029141dc692` and `8b94ed11052a956e`, with no `aging` key in either record. The review-fix tree gives the same rows (build `fc2a6c275a46baf8`, no `aging` key).

**AB3 review fixes (2026-11-07).** The review's confirmed findings, applied in `ADR-087 AB3: review fixes`. On the ability path:
- slow smarts' share is §12.2.4's, snaps over 65 (it read the side play share);
- a lasting mark moves `ABILITY_FOLLOWS`;
- `--smarts-snaps` at the set's own value (0.45) is plain `ability`, in the label and in `PlayerMemory.switches`.

In calibration:
- `career-check --grade` reads and names the rows' own aging options;
- a checkpoint is checked for its run before its people are decoded;
- `season --out` and the player-checks JSON record the options when not the default;
- `player-checks` refuses the aging flags with no development arm;
- `draftClassOptions` makes the walk's draft-class options testable.

The tests above, and §12.2.4, §12.2.6, §12.2.8, §12.3.4, the §12.9 AB3 row and §12.11 M2, were brought in line. CLAUDE.md's command list is the Orchestrator's to update (the flags on `season`, `career-check` and `player-checks`). Not changed: `season --out` still records neither `--development` nor `--injuries` (older than AB3).

**Rebased onto d8ad413 (2026-11-07).** AB0 to AB3 were rebuilt on d8ad413 (main through ADR-089 step 4 and ADR-094 to ADR-097), each step's commits picked again in order. Three conflicts were resolved, each keeping both sides, and no resolution changed what either side does:
- `docs/design/contracts.md`, the ADR-087 events line (AB0): AB0's wording and its E4/E6 `PLAYER_RETIRED` bullet, with main's two new `DEPTH_CHART_CHANGED` situations (`YOUTH_LOOK | SHAKE_UP`, ADR-094 W3) kept;
- calibration `season/main.ts` (AB3 and its review fixes): main's `--lineup-hopes` and `--mood` beside the aging flags; `--load` takes the save's switches, aging options and mood, and never lineup hopes (main's rule: they are not kept in saves);
- franchise `players/types.ts` (AB3): AB3's widened `PlayerMemory.switches`, then main's `PlayerMemory.mood`.

Two follow-ups for other threads came out of it: §12.11 M6 (trades, the career-check reader's two trade edges) and M7 (the mood step's foresight). The proofs (MEASURED, 2026-11-07, on the rebuilt AB3 before the fit-to-main notes, against d8ad413 in a separate worktree, the same commands; the fit-to-main commits change comments and this ADR only):
- **The nine season runs above are byte-identical to d8ad413**: A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; D `a6798279…`; C `036372a3…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`.
  - Eight are the values in the AB3 list above.
  - F `--load` moved with main, not with the rebase: d8ad413 gives `329818b2…` too. Its only difference from the old base's `5cb45b6f…` is `--out`'s `coaching.seats`, where ADR-094 step 5 seats the GMs a week-9 save holds. A re-play of this proof on d8ad413 or later should read `329818b2…` for F `--load`.
- **Main's new switches, byte-identical to d8ad413 as well**: `--development --injuries --lineup-hopes --out` `9f517230…`; `--development --injuries --mood --out` `299078fb…`, its week-9 `--save` `5a93437b…` and that save's `--load` `743e095c…`; and a 1-season `mood-check` of the stand-in league, tallies `8c1c8258…`.
- **The career-check rows did not move.** The d5b-t1 2-season run (arm `both`) gives rows `7ee56f89…` on the rebuilt AB1 and on the rebuilt AB3, as on the old base (2027 week 8: overall 66.67, sd 7.88, age 26.26, win spread 2.69). So main's commits did not change default play in the walk, and AB1's 4-seed, 20-season baseline stands for the new base.
- **The ability path did not move.** `season --seed homie-1 --development --injuries --aging ability` gives the AB3 review-fix tree's `--out` (`34f92aa6…`) and week-9 save (`95f89d87…`) to the byte. Its 2-season career-check on d5b-t1 gives 2027 week 8 at overall 66.49, sd 7.77, age 26.25, win spread 2.66, as in the smokes above.
- **Two carry-on gaps belong to d8ad413**, with or without `--aging ability`: the staff world's (above; it reaches the players past the playoffs), and the mood's on `--mood --load` (ADR-096's: on the default path, a week-9 save carried on gives its first different `PUBLIC_MOOD_UPDATED` on the first game day after the save, week 10 day 7; MEASURED on d8ad413's bytes).
- `pnpm verify` passed (exit 0) on the rebuilt AB3.

**AB4 built (2026-11-07; behind `aging: "ability"`).** Two changes, played only with growth on and `aging: "ability"`: rookie ages for made-up classes (§12.5), and the specialists' two years dropped (§12.2.6). At the default (`"position"`), every output is aging-r3's (e7f2164) to the byte, with growth off and with growth on (the proofs are at the end of this note). No contracts change. There is no new flag: the step rides AB3's `--aging ability` (and `--ability-rules`), which already reach both generators (`generatedLeague.ts`, the reserve pool, and `capCheck.ts` `draftClassOptions`).
- **The draw** (attributes `fictional/development.ts`).
  - `ROOKIE_AGE.draftDay` holds §12.5's draft-day shares: 20 13.0%, 21 31.5%, 22 35.4%, 23 16.6%, 24 2.9%, 25 0.6%. They are computed from REAL, with the ≤20 sliver folded into 20. The mean is 21.667, a year under REAL's 22.67, since the year turn comes before a rookie's first camp. (AB4b's refit: the field is `shares` now, beside the made-up league's own `ROOKIE_AGE_ON_53`.)
  - `drawRookieAge(rng, talentZ, rho = ROOKIE_AGE.rho)` (AB4b's refit: `drawRookieAge(rng, talentZ, table = ROOKIE_AGE)`, the table a parameter) draws through the copula `z_age = −ρ·z_talent + √(1−ρ²)·e`. The result is read through the cumulative shares by `normalCdf`. That is Numerical Recipes' `erfcc`, with fractional error under 1.2e-7; a test holds it to 1e-6 at known points.
  - `z_talent` is the man's own standard-normal talent draw, before the class's year level and the position's depth are added (CHOSEN). The depth term belongs to a position, so it stays out (R1).
  - `e` comes from his development stream's new `"age"` fork (`development/<id>` → `"age"`), beside `"growth"`, `"snaps"`, `"patience"` and `"aging"`. A fork is made by its label alone, so no other draw moves.
  - Both callers' imports (`ROOKIE_AGE`, `drawRookieAge`, `ROOKIE_YEARS_PAST_DRAFT`) are exported through attributes' index. Calibration's permitted surface is unchanged. (AB4b's refit: `ROOKIE_YEARS_PAST_DRAFT` is gone; `ROOKIE_AGE_ON_53` and the `RookieAgeTable` type are exported.)
- **The draft class** (`draftClass.ts`).
  - Today's `21 + rng.int(0, 2)` is still drawn in its place in the prospect's stream, then thrown away under `"ability"`.
  - The age is `drawRookieAge` on his `"age"` fork. With growth off, the option does nothing.
- **The made-up league** (`generate.ts`). No position is read on the ability path.
  - The age draw is today's, `21 + ageSpread` (the same `floor(|gauss|·4.5)`, capped at 36), with the specialists' `+2` dropped (`unlistedAge`).
  - A man whom that draw leaves at 22 or under is a rookie-to-be, as today. `draftFor` dates his draft line to this season, or he is undrafted with none played (`ENTRY_AGE` 22 is the literal that `draftFor` used).
  - A rookie-to-be takes `drawRookieAge` on his `"age"` fork against his own talent draw, plus `ROOKIE_YEARS_PAST_DRAFT` = 1 (CHOSEN). The league is made for its season's first day, camp (`seasonStart`), and a drafted class turns a year older between draft day and its first camp. So a made-up rookie stands where a drafted one does at his first camp: 21-26, on the REAL week-8 shares (AB4b: the class's fitted latent draw a year on, which is not REAL's shares; AB4b's refit: the league's own table, `ROOKIE_AGE_ON_53`, REAL's week-8 shares at 20-26 drawn as they stand, with no year added; see the AB4b note below). His draft line keeps today's round and pick, dated this season.
  - A rookie-to-be also gets `creditedSeasons: 0` (CHOSEN, as franchise's draft signs a rookie, ADR-085 K5). Without it, franchise's `seasonsIn` (`cutdown.ts`) reads an undrafted man with no credited seasons as `age − 22`. An undrafted made-up rookie of 24 would then count two seasons played, which moves his learning rate, his minimum salary, the cut-down's newer-player rule and his career snaps. The walk's own undrafted signees already get 0 when they sign (`draftDay.ts`), so the class path needs nothing.
  - An older man keeps the draw. His age is unchanged at every position but K, P and LS. Those three are two years younger (34-36 where today's 36 was the cap), with the draft line's year and the career snaps that follow from the age.
- **ρ is CHOSEN (fitted) at 0.57** (superseded by AB4b, which fits the shares and ρ together to the week-8 53s: ρ 0.70, then 0.78 on the refit (the 2028 class); the AB4b note below). The one tuning run:
  - It played the walk's first draft on 10 seeds (`rho-tune-1` to `-10`), set up as `runCapCheck` does on the stand-in league: its league year, the draft with `draftClassOptions`'s `aging: "ability"` class, the undrafted scramble, then the year turn. Every game was answered by a seeded coin, with no players' or coaches' steps. Nothing in the draft or the scramble reads a prospect's age, so who is drafted and who signs is the same at every ρ.
  - Each prospect's `z_talent` and `e` were replayed from the class's streams, so the gap could be read for any ρ. The replay was checked against the class's own ages at ρ 0.3, for every man.
  - MEASURED, 2026-11-07: 2,240 drafted (224 a draft; the first draft has no compensatory picks) and 4,611 undrafted signees (415-497 a draft). Mean talent z is 1.11 for the drafted and −0.03 for the undrafted signees.
  - The undrafted signees' mean age less the drafted men's, with each man's `e` integrated out:
    - 0.329 at the GUESS 0.3 (0.311 as drawn; AB4 listed 0.311 here, corrected in its review)
    - 0.542 at 0.50
    - 0.595 at 0.55
    - **0.616 at 0.57**
    - 0.627 at 0.58
    - 0.648 at 0.60
  - The seed-to-seed sd is 0.022, so the 10-seed mean's SE is about 0.007. As drawn on those seeds, the gap at 0.57 is 0.602.
  - 0.57 is the value nearest REAL 0.62 to two places.
  - The undrafted signees sit at the class's own mean (21.66 on draft day at every ρ); the link makes the drafted younger (21.05 at 0.57).
- **What it moves** (MEASURED; the seeds named).
  - The class: 20 classes of `DRAFT_CLASS_SIZE`, seeds `rookie-age-1` to `-20`, 18,000 prospects.
    - Shares: 20 13.50%, 21 31.47%, 22 34.97%, 23 16.52%, 24 2.96%, 25 0.58%. Every share is within 0.5 points of its target.
    - The mean is 21.657; K, P and LS alone are 21.648 (982 men).
  - The draft-free check: below the round-7 talent cut (the top 7 × 32 by talent), prospects run 0.939 years older (`"position"`: −0.018).
    - §12.5 said "about 0.6" here, which one ρ cannot give together with the after-draft 0.62. Below the cut are the undrafted who sign, but also those who go home, who are the least talented and the oldest, so the gap is wider: 0.933 (MEASURED, by numerical integration of the copula at ρ 0.57). It would be 0.592 at ρ 0.36, where the after-draft gap is only 0.393 (0.382 as drawn).
    - The fit follows the after-draft target, as §12.5 and the plan ask. The attributes test holds 0.85-1.02 (AB4's band; AB4b's refit holds 1.73 ± 0.06, what its table gives). That band is a change of §12.5's target, so it is written there as amendment AM-AB4-1, for the orchestrator to ratify (superseded by the orchestrator's ruling, 2026-11-08; §12.5).
  - After the draft (calibration `rookieAges.test.ts`, seeds `rookie-ages-1` and `-2`, a year past draft day):
    - 448 drafted, mean 22.03; 868 undrafted signees, mean 22.66; the undrafted are 0.631 older (0.670 and 0.596 by seed).
    - The test holds 0.51-0.73 (AB4's band, on the after-draft gap; replaced by AB4b's test on the week-8 53s, the AB4b note below): REAL 0.62 ± 2 SEs of a two-seed gap (about 0.056), tightened in the AB4 review from 0.45-0.80 (CHOSEN). By the tuning table it fails a ρ under about 0.47, and the GUESS 0.3 (0.324 when the review planted it). Inside the band it checks the link's size, while attributes' pin of `ROOKIE_AGE.rho` holds the fit. At the default aging the gap is under 0.15.
  - The made-up league (20 leagues `ages-1` to `-20`, 32 teams, season 2027, growth on), against `"position"` in parentheses:
    - mean age 24.50 (24.22);
    - rookies-to-be 34.4% of the league (32.4%; the specialists who were 23-24 join them);
    - the rookies' mean age 22.65 (21.49; REAL week-8 rookies 22.67), with the undrafted among them 0.80 older than the drafted;
    - K, P and LS 24.51 (26.10);
    - the share 22 or under 15.6% (32.4%).
- **A consequence for the rookie-age, share-22 and age-league rows (flag for AB9).**
  - §12.5's shares are those of REAL rookies on week-8 53s, most of them drafted (1,442 of 1,891). Here they are drawn for the whole class.
  - With the link, the drafted run about 0.6 years under the class mean, so the rookies on week-8 53s come out younger than REAL. In the smoke below: 22.10-22.14 against 22.67; 68-70% of rookies at 22 or under against 44.5%.
  - The league's share 22 or under rises to 15-17% (REAL 8.85%), and age-league falls about 0.15-0.2 years with each class.
  - Matching the 53's rookies to REAL would mean drawing the class about half a year older than REAL's 53 shares. That would also move the made-up league's rookies-to-be and the draft-free check. AB4's builder left this tuning choice to AB9. The AB4 review moved it into §12.5 as an open choice for the orchestrator before AB4 merges: (a) defer to AB9 as AB9-R1, or (b) re-target now. The orchestrator took (b) on 2026-11-08; it is done as AB4b (the note below).
- **Tests.**
  - attributes `draftClass.test.ts` (9 new):
    - the table (shares, the fold, the mean, ρ 0.57);
    - the 20 classes' shares within ±1 pt;
    - every non-age field deep-equal to `"position"` (20 classes, and one sized class with names taken);
    - `"position"`, the default and growth off each give main's whole class (the a7a6a66 pins);
    - each age is `drawRookieAge` on his `"age"` fork against his replayed talent draw;
    - the same seed gives the same class, and a smaller class moves no one's age;
    - the draft-free check;
    - `drawRookieAge`: whole years 20-25, ρ 0 ignores talent, the default ρ, and a man 2 sd above is 1.9-2.7 years younger than one 2 sd below;
    - `normalCdf`;
    - the grep (no position, specialist, `bio` or K/P/LS in the age code), and K/P/LS drawing the class's ages.
  - attributes `generate.test.ts` (8 new):
    - each man paired with himself;
    - the specialists' two years kept on the position path (default, `"position"`, and growth off byte-identical with `aging: "ability"`);
    - the two years dropped under `"ability"`: older men are the same age at every position but K, P and LS, and two years younger there, with the draft year moved to match and the rest of the line unchanged; no position shows in the ages;
    - the rookies-to-be are exactly today's draw at 22 or under, with today's round, pick or undrafted status, dated this season, no credited seasons and no snaps;
    - their ages are within ±1 pt of each share a year on, each from his `"age"` fork, and the undrafted among them are older;
    - every non-age field is `"position"`'s;
    - determinism, and fewer teams;
    - the grep of `abilityAge`, `ageSpread` and `ENTRY_AGE`.
  - attributes `development.test.ts`: AB2's "move no other stream" test now takes off the ages and what follows from them (age, draft line, credited seasons, career snaps) beside the shifts. It checks growth and patience for everyone, and career snaps for every man but K, P and LS.
  - calibration `rookieAges.test.ts` (new, 2 tests, about 75 s alone and about 2 minutes under load): the after-draft gap under `"ability"`, and none at the default.
  - AB4 review: `generate.test.ts`'s replay now recovers each man's slot exactly. The man's slot is the one whose replayed measurements are his. The test then checks his age against `drawRookieAge` exactly, as `draftClass.test.ts` does, where it had checked only that one of his position's slots could give it. A reversed link (`−z_talent`), planted, fails it.

**Proofs** (MEASURED, against e7f2164 in a temporary worktree, the same commands; `scratchpad/ab4/inertness.md` in the session).
- **The nine season runs are byte-identical.** The sha256 of each out or save file:
  - A: `63febe8b…`
  - B save: `66108c69…`
  - B load: `8f7f112a…`
  - D: `a6798279…`
  - C: `036372a3…`
  - E: `a3b82c8b…`
  - F save: `e1dafb12…`
  - F load: `329818b2…`
  - G: `4a51db00…`
  - F's load differs from the AB3 list's `5cb45b6f…`, which predates the r1-r3 rebase; both trees here agree.
- **The 2-season career-check** of d5b-t1 (arm `both`) gives rows sha256 `7ee56f89…` on both trees. The builds are `57a8f982bd1aa932` and `5caab1bee8f27343`, with no `aging` key in either record.
- **The smoke**: career-check d5b-t1, arm `both`, 3 seasons, `--aging ability`, on both trees. r3 at `--aging ability` repeats AB3's smoke to the digit. The rows are from the week-8 53s counted like the NFL; r3 is in parentheses, then REAL.

  | Row | 2027 | 2028 | REAL |
  |---|---|---|---|
  | rookie-age (whole years) | 22.14 (22.95) | 22.10 (23.01) | 22.67 |
  | share 22 or under | 15.2% (8.7%) | 17.3% (5.8%) | 8.85% |
  | age-league | 26.01 (26.16) | 25.70 (26.04) | 26.18 |
  | undrafted share | 27.4% (27.4%) | 26.7% (26.8%) | 27.4% |

  - In 2028, the plain week-8 overall is 66.49, sd 7.56, age 25.77 and win spread 2.25 (AB3: 66.42, 7.69, 26.10, 2.10).
  - The 2027 rookies are 21 24.6%, 22 43.0%, 23 26.9%, 24 4.9%, 25 0.6% (REAL 12.8, 31.5, 35.4, 16.6, 2.9).
  - D7, read in the AB4 review from the same two smoke records (`rows.draft.starterRate`, the walk's drafts of 2027-29, 96 to 331 player-seasons a band). Starter rate by round band 1 / 2 / 3 / 4-7: 0.708 / 0.552 / 0.495 / 0.290 (r3 0.688 / 0.490 / 0.475 / 0.302; REAL `NFL_DRAFT` 0.635 / 0.512 / 0.410 / 0.239). It is up in rounds 1-3 and slightly down in 4-7, on one seed (MEASURED).
  - The undrafted row (undrafted rookies older) cannot be read from this smoke. The record carries no drafted/undrafted split of rookie ages; it has only the undrafted share, which did not move. The only measure of the gap is the calibration test's 0.631 (REAL 0.62). That counts the offseason signees a year past draft day, not the week-8 53s that REAL counts. AB9-R1 (§12.5) adds the split to the week-8 reader (done in AB4b, rows version 7; the note below).
  - `season --seed homie-1 --development --injuries --aging ability` plays to its champion on both trees. Its players' mean age is 24.44 (r3 24.14), 22 or under 16.3% (33.7%), and K, P and LS 24.00 (25.46).

**AB4b built (2026-11-08; the orchestrator's ruling on §12.5, behind `aging: "ability"`).** The class's draft-day shares and ρ are fitted together so that the rookies a made-up class puts on the week-8 53s land on REAL's, and the week-8 reader splits rookie ages by draft status. At the default (`"position"`) every season output is aging-r3's (b3b6500) to the byte, with growth off and with growth on; the career check's rows are equal but for the new split and the version (the proofs are at the end of this note). No contracts change and no new flag. Nothing on the path reads a man's listed position.
- **What changed.** `ROOKIE_AGE` (`development.ts`): draft-day shares 20 4.9%, 21 16.1%, 22 30.0%, 23 29.2%, 24 12.1%, 25 7.7% (mean 22.506), ρ 0.70. Both CHOSEN (fitted); they are a latent, not REAL numbers. `drawRookieAge`, its streams and the made-up league's use of it are AB4's, unchanged. (Refit, on the orchestrator's rulings: 20 4.6%, 21 14.3%, 22 26.5%, 23 28.1%, 24 13.9%, 25 12.6%, mean 22.702, ρ 0.78, fitted on the 2028 class; the made-up league has its own table; the refit's part at the end of this note.)
- **The target** (REAL, `NFL_CAREERS.weekEight.rookieAge`, 2018-24): 1,891 rookies on week-8 53s; whole years 20 and under 0.16%, 21 12.8%, 22 31.5%, 23 35.4%, 24 16.6%, 25 2.9%, 26 and over 0.6%, mean 22.67; fractional, 1,442 drafted at 23.01 and 449 undrafted at 23.63, a gap of 0.62.
- **Whole years against fractional ages** (CHOSEN; an assumption, not checked). The sim's ages are whole years, and REAL has no whole-year split by status. The sim's whole-year gap is set beside REAL's fractional gap with no offset: if both groups' birthdays fall alike across the year, taking whole years takes the same from each (REAL's pooled 23.158 − 22.671 = 0.487), and the gap is unchanged. The grader shows each group's REAL whole-year mean as its fractional mean less 0.487 (COMPUTED: drafted 22.52, undrafted 23.15).
- **The basis.** The career check's own walk: `runCapCheck` on the stand-in league, arm `both` (growth and injuries on, `aging: "ability"`), the real engine, the players' and coaches' steps. It is read at week 8, day 1 of 2027, where the walk's first made-up class (ids `d:2027:`) is in its first season; 2026's rookies are the file's real men. The 53s are counted like the NFL (a man in the LONG or MAJOR injury band left out). The real engine is used, not coin games, so the reading is the career check's own and the engine choice cannot move who makes the 53. Checked: on d5b-t1 at AB4's table, the tool reads n 309, mean 22.139, 21 24.6%, 22 43.0%, 23 26.9%, 24 4.9%, 25 0.6%, the AB4 smoke's 2027 row to the digit.
- **The fit** (a scratch tool, not committed). Each run records every man of the class: his talent draw z and his age draw e, replayed from the class's streams (0 of 33,350 men differ from the replay), his draft status, and whether he is on a week-8 53 counted like the NFL. The six shares are solved at a fixed ρ so that the week-8 rookies hit REAL's whole-year shares (the 20-and-under sliver folded into 21, since draft day is a year under week 8), and ρ is solved for the 0.62 gap.
  - Keeping reads age a little. A logit of being on a week-8 53 against status, talent and age gives −0.067 a year (SE 0.020; signed class men of runs b1 and b2): a younger man is kept a little more often, since the cut-down's judging counts his growth ahead. A plain replay (each man kept or not as he was) would miss that. So the fit uses the model (keeping as the logit gives it, at each man's own age under the trial table), with the replay beside it. The replay fits ρ about 0.015 lower.
- **The runs** (MEASURED; 24 seeds each, the 2027 class's rookies on the week-8 53s counted like the NFL; seed SEs are of the 24-seed mean):

  | Run | Table | Seeds | n | Mean | 21 / 22 / 23 / 24 / 25 / 26+ (%) | Drafted | Undrafted | Gap |
  |---|---|---|---|---|---|---|---|---|
  | b0 | AB4's (ρ 0.57) | `ab4b-fit-1` to `-24` | 6,379 | 22.130 | 25.8 / 41.8 / 26.6 / 5.4 / 0.4 / 0.0 | 22.010 | 22.356 | 0.347 |
  | b1 | b0's fit, rounded (ρ 0.72; 4.7 / 15.6 / 29.2 / 29.2 / 12.6 / 8.7) | `ab4b-check-1` to `-24` | 6,309 | 22.674 | 12.9 / 31.1 / 36.0 / 16.6 / 2.8 / 0.6 | 22.431 | 23.136 | 0.705 (SE 0.030) |
  | b2 | the code's (ρ 0.70) | `ab4b-final-1` to `-24` | 6,370 | 22.691 (SE 0.015) | 12.6 / 31.2 / 35.2 / 17.1 / 3.2 / 0.6 | 22.485 | 23.076 | 0.591 (SE 0.020) |
  | REAL | | 2018-24 | 1,891 | 22.671 | 13.0 / 31.5 / 35.4 / 16.6 / 2.9 / 0.6 | (22.52) | (23.15) | 0.623 |

  - The fit on b0 (model): ρ 0.723, shares 4.72 / 15.59 / 29.18 / 29.23 / 12.64 / 8.65; b1 played it rounded. Its gap came out high, so b0 and b1 were pooled and refitted: ρ 0.705, shares 4.86 / 16.05 / 29.83 / 29.25 / 12.20 / 7.81. The code takes ρ 0.70 and the shares the model gives at it, rounded to a tenth of a point (CHOSEN).
  - b2 played the code's values on 24 seeds that no fit had seen, 3 seasons a seed. Every 2027 share is within 0.5 points of REAL's; the mean is 0.02 over REAL's (1.4 SE), and the gap 0.03 under (1.6 SE).
  - Refitted on b1 and b2 together (48 seeds, model): ρ 0.702, shares 4.96 / 16.32 / 30.04 / 29.10 / 11.98 / 7.59, each within 0.25 points of the code's. The fit has settled.
  - 2026's rookies (the file's real men) read the same at every table: n 5,827 over b2's seeds, mean 22.945, drafted 22.78, undrafted 23.55, gap 0.77. The stand-in file's rookies run older than REAL's (`reports/standin-recount.md`).
- **The second class** (2028, read in b2; MEASURED, not fitted): mean 22.684 (SE 0.014); 21 12.3%, 22 30.6%, 23 37.1%, 24 17.0%, 25 2.5%, 26 and over 0.5%; drafted 22.546 (4,597), undrafted 23.058 (1,692), gap 0.512 (SE 0.024). From the second draft on, compensatory picks make the drafted more and the undrafted fewer. The gap falls about 0.08 and the 23 share is 1.7 points over. Flag for AB9: the 20-season grade reads the later classes, where the walk's league has become its own; a fit on the 2028 class alone (model) would take ρ 0.78 and draft-day shares 4.7 / 14.6 / 26.9 / 28.2 / 13.6 / 11.9 (mean 22.67), a stronger link and an older table than the first class wants. One table may not meet every class; the fit here is on the first, as the ruling's plan asks. (The orchestrator then ruled the fit onto this class, R1; the refit's part below.)
- **The made-up league** (MEASURED; 8 leagues `ab4b-gen-1` to `-8`, the season command's league with `--development --injuries --aging ability`, 32 teams, read at league start and at week 8 of its first season counted like the NFL). The rookies-to-be keep the class's draw a year on (`ROOKIE_YEARS_PAST_DRAFT`), as the ruling keeps one draw. Every one of them starts on a 53, with no cut-down, so they take the class's whole latent draw and run older than REAL's week-8 rookies. AB4's table, then AB4b's:
  - rookies-to-be: 34.6% of the 53s at start under both;
  - the rookies at week 8: mean 22.72, then 23.58 (REAL 22.67); the undrafted older by 0.81, then 1.20; 21 11.9%, then 4.2%; 22 30.7%, then 15.0%; 23 35.6%, then 30.3%; 24 17.5%, then 28.9%; 25 3.5%, then 13.0%; 26 and over 0.6%, then 8.7%;
  - the league at start: mean age 24.54, then 24.83 (REAL 26.18; `"position"` 24.22 by AB4's 20 leagues); 22 or under 15.0%, then 6.7% (REAL 8.85%).
  - A table of the league's own would put its rookies back on REAL. It is not built here, since the ruling keeps one draw; it is for the orchestrator. (The orchestrator ruled it, R2; built in the refit's part below.)
- **The draft-free check** (attributes, 20 classes `rookie-age-1` to `-20`): prospects below the round-7 talent cut run 1.430 years older (COMPUTED, by integrating the copula against the fitted table) and 1.440 (MEASURED; seed SE 0.022). The test holds 1.43 ± 0.06 (CHOSEN, about 2.8 SE). AM-AB4-1 is superseded. AB4's table gave 0.933 here. (Refit's table: 1.730 COMPUTED, 1.747 MEASURED.)
  - The class shares over the 20 classes: 20 5.32%, 21 16.26%, 22 30.43%, 23 28.29%, 24 11.90%, 25 7.81%, mean 22.486; K, P and LS 22.481 (982 men). A man 2 sd above is 3.364 years younger than one 2 sd below (COMPUTED 3.37; the test holds 3.37 ± 0.2).
- **The reader and the grader** (rows version 7, check version 7). `RosterPicture.rookieAgeByDraft` splits `rookieAge` by draft status: drafted (a draft line) and undrafted (any other; from the AB4 review of the refit, `"UDFA"`, as `undraftedShare` reads it, and a rookie still `"PROSPECT"` on a 53, which never happens, is refused rather than counted either way). Each tally is read as `rookieAge` is, and the two sum to it. Every week-8 picture carries it: the file's, and each season's week 8, counted plainly, like the NFL, and on the weeks-left variant. `rookieAge`'s own JSON is unchanged. `checkRecordVersion` refuses version-6 records beside version 7, so the v6 baseline (build `6b118e35f8d06440`) is graded from a version-6 tree. The grader's rookie-age row (on the 53s counted like the NFL) gains four checks:
  - drafted and undrafted, mean age in whole years, in the first window, against REAL's fractional means less 0.487, ±0.3 years (SE sd/√n);
  - undrafted less drafted, in the first window and the later one beside it, against REAL's 0.62, ±0.2 years (CHOSEN; SE sd·√(1/n_D + 1/n_U)).
  - Each seed's men are pooled over the window's seasons, as the row's own mean is. The row is reported, as before; it gates nothing.
- **Tests.**
  - attributes `draftClass.test.ts`: the table pinned (the shares, the sum, the mean 22.506, ρ 0.70); the 20 classes within ±1 pt of it; the draft-free check at 1.43 ± 0.06; `drawRookieAge`'s ±2 sd at 3.37 ± 0.2.
  - calibration `rookieAges.test.ts`: its first test now plays the career check's walk to week 8 of 2027 on `rookie-ages-1` and `-2` and reads the class's rookies with the career check's reader, counted like the NFL. MEASURED: 477 rookies (340 drafted, mean 22.45; 137 undrafted, 23.18), mean 22.66, the undrafted 0.73 older (0.79 and 0.68 by seed). It holds the mean at 22.57-22.77 and the gap at 0.48-0.76: REAL ± 2 SEs of a two-seed reading, from b2's seed sds (0.074 and 0.099; CHOSEN). AB4's table fails both. The test plays two walks of about 2 minutes each, and took 5.4 minutes under load. The default-aging test is unchanged.
  - calibration `careerCheck.test.ts`: the split on a hand-made picture, plain and counted like the NFL, with the parts summing to the whole. `careerGrade.test.ts`: the new checks, their references and SEs, and pooling over a window's seasons, not averaging. `careerCheckRun.test.ts`: version 7, with 6 refused.
  - Every default-path test is unchanged.

**Proofs** (MEASURED, against b3b6500 in a temporary worktree, the same commands; `scratchpad/ab4b/inertness.md` in the session).
- **The nine season runs are byte-identical** at the default aging (sha256 of each out or save file, the same on both trees): A `63febe8b…`, B save `66108c69…`, B load `8f7f112a…`, D `a6798279…`, C `036372a3…`, E `a3b82c8b…`, F save `e1dafb12…`, F load `329818b2…`, G `4a51db00…`. These are AB4's own nine.
- **The 2-season career-check** of d5b-t1 (arm `both`, the default aging): b3b6500's rows sha256 `7ee56f89…`. AB4b's rows differ only in the version (6, then 7) and the new `rookieAgeByDraft` on each of the seven week-8 pictures (the file's, and `week8`, `week8Nfl` and `week8NflWeeksLeft` of both seasons). With those taken out and the version set back to 6, AB4b's rows hash to `7ee56f89…`. Outside the rows only the record's version, the build (`5374eeb63ff53a17`, then `86130b06b17b7c91`) and the seconds differ; neither record has an `aging` key. At the default aging the 2027 class's split shows no link: drafted 22.98 (184), undrafted 22.96 (109).
- **The smoke**: career-check d5b-t1, arm `both`, 3 seasons, `--aging ability` (one seed). On the week-8 53s counted like the NFL; AB4's smoke, then r3's, in parentheses; then REAL.

  | Row | 2027 | 2028 | REAL |
  |---|---|---|---|
  | rookie-age (whole years) | 22.69 (22.14, 22.95) | 22.57 (22.10, 23.01) | 22.67 |
  | undrafted less drafted | 0.41 (0.34, none) | 0.59 (not recorded) | 0.62 (fractional) |
  | share 22 or under | 10.0% (15.2%, 8.7%) | 10.7% (17.3%, 5.8%) | 8.85% |
  | age-league | 26.09 (26.01, 26.16) | 25.98 (25.70, 26.04) | 26.18 |
  | undrafted share | 27.4% (27.4%, 27.4%) | 26.5% (26.7%, 26.8%) | 27.4% |

  - The 2027 rookies are 21 12.5%, 22 29.9%, 23 38.6%, 24 15.1%, 25 3.2%, 26 0.6% (REAL 13.0, 31.5, 35.4, 16.6, 2.9, 0.6). The split: drafted 22.52 (189), undrafted 22.93 (122) in 2027; drafted 22.38 (188), undrafted 22.98 (86) in 2028. AB4's 2027 split (0.34) is read from the same walk by AB4b's tool, since its record has none. One seed's gap has a seed sd of about 0.10 (b2), so 2027's 0.41 is about two sds under b2's mean and 2028's 0.59 is on it.
  - D7 (`rows.draft.starterRate`, the walk's drafts of 2027-29), round band 1 / 2 / 3 / 4-7: 0.698 / 0.552 / 0.446 / 0.320 (AB4 0.708 / 0.552 / 0.495 / 0.290; r3 0.688 / 0.490 / 0.475 / 0.302; REAL 0.635 / 0.512 / 0.410 / 0.239). One seed; within its noise of AB4's.
  - In 2028, the plain week-8 overall is 66.50, sd 7.68, age 26.03 and win spread 2.37 (AB4: 66.49, 7.56, 25.77, 2.25).
  - The rookie-age and age-league rows are back near REAL and r3. Share-22 is 1-2 points over REAL, where AB4's was 6-8 points over.

**AB4b's refit (2026-11-08; the orchestrator's rulings R1 and R2 on AB4b's two flags, §12.5; behind `aging: "ability"`).** The class's table is refitted on the steady-state class (2028), and the made-up league gets a table of its own. At the default (`"position"`) every season output is still b3b6500's to the byte, with growth off and with growth on, and the career check's rows are AB4b's to the byte (the proofs are at the end of this part). No contracts change, no new flag and no version bump. Nothing on the path reads a man's listed position.
- **What changed.**
  - `ROOKIE_AGE` (the class maker's table, `draftClass.ts`): draft-day shares 20 4.6%, 21 14.3%, 22 26.5%, 23 28.1%, 24 13.9%, 25 12.6% (mean 22.702), ρ 0.78. Both CHOSEN (fitted on the 2028 class). Its `draftDay` field is renamed `shares`.
  - `ROOKIE_AGE_ON_53` (new; the generator's table, `generate.ts`): REAL's week-8 shares, copied: 20 and under 0.2%, 21 12.8%, 22 31.5%, 23 35.4%, 24 16.6%, 25 2.9%, 26 and over 0.6% (REAL; as rounded they sum to 1.000, so nothing is normalized), and ρ 0.46 (CHOSEN, fitted). A rookie-to-be's age is drawn as his age on the league's first day, which holds to week 8, so no year is added: `ROOKIE_YEARS_PAST_DRAFT` is gone.
  - `drawRookieAge(rng, talentZ, table = ROOKIE_AGE)` keeps its streams and its copula and takes the table as a parameter (the type `RookieAgeTable`, exported with `ROOKIE_AGE_ON_53`); each caller names its table.
  - The grader's rookie-age row gains the drafted share of the rookies, in the first window and in the later one beside it, against REAL's 76.3% (1,442 of 1,891), ±5 points (CHOSEN; binomial SE), reported. It reads the counts that the version-7 split already carries, so there is no version bump.
- **The cause** (R1's check; MEASURED, run r1fit, 24 seeds `ab4r-fit-1` to `-24`, 3-season walks). The walk's 2027 draft has 224 picks (223 on one seed), none of them compensatory. Its 2028 draft has 256 (255 on one seed), 32 of them compensatory, placed after each round's 32nd pick, in rounds 3 to 7 (10.1, 8.0, 10.7, 3.3 and 0.0 a seed).
  - The regular picks are kept on a week-8 53 at the same rate both years (76.7% of 5,375, then 76.2% of 5,374), the compensatory picks at 72.4% (of 768), and the undrafted less often in 2028 (19.4% of 11,173, then 16.4% of 10,536).
  - So the drafted share of the rookies on the 53s goes from 65.6% (seed SE 0.7) to 72.9% (0.6). With the compensatory picks counted as undrafted, 2028's is 64.2%, 2027's level. In b2 it went from 65.1% to 73.1%. The compensatory picks are the cause.
  - The gap falls from 0.709 to 0.593 (SEs 0.023 and 0.024). The regular picks average 22.43 both years. The 556 compensatory picks on the 53s are older (22.65) and lift the drafted mean by 0.02. The undrafted fall by 0.09 (23.14, then 23.05): there are fewer of them, and those kept are more talented (mean talent draw 0.46, then 0.51). With the compensatory picks counted as undrafted, the 2028 gap is 0.523.
- **R1, the fit** (model mode, as AB4b's; the 2028 class's rookies on the week-8 53s counted like the NFL, read at week 8 of the walk's third season). 48 seeds: b2's 24 (`ab4b-final-1` to `-24`, played at AB4b's table, ρ 0.70) and r1fit's 24 (played at AB4b's flagged 2028-alone fit, rounded: ρ 0.78; 4.7 / 14.6 / 26.9 / 28.2 / 13.6 / 12.0). As played, pooled: n 12,664, mean 22.649 (seed SE 0.011), gap 0.552 (seed SE 0.018). 0 of 33,356 class men differ from the replay. The keep logit (the class's signed men) has age at −0.100 a year (SE 0.024) for the undrafted and −0.030 for the drafted (D·age +0.070, SE 0.035).
  - The model's fit: ρ 0.784, shares 4.55 / 14.25 / 26.33 / 28.10 / 13.92 / 12.85 (mean 22.712). The replay beside it: ρ 0.753, shares 4.72 / 15.10 / 27.89 / 28.61 / 13.16 / 10.51.
  - The code takes ρ 0.78 (rounded to 0.01) and the shares the model gives at 0.78 (4.56 / 14.32 / 26.47 / 28.15 / 13.86 / 12.64), rounded to a tenth of a point; they sum to 100.0 (CHOSEN).
  - What the code's table should give on those 48 seeds (model): 2028 mean 22.666, gap 0.618; 2027 mean 22.705, gap 0.725. The replay expects gaps of 0.667 and 0.767.
- **R1, the confirm and the drift** (MEASURED). The confirm: 24 seeds that no fit saw (`ab4r-conf-1` to `-24`), 3-season walks at the code's table. The drift: 8 more (`ab4r-drift-1` to `-8`), 4-season walks, reading 2029 beside 2028. The class's rookies on the week-8 53s counted like the NFL, pooled over a run's seeds; seed SEs in parentheses. "21" holds the 20-and-under sliver.

  | Run | Table | Seeds | Class | n | Mean | 21 / 22 / 23 / 24 / 25 / 26+ (%) | Drafted | Undrafted | Gap | Drafted share |
  |---|---|---|---|---|---|---|---|---|---|---|
  | b2 (before) | AB4b's (ρ 0.70) | 24 | 2027 | 6,370 | 22.691 (0.015) | 12.6 / 31.2 / 35.2 / 17.1 / 3.2 / 0.6 | 22.485 | 23.076 | 0.591 (0.020) | 65.1% (0.8) |
  | b2 (before) | AB4b's | 24 | 2028 | 6,289 | 22.684 (0.014) | 12.3 / 30.6 / 37.1 / 17.0 / 2.5 / 0.5 | 22.546 | 23.058 | 0.512 (0.024) | 73.1% (0.7) |
  | r1fit | AB4b's flagged fit (ρ 0.78) | 24 | 2027 | 6,287 | 22.675 (0.017) | 13.1 / 31.3 / 35.7 / 15.8 / 3.3 / 0.9 | 22.431 | 23.141 | 0.709 (0.023) | 65.6% (0.7) |
  | r1fit | the same | 24 | 2028 | 6,375 | 22.615 (0.015) | 14.1 / 32.1 / 35.3 / 15.6 / 2.4 / 0.5 | 22.454 | 23.047 | 0.593 (0.024) | 72.9% (0.6) |
  | confirm (after) | the code's (ρ 0.78) | 24 | 2027 | 6,251 | 22.679 (0.012) | 13.1 / 31.5 / 34.9 / 16.2 / 3.1 / 1.1 | 22.436 | 23.161 | 0.725 (0.027) | 66.4% (0.6) |
  | confirm (after) | the code's | 24 | 2028 | 6,290 | 22.670 (0.015) | 12.8 / 31.3 / 35.9 / 16.8 / 2.6 / 0.6 | 22.484 | 23.166 | 0.682 (0.031) | 72.8% (0.8) |
  | drift (after) | the code's | 8 | 2027 | 2,072 | 22.689 (0.034) | 12.5 / 32.0 / 34.4 / 16.7 / 3.6 / 0.7 | 22.457 | 23.132 | 0.675 (0.056) | 65.6% (1.5) |
  | drift (after) | the code's | 8 | 2028 | 2,215 | 22.717 (0.020) | 11.5 / 31.5 / 35.1 / 18.3 / 2.9 / 0.7 | 22.550 | 23.155 | 0.605 (0.052) | 72.4% (1.3) |
  | drift (after) | the code's | 8 | 2029 | 2,368 | 22.713 (0.022) | 12.3 / 31.5 / 34.0 / 17.7 / 3.5 / 0.9 | 22.508 | 23.187 | 0.680 (0.041) | 69.8% (1.0) |
  | REAL | | 2018-24 | | 1,891 | 22.671 | 13.0 / 31.5 / 35.4 / 16.6 / 2.9 / 0.6 | (22.52) | (23.15) | 0.623 | 76.3% |

  - 2028, the class fitted on. The mean is on REAL's (22.670 against 22.671), and every share is within 0.5 points. The gap, 0.682, is 0.06 over REAL's 0.62 (1.9 SE) and over the fit's expected 0.618 (2.1 SE). r1fit, at nearly the same table (ρ 0.78, every share within 0.6 points of the code's), read 0.593 on its own seeds; the two seed sets together read 0.637 (seed SE 0.021, 48 seeds). The confirm's gap is about what its own kept men give at the code's table with their age draws integrated out (0.701 expected, 0.682 as played), so the difference from the fit lies in who was kept, not in their age draws. The confirm's kept undrafted are a little less talented (mean talent draw 0.455, against 0.486 in b2 and 0.510 in r1fit), and the keep model's age term, which expected the higher ρ to cut the older undrafted and take 0.05 off the gap, did not show. Pooling the confirm with the fit's 48 seeds (72 seeds, model) refits to ρ 0.775 and shares 4.60 / 14.49 / 26.75 / 28.23 / 13.72 / 12.21, each within 0.4 points of the code's (the replay: ρ 0.746). The table is not changed: the pooled fit is within its rounding and noise of the code's (its ρ on the edge between 0.77 and 0.78), and the confirm is within 2 SE of REAL. Flag for AB9: the 20-season grade's windows read classes like 2028's, where the model expects 0.62 and the confirm read 0.68; and the drafted share (below) runs under REAL's and may fall with each class.
  - 2027, the first draft's known exception (MEASURED, the confirm). The mean is on REAL's (22.679), and every share is within 0.5 points. The gap is 0.725, 0.10 over REAL's (3.8 SE), and the drafted share 66.4% (REAL 76.3%; 2028 72.8%). The first draft has no compensatory picks, so more of its rookies on the 53s are undrafted, and those run older. The fit expected 0.725 for it, to the digit. The table is not split by year (R1).
  - 2029 beside 2028 (the drift; MEASURED). The mean holds (22.713, against 22.717; the paired difference −0.003, SE 0.037), and every share is within 1.1 points of 2028's and within 1.4 of REAL's. The gap reads 0.680, against 0.605 (the paired difference +0.085, SE 0.084: within its noise). The walk keeps more rookies in 2029 (296 a seed, against 277): regular picks at 82.4% (79.1% in 2028), undrafted at 20.1% (17.9%). Its compensatory picks sit later (rounds 5 to 7 hold 22.8 of the 32, against 16.2) and are older (22.92, against 22.64). Nothing here asks for a table by year, and the table is not split.
  - The drafted share. In 2028 it is 72.8%, 3.5 points under REAL's 76.3% and inside the grader's ±5 points; the compensatory picks bring it there, and the table does not move it (b2 73.1%, r1fit 72.9%). In 2029 (the drift) it is 69.8%, 6.5 points under, just outside the ±5 points (the paired fall from 2028, 2.6 points, has an SE of 2.0). In 2027 it is 66.4% (the confirm). The AB4 review of the refit read 69.3% in 2028 on two unseen seeds of its own (MEASURED by the review).
  - Flag for AB9, beside the gap: the drafted share. It runs under REAL's in every class read (66.4% in 2027, 72.8% in 2028, 69.8% in 2029, against 76.3%), and may fall from 2028 to 2029, though that fall is within about 1.3 SE of none. The table does not move it, and every mean and gap the fit targets rests on that mix of drafted and undrafted. So a later-window drafted share under the grader's band (71.3%) is a known open item when AB9 reads it, not a surprise; its cause (the walk keeps more undrafted rookies, or keeps fewer picks, than the NFL) is not looked into here.
  - 2026's rookies are the file's real men; they read the same at every table (n 5,860 over the confirm's seeds and 5,850 over r1fit's, gap 0.78 on both).
- **R2, the made-up league's own table** (MEASURED; the season command's league with `--development --injuries --aging ability`, the real engine, the coaching world and the reserve pool, 32 teams; read at its start and at week 8 of its first season, counted like the NFL). Every rookie-to-be starts on a 53. His talent draw is replayed from his slot's stream (matched by his measurements) and his age draw from his `"age"` fork; in every run, 0 men differ from the replay.
  - The fit (g1; 16 leagues `ab4r-genfit-1` to `-16`, played at ρ 0.45). As played, the week-8 rookies' mean is 22.668 and the gap 0.592 (league SE 0.026). The model (keeping against status, talent and age) fits ρ 0.464, and the replay 0.462. The gap moves 1.37 for each unit of ρ, so ρ's SE is about 0.006 (the expected gap's league SE, 0.0085, over 1.37). The code takes ρ 0.46 (CHOSEN, rounded to 0.01).
  - The confirm (g2; 16 leagues that the fit never saw, `ab4b-gen-1` to `-16`, at ρ 0.46). At week 8: n 8,408, mean 22.692 (league SE 0.013); 20 0.3%, 21 12.3%, 22 30.7%, 23 35.8%, 24 17.2%, 25 3.2%, 26 and over 0.6%; drafted 22.515, undrafted 23.158, a gap of 0.643 (league SE 0.020), 0.02 over REAL's (1.0 SE); drafted share 72.5%. The 32 leagues together refit to ρ 0.456 (model; replay 0.458), so 0.46 stands; their gap's SE is 0.017.
  - Before and after, on the same 8 leagues (`ab4b-gen-1` to `-8`): AB4's table, AB4b's, then the league's own.

    | Row | AB4 (the class's draw at ρ 0.57, a year on) | AB4b (the class's draw at ρ 0.70, a year on) | Refit (the league's own, ρ 0.46) | REAL |
    |---|---|---|---|---|
    | week-8 rookies' mean | 22.72 | 23.58 | 22.71 | 22.67 |
    | 20 / 21 / 22 / 23 / 24 / 25 / 26+ (%) | 0.0 / 11.9 / 30.7 / 35.6 / 17.5 / 3.5 / 0.6 | 0.0 / 4.2 / 15.0 / 30.3 / 28.9 / 13.0 / 8.7 | 0.2 / 12.0 / 30.5 / 35.7 / 17.7 / 3.4 / 0.6 | 0.2 / 12.8 / 31.5 / 35.4 / 16.6 / 2.9 / 0.6 |
    | drafted, undrafted | 22.49, 23.30 | 23.23, 24.44 | 22.53, 23.18 | (22.52, 23.15) |
    | undrafted less drafted | 0.81 | 1.20 | 0.66 | 0.62 |
    | drafted share at week 8 | 71.5% | 71.6% | 71.5% | 76.3% |
    | the league at start: mean age | 24.54 | 24.83 | 24.54 | 26.18 |
    | the league at start: 22 or under | 15.0% | 6.7% | 15.0% | 8.85% |

  - The league's mean age is reported, not fixed (R2): 24.54 at its start (league sd 0.06), against REAL's 26.18 (`"position"`: 24.22). Its rookies are on REAL's now. The league runs young because of the generator's draw for its other men, and because 34.6% of its 53s are rookies-to-be; neither is this step's. Its 22-or-under share (15.0%, against REAL's 8.85%) follows from the same count.
- **The draft-free check** (attributes, 20 classes `rookie-age-1` to `-20`). At the refit's table the prospects below the round-7 talent cut run 1.730 years older (COMPUTED) and 1.747 (MEASURED; seed SE 0.021). The test holds 1.73 ± 0.06 (CHOSEN, about 2.9 SE). A man 2 sd above is 3.945 years younger than one 2 sd below (COMPUTED; 3.933 MEASURED); the test holds 3.95 ± 0.2.
- **Tests.** Times MEASURED alone (the two calibration walks side by side on an idle four-core machine): attributes `draftClass.test.ts` 1.0 s and `generate.test.ts` 4.4 s; calibration `rookieAges.test.ts` 299 s (its first test 273 s), `leagueRookieAges.test.ts` 80 s, `careerGrade.test.ts` 2.0 s. Every one passes.
  - attributes `draftClass.test.ts`: `ROOKIE_AGE` pinned (the shares, the sum, the mean 22.702, ρ 0.78, and its shares unlike `ROOKIE_AGE_ON_53`'s; the pin is the guard of the fitted values: the AB4 review of the refit planted one point moved from 22 to 23, and only the pin and its mean line failed; the draft-free check reads 1.749 on that table against the code's 1.747, and 1.440 on AB4b's first table, MEASURED in the review's fixes over the same 20 classes); the 20 classes within ±1 pt of it; the draft-free check at 1.73 ± 0.06; ±2 sd at 3.95 ± 0.2; `drawRookieAge` by `ROOKIE_AGE_ON_53` gives 20 to 26; the owner's-rule slice now covers `RookieAgeTable` and both tables.
  - attributes `generate.test.ts`: `ROOKIE_AGE_ON_53` pinned (REAL's shares, the sum, the mean 22.665, ρ 0.46); over 20 leagues (`ages-1` to `-20`) the rookies-to-be's shares within ±1 pt of it, at 20 to 26, each drawn exactly by `drawRookieAge` on his `"age"` fork with that table; the undrafted older at the start, 0.556-0.756 (MEASURED 0.656; CHOSEN band, from a league sd of 0.083).
  - calibration `leagueRookieAges.test.ts` (new): plays the season command's made-up league (growth, injuries, `aging: "ability"`, the coaching world) to the end of week 7 on four leagues (`league-rookie-ages-1` to `-4`) and reads its rookies on the 53s counted like the NFL. MEASURED: 2,078 rookies (1,510 drafted at 22.52; 568 undrafted at 23.12), mean 22.68, the undrafted 0.60 older (0.51, 0.61, 0.57 and 0.72 by league). It holds the mean at 22.62-22.72 and the gap at 0.54-0.70: REAL ± 2 SEs of a four-league reading, from g2's league sds (0.051 and 0.081; CHOSEN). AB4b's table (23.58, 1.20) fails both, and AB4's (22.72, 0.81) the gap.
  - calibration `rookieAges.test.ts`: still reads the 2027 class on `rookie-ages-1` and `-2`, since the walk to week 8 of 2028 takes 299 s a seed alone, against 144 s to 2027 (MEASURED). Its bands are the code's table's MEASURED 2027 values (the confirm), ± 2 SEs of a two-seed reading from the confirm's seed sds (0.058 for the mean and 0.133 for the gap): mean 22.60-22.76, gap 0.54-0.91 (CHOSEN). MEASURED on the two seeds: 477 rookies (340 drafted, mean 22.43; 137 undrafted, 23.31), mean 22.68, the undrafted 0.88 older (1.01 and 0.79 by seed): inside both bands, the gap 1.7 two-seed SEs over the confirm's. AB4's table (22.13, 0.35) fails both. AB4b's table (b2's 2027: 22.69, 0.59) passes both, so this test pins the 2027 reading of the class's table; it does not tell the refit's table from AB4b's. (The AB4 review of the refit widened both bands to ± 3 two-seed SEs, mean 22.56-22.80 and gap 0.44-1.01 (CHOSEN): the gap's fixed reading sat 0.03 under the old top, and a change elsewhere that moves who is kept draws the reading again, which ± 2 SEs would fail about one time in 20 a band, ± 3 SEs about one in 370. AB4's table still fails both on its 24 seeds, and a lost link fails the gap band.)
  - calibration `careerGrade.test.ts`: the drafted share's check, its reference (1,442 of 1,891) and binomial SE, and the later window reported.
  - Every default-path test is unchanged.

**The refit's proofs** (MEASURED, against b3b6500 in a new temporary worktree, removed after; the same commands as AB4b's; `scratchpad/ab4b/inertness.md`'s refit section in the session).
- **The nine season runs are byte-identical** at the default aging: the same nine hashes as AB4b's (A `63febe8b…` to G `4a51db00…`), all EQUAL to b3b6500's.
- **The 2-season career-check** of d5b-t1 (arm `both`, the default aging). The rows differ from b3b6500's only in the version (6, then 7) and the `rookieAgeByDraft` split on the seven week-8 pictures; with those taken out and the version set back to 6, they hash to b3b6500's `7ee56f89…`. The refit's full rows hash to `4e7b493b…`, AB4b's own, so at the default aging the refit's rows are AB4b's to the byte. Outside the rows only the record's version, the build (`85a07a87666f3f29`) and the seconds differ; neither record has an `aging` key.
- **The smoke**: career-check d5b-t1, arm `both`, 3 seasons, `--aging ability` (one seed; 447 s). On the week-8 53s counted like the NFL; AB4b's smoke in parentheses; then REAL.

  | Row | 2027 | 2028 | REAL |
  |---|---|---|---|
  | rookie-age (whole years) | 22.72 (22.69) | 22.63 (22.57) | 22.67 |
  | undrafted less drafted | 0.53 (0.41) | 0.73 (0.59) | 0.62 (fractional) |
  | drafted share of the rookies | 60.8% (60.8%) | 71.4% (68.6%) | 76.3% |
  | share 22 or under | 10.0% (10.0%) | 9.7% (10.7%) | 8.85% |
  | age-league | 26.09 (26.09) | 25.96 (25.98) | 26.18 |
  | undrafted share | 27.4% (27.4%) | 26.3% (26.5%) | 27.4% |

  - The walk is the career check's, which has no reserve pool, so `ROOKIE_AGE_ON_53` does not reach it; only the class's table moved. 2026 (the file's real men) reads the same on both. One seed: a seed's gap has a seed sd of 0.13 to 0.15 (the confirm), so 0.53 and 0.73 are each within one sd of REAL's 0.62.
  - D7 (`rows.draft.starterRate`, the walk's drafts of 2027-29), round band 1 / 2 / 3 / 4-7: 0.708 / 0.542 / 0.467 / 0.327 (AB4b 0.698 / 0.552 / 0.446 / 0.320; REAL 0.635 / 0.512 / 0.410 / 0.239). One seed; within its noise of AB4b's.

**The AB4 review of the refit (2026-11-08; fixes behind `aging: "ability"` or in the career check's reader and grade command).** Nine findings, all low but one (medium: the v6 baseline's grading route). The orchestrator's two rulings (R1, R2) stand; nothing here refits a table.
- **What changed.**
  - The reader's split (`careerCheck.ts`): its undrafted are `"UDFA"`, as `undraftedShare` reads them, where they had been any line but a draft line. A rookie still `"PROSPECT"` on a 53 (franchise never puts one there) is refused with an error rather than counted either way, so the two parts still sum to the whole. No row moves.
  - The version refusal (`careerCheckRun.ts`, `careerCheckMain.ts`): a cached record of another version throws `CareerRecordVersionError`. For an older version the message names the route (grade it from a tree of that version), and the grade command prints the message as one line and exits 1, with no stack trace. MEASURED on the four v6 baseline records (build `6b118e35f8d06440`, copied in and removed after): exit 1, the one line.
  - `rookieAges.test.ts`: its header says the walk test holds the 2027 reading, not the fit. Both bands widen to ± 3 two-seed SEs (22.56-22.80 and 0.44-1.01; CHOSEN), the Tests bullet above.
  - `draftClass.test.ts`: the pin's comment names it as the guard of the fitted values.
  - This ADR: AM-AB4-1 and AB4's two test bands are marked superseded, and ρ's marker names the refit's 0.78. The v6 baseline's grading route (the AB2 note) is fixed for version 7. The drafted share is flagged for AB9 beside the gap. REAL's two levels are noted in §12.5, and §12.5's Tests heading names the calibration tests.
- **Proofs** (MEASURED, on the review-fix tree before commit; `scratchpad/ab4b/review-fit/` in the session).
  - The nine default season runs are byte-identical to b3b6500's recorded hashes (A `63febe8b…` to G `4a51db00…`, all nine EQUAL). No season command imports the files that changed.
  - The 2-season career-check of d5b-t1 (arm `both`, the default aging): its full rows hash to `4e7b493b…`, AB4b's and the refit's own. With the split taken out and the version set back to 6, they hash to b3b6500's `7ee56f89…`. Its cache was removed after.
  - `pnpm verify` passed (exit 0) on the review-fix tree; `rookieAges.test.ts` passed in it under the widened bands (315 s under load).

**AB5 built (2026-11-07; behind `injuryRisk: "spot"`).** Injury risk by the depth-chart spot (§12.3.1) with the measured age factor (§12.3.2) and the spot path's own level, played only with injuries on and `injuryRisk: "spot"`. At the default (`"group"`) every output is main's to the byte (the inertness proof at the end of this note). What it built:
- **Franchise.**
  - `players/injurySpot.ts` (new) holds the spot path. It reads no listed position: no `bio.position`, no `POSITION_GROUP` but by the chart key, no `sideOf`. A test greps it whole, and the pieces of `injuries.ts` (`riskReader`, `riskFactor`, `kindWeights`) and `availability.ts` (the spot branch) that pick or read a path, with planted lines to show the grep bites.
    - `InjuryRisk` (`"group" | "spot"`) and `injuryRiskRule`, which reads absent as `"group"` and throws a `RangeError` on a value the option does not take.
    - `spotOf(chart, player)`: the first key in chart order (`aging.ts` `SPOT_ORDER`, contracts' `Position` order) on that chart that lists him; undefined on none. `injuries.ts` re-exports it, as §12.3.1 places it.
    - `spotRisk(spot)`: the profile one man's risk is drawn from, `{ level, game, practice, kinds }`. On a key: `bySpot.perSnap`, the key's `bySpot.factor`, the key's group's `practice.byGroup`, and the key's group's kind mix. On no key: factor 1 in games and in practice, and the league's kind mix (each kind's share alone, `kindWeights(setting, undefined)`).
    - `spotRiskReader(teams)`: each man's key on his own team's chart (`teamId`, `aging.ts` `chartSpots`), so a man still listed on a chart he has left reads as off the chart. It throws without the teams, so the spot path never runs blind.
    - `spotAgeFactor(age)`: §12.3.2's knots, straight lines between them, flat outside.
  - `injuryTables.ts`: `INJURY_RATES.game.bySpot` (`perSnap` 0.00141 and `factor`, the 22 keys of §12.3.1's table), `INJURY_RATES.spotAge.knots` ((27, 0.98), (29.5, 1.02), (32.5, 1.04)) and `REAL_SPOT_RATES` (the REAL fine-spot and group rates the factors are computed from). `perSnap`, `byGroup` and `age` are untouched.
  - `injuries.ts`: `gameInjuries` and `weekInjuries` take `injuryRisk` and `teams` (`InjuryRiskInput`). The group path's reads moved into `groupRisk(player)`, the same numbers in the same float order (`level × snaps × game × riskFactor`), so it plays main's draws exactly. `riskFactor` takes the rule: `spotAgeFactor(age)` on the spot path in place of `1 + 0.04 × max(0, age − 26)`; durability and a recent return as on the group path. `kindWeights` and `drawInjury` take a group or none (the league's mix).
  - `availability.ts`: `expectedAvailability` takes `injuryRisk`, `spot?` and `chart?`. On the spot path it reads the `spot` passed, else his key on the `chart` passed (`spotOf`), else the no-key rule; never his listed position.
  - `steps.ts`: `PlayerStepsConfig.injuryRisk`. `playerSteps` checks it and plays the spot path only with injuries on, handing `gameInjuries` and `weekInjuries` the league's teams as they stand (`people.teams`: the chart the game was played from, and in the week step the chart before the week's own rebuild). It writes `injuryRisk: "spot"` into `PlayerMemory.switches` (`types.ts`) only then.
  - `index.ts` exports `spotOf`, `spotAgeFactor`, `REAL_SPOT_RATES` and the types.
- **Calibration.**
  - `--injury-risk group|spot` (`agingFlags.ts`), on `season`, `career-check` (runs and `--grade`) and `player-checks`. It travels with the aging options as one set (`AgingSwitches.injuryRisk`), so it is recorded, restored and named as they are: the label gains `spot` (`spot` alone, `ability-spot`, `ability-B-spot`), which joins the career-check fingerprint, the records and checkpoints, `gradedAging` and the report's name and **Aging** line, and the player-checks file names.
  - `--ability-rules` now sets `--aging ability` and `--injury-risk spot` (AB8 adds `--retirement choice`). It is refused beside `--injury-risk group`.
  - The refusals, as AB3's: `season` refuses `--injury-risk spot` without `--injuries`, and (as `--ability-rules` needs both switches) `--ability-rules` without either; any of the flags with `--load`, which carries on under the save's own (`agingFromRecord` reads `injuryRisk` back and refuses a value it does not know). `career-check` refuses `--injury-risk spot` on the `development` arm, in its command line and in `armInput` (`assertRulesAct`), so a record never names a rule its walk did not play. `player-checks` plays it on the arms with injuries on (`injuries`, `both`; `armRules`, `actingRules`), caches each arm under the name of what acts on it (`injuries-spot`, `development-ability`, `both-ability-spot`), and refuses it when no chosen arm has injuries on.
  - A career-check resume takes the checkpoint's set and refuses others, checked against the people's `PlayerMemory.switches` as AB3's are.
- **Tests.**
  - Franchise `test/players.injurySpot.test.ts` (new, 23 tests):
    - §12.3.5 test 1: men differing only in `bio.position` on one key draw the same game, practice and away injuries, kinds and lengths (the group path does not), read the same profile and risk factor, and get the same `expectedAvailability` with a spot passed, with a chart and with none; a man moved from the WR key to the CB key takes CB's factor.
    - Test 2: off the chart (no key, a free agent, a man on another team's chart) is factor 1 in games and practice and the league's kind mix, over 40,000 draws; the refusals.
    - `spotOf` and `teamSpots` against `chartSpots`; `SPOT_ORDER` is contracts' keys.
    - Test 3: every key has a factor; each is `byGroup × REAL spot ÷ REAL group` to 2 places and §12.3.1's literal; `REAL_SPOT_RATES` is pinned as a literal (held to the injury-rates report by calibration's test, below); the group path's table is unchanged.
    - Test 4: the knots, flat outside, continuous; `riskFactor` on the group path is today's.
    - `expectedAvailability` on the spot path against a Monte Carlo of the spot path's own injury step (a starter at CB, an old man at LG, a man off the chart).
    - The steps: `injuryRisk` recorded only with injuries on; a season deterministic, not the group path's, `"group"` typed equal to the default byte for byte, and a week-9 save carried on equal to the straight run; a man relisted at another position but kept on his key has the same injuries.
    - The grep (R2), and determinism.
  - Franchise `test/players.injuries.test.ts`: test 5, the season-run fitting test re-run on the spot path (below). Test 9: every `players.injuries` and `availability` test passes unchanged on the group path.
  - Calibration `test/agingFlags.test.ts` (10 tests added, 25 in all): the flag, `--ability-rules`, the labels, records, `agingOf`, `actingRules` and `assertRulesAct`, `seasonAging` and `seasonPlayers` with spot, player-checks' arms; a generated league's memory records it with injuries on (and not with them off); the cap-check walk records it beside `aging: "ability"`; and a generated league's first two weeks of games under it are the same for the same seed and other injuries than the group path's, `"group"` typed equal to the default.
  - Calibration `test/injurySpotRates.test.ts` (new, 2 tests; AB5 review): a copy of `REAL_SPOT_RATES` is `reports/injury-rates.json`'s fine-spot and group rates to 3 places, and every chart key's fine spot falls in the report's own group for it. It lives beside the report, so franchise's tests read no calibration file.
  - Calibration `test/careerCheckRun.test.ts` (1 test added, 26 in all, and 4 extended): the fingerprint (`spot` and `ability-spot` each their own, `"group"` adding nothing), `armInput`'s refusal, `gradedAging`, a seed played under it recorded, checkpointed, resumed and refused under other sets, and a checkpoint whose people ran under spot refused against a record of ability alone. `test/careerGrade.test.ts`: the **Aging** line.

**The level refit** (§12.3.2, test 5; MEASURED, 2026-11-07). `bySpot.perSnap` = 0.00141, the value at which the season-run fitting test (`players.injuries.test.ts`) plays the spot path to the group path's league rate at `perSnap` 0.00132: 2.0414 time-loss injuries per team-game against 2.0423 on the test's seed (the band 1.85-2.2 around the NFL's 2.02, MEASURED). Over six seeds: group 2.0556; spot 2.0437 at 0.00140, 2.0542 at 0.00141, 2.0680 at 0.00142. That is 6.8% above `perSnap`, against §12.3.2's 5-6%: the spot age factor averages 0.991 on the test's ages against the group path's 1.05 (× 1.060), and the spot factors come to 0.990 of the group factors on its snaps (× 1.010, from the 2-place rounding and the split inside each group); worked out, 0.001412. The test pins 0.00141, holds the spot rate within 0.5% of the group rate on its seed, and holds the bands, groups and kinds to the NFL's as the group test does.

**Practice on the spot path** (MEASURED, 2026-11-08, AB5 review; the fitting test's own log line, its seed). Only the game level was refit: practice keeps the group path's `INJURY_RATES.practice.perWeek`, and the spot age factor (about 0.99 against the group path's 1.05, computed) scales practice risk too. So practice time-loss falls: in season 124 against the group path's 133 (−6.8%), over the whole year 385 against 406 (−5.2%), while game time-loss is 2,068 against 2,060. The fit's target is all football time-loss in season (game, practice and away), so the game level makes up the practice gap; it is about 0.4% of that total. The homie-1 season smoke shows the same direction (55 against 59, one season, inside its noise). Not measured here: a man who practises off the chart (the practice squad) takes factor 1 in practice whatever his group (§12.3.1, CHOSEN), where the group path gives a quarterback 0.5 and a specialist 0.25 and the rest 0.9-1.2, so a practice-squad quarterback or specialist practises at 2× or 4× the group path's risk. AB9's readers of practice rows and availability should read both effects; a practice-level refit on the spot path is a knob AB9 may weigh, not built here.

The choices it fixed (CHOSEN unless marked):
- **Match the group path, not 2.02.** Fitting the spot path straight to the NFL's 2.02 on the test's seed gives 0.00139. The level was set to the group path's league rate instead, so switching the rule moves who is hurt, not how many.
- **The REAL rates at 3 places.** §12.3.1's factors were worked from the rates injury-rates.md prints, to 3 places; at the JSON's 6, NT's 0.94 × 1.200433 ÷ 1.020969 = 1.105 rounds to 1.11, not the table's 1.10. `REAL_SPOT_RATES` holds the 3-place rates; franchise pins them as a literal, and calibration's `injurySpotRates.test.ts` holds the same literal to the JSON rounded. Each group's rate is the report's spot column (the fine spots' group, DB 1.203), not its listed column (DB 1.202, which would give FS .83 for the table's .82).
- **Off the chart** is factor 1 in practice too, as in games, and the league's kind mix in every setting.
- **The charts** are the league's teams as they stand when the draw is made: for game injuries the chart the game was played from, for practice and away the chart before the week's rebuild, the moment the group path reads `bio.position`.
- **`expectedAvailability` takes a `chart?`** beside the plan's `spot?`. It has no league to read a chart from, so a caller that passes neither gets the no-key rule, never his listed position. Which its callers pass is the money thread's (§12.11 M3).
- **One set, one name.** `injuryRisk` rides in the aging options' set (`AgingSwitches`) and their label, so every place that keys on the aging options keys on it; the messages still say "aging options" for the set.
- **`--ability-rules` needs both switches.** It sets both rules, so `season` refuses it without `--development` or without `--injuries`, and `career-check` refuses it on the `development` arm; to age by ability with injuries off, type `--aging ability` alone.

Not built here (the plan's later steps): the concussion mark and repeat weights, the 31+ healing and wear (AB6); the P8 history (AB7). With `injuryRisk: "spot"` today, healing, marks and the kind tables are the group path's.

**Smokes** (MEASURED, 2026-11-07; one seed each, so these show that it runs, not what it does to the league).
- **Season.** `season --seed homie-1 --development --injuries --injury-risk spot` played the year (champion Oakridge Herons, against Port Royal Peaks at the default), with 1,632 regular-season injuries against 1,589 and game time-loss 987 against 945 (+4.4% on this made-up league; the fitting test's ages match the group path's rate). The week-9 save records `{"development":true,"injuries":true,"injuryRisk":"spot"}`, and `--load` carries on under it: the straight run's `players`, `season` and `rosters` exactly and its injuries event for event; only 49 staff events after the playoffs' first staff meeting differ (the staff world, which the save does not carry; on the default path the same gap opens at week 10). `--ability-rules` and `--injuries --injury-risk spot` played too; `--injury-risk group` typed gives the default's out byte for byte. The refusals above all exit 1 from the command line.
- **Career-check.** d5b-t1 (arm `both`), 3 seasons each, graded with `--grade --pass 1 --seeds d5b-t1 --coach-seeds d5b-t1 --smoke`: the default (build `247dfd1b7c4e2c2d`), `--injury-risk spot` (`be3570626b4aadc6`, record `"aging":{"injuryRisk":"spot"}`, 416 s) and `--ability-rules` (`f75fc8c3061f8cb4`, `{"aging":"ability","injuryRisk":"spot"}`, 423 s). Default / spot / ability-rules / REAL:
  - Share of game weeks missed hurt (the real side's game weeks): 25 and under 14.0 / 13.8 / 13.9 / 19.5%; 26-28 16.0 / 16.3 / 16.3 / 18.3%; 29-30 19.4 / 19.4 / 19.2 / 17.8%; 31-32 17.2 / 17.1 / 16.6 / 18.9%; 33 and over 20.6 / 15.5 / 17.4 / 14.7%.
  - Injuries per 1,000 snaps by age: 25 and under 1.07 / 1.08 / 1.08 / 1.13; 26-28 1.04 / 1.00 / 1.01 / 1.07; 29-30 1.11 / 1.05 / 1.06 / 1.13; 31-32 1.04 / 1.00 / 0.95 / 1.28; 33 and over 1.19 / 0.99 / 1.05 / 1.04; every age 1.07 / 1.04 / 1.04 / 1.12.
  - By spot, per 1,000 snaps: QB 1.03 / 0.87 / 1.04 / 0.88; RB 1.53 / 1.66 / 1.65 / 1.84; G 0.96 / 0.78 / 0.79 / 0.78; T 0.99 / 1.09 / 1.08 / 1.04; MLB 1.09 / 0.74 / 0.77 / 0.91; FS 1.10 / 0.94 / 0.87 / 0.94; CB 1.16 / 1.25 / 1.26 / 1.37. Inside the groups the spot path splits the line and the secondary as REAL does (G against OL 1.01 / 0.87 / 0.88 / 0.87; FS against DB 0.97 / 0.82 / 0.76 / 0.78).
  - Against the v6 baseline (MEASURED, grade): missed hurt 13.4% at 25 and under (REAL 19.5) and 26.6% at 33 and over (REAL 14.7), and 1.58 per 1,000 snaps at 33 and over (REAL 1.04). One seed for 3 seasons shows the direction, not the level: at 33 and over the spot path's missed share falls to 15.5% from this seed's 20.6%, and its rate to 0.99 from 1.19; at 25 and under nothing moves, since the knots leave the young near 1 (the real side's youngest band carries its IR rules).
- **Player-checks.** `player-checks -- --seeds 1 --arms injuries,both --ability-rules` played in 105 s, cached `injuries-spot-spread-1.json` and `both-ability-spot-spread-1.json`, and wrote `player-checks-ability-spot.md` (both rule lines) with `"aging":{"aging":"ability","injuryRisk":"spot"}` in its JSON. Its reports and caches were then deleted, as were the career-check folders.

**Inertness** (MEASURED, against e7f2164 in a separate worktree, `scratchpad/ab5/base-wt`, since removed; the same commands).
- **The nine season runs are byte-identical.** The sha256 of each out or save file:
  - A, growth off: `63febe8b…`
  - B, `--stop-after 9 --save`: `66108c69…`
  - B, `--load`: `8f7f112a…`
  - D, the stand-in league, growth off: `a6798279…`
  - C, `--development --injuries`: `036372a3…` (and C typed with `--injury-risk group`, the same)
  - E, the stand-in league, `--development --injuries`: `a3b82c8b…`
  - F, growth on, `--save`: `e1dafb12…`
  - F, growth on, `--load`: `329818b2…`
  - G, `--development` alone: `4a51db00…`
- **The 2-season career-check** of d5b-t1 (arm `both`) gives rows sha256 `7ee56f89…` on both trees: builds `57a8f982bd1aa932` and `247dfd1b7c4e2c2d`, with no `aging` key in either record; the records are equal but for `fingerprint` and `seconds`.
- **`pnpm verify`** exits 0 on the AB5 tree. No file in `packages/contracts`, `engine`, `attributes`, `narrative` or `apps/game` changed, and the league file is unchanged. The record is `scratchpad/ab5/inertness.md`.

**AB5 review fixes (2026-11-08).** The review's confirmed findings, applied in `ADR-087 AB5: review fixes`. No rule, number or default path moved; the src change is one comment.
- **The knots' SEs.** `INJURY_RATES.spotAge`'s comment gave the unpooled bands' SEs (.02 / .04 / .06), not the pooled knots' that tuning moves (§12.3.2). It now gives about .015 / .038 / .042 on the knots: computed from REAL, √observed ÷ expected per snap over the pooled bands (4,447 / 712 / 596 injuries after a game played) is .015 / .039 / .046 on the pooled ratios, then ÷ the durability factors 1.000 / 1.021 / 1.087.
- **Practice on the spot path.** The paragraph above, after the level refit (MEASURED on the fitting test, which now logs practice on both paths).
- **Franchise's tests read no calibration file.** The check of `REAL_SPOT_RATES` against `injury-rates.json` moved to calibration (`test/injurySpotRates.test.ts`, with a copied literal, since `REAL_SPOT_RATES` is not on ADR-078 R1's named surface); franchise's test 3 pins the same literal. A re-measured report now fails calibration's suite, not franchise's.
- **For the Orchestrator's CLAUDE.md lines** (no code change). `--ability-rules` means more at AB5 than at AB3: it names the set `ability-spot`, not `ability`, and needs both `--development` and `--injuries`. So `career-check --arm development --ability-rules` and `player-checks --arms development --ability-rules` are now refused, and what AB3 wrote under `--ability-rules` (named `ability`) is not what a re-run of the same command line reads or writes: a career-check record or checkpoint, the player-checks report and its `both` arm's cache are now named `ability-spot` (the `development` arm's cache keeps its `development-ability` name). AB3's aging-only set is typed `--aging ability`. When the `--injury-risk group|spot` lines are added (on `season`, `career-check` runs and `--grade`, and `player-checks`), they should say that `--ability-rules` sets `--injury-risk spot` and needs `--injuries`.

**AB6 built (2026-11-08; behind `injuryRisk: "spot"`).** The concussion repeat rule and mark (§12.3.4) and slower back and rib healing at 31 and over (§12.3.3), played only on the spot path; and wear from contact (§12.3.6): the counter kept with `aging: "ability"`, the wear term acting only on the spot path and only with `perContact` above 0. At the defaults (`aging: "position"`, `injuryRisk: "group"`, AB6's two options unset) every output is aging-m5's (46e8c44) to the byte, with growth off and with growth on (the inertness proof at the end of this note). Off the default path two outputs move by design with AB6's options at their defaults: on the ability path (`--aging ability`) a save gains the contact count, its play, events and out file unchanged (§12.3.6 keeps the count there); and on the spot path (`--injury-risk spot`, `--ability-rules`) AB6's rules play, slower back and rib healing being on by default there. No contracts change. What it built:
- **Franchise.**
  - `injuryTables.ts`, three tables only the spot path reads: `HEALING_BY_AGE = { from: 31, classes: ["back", "ribs"], longMajorOdds: 1.57 }`, `CONCUSSION_REPEAT = { kind: "concussion", first: 0.61, later: 1.14 }` (computed from REAL, §12.3.4) and `CONCUSSION_MARK = { minBand: "DAY_TO_DAY", ratings: { durability: −1 } }` (CHOSEN size, §12.3.4). `INJURY_KINDS` is unchanged (its sha256 `ba50bbf9…` on both trees; a test pins it).
  - `injurySpot.ts`: `priorOfKind(history, kind)` (how many of his `PlayerMemory.injuries` are this kind, healed or open), `longMajorWeight(kind, age, prior, healingByAge)` (the repeat weight times the healing odds), `spotWeeks(…)` (the kind's weeks with its LONG and MAJOR buckets, from `BAND_MIN_WEEKS.LONG`, × that weight; the table's own array when the weight is 1, so a draw it does not move is the table's draw) and `spotLasting(kind)` (`CONCUSSION_MARK` for a concussion, the table's own mark for every other kind). Each reads his age, his history and the kind; the R1 grep covers them.
  - `injuries.ts`: `drawInjury` (exported for the tests) takes `SpotLengths` (`age`, `history`, `healingByAge`) on the spot path and draws `spotWeeks`, else the table: the same draws in the same order, only the weights move. `riskReader` hands the steps a `lengthsOf` on the spot path and none on the group path. `gameInjuries` and `weekInjuries` (practice and away) take `InjuryRiskInput.healingByAge`. `lastingMark(…, injuryRisk)` reads `spotLasting` on the spot path, else `INJURY_KINDS[kind].lasting`; `heal` and `healWeek` (`HealInput.injuryRisk`) pass the rule on. The mark sits on top of `REPEAT_DURABILITY` and `MARK_AGE`, so a repeat leaves more.
  - `wear.ts` (new): `CONTACT_ROLL_SETS` (calibration's table, key for key: one sha256, `6a0b977a…`, pinned on both sides), `WEAR = { free: 791, perContact: 0 }` (772 as first built; the review fixes below), `contactOf(contests)` (calibration's function, the same body: for each roll set, the largest won + lost among its ratings, summed over the sets), `addContact(before, reports)` (report by report, keeping only men with contact), `wearYears(contact, perContact, free)` = `perContact × max(0, contact − free)` and `perContactRule` (a finite number, 0 or more; it throws on anything else).
  - `development.ts`: `DevelopmentWeekInput.wear` (years, by player id). On the ability path it goes into `abilityBodyWeek`, `abilityRatingDeltas` (DURABILITY) and `legLossYear` (so slow smarts read the worn legs too); the position path never reads it, and `expectedWalk` keeps none (`NO_WEAR`).
  - `types.ts`: `PlayerMemory.contact` (by player id), and `switches.healingByAge` and `switches.perContact`. `unsigned.ts` `forget` drops a retired man's count with the rest of his memory.
  - `steps.ts`: `PlayerStepsConfig.healingByAge` and `perContact`, checked (a value they do not take throws). The week step adds each man's contact from the day's who-played reports at the week's end, only with `aging: "ability"`, and saves it in the memory. With `injuryRisk: "spot"` and `perContact` above 0 it hands the development week each man's `wearYears`. `healingByAge: false` is written into `PlayerMemory.switches` only on the spot path, and `perContact` only above 0 with the ability path and the spot path, where each acts.
  - `index.ts` exports `CONCUSSION_MARK`, `CONCUSSION_REPEAT`, `HEALING_BY_AGE`, `CONTACT_ROLL_SETS` and `WEAR`.
- **Calibration.** Two tuning flags (`agingFlags.ts`) on `season`, `career-check` (runs and `--grade`) and `player-checks`, travelling in the aging options' one set (`AgingSwitches`) as AB5's `injuryRisk` does: recorded, restored on `--load` and on a career-check resume (`agingFromRecord` reads both back and refuses a value they do not take), and named.
  - `--no-healing-by-age` (AB9-T6, "back/ribs healing off"): `healingByAge: false`. Named for the table it turns off, with `no-` because the rule is on unless the switch is typed (the CLI's other switches are flags that turn something on). Needs `--injury-risk spot` (or `--ability-rules`).
  - `--per-contact <n>` (AB9-T5, "wear on"): years of wear a contest past `free`, default 0, a plain decimal (`0.002`, `2e-3`; from the review, no hex or other form `Number` would also read). Named for the franchise option and §12.3.6's own `perContact`, so the flag, the record and the label say the same thing; a number, not a switch, since AB9-T5 sets its size. Needs the spot path and the ability path (`--ability-rules`, or both flags): the count is kept on the one and wear acts on the other. `--per-contact 0` is the default and is dropped.
  - The label gains `healflat` and `wear<n>` after `spot` (`spot-healflat`, `ability-spot-wear0.002`, `ability-spot-healflat-wear0.002`), so both join the career-check fingerprint (`add("aging", label)`), the records and checkpoints, `gradedAging`, the report's name, and the player-checks file names (`<arm>-<label>-<seed>.json`). At their defaults (`healingByAge` true, `perContact` 0) neither adds to the name.
  - The refusals: either flag off the spot path; `--per-contact` off the ability path; `season` with `--load` (the save's own carry on), and without `--injuries` (the spot path needs it, so both flags are refused there); `career-check` on the `development` arm (`assertRulesAct`: `--no-healing-by-age` needs injuries, `--per-contact` growth and injuries both); `player-checks` refuses `--per-contact` unless the `both` arm is chosen, and plays `healingByAge` on the arms with injuries on (`actingRules`).
  - `realSeason.ts` `agingOf` hands both on; the season command's "New rules" line and the player-checks report name them.
- **Tests.**
  - Franchise `test/players.spotLengths.test.ts` (new, 20 tests): the tables and the `INJURY_KINDS` pin; §12.3.5 test 6 (at 31+ the odds of 4+ weeks for back and ribs × 1.57 exactly from the buckets, in every setting; no change at 30, for other kinds, with the switch off, or on the group path; concussion takes no age term; `drawInjury` on the same uniforms); test 7 (50,000 time-loss draws each: the first-concussion 4+ share within ±1 pt of 16.0%, the repeat share of 26.3%, the group path's 23.9%; `priorOfKind`; `gameInjuries` and practice by the history); test 8 (on the spot path a concussion's mark is −1 × `markScale`, larger on a repeat, at every age and band; none on the group path for a first one; no other kind's mark moves; `healWeek` lists it); the steps (the switch recorded where it acts, a season on the spot path with the switch off its own season, the group path typed with it the default byte for byte, a week-9 save carried on); the R1 grep of `drawInjury`, `riskReader`, `lastingMark`, `heal`, `healWeek` and the new `injurySpot.ts` functions; determinism. Test 9: every `players.injuries` and `availability` test passes unchanged.
  - Franchise `test/players.wear.test.ts` (new, 16 tests): the roll-set pin (the literal calibration reads); a carrier's break-tackle (elusiveness and power on one roll) counts 1, the tackler's tackle 1; a random property test (400 trials) that the count is never more than the contact checks, and all of them when each names its set's first rating; `addContact` report by report; `wearYears` and `perContactRule`; the development week (a worn man's 40 slower and durability lower, the other man's week the same, the position path never reading it); the steps (the count from a week's games, kept only with aging ability, carried on; `perContact` recorded only above 0 with ability and spot; refused values); `forget`; through a season: the count equals the fake games' reports summed report by report, nothing moves at `perContact` 0 or with nobody past `free`, a heavy count with `perContact` above 0 wears (same seed, same season), and a week-9 save carries count and switch on to the straight season; the R1 grep of `wear.ts`, the steps' count and wear lines, the development week's wear lines and `forget`.
  - Calibration `test/agingFlags.test.ts` (9 tests added, 34 in all): the two flags read, settled, refused and named; `seasonAging` and `seasonPlayers`; `agingFromRecord` and `agingOf`; `actingRules` and `assertRulesAct`; player-checks' arms, labels and refusals; the roll-set pin read from franchise's test, and franchise's `contactOf` body equal to calibration's; a generated league's first regular-season week under `--ability-rules` with both knobs records them, and each man's count equals the engine's who-played reports through calibration's `participationFrom` and `contactOf`, game by game (at the defaults the memory keeps no count).
  - Calibration `test/careerCheckRun.test.ts` (1 test added, 27 in all, and 4 extended): `armInput`, the fingerprint (each knob its own, their defaults adding nothing), `gradedAging`, a seed played under both knobs recorded, checkpointed, resumed and refused under other sets, and a checkpoint whose people ran with wear refused against a record of ability alone.

**`free` = 791** (MEASURED, then CHOSEN; 772 as first built). The median career contact at 27 (§12.3.6, as AB1's reader defines it: of the walk's own entrants aged 27 in a season of the later window, 2033-45, with a regular-season snap, the median of each man's contact over every game with a who-played report through that season), read from the 20-season default baseline of the base AB6 stands on: 46e8c44, career-check rows version 7, the 4 tune seeds d5b-t1 to d5b-t4 × 20 seasons at the default rules, build `e4be89df45616e34`, the `/2` league file `e9852a70…` (played in `scratchpad/wt-m`, finished 15:19-15:21Z). By seed 843 / 752 / 764.5 / 805.5; 791.25 as the grader reads it (each seed's median, then the mean; SE 20.7 over the 4 seeds). Pinned at 791, the measure to the whole contest. As first built `free` was 772, read the same way from AB1's v6 baseline (build `6b118e35f8d06440`: 782.5 / 759 / 791 / 756, mean 772.1, SE 8.6). That baseline was played on the old `/1` file before the walk played the file's deals (#86), and the rebase note above says it no longer stands for the new base; the review re-read `free` on 46e8c44's own baseline (about 2.5% higher, about one SE of the 4-seed mean). A short run cannot measure it, since the walk's first entrants reach 27 only in 2030: the 3-season smoke below finds no entrant of its own at 27, and over every man aged 27 reads 419 on AB6 (399.5 on the base), each count starting in 2026. The baseline was played on the default rules (position aging, group injuries), where the counter is not kept; the reader and the counter count the same contests (the same `contactOf`, game by game), so the ability path's own median would differ only as its playing time differs. AB9 re-reads it on its own `--ability-rules` baseline before it tunes `perContact` (the review fixes below).

The choices it fixed (CHOSEN unless marked):
- **The healing class is back and ribs.** §12.3.3's REAL class is "back / neck / ribs / other"; `INJURY_KINDS` has no neck or other kind, and its accidents and illness (the other whole-body kinds) are away from football, so `HEALING_BY_AGE.classes` names back and ribs.
- **Both rules act in every setting** (game, practice and away), as the table's weeks do: the REAL shares are every spell's.
- **`priorOfKind` counts every concussion in his history**, day to day, camp, playoffs and away, open or healed, as §12.3.4 words it (`PlayerMemory.injuries` of the kind); P8 history joins at AB7. This is the reader's "by every earlier draw" split (`prior` in `careerAging.ts` `concussionLengths`), the one the rule works on, and the grader reads it beside REAL's 16.0% and 26.3%. It is not REAL's own split: REAL's first and later concussions are split by an earlier time-loss spell seen in a regular season (`injury-rates.md`, "Repeat concussions"; the reader's `seen`, "the real side's way"), and the weights 0.61 and 1.14 are computed against those shares. So a man whose earlier concussions were all day to day, in camp or in the playoffs draws at × 1.14 where REAL counts him among the firsts, and the pooled concussion length runs a little longer than the targets give. A known mismatch, kept (from the review): on the 3-season smoke below 19 of 301 time-loss regular-season concussions (6.3%, MEASURED, one seed) were later by every draw and first the real side's way, about +0.65 points on the pooled out-4+ share (computed, 6.3% × (26.4 − 16.1)). AB9 reads it on the "real side's way" concussion row (the review fixes below).
- **The mark** reaches every concussion from day to day up (`minBand: "DAY_TO_DAY"`, §12.3.4), scaled by `markScale` like the table's marks; a young man's first (−0.7 at 22) can sit in his carry unseen by the event, which lists whole points only.
- **The counter is kept with `aging: "ability"` whatever the injury path**, as §12.3.6 says, so an `--aging ability` save now carries `contact` (its play, events and out file are unchanged: the proofs below). Wear acts only with the spot path too, and only above 0.
- **Report by report.** The counter adds `contactOf` of each who-played report, as AB1's reader does game by game. §12.3.6 says "each week ... merges by rating"; every man plays at most one game a week (every game is on `GAME_DAY`, day 7), so the two are the same count, and this one is the reader's in any calendar. It counts at the week's end, from that day's reports, where the development week reads its snaps.
- **Wear feeds slow smarts too.** `legLossYear` takes the same wear, so a worn man's smarts read his worn legs (§12.2.4 reads the yearly leg loss; leaving it out would split the two).
- **The expected walk keeps no wear** (`NO_WEAR`): the money side sees no contact count (NEW-4, not asked).
- **A retired man's count is forgotten**; a cut man keeps his.
- **`availability.ts` is unchanged**: the spot path's expected lengths ignore the 31+ healing and the repeat rule (second order; the money thread's M3).

**Smokes** (MEASURED, 2026-11-08; one seed each, so they show that it runs and the direction, not the level). They ran on the tree as first built, with `free` at 772; the review's re-pin at 791 moves none of them but the `--per-contact` runs, where a man between 772 and 791 contests now wears none.
- **Season, the generated league** (`season --seed homie-1 --development --injuries --ability-rules --stop-after 18 --save`, base 46e8c44 against AB6, read from each save's memory and events). Base / AB6 / REAL:
  - Time-loss football concussions out 4+ weeks: a first one 21.6% (22 of 102) / 13.9% (14 of 101) / 16.0%; a later one 30.8% (4 of 13) / 33.3% (5 of 15) / 26.3%.
  - Concussion heals that list durability: 8 / 55 (−65 points in all on AB6).
  - Durability on the teams by concussions had: none 65.18 / 65.19; one 61.86 / 61.21; two or more 61.90 / 59.49.
  - Back and ribs at 31 and over, out 4+ weeks: 1 of 3 / 3 of 5.
  - The count (AB6): 1,412 men with contact by week 18, median 181, 90th percentile 1,133, top 1,679; 278 past 772.
  - `--per-contact 0` gives the same save byte for byte (`e09a78d7…`). `--per-contact 0.002` records it in the switches, draws the same injuries, and parts from the run without it at week 11 (a worn man's first RATINGS_CHANGED). In season the worn men's mean 40 moves only 5.0683 → 5.0684 s, since the body week moves by a week's share of a year's fade; AB9-T5 reads it over careers.
  - `--no-healing-by-age` records `healingByAge: false` and names the set `ability-spot-healflat`.
- **Season, the stand-in league** (`--league <stand-in> --development --injuries --ability-rules --stop-after 18 --out`, read from the out file's events; a save cannot hold the stand-in league yet). Base / AB6:
  - Concussions out 4+ weeks: a first one 20.2% (22 of 109) / 14.2% (15 of 106); a later one 20.0% (2 of 10) / 36.4% (4 of 11).
  - Back and ribs out 4+ weeks at 31 and over: 27.8% (5 of 18) / 52.6% (10 of 19), and 31.6% (6 of 19) with `--no-healing-by-age`; at 30 and under 52.9% / 52.1%.
  - The two leagues pooled, back and ribs out 4+ weeks at 31 and over: base 6 of 21 (28.6%), AB6 13 of 24 (54.2%), flat 8 of 23 (34.8%); REAL 43.9%. The counts are small: test 6 pins the × 1.57 on the odds from the buckets, not these.
  - `--per-contact 0.002`: the out file equal to the run without it but for its `aging` (the out file holds the starting players and leaves RATINGS_CHANGED out).
- **Both knobs** (`season --seed homie-1 --development --injuries --ability-rules --no-healing-by-age --per-contact 0.002`) played the year (285 games in 84 s), the "New rules" line naming both. The week-9 save's switches carry both, with 1,223 men's counts, and `--load` carries on: the straight run's `players`, `season` and `rosters` exactly and its 2,123 injuries event for event, and its events equal up to the playoffs' first staff meeting (6,630 of 8,880), after which 48 staff events differ (the staff world, which the save does not carry, as at AB5). The refusals above all exit 1 from the command line: `season` with either knob off the spot path, `--per-contact` off the ability path, either knob through `--ability-rules` without `--injuries`, `--per-contact -1`, and `--load` with a knob; `career-check --arm development` with either; `player-checks` with `--per-contact` and no `both` arm, and with `--no-healing-by-age` on the `development` arm alone.
- **Career-check, both knobs.** d5b-t1 (arm `both`), 1 season, `--ability-rules --no-healing-by-age --per-contact 0.002`: build `177bba920f8b733f`, the record's `"aging":{"aging":"ability","injuryRisk":"spot","healingByAge":false,"perContact":0.002}`, named `ability-spot-healflat-wear0.002`, 129 s.
- **Career-check, `--ability-rules`.** d5b-t1 (arm `both`), 3 seasons in each tree, graded with `--grade --pass 1 --seeds d5b-t1 --coach-seeds d5b-t1 --smoke`: base 46e8c44 (build `1a0904700e1d1196`, 215 + 477 + 423 s) and AB6 (`67bb24d9e5e0c250`, 203 + 494 + 431 s), both records `"aging":{"aging":"ability","injuryRisk":"spot"}`. Base / AB6 / REAL, beside AB5's smoke (e7f2164, the same command):
  - Concussions out 4+ weeks, by every earlier draw (the split the rule works on): a first one 22.6 / 17.6 / 16.0% (AB5 23.4%); a later one 24.0 / 22.5 / 26.3% (30.4% against every real later one; AB5 27.5%). The real side's way: a first one 22.9 / 17.5%, a later one 22.2 / 28.6% (AB5 33.3%). Later ones a league-season (every earlier draw) 16.7 / 13.3.
  - Concussions out 4+ weeks by age, AB6 (base): 25 and under 23.3% (21.7), 26-28 15.9% (29.8), 29-30 10.2% (18.8), 31-32 25.0% (21.7), 33 and over 0.0% (11.1).
  - Durability on the 53s by concussions had (none / one / two / three or more): 64.84 / 62.84 / 58.33 / 59.0 on the base, 64.86 / 61.73 / 57.88 / 48.0 on AB6 (AB5 64.97 / 62.33 / 58.5 / 57.0); the last cell is a man or two (0.0% of the 53s).
  - Share of game weeks missed hurt (the real side's game weeks): 25 and under 14.1 / 14.0 / 19.5%; 26-28 15.4 / 15.6 / 18.3%; 29-30 19.8 / 18.5 / 17.8%; 31-32 17.5 / 14.8 / 18.9% (AB5 16.6%); 33 and over 17.6 / 17.8 / 14.7% (AB5 17.4%); missed hurt per team game 7.79 / 7.63 / 11.16.
  - Back and ribs at 31 and over: the reader has no back-and-ribs row (AB1 did not add one), so the season runs above read it.
  - Career contact at 27: none of the walk's own entrants is 27 by 2028; over every man aged 27 the median is 399.5 / 419, each count from 2026.
  - 2028 week 8: mean overall 66.43 / 66.91, sd 7.61 / 7.49, age 26.00 / 26.13, win spread 2.44 / 1.90.

  The direction is the rule's: a first concussion's 4+ share falls to near REAL (22.6 → 17.6%, REAL 16.0%), a later one's read the real side's way rises (22.2 → 28.6%, REAL 26.3-30.4%), and the men with concussions behind them sit lower in durability. The 31-32 missed share falls (17.5 → 14.8%) where the slower back and rib healing would push it up a little; one seed cannot tell that from noise, and AB9 reads it on the grade seeds. The smokes' reports, caches and season files were then deleted.

**Inertness** (MEASURED, against 46e8c44 in a separate worktree, `scratchpad/ab6/base-wt`, since removed; the same commands).
- **The nine season runs are byte-identical** to 46e8c44's (the reference hashes re-measured there; they match aging-m5's). The sha256 of each out or save file:
  - A, growth off: `63febe8b…`
  - B, `--stop-after 9 --save`: `66108c69…`
  - B, `--load`: `8f7f112a…`
  - D, the stand-in league, growth off: `a6798279…`
  - C, `--development --injuries`: `036372a3…` (and C typed with `--injury-risk group`, the same)
  - E, the stand-in league, `--development --injuries`: `a3b82c8b…`
  - F, growth on, `--save`: `e1dafb12…`
  - F, growth on, `--load`: `329818b2…`
  - G, `--development` alone: `4a51db00…`

  So a save on the default path holds no `contact` and no new switch.
- **On the ability path the play is unchanged and the save gains the count** (by design, §12.3.6). `--development --injuries --aging ability --out` gives `1f925db2…` on both trees. Its week-9 save differs only by `PlayerMemory.contact` (equal with it taken out, `9b9014dc…`; 1,218 men, median 104, top 911). A save the base made under `--aging ability` loads and plays to the same out on both (`d56896e1…`).
- **The 2-season career-check** of d5b-t1 (arm `both`) gives rows sha256 `6aecb0bc…` on both trees: builds `e4be89df45616e34` and `6298dc91b04f4fbf`, with no `aging` key in either record; the records are equal but for `fingerprint` and `seconds`. (AB5's `7ee56f89…` was on e7f2164; aging-m5 is AB5 rebased onto the m steps.)
- **`pnpm verify`** exits 0 on the AB6 tree. No file in `packages/contracts`, `engine`, `attributes`, `narrative` or `apps/game` changed, and the league file is unchanged. The record is `scratchpad/ab6/inertness.md`.

**NEW-1** is not in this step: its reader line in `contracts/src/players.ts` was to land with the owner's typed yes, before AB8 merged. (The owner typed *"Yes on NEW-1 and NEW-2"* on 2026-11-14, and the line landed with AB8.)

**For the Orchestrator's CLAUDE.md lines** (no code change). The new flags, on `season`, `career-check` (runs and `--grade`) and `player-checks`: `--no-healing-by-age` (back and rib healing flat with age; needs `--injury-risk spot` or `--ability-rules`, and so `--injuries`) and `--per-contact <n>` (wear from contact, n years a contest past `free`, 791; needs `--ability-rules`, or `--aging ability --injury-risk spot`, and both `--development` and `--injuries`; `player-checks` only with the `both` arm). They name the rules `…-healflat` and `…-wear<n>` in records, caches and reports.

**AB6 review fixes (2026-11-08).** The review's five findings, each checked and applied in `ADR-087 AB6: review fixes`. No default-path output moved (the proofs below). Of the rules only `free` changed, and it is read only with `--per-contact` above 0.
- **`free` re-read on the base AB6 stands on (finding 1, applied).** The 772 came from AB1's v6 baseline (`6b118e35f8d06440`, the old `/1` file), which the rebase note says no longer stands for the new base. 46e8c44's own 20-season default baseline (build `e4be89df45616e34`, rows version 7, the 4 tune seeds, the `/2` file `e9852a70…`) gives entrant medians at 27 in 2033-45 of 843 / 752 / 764.5 / 805.5, 791.25 as the grader reads it (MEASURED; the review's numbers, re-read here with the grader's own definition); the v6 rows re-read give the builder's 782.5 / 759 / 791 / 756 (772.1). `WEAR.free` is now 791 (CHOSEN, to the contest), with both readings in `wear.ts` and the `free` paragraph above; the test pins 791. Nothing plays differently at the defaults (`perContact` 0).
- **The repeat rule's split (finding 2, applied as a correction, the rule kept).** The choice above said the REAL 26.3% is set against the every-draw split; REAL's split is by an earlier time-loss spell (the reader's `seen`), and the weights were computed against it. The rule keeps §12.3.4's wording (every draw, as AB1's reader was built to read), and the choice, `CONCUSSION_REPEAT`'s comment and `priorOfKind`'s now name the mismatch and its size (6.3% of the smoke's time-loss regular-season concussions, about +0.65 points on the pooled out-4+ share).
- **What "inert" covers (finding 3, no code change).** The note's opening now says it: at the defaults (position aging, group injuries) every output is aging-m5's; an `--aging ability` save gains the contact count (§12.3.6 keeps it there; play, events and out file unchanged), and the spot path plays AB6's rules. Keeping the count only on the spot path would make the ability-and-group save strictly inert, but it would amend §12.3.6, so it is left to the Orchestrator.
- **The owner's-rule grep (finding 4, applied).** `players.wear.test.ts` now reads whole bodies in `development.ts`: `developmentWeek`, `abilityWeekInputs` and `developOne` without the position path's own two arms (each found, so a moved arm fails the test), plus `aging.ts` whole; a read planted on a `developOne` line that does not name wear is caught. (AB3's test in `players.aging.test.ts` already read `abilityWeekInputs` and `aging.ts` whole.)
- **`--per-contact` reads a plain decimal (finding 5, applied).** `0.002`, `2e-3`, `.5` and `5.` are taken; `0x10`, `0b1`, `0o7`, a sign, padding, `1e`, `.` and `1_000` are refused (`agingFlags.test.ts`; from the command line `season … --ability-rules --per-contact 0x10` exits 1). `1e3` stays a legal 1,000, as `1000` is: the value is what it says. `--smarts-snaps` (AB3) keeps its `Number` read.
- **For AB9** (named tasks, from the review): (1) re-read `free` on AB9's own `--ability-rules` baseline (the T1 arm's 20-season rows on the 4 tune seeds, the walk's entrants at 27 in 2033-45) before T5 tunes `perContact`, since the ability path's playing time may move it; (2) read the concussion row the real side's way (first 16.0%, later 26.3% and 30.4%), and if the first-concussion share misses, count only time-loss priors in `drawInjury`'s repeat weight (the mark's `REPEAT_DURABILITY` can keep counting every one), with a reader split to match.

**The review fixes' inertness** (MEASURED, 2026-11-08, against 46e8c44 extracted fresh with `git archive` into `scratchpad/ab6/fix/base`, since removed; the same commands as the AB6 note's proofs).
- The nine season runs, the fixed tree against the fresh base, sha256 of each out or save file: A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; D `a6798279…`; C `036372a3…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`. All equal, and equal to aging-m5's reference.
- The ability path's out file (`--development --injuries --aging ability --out`): `1f925db2…` on both.
- The 2-season career-check of d5b-t1 (arm `both`): rows `6aecb0bc…` on both trees (builds `e4be89df45616e34` and `52ae4869e06c1fb7`), no `aging` key, the records equal but for `fingerprint` and `seconds`.
- `pnpm verify` exits 0 on the fixed tree (16:07-16:33Z; franchise 57 files, 843 tests; calibration 143 files, 2,553 tests; the other packages unchanged and passing). The record is `scratchpad/ab6/fix/inertness.md`.

**AB8 built (2026-11-08; behind `retirement: "choice"`).** Players can now retire by their own choice (§12.4). There are three moments a year, on top of §6.1's unsigned rule, and the money takes the path the money thread gave in its answer to M1. This plays only with `retirement: "choice"` and a players' switch on (development or injuries). At the default (`"unsigned"`), every output is aging-m5's (46e8c44) to the byte, with growth off and with growth on; the proofs are at the end of this note. No contracts change: E6 and P7 are already in. Nothing on the new path reads a man's listed position (R1). NEW-1 is still pending (below). What it built:
- **Franchise.**
  - **`players/retirement.ts` (new).**
    - `RetirementRule` (`"unsigned" | "choice"`) and `retirementRule`, which reads absent as `"unsigned"` and throws a `RangeError` on a value the option does not take.
    - The moments (`OWN_MOMENTS`, `ownMoment`):
      - IMMEDIATE is OFF_EVAL week 1 day 7, SLOW is OFF_RESET_FA week 1 day 2, and LATE is training camp week 1 day 1. Their shares are 0.5, 0.25 and 0.25 (CHOSEN, §12.4.2).
      - `momentChance(p, timing)` = 1 − (1 − p)^share, so the three together give the yearly `p`.
      - `reviewSeason(at, timing)` is the regular season a moment decides on. For IMMEDIATE and SLOW it is their own calendar season; for LATE it is the season before the camp.
    - The chance (`retirementChance`, §12.4.3): logit p = a(age) + 0.7 for a long injury + 0.15 a point of rating fall + 0.15 a credited season past 6 + 0.6 for a lost job − 4 × cash owed ÷ cap. The floor is 0.0005.
      - The values sit in `RETIREMENT_CHANCE` (type `RetirementChanceModel`), and tuning sets them.
      - a(age) is the logit of the REAL retired-list rates by band: 25 and under 0.20%, 26-28 0.50%, 29-30 1.28%, 31-32 2.32%, 33 and over 2.95%.
      - The terms and the floor are §12.4.3's start values (GUESS).
      - `ageRate` gives a man's band rate. `chanceByAgeBand` is §12.4.6 test 7's tuning helper: the mean chance by band over a roster.
    - **His record.** `retirementInputs` builds each input from his own record:
      - Age: his age in the season reviewed, as the REAL table and the reader band him: `bio.age`, less one at LATE, since `turnYear` makes everyone a year older before camp. So a year's three moments read one band. (As first built, LATE read `bio.age`, the next band up for a man at a band's edge; the review fixes, below.)
      - A LONG or MAJOR injury in the league year of the season reviewed (`cap/money.ts` `leagueYear`, up to the moment): his public injury report (`condition.injury`, by `since`) and the steps' history (`PlayerMemory.injuries`, by `at`).
      - Rating fall: from `PlayerMemory.lastReview`.
      - Credited seasons: `draft/cutdown.ts` `seasonsIn`.
      - A lost job: from `PlayerMemory.starts`.
      - Money ahead: `cashOwed` ÷ `cap(transactionYear(at))`, signed men only.
    - **The starts** (`countStarts`). At each regular-season game week's end the week step adds, for every man on his team's 53, two numbers: his snaps on his side, and the snaps of that side's busiest man for the team in that game. His side is the chart key that lists him on his team's chart as it stands (before the week's rebuild), else where most of his snaps came (`aging.ts` `weekSide`, §12.2.6). The key is counted for his review. He started a season with half his side's snaps or more over it (`STARTER_SHARE` 0.5, as the career check's reader reads a starter; `startedIn`). The record keeps this season and whether he started the season before.
    - **The review** (`reviewOf`, written for every candidate at each IMMEDIATE moment, kept in `PlayerMemory.lastReview`).
      - It takes his overall (`overallWithCarryAt`) at the profile his team charted him at most that regular season (`mostCharted`), else at his best profile (`bestProfile`).
      - It takes the fall since the review of the season before, judged at that review's profile, so the same profile is used both years. SLOW and LATE read the IMMEDIATE review of their year.
      - It reads TRUE ratings: this is NEW-1's term (§12.10). The file's header and `reviewOf`'s comment say so.
    - **The step** (`ownRetirements`).
      - The candidates are every man who is not a prospect, on a team (its 53, practice squad or reserve) or in `freeAgents`, in id order.
      - Each draws on `createRng(seed, "franchise:retirement").fork("retire/<season>/<timing>").fork(<player id>)` (`RETIREMENT_STREAM`), where the season is the moment's calendar season. So no draw depends on list order.
      - A signed man's money is booked through `retire()` (below). He is taken off his team's 53, every chart key, the practice squad and reserve.
      - A free agent leaves `freeAgents`.
      - Either way he leaves `players` and the steps' memory (`forget`), and `PLAYER_RETIRED { player, timing, reason: "OWN_CHOICE", team }` is sent. `team` is absent for a free agent.
  - **`players/types.ts`.**
    - `PlayerMemory.starts` (`SeasonStarts`) and `PlayerMemory.lastReview` (`RetirementReview`) are franchise-only and written only with `retirement: "choice"`. A default run's memory has neither, so its saves are unchanged.
    - `switches.retirement` is new.
  - **`players/unsigned.ts`.** `forget` is exported. It also drops `unsignedSince`; `unsignedDay` already dropped it on its own, so the old rule's memory is unchanged. Where the memory holds them, it drops `starts`, `lastReview` and AB6's `contact`. Built alone it read `contact` without its type, so it worked before and after AB6; stacked on AB6 (aging-m7) it reads the typed `PlayerMemory.contact`.
  - **`players/development.ts`.** `overallWithCarryAt(player, profile)` is new. `overallWithCarry` is now that at his listed position, with the same numbers.
  - **`players/steps.ts`.**
    - `PlayerStepsConfig.retirement` is checked as `injuryRisk` is. It acts with either switch on and is written into `switches` only when it is `"choice"`.
    - With choice, the steps are `players:week`, then `players:retire`, then `players:unsigned`. The retire step runs on the three days only, priced with the steps' cap (`config.cap`, else flat at the rules' cap; `runSeason` gives the steps the year's).
    - On the LATE day the unsigned rule's step still runs after it, on whoever is left.
  - **The money** (the money thread's answer, §12.11 M1).
    - `draft/money.ts` `retire(book, dead, player, team, at)`, modeled on `release`, ends his live deal and every other open deal he holds with the same team through `releasePlayer(c, at, { reason: "RETIRED" })`: an extension not started, and at IMMEDIATE also the deal whose last year was the season just played, which stays open until the new league year. So no open deal of a retired man is left on the book. It books the charges and sends no `PLAYER_RELEASED`. (As first built it ended only deals with a year after the moment's transaction year, which at IMMEDIATE left an expiring deal open beside an early extension; the review fixes, below.)
    - `cap/money.ts` `releasePlayer` with `reason: "RETIRED"` (`retiredFrom`):
      - He forfeits his salary, guaranteed or not, and every bonus not yet earned (roster, workout, per game).
      - A bonus this league year has already earned stays charged, by a release's rules: the roster bonus once the league year has opened (SLOW and LATE), the workout bonus from the summer on (LATE). So a retiring team gets back no cap room for money already paid. (As first built it charged proration only, which dropped earned bonuses too; the review fixes, below.)
      - Only the proration not yet counted accelerates, option bonus and void years included.
      - It splits at June 1 by the date alone; a release's post-June-1 designation is not read.
      - Nothing is clawed back.
      - So IMMEDIATE books into the coming league year and SLOW into the one just opened, all before June 1. LATE books this year's part now and the rest next year.
      - Every other call to `releasePlayer` takes the old path, and every existing release test passes unchanged.
  - **`index.ts`** exports `retire`, `forget` and the retirement API.
- **Calibration.**
  - `--retirement unsigned|choice` (`agingFlags.ts`) is on `season`, `career-check` (runs and `--grade`) and `player-checks`.
    - It travels in the one set with the aging options and the injury risk (`AgingSwitches.retirement`), so it is recorded, restored and named as they are.
    - The label ends in `choice` (`choice`, `spot-choice`, `ability-choice`, `ability-spot-choice`; stacked on AB6, after its `healflat` and `wear<n>`: `ability-spot-healflat-wear0.002-choice`). The label joins the career-check fingerprint, the records and checkpoints, `gradedAging`, the report's name and **Aging** line, and the player-checks file names.
    - `agingFromRecord` reads it back and refuses a value it does not know. A career-check resume checks it against the people's `PlayerMemory.switches`.
  - `--ability-rules` now sets all three, `--aging ability`, `--injury-risk spot` and `--retirement choice`, as §12.1 has it. It is refused beside `--retirement unsigned`.
  - The refusals:
    - `season` refuses `--retirement choice` with neither `--development` nor `--injuries`, and refuses any of the flags with `--load`, since the save carries its own on.
    - `career-check` plays it on every arm, since each has development on.
    - `player-checks` plays it on every arm but `off` (`retirementActsOn`), and refuses it when only `off` is chosen.
  - **The reader.** `careerCheck.ts` `retirementsOf` reads an OWN_CHOICE retirement's way by its `team`: signed with one, unsigned with none, not worked out from the book.
    - The v6 rows needed nothing else. `retiredHow.byMoment` already has IMMEDIATE, SLOW and LATE, and `byYears` reads every way.
    - `retiredNextYear`'s window, from Y's final week to Y + 1's, holds all three moments. That was READ, and a test now holds it.
  - `player-checks` counts `roster.ownRetired` and `ownRetiredPerSeason`, and its report adds a line, only when an arm had some.
  - `careerGrade.ts`'s two retirement notes now say that the default has no own-choice retirement and `--retirement choice` adds them. The file is outside the career-check fingerprint, so no build moved.
- **Tests.**
  - Franchise `test/players.retirement.test.ts` (new, 34 tests):
    - **The option.** The steps' order, and the switches recorded only with `"choice"`.
    - **§12.4.6 test 1.** The same man under two `bio.position` values on one chart key counts the same starts, gets the same review (at the key, not his listing) and the same chance. A crowd of 300 relisted at random draws the same retirements.
    - **Test 2.** The floor at 22, and the order of every term.
    - **The record.** Injuries this league year, a lost job, the season's roll, a man off the chart, the cash owed.
    - **Test 3.** The same seed gives the same people; a shuffle of the players, rosters and free agents changes nothing.
    - **Test 4.** Each moment's day and no other. Never with `"unsigned"`. On the LATE day the unsigned rule's step runs after it, on whoever is left. The IMMEDIATE review.
    - **Test 5.** A signed man (the 53, a chart key, the practice squad, reserve) against a free agent and a prospect: events, lists, money, `forget` (`unsignedSince` and `contact` included); nobody gone leaves the people as they were.
    - **Test 6.** `forget` keeps the old memory's keys. `test/players.unsigned.test.ts` is unchanged and passes.
    - **Test 7.** The helper hits the a(age) table.
    - **A season through the year.** Retirements at the moments, nobody left on a list, the same season for the same seed. `"unsigned"` typed is the default's season to the byte. A week-9 save carried on equals the straight run.
    - **A year with the league year's market and the draft on books.** Each retiree's deals end RETIRED at his moment, and his dead money equals the proration left. No release or signing of him follows. The SLOW retirements come before that day's first free-agent signing (§12.4.2).
    - **The grep (R1).** No `bio.position`, no `position` identifier, no `POSITION_GROUP`, no `sideOf` in `retirement.ts`, the retire step, the count's call, `overallWithCarryAt`, `weekSide`, `chartSpots`, `forget`, `retire` or `retiredFrom`, with planted lines to show it bites.
  - Franchise `test/money.retire.test.ts` (new, 12 tests), §12.4.4's money tests:
    - Each moment books the right years.
    - The forfeits.
    - The option bonus and void years.
    - The designation is not read.
    - A later deal ends both.
    - The cap room goes up by the cap hit less the dead money.
    - No `PLAYER_RELEASED`.
    - `test/cap.money.test.ts` is unchanged.
  - Calibration `test/agingFlags.test.ts` (9 tests added, 3 extended):
    - The flag, `--ability-rules`, labels, records, `agingOf`, `actingRules` and `assertRulesAct`, `seasonAging` and `seasonPlayers`, player-checks' arms.
    - A generated league's memory records it with either switch on.
    - The cap-check walk records all three.
  - Calibration `test/careerCheckRun.test.ts` (1 added, 4 extended): the fingerprint (`choice` and `ability-spot-choice` each their own, `"unsigned"` adding nothing), `armInput`, `gradedAging`, a seed under it recorded, checkpointed, resumed and refused under other sets, and a checkpoint whose people ran under it refused.
  - Calibration `test/careerCheck.test.ts`: the reader reads OWN_CHOICE by `team`, by moment, inside the cohort's year.
  - Calibration `test/playerChecks.test.ts`: `ownRetired` counted apart from the unsigned rule's, and present only when there were some.

**NEW-1 was pending when AB8 was built; it has landed with AB8.** The rating-fall term reads true ratings, as the owner answered (Q3, yes). NEW-1's reader-comment line in contracts `players.ts` (`TrueAttributes`) was not added when AB8 was built: it waited for the owner's typed "yes on NEW-1", to land before AB8 merged. The owner typed *"Yes on NEW-1 and NEW-2"* on 2026-11-14, and the line landed with AB8 (`ADR-087 NEW-1: the retirement review reads true ratings, the fifth franchise reader`): the comment now lists five franchise readers of truth, and `docs/design/contracts.md`'s copy of it says the same. It is a comment only, so no output moves. `retirement.ts` names it in its header and in `reviewOf`.

The choices it fixed (CHOSEN unless marked):
- **The year a moment decides on.** IMMEDIATE and SLOW decide on the regular season just ended; LATE decides on the season before the camp. So the three moments split one year's chance, and their inputs are that year's.
- **"This league year"** for the injury term is the league year the season reviewed was played in (`leagueYear`: from OFF_RESET_FA week 1 day 1 of the season before to the end of that season's OFF_EVAL), up to the moment. That is one window a reviewed year, and the next year's does not overlap it: an injury between the new league year and camp counts in the next year's review, not at LATE. P8's pre-league history reaches it only on the spot path, through the seeded memory (`PlayerMemory.injuries`), and never counts: the file's own season's spells are dropped (§12.3.7), so every seeded entry is dated in a regular season before the league's first, a league year no review reads. (As first built the window ran from the same opening to the moment, so at LATE it was about 17 months and overlapped the next year's; the review fixes, below.)
- **The review's profile** is the chart key he was counted at most in that regular season's games, with ties going to the first in `SPOT_ORDER`. With no key it is his best profile over `SPOT_ORDER`, at his carried overall. The first year of a walk has no review before it, so no fall.
- **A start** is counted from the regular season's games while he is on a 53. A game he sat out on no key and with no snap (hurt and off the chart, say) counts nothing either way. A game on a key with no snap counts against his share. The denominator is the side's busiest man's snaps in that game.
- **Money ahead** is the whole year's base, roster, workout and per-game bonus over every open deal with his team, from the moment's transaction year on (an extension not started counts), less that year's bonuses already earned at the moment (`earnedBonuses`: at SLOW the roster bonus, at LATE the roster and workout bonus), ÷ that year's cap. A free agent takes 0. (As first built it counted the moment's year whole; the money thread's follow-up, below.)
- **The draws** fork by the moment's calendar season (`retire/<at.season>/<timing>`): the LATE draw of the 2027 camp is `retire/2027/LATE`, and it decides on 2026.
- **The step order** on the IMMEDIATE day: the week step (that week's healing and away-from-football injuries, and the chart) runs first. So a man hurt that week counts as hurt.
- **Chart keys** that lose their last man stay as empty lists, and the next week's rebuild fills them.
- **The label** puts `choice` after `spot`, so AB5's names (`spot`, `ability-spot`) are unchanged and their caches still read.

**Smokes** (MEASURED, 2026-11-08; one seed each, so these show that it runs, not what it does to the league). Each was played again after the review fixes (below); where a number moved, the first-built one follows in brackets.
- **Season** (`season --seed homie-1`):
  - `--development --injuries --retirement choice` gives 5 own-choice retirements (IMMEDIATE 2, SLOW 1, LATE 2, all signed). Beside them are the unsigned rule's 19, as at the default.
  - A second run is the same file to the byte (sha256 `3ebc0981…`, the same file as first built: the generated league's deals carry no roster or workout bonus, and no draw there moved with the LATE age).
  - A week-9 save carried on ends with the same players, season and rosters as the straight run (the league and coaching parts differ, as they do on the default path).
  - On the stand-in league, choice gives 17 (IMMEDIATE 9, SLOW 5, LATE 3) [19: 9 / 5 / 5] beside 27 unsigned. The LATE moment is the 2027 camp, where the men now read their 2026 age. `--ability-rules` gives the same counts and records `{ aging: "ability", injuryRisk: "spot", retirement: "choice" }`.
  - No own-choice retiree has a `CONTRACT_EXPIRED`, `CONTRACT_SIGNED` or `PLAYER_RELEASED` after his retirement (READ, every smoke above).
  - No signing falls on the SLOW day in the season command. The franchise test with the market on books puts the SLOW retirements before that day's 137 signings.
  - The four refusals exit 1.
- **Career-check** (3 seasons, d5b-t1, arm `both`, graded with `--smoke`; the tables are in `scratchpad/ab8/inertness.md`, and the cache folders were deleted after). Played again on the review-fix tree (builds `a8ef1ab1310d716c` for choice and `1093f44a47be3618` for `--ability-rules`); the default column is the first-built run's, whose path the fixes do not touch (the 2-season rows below are unchanged).
  - **retired-signed** by age (choice / `--ability-rules` / REAL): 0.00 / 0.00 / 0.20%, 0.34 / 0.34 / 0.50% [0.46 / 0.46], 0.94 / 0.95 / 1.28% [0.93 / 1.27], 2.99 / 2.87 / 2.32% [3.02 / 2.94], 7.58 / 8.09 / 2.95% [8.40 / 7.52]; every age 0.74 / 0.77 / 0.63% [0.81 / 0.81].
    - The young bands sit at or under REAL.
    - 33 and over is still more than twice REAL. The fixes moved it within one-seed noise (down under choice, up under `--ability-rules`); the years term (+0.15 a credited season past 6) still stacks on an age table that already holds the age. That is for AB9.
  - **Retirements a season** under choice: 19.0 [18.7] by own choice while signed and 10.3 [11.7] unsigned. The unsigned rule's count falls from 363.7 to 341.7 [345.3].
  - **Against the default run, at every age:** back-on-53 is .7051 [.7071] against .7064 and starters-gone .1650 [.1650] against .1687, which is noise on one seed. At 33 and over the change goes the expected way: back-on-53 −.071 [−.058] and starters-gone +.073 [+.073].
  - **By moment** (own choice while signed, a season): IMMEDIATE 12.3 [11.0], SLOW 2.33 [2.67], LATE 4.33 [5.0], SEASON_END 0.
  - **By years in the league:** 1.0 / 2.0 / 2.67 / 5.0 / 8.33 a season [1.0 / 2.0 / 2.33 / 4.67 / 8.67] (0, 1-2, 3-5, 6-9, 10+). The final-week cohort by years is at or under REAL until 10+, which is 8.0% [8.6%] against 3.5%.
  - At the default every own-choice row is 0.

**Inertness** (MEASURED, against 46e8c44; the same commands). As first recorded, the base side ran in a separate worktree (`scratchpad/ab8/base-wt`, since removed), but the AB8 side's nine runs (13:50-13:58Z) were started before the last source edit (`retirement.ts` and `index.ts` at 13:55), so runs A to E did not play the committed source. The review re-ran all nine on 85066be (15:18-15:27Z), and every hash matched. They were run again on the review-fix tree, after its last source edit and against a fresh copy of 46e8c44 (`git archive`, in `scratchpad/ab8/fix/base`, since removed), 16:20-16:34Z; the review fixes' note (below) has that record. The hashes are the same each time.
- **The nine season runs are byte-identical.** The sha256 of each out or save file:
  - A, growth off: `63febe8b…`
  - B, `--stop-after 9 --save`: `66108c69…`
  - B, `--load`: `8f7f112a…`
  - D, the stand-in league, growth off: `a6798279…`
  - C, `--development --injuries`: `036372a3…`
  - E, the stand-in league, `--development --injuries`: `a3b82c8b…`
  - F, growth on, `--save`: `e1dafb12…`
  - F, growth on, `--load`: `329818b2…`
  - G, `--development` alone: `4a51db00…`
- **The 2-season career-check** of d5b-t1 (arm `both`) gives rows sha256 `6aecb0bc…` on both trees: builds `e4be89df45616e34` and `84f789f5d324fbb6` (the review-fix tree: `63f1074615d94d4a`), with no `aging` key in either record. The records are equal but for `fingerprint` and `seconds`.
- **`pnpm verify`** exits 0 on the AB8 tree (franchise 853 tests in 57 files, calibration 2,555 passed and 111 skipped in 184 files; for the review-fix tree, see its note). No file in `packages/contracts`, `engine`, `attributes`, `narrative` or `apps/game` changed, and the league file is unchanged. The record is `scratchpad/ab8/inertness.md`.

**For the Orchestrator's CLAUDE.md lines** (no code change). The new flag is `--retirement unsigned|choice`, on:
- `season`, which needs `--development` or `--injuries`;
- `career-check` runs and `--grade`;
- `player-checks`.

`--ability-rules` now sets `--retirement choice` too, so its set is named `ability-spot-choice`. What AB5 wrote under `--ability-rules` was named `ability-spot`. A re-run of the same command line now reads and writes `ability-spot-choice`, and AB5's set is typed `--aging ability --injury-risk spot`. Stacked on AB6 (aging-m7), `--ability-rules` with AB6's two knobs is named `ability-spot-healflat-wear<n>-choice`, and the switches are recorded in the order AB5's, AB6's, AB8's (`injuryRisk`, `healingByAge`, `perContact`, `retirement`).

**AB8 review fixes (2026-11-08).** The review's confirmed findings, applied in `ADR-087 AB8: review fixes`. Every change is on the `retirement: "choice"` path, so the default path does not move (the proofs at the end). The AB8 note above is corrected in place, each change marked "as first built".
- **Every open deal with his team ends** (`draft/money.ts` `retire()`). At IMMEDIATE (OFF_EVAL, which counts in the coming league year), take a man whose deal's last year was the season just played and who also holds an early extension. `liveIndex` picked the extension, and the loop ended only deals with a year after the transaction year. So his expiring deal stayed open, and the new league year expired it and sent `CONTRACT_EXPIRED` for a retired man. The money was the same. Now every other open deal he holds with the team ends RETIRED (a void year left on the expiring deal accelerates with it).
- **Earned bonuses stay charged** (`cap/money.ts` `retiredFrom`, new `earnedBonuses`, private as first built and exported since the money thread's follow-up). As first built, a retirement charged proration only, so it also wiped the bonuses a release treats as earned: at SLOW the roster bonus, at LATE the roster and workout bonus. The team got back cap room for money already paid, against the note's own "every bonus not yet earned". Now this league year's earned bonuses are charged by a release's offseason rules: the roster bonus outside OFF_EVAL, the workout bonus from OFF_SUMMER on. On the test deal SLOW books $17M (it was $15M) and LATE $7.5M and $10M (it was $5M and $10M), each a release's figure less the salary and guarantees. This is confirmed by the money thread (its review of AB8, which found no defects): "only the proration accelerates" is about money moved from later years, and a paid bonus is this year's money already spent. `scratchpad/ab8/money-review.md` asked it to confirm or reverse this. That note also pointed out that the money-ahead term (`cashOwed`) still counted those paid bonuses as owed at SLOW and LATE; the money thread's follow-up (below) leaves them out.
- **His age in the season reviewed** (`retirement.ts` `retirementInputs`). The REAL a(age) table is by age in the season reviewed (Y-1 in `nfl-careers.md`), and so is the reader's retired-signed row. `turnYear` makes everyone a year older before camp, so the LATE moment (camp S+1, reviewing S) read one band up for a man at a band's edge: 25 at 0.50% instead of 0.20%, 32 at 2.95% instead of 2.32%. The age is now `bio.age - (at.season - season)`, so all three moments of a year read one band.
- **One injury window a reviewed year** (`longInjuryIn`). The window ran from OFF_RESET_FA of the season before up to the moment. At LATE that was about 17 months (about 11 at IMMEDIATE), and it overlapped the next year's window, so an offseason LONG or MAJOR injury raised his chance at LATE for S and again at all three moments for S+1. Now it is the league year of the season reviewed (`cap/money.ts` `leagueYear(stamp) === season`), up to the moment. An injury between the new league year and camp counts in the next year's review only.
- **The note's wording.** SLOW books into the league year just opened, not the next one (§12.4.4 had it right). The money bullet now says IMMEDIATE books into the coming league year and SLOW into the one just opened, all before June 1.
- **The inertness record's provenance.** The inertness paragraph above now says the first AB8-side runs began before the last source edit, and that the review and these fixes re-ran them.
- **Tests.**
  - Franchise `players.retirement.test.ts` has 38 tests, 4 of them new:
    - The injury window at every moment, against the next year's, from his history and his report.
    - One man's age band at all three moments, through `turnYear`.
    - Each moment's draws pinned to `createRng(seed, RETIREMENT_STREAM).fork("retire/<season>/<timing>").fork(<id>)` against the chance.
    - A crowd with one more candidate whose id sorts first keeps every other man's outcome at all three moments.
  - In the same file, test 5's money and the market-year test now count the earned bonus, and the market-year test also checks that no deal of his ends after his moment and no `CONTRACT_EXPIRED` follows. The R1 grep also reads `earnedBonuses`.
  - Franchise `money.retire.test.ts` has 14 tests, 2 of them new: the coming year's bonuses forfeited at IMMEDIATE (and the per-game bonus never earned at a moment), and an expiring deal plus an early extension ending RETIRED at IMMEDIATE in either book order, with nothing left for the new league year to expire. The SLOW, LATE, option-bonus, no-proration and later-deal tests now hold the earned bonuses.
  - Each new guard was shown to bite (MEASURED). One defect was planted at a time in the source, and each made the test meant for it fail:
    - the old loop: 1 failed;
    - a draw in sequence (`root.next()`) in place of the man's own fork: 2 failed;
    - `bio.age` at LATE: 1 failed;
    - the old window: 1 failed;
    - no earned bonuses: 6 failed.
- **Proofs** (MEASURED, 2026-11-08, after the last source edit: the src diff's sha256 was the same at the start and end of the runs).
  - **The nine season runs are byte-identical** to a fresh copy of 46e8c44, with the same hashes as above. The base side was 16:20-16:26Z and the review-fix side 16:26-16:34Z. Run C typed with `--retirement unsigned` is also C's file.
  - **The 2-season career-check** rows are `6aecb0bc…` on both trees, built `e4be89df45616e34` and `63f1074615d94d4a`. Neither record has an `aging` key, and the records differ only in `fingerprint` and `seconds`.
  - **The smokes** above were played again on this tree.
  - **`pnpm verify`** exits 0 on the review-fix tree (16:56-17:17Z, `scratchpad/ab8/fix/verify.log`). Build, test and typecheck each exit 0: franchise 859 tests in 57 files, calibration 2,555 passed and 111 skipped in 184 files, engine 1,633 passed and 2 skipped in 84. No file in `packages/contracts`, `engine`, `attributes`, `narrative` or `apps/game` changed, and the league file is unchanged.
  - The records are `scratchpad/ab8/inertness.md` §6 and `scratchpad/ab8/fix/`. The cache folders were deleted after.
- **NEW-1 was still pending at the fixes**, as above: its reader-comment line in contracts `players.ts` was to land with the owner's typed "yes on NEW-1", before AB8 merged. It did: the typed yes came on 2026-11-14 and the line landed with AB8 (the AB8 note). The fixes change no contracts file.

**AB8 money-thread follow-up (2026-11-08).** From the money thread's review of AB8, which found no defects. Applied in `ADR-087 AB8: money ahead leaves out bonuses already earned (money thread review)`. Only the `retirement: "choice"` path reads it, so the default path does not move (the proofs below).
- **Earned bonuses stay charged: confirmed by the money thread.** A retirement keeps this league year's bonuses already earned charged (the roster bonus outside OFF_EVAL, the workout bonus from OFF_SUMMER on), as a release does. The review fixes' bullet above and the code comment (`cap/money.ts` `earnedBonuses`) now say so.
- **Money ahead leaves out bonuses already earned** (`players/retirement.ts` `cashOwed`). Money ahead is what he gives up by retiring, and a bonus already paid is his either way. As first built, `cashOwed` counted the moment's transaction year whole, so at SLOW and LATE it still counted the roster bonus (and at LATE the workout bonus) that the money path charges as earned. Now it takes `earnedBonuses(thatYear, at)` off the moment's year. `earnedBonuses` is exported from `cap/money.ts` and is the one definition: `retiredFrom` charges it and `cashOwed` leaves it out, so the two cannot drift. It is not exported through the franchise index, since only the package's own test reads it. IMMEDIATE does not change (nothing of the coming year is earned in OFF_EVAL). On the test deal (Y + 1: base $6M, roster bonus $1M, workout bonus $0.5M, per-game bonus $0.25M, then $7M and $8M), IMMEDIATE owes $22.75M, SLOW $21.75M and LATE $21.25M; the per-game bonus is still ahead at every moment.
- **No clawback (agreed).** Under the CBA a team may recover signing bonus allocated to years he won't play, and money recovered comes off a later cap; teams often don't pursue it (REPORTED by the money thread). Not modeled.
- **For AB9** (named task, from the money thread's review; the money thread's reading, not counted): the SLOW moment is the day after the league year opens, so every SLOW retiree has already earned his roster bonus under our rule, while real players who plan to retire mostly say so before a roster bonus comes due; whether SLOW should mean "decides over the spring" is a timing question for AB9, not a money one.
- **Tests.** Franchise `players.retirement.test.ts` has 40 tests, 2 of them new:
  - The cash-owed test now has SLOW drop by the roster bonus and LATE by the roster and workout bonus, with IMMEDIATE whole, and the SLOW money-ahead input to match.
  - New: at every moment of two years, on a deal with bonuses each year, an extension not started and a void year, `cashOwed` is the old whole-year sum less exactly `earnedBonuses` of the moment's year (0 at IMMEDIATE).
  - New: the shared-helper test. `cashOwed` and `retiredFrom` each call `earnedBonuses` and name no phase of their own, and `cap/money.ts` holds the one definition. Planted strings show it bites: a copy of the rule, a copy beside the call, and a reader that skips the helper each fail it.
  - The R1 grep still reads `earnedBonuses` (its slice now starts inside `export function earnedBonuses(`).
  - Each new guard was shown to bite (MEASURED). One defect was planted at a time in `cashOwed`: the old whole-year sum failed 3 tests (the two value tests and the shared-helper test); a second copy of the rule inline in place of the call failed 1, the shared-helper test, and the value tests passed.
- **Proofs** (MEASURED, 2026-11-08, on this tree after its last source edit: the source diff's sha256 was the same at the start and end of the runs).
  - **The nine season runs are byte-identical** to the AB8 note's hashes (18:21-18:27Z): A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; C `036372a3…`; D `a6798279…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`. The changed path runs only under `retirement: "choice"`, so this checks that nothing else moved.
  - **The stand-in season smoke** (`season --seed homie-1`, the stand-in league, `--development --injuries --retirement choice`), before and after: own choice IMMEDIATE 9, SLOW 5, LATE 3 both times, beside 27 unsigned, and the two out files are the same to the byte (`dc34d8b6…`). Nothing moved. The stand-in deals do carry the bonuses (2027 years: 148 with a roster bonus, 283 with a workout bonus, of 1,282), so money ahead did fall for some men at SLOW and LATE. But the term is small: at 4 a cap's worth (GUESS) against a $300M cap (the default rules' number, read here as the scale), the logit shift is a median 0.02 and at most 0.65 at SLOW (147 men), and a median 0.003 and at most 0.65 at LATE (385 men; MEASURED from the league file's 2027 years). With most men's chance at a moment well under one percent (GUESS: not read from the smoke's own chances), that should add well under one retirement a season (GUESS), and on this seed no man's draw fell in the gap. A lower money-ahead term only ever raises a chance, so on another seed a man could retire who did not before.
  - **`pnpm verify`** exits 0 on this tree (18:27-18:49Z, `scratchpad/ab8cash/verify.log`). Build, test and typecheck each exit 0: franchise 897 tests in 59 files, calibration 2,568 passed and 111 skipped in 184 files, engine 1,633 passed and 2 skipped in 84. No file in `packages/contracts`, `engine`, `attributes`, `narrative` or `apps/game` changed, and the league file is unchanged. The records are in `scratchpad/ab8cash/`.

**AB7 built (2026-11-08; on made-up data only).** Real veterans' past injuries (P8, §12.3.7), through a new in-place importer command, `standin-injuries`. Built and tested on made-up rows only: no real run, no network, no sealed table. The committed league file is unchanged (sha256 `e9852a70…`, still `standin-development/2`), so every default-path output is aging-m7's (9b13f88) to the byte (the proofs below). The custody run, in the thread that holds the sealed tables, regenerates the file as a data diff (`scratchpad/ab7/custody-run.md`; in short below). No contracts change: P8 is already in. Nothing on the new paths reads a man's listed position (R1). Built to the Orchestrator's rulings on the build spec and its critic's 19 findings (`scratchpad/ab7/rulings.md`). What it built:
- **The command** (`importer/real/injuriesMain.ts`; the command itself is `runStandinInjuries` in `injuriesCommand.ts`):
  - `pnpm --filter @ff/attributes standin-injuries -- [--league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run]`.
  - The snapshot (`injurySnapshot.ts`): the schedule, and for 2019 to the file's season the injury reports, weekly rosters and snap counts, fetched into `<cache>/injuries/<today, UTC>/` through a temporary folder (a failed fetch leaves no dated folder), each file's bytes and sha256 in a manifest. It refuses a snapshot of another season, one fetched before the file's `snapshotDate`, a file that does not match its manifest, a missing column and an empty file. It also refuses an earlier season with no games, the file's own season with no regular-season game before the cut, and any regular-season game of the file's season whose `gameday` is not written YYYY-MM-DD (review finding 9; before it, a schedule whose dates read wrong would have cut every game of the file's season without a word, and a spell still open at the last season's end would have been written as healed). Each refusal names the file, the season and a count, never a value.
  - The rows (`injuryRows.ts`): one cell reader, as calibration's CSV reader reads a cell (trimmed, "" as none, whole numbers truncated), and a blank `game_type` read as the regular season, as `isRegular` does (critic 6).
  - The copy (`injuryRules.ts`): calibration's spell rules (classify, timeline, spells), code only, never a comment.
  - The records (`injurySpells.ts`): the join through the sealed table (refused unless the table's stand-in names agree with the file's for every man, critic 5), the cut, the chains, the overlap merge and the records, as §12.3.7 now words them.
  - The block (`pastInjuries.ts`): its type, `standin-injuries/1`, and the check `standin-development` makes before copying from it (season, version, `through` against the file's `snapshotDate`, ids, kinds, stamps, order; critic 11).
  - The file (`leagueFile.ts`): `withPastInjuries`, `withoutPastInjuries` and `pastInjuriesWrites`, which writes only when nothing but AB7's paths changes. `import-real` now builds its file through `importRealFile` (`main.ts`, critic 16) and adds the block when its cache holds an injuries snapshot of the file's season.
  - `standin-development` writes P8 at `/3` only when the file has a block, and `/2` byte for byte otherwise (ruling B).
- **No value in any failure** (critics 1-3). Every refusal names a check, a stand-in id, a path or a count, never a row value or kind text. Every leak assertion counts its matches and fails with a number.
  - Every importer entry point (`main.ts`, `contractsMain.ts`, `developMain.ts`, `injuriesMain.ts`, `officialsMain.ts`) prints the message alone, never the error object or its stack. A source scan in `standinInjuries.test.ts` holds that (review finding 5).
  - A `--league` that is not JSON, or is JSON but not a stand-in league file, is refused by its path and the kind of thing it is, never by its text (`readLeagueText`, finding 3). `standin-development` refuses a file that is not JSON the same way.
  - **The printout guard** (finding 2). Before it prints or writes anything, `standin-injuries` checks its own lines and the block's JSON against what it read (`printoutLeaks`): every real id it joined, every team code in the schedules, rosters and snap counts, and every roster or snap name of two words or more. It also checks for gsis-like and pfr-like ids. If any count is above 0, it refuses with the counts only ("the printout or the block would hold real values (names 2, ...): nothing printed or written"), and prints and writes nothing. The names and codes are held in memory for this check only.
- **`--cache`** must be inside the package's gitignored `data-cache/` (critic 4). `import-real` and `standin-officials` have the same gap: neither checks its `--cache`. `import-real`'s gap is the wider one: it fetches raw parquet into whatever folder it is given, writes `sealed.json` there, and since AB7 reads `<cache>/injuries/` from it (review finding 8). Neither gap is fixed here. A later batch should move the check into one shared helper that all three commands call.
- **Calibration** (the loader, the season header, the reader):
  - `standInLeague.ts` knows `/3`. `forSwitches` keeps `injuryHistory` only with injuries on and `injuryRisk: "spot"`, and drops it otherwise (the loader pin `b080396c…` holds).
  - On the spot path the loader refuses a bad record (one check at a time, naming the check and the man, never a value). On any path it refuses an `injuryRisk` that is neither "group" nor "spot", which would otherwise play the group path silently. A `/1` or `/2` file on the spot path plays with no history.
  - The season command prints one line on the spot path: "Past injuries (P8): N men's histories, seeded into injury memory once", or "none in this league file (<version>)".
  - The career-check reader starts a spot-path walk's concussion counts from each man's P8 concussions and his copied concussion (`careerAging.ts` `pastInjurySeed`), and adds `p8: { seededMen, seededRecords, seededConcussions, copiedMapped }` to spot-path rows only (ruling D5). A copied injury on the non-football list (`setting` "AWAY") is left out of `seen` (critic 8). There is no rows version bump: default and group-path rows are byte-identical.
- **Franchise** (spot path only):
  - `REAL_PART_KINDS` (`injuryTables.ts`) and `realKindOf` (`injurySpot.ts`) read a `real:` kind, P8's or a copied injury's report-text slug, as the game's kind of that body part. Other and unknown go to `"other"`, never drawn and never a repeat. The keyword table is `players/realParts.ts`, its own copy, pinned by `PARTS_VECTORS_SHA256` beside attributes' copy (ruling on critic 14), and by `KEYWORD_TABLES_SHA256` on all three sides (below); franchise reads no attributes file.
  - `seedPastInjuries` (`injuries.ts`) puts the histories into `PlayerMemory.injuries` once, in `runSeason` before any day step, only when there is no memory yet (a save, a checkpoint or a walk's later season carries it), with each record's band from its weeks. No event: these happened before the league.
  - `heal` reads a copied injury's kind through `realKindOf` on the spot path (ruling C), so a copied concussion and a seeded one are one kind. On the group path it heals under its `real:` kind, as before.
- **Choices** (CHOSEN unless marked):
  - `knee` reads as `knee-mcl` (ruling on critic 19), recorded in the block's `method` (`franchiseKind`). For AB9: a real ACL history is a prior only for `knee-mcl` draws, never for `acl` draws.
  - The 4-week window after leaving a roster holds whether his next spell is with the same team or another: a man released or moved off the 53 while hurt, then listed again by the same team within 4 weeks, chains too. Ruling D4 words the rule as "into another team's spell". The wider reading follows the spec's chain rule, which has no team test, and critic 13's window, which applies to every LEFT link. The block's `method.chain.left` now says "with the same team or another". **Confirmed by the Orchestrator** (review finding 11): a man let go while hurt and signed again by the same team while still out has the same injury, and the 4-week window bounds both cases alike.
  - The window is inclusive. A next spell that starts exactly 4 calendar weeks after his last missed week chains; one that starts 5 weeks after does not (both tested, for both the same team and another team; finding 14).
  - A week on the non-football list between links does not break a chain: only a week played or healthy on the 53 does.
  - Two or more overlapping links on two teams (a trade week's rows on both) become one link, from the earliest start to the latest end (the Orchestrator's ruling on review finding 10). As first built, the longer was kept whole and the shorter's weeks outside it were lost. The reason for the change: the ADR measures weeks as calendar weeks out. The made-up trade-week man (weeks 6-8 on one team, 8-12 on the other) was really out from week 6 to week 12. The union gives 7 weeks from week 6, the same as the LEFT chain gives when the doubled week-8 row is absent, so the merge and the chain rule agree. The merged link's start and its first week, for the season-end rule into it, are the earliest spell's. Its kind follows the first-known-link rule with the earlier-starting spell first, and its class is that spell's. Its end type, team and last missed week, which chain it to his next spell, are those of the spell that ends last (on a tie, the longer, then the sort order). `counts.merged` counts each merge, so three overlapping links count 2. With `WEEKS_MEASURE` at "gamesMissed", a merged link's games missed would be the distinct game weeks any of its spells missed (a doubled week once); that path is not built (the constant is now typed "weeksOut" alone). How often overlaps happen in the real rows is not measured.
  - `copiedMapped` counts the copied injuries whose kind is `real:`; `seededConcussions` counts the copied concussions with the P8 ones.
  - `weeks` is calendar weeks out (ruling D3). The contracts comment on `InjuryRecord.weeks` ("game weeks missed") is read as weeks of the game calendar; its wording is to be tidied in the next batch of contracts edits the owner approves. No contracts edit now.
- **Held out: 2025 and later** (critic 17; `careers/data.ts` `HELD_OUT_FROM = 2025`). `standin-injuries` reads 2025 and 2026 rows as the importer's own inputs to the stand-ins' records, as `import-real` already reads 2025 snap counts. Calibration's `injury-rates` still refuses 2025, and its side of the shared fixture is made-up 2022-2023 rows. So any held-out check on stand-in runs must play the group path (P8 dropped) or the made-up league. AB9's spot panels on the custody file carry priors built from 2025 and 2026 rows, and must not be graded against 2025-or-later targets.
- **AB9's spot panels move at AB7 anyway**, even before the custody run: `heal` maps the copied kind on the spot path, and the reader seeds the copied concussions (P4(c) below). Records carry the league file's sha256 and the build fingerprint, so rows from before and after AB7 cannot pool without an explicit `--build`.
- **Tests** (made-up data only; every leak assertion counts its matches):
  - Attributes:
    - `injurySpellRules.test.ts` (new, 9 tests): the copy on the shared fixture, through the importer's own loaders and column lists; statuses, names, the parts vectors (pinned by `PARTS_VECTORS_SHA256`) and the 17 kinds; the keyword tables themselves, pinned by `KEYWORD_TABLES_SHA256` (finding 15).
    - Its "no named cases" (critic 2) scans the copy, every new importer file, attributes' new test files (`helpers.ts`, `injurySpells.test.ts`, `standinInjuries.test.ts`, itself) and the fixture. It does not scan franchise's `realParts.ts`: franchise's own test does (below; finding 12). Capitalised runs must match an exact list of the made-up names the fixtures use, not a prefix. Runs written in capitals are counted too, against a list of four headings. A planted run of each kind fails it (finding 4).
    - `injurySpells.test.ts` (new, 14): the cut (a game on the cut's day dropped, the Thursday before kept), chains open at the cut, each chain rule both ways, the overlap merge, calendar weeks, the kind from the first known link, illness kept and the non-football list left out, the stamps, the same block for shuffled rows, and the join's refusals. Since the review, its made-up men also cover the LEFT window's edge at 4 and 5 weeks, for another team and the same team, and a trade week with rows on both teams. It also checks the method's `chain.left` and `overlap` texts (findings 10, 11 and 14).
    - `standinInjuries.test.ts` (new, 20): the command end to end on made-up folders (a `buildRealLeague` file, a made-up sealed table and snapshot). It covers `/3`, the key order, the counts and "names agree"; a second run "unchanged"; `sealed.json` untouched; `import-real`'s bytes equal the command's; the same bytes for shuffled rows; all 24 orders of `standin-development`, `standin-officials`, `standin-contracts` and `standin-injuries` giving one file; and every refusal (the snapshot's checks, the cache, the sealed table, the flags, the write check). The review added five tests:
      - a `--league` that is not JSON or not a league file, refused with no text from it;
      - the file's-season guards: undated games, a date not written YYYY-MM-DD, every game after the cut, and a preseason game without a date let through;
      - the printout guard: a planted id, team code or name refused, with nothing printed or written;
      - `printoutLeaks` on its own;
      - the entry-point scan.
    - `officials.test.ts`: one expected refusal text changed (the format is no longer echoed).
    - `snapshot.test.ts` (+1), `standinDevelopment.test.ts` (+7: `/3` from a made-up block, `/2` byte for byte without one, the strip, the block's checks), `standinOfficialsFile.test.ts` (+1). The shared helpers are in `test/helpers.ts` (critic 15).
  - Calibration:
    - `injurySpellRules.test.ts` (new, 6): calibration's originals on the same fixture, read by path, as the `injury-rates` command reads its CSV files. It also holds `KEYWORD_TABLES_SHA256`: `classify.ts` now exports its keyword tables for it, a code change only. A "no named cases" scan covers itself and `season/careerAging.ts`, the edited file beside `classify.ts` (finding 6).
    - `standInDevelopment.test.ts` (+7): `forSwitches` by switch, and the whole league's group read equal with and without records; `assertInjuryRisk`; 16 broken records refused one at a time, with no value in the message; the header line; a group-path run to 2026 week 2 equal with and without made-up records; and the 205/122/2 pin of the copied injuries (critic 10). These read a copy of the file with no histories, so they hold after the custody run.
    - `careerCheck.test.ts` (+3, test 22): `pastInjurySeed` both ways, and the reader on the spot and group paths, straight and through a checkpoint. Since the review it also tests the gate `runCareerCheck` uses to seed its reader (finding 13). `readerInjuryRisk` is tested both ways. A two-day `runCareerCheck` on the made-up league gives `p8` on the spot path's rows only, and none on the group, default and injuries-off rows.
  - Franchise: `players.pastInjuries.test.ts` (new, 18): the mapping table and its vectors; `KEYWORD_TABLES_SHA256` (finding 15); "no named cases" over `realParts.ts` and itself, with the id shapes and runs in capitals counted (finding 6); seeding once, gated, and refusing a late record; a straight run against a week-9 save and load, and the next season with nothing seeded twice (test 3); the group path unchanged (test 4); a seeded concussion's repeat-weighted draw (test 5); and a copied and a seeded concussion counting as one kind on the spot path, with "other" never a repeat (test 6).
- **Each guard was shown to bite** (MEASURED). One defect was planted at a time in the source, the tests meant for it were run, and the source was restored (sha256 checked after each). The failed-test counts: 49 defects, each failing its tests:
  - **Attributes, the command and the records:**
    - test 1, a kind carrying the real id: 4; a team key in a record: 11; a real id in a refusal: 2; a raw kind in a refusal (critic 3): 1;
    - test 2, the strip keeping the history: 1;
    - tests 8-11: the snapshot at the cache's root, 6; no column check, 1; no date check, 1; the sealed table written back, 2;
    - test 12: no cut, 4; a game on the cut's day kept (critic 12), 3;
    - test 13, chains open at the cut kept: 6;
    - test 14: a chain across a game played, 1; games missed for weeks, 1; a season-end chain into any week, 2;
    - test 15: the file's season's spells kept, 2; no playoffs stamp past week 18, 2;
    - tests 16-19: no write check, 1; the block after `officiating`, 1; P8 not rewritten with the block, 1; `/3` without a block, 6;
    - test 23, every sort taken out: 1;
    - test 24, a named case in a comment: 1.
  - **Test 7, the shared fixture**, the same seven defects on each side (attributes' copy, then calibration's original): weeks out as games missed, 1 and 1; no roster-lag close, 1 and 1; the first-listed keyword instead of the earliest, 2 and 2; non-injury checked before illness, 1 and 1; no Questionable, 1 and 1; an ambiguous name's snaps kept, 1 and 1; reserve with no code not read as IR, 1 and 1.
  - **Franchise:** seeding appended to an existing memory, 3; seeded after the first day, 7; seeded on the group path, 2; the mapping in `heal` on the group path, 2; "concussion/head" for "concussion", 8; the mapped kind passed to `lastingMark`, 1; "other" counted as a repeat, 1.
  - **Calibration:** history kept on the group path, 1; no kind check, 1; no first-day check, 1; the reader seeding on the group path, 1; an AWAY copied concussion counted in `seen` (critic 8), 1.
  - Four defects did not bite on the first pass (non-injury before illness on both sides, a season-end chain into any week, and the sorts). The fixture gained an illness text with a non-injury word (its sha256 is now `6c3bd75a…` on both sides), the spells test gained a man off the roster at a season's start, and the order defect now takes out every sort, the copy's too. The counts above are from the final pass, on the final tests.
- **Proofs** (MEASURED, 2026-11-08, on this tree after its last source edit: the sha256 over every package's source files was `08b21117…` at the start and end of the runs).
  - **P1 and P2: the nine season runs are byte-identical** to a fresh copy of 9b13f88 (base 20:01-20:09Z, AB7 21:11-21:20Z): A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; C `036372a3…`; D `a6798279…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`. The loader pin `b080396c…` holds. No engine, playbook or harness file changed, so the golden 50/100 digests hold (their tests pass in verify). The 2-season d5b-t1 career-check (arm `both`) at the defaults gives rows `6aecb0bc…` on both trees; the records differ only in `seconds` (the scratch driver gives both one fingerprint), and neither has a `p8` field.
  - **P3.** No file under `packages/contracts` changed, and the committed league file is unchanged.
  - **P4, `--ability-rules`** (ruling C):
    - (a) `season --seed homie-1 --development --injuries --ability-rules` (the made-up league: no `real:` kinds, no history) is aging-m7's, `a581f04b…`.
    - (b) The stand-in league, on a scratch copy of the file with every `condition.injury` taken off, is aging-m7's, `4ba41e48…`.
    - (c) On the committed file the `--out` file is aging-m7's too, to the byte (`6520a9f4…`), not "differs" as the build spec expected. The out file holds the public events and the starting players only, so the mapping shows in the truth layer and the players' memory. Played through `runRealSeason` with every event kept (one scratch driver on both trees):
      - 323 of the 327 copied injuries heal in the run. Base records all 323 in memory under their `real:` kind; AB7 records 120 under the game's kinds and 203 as "other".
      - The full streams (11,686 events each) first differ at event 2,892: an `INJURY_HEALED` of a copied man whose `lasting` mark differs (a repeat of the kind his copied injury now counts as). The first heal of a copied man is event 4.
      - 7 events differ (6 `INJURY_HEALED`, 1 `RATINGS_CHANGED`), all truth layer. No public event moved on this seed in one season; over more seasons the repeat marks change durability and so later draws.
  - **P5, synthetic end to end, on made-up records only.** A scratch copy of the committed file gets a made-up block for 200 men (300 records, 18 of them concussions), written through `withPastInjuries` and `withStartingDevelopment` (`standin-development/3`). On it:
    - D is `a6798279…` and E `a3b82c8b…`: the block is inert off the spot path.
    - `--development --injuries --ability-rules` prints "Past injuries (P8): 200 men's histories, seeded into injury memory once". Its out file (`b2095c02…`) differs from P4(b)'s, and from P4(c)'s (the same file without the block) first at event 4,167, an `INJURY_OCCURRED`: the seeding acts.
    - The 2-season career-check with `--ability-rules`, straight and stopped after season 1 then resumed from the checkpoint, gives equal rows (`135e39ef…`), with `p8` {seededMen 200, seededRecords 300, seededConcussions 20, copiedMapped 327} both ways: nothing is seeded twice. (20 = the 18 made-up concussions and the file's 2 copied ones.)
    - A save cannot hold a stand-in league yet (the AB6 note), so save and load on the spot path are proven in franchise's test 3. The importer runs end to end on made-up folders in vitest (`standinInjuries.test.ts`).
  - The records are in `scratchpad/ab7/runs/` and the scratch drivers in `scratchpad/ab7/scratch/` (not committed).
- **`pnpm verify`** exits 0 on this tree (21:40-22:01Z, `scratchpad/ab7/verify.log`), after the last source and test edit. Build, test and typecheck each exit 0: attributes 212 tests in 16 files, franchise 914 in 60, calibration 2,580 passed and 111 skipped in 185, engine 1,633 passed and 2 skipped in 84. No file in `packages/contracts`, `engine`, `playbook`, `narrative` or `apps/game` changed, and the league file is unchanged.
- **The custody run** (the runbook `custody-run.md`, which the Orchestrator places at `/mnt/project-files/design/aging-redesign/ab7/custody-run.md` for the other thread). Another project thread runs it: the money and cap thread, which holds the sealed tables in its own container and shares only `/mnt/project-files/` and the GitHub repository with this one. Bundle in, bundle out, and no push from that thread. It fetches commit `2241964` from origin, then branch `aging-m8` from the bundle `/mnt/project-files/design/aging-redesign/aging-m8.bundle` into a local `ab7-custody` worktree, and checks that its head is the sha the Orchestrator names. It puts its own copy of the sealed table at `packages/attributes/data-cache/real/sealed.json` after `git check-ignore` lists that path. It commits the league file alone, then writes a bundle of just that commit (`/mnt/project-files/design/aging-redesign/ab7/custody/ab7-custody.bundle`, `<AB7_TIP>..ab7-custody`) and a counts-only `report.md` beside it, only once every leak count is 0 over that commit and the report. It sends the Orchestrator one message with the bundle's sha256 and the new league file's sha256. The snapshot, the sealed table, printouts and test logs never go into project files. Since the review (findings 1 and 7), every printout goes to a file only. The counts-only leak check (`/mnt/project-files/design/aging-redesign/ab7/leak-check/injurynames.mjs`, sha256 `b13bdb0f…`, which the Orchestrator copies there) scans that file before anyone reads it. The tests' logs are compared against a run on the AB7 head before the write, and only an increase fails. The commit adds the league file alone, after `git status --porcelain` lists only it. The steps: the tests' baseline; fetch with `--dry-run` and check the counts; write; a second run and `standin-development` (and `standin-officials`, if its snapshot is kept) print "unchanged"; the three packages' tests to scratch files, with only counts sent back; runs D and E equal `a6798279…` and `a3b82c8b…`; the 2-season career-check rows at the defaults equal the `/2` file's, with `league.sha256`, `fingerprint` and `seconds` masked (critic 9); a leak check over `git diff 9b13f88..HEAD` (and the custody commit alone), the commit messages, the block, the records, the printouts, the logs and the report, counts only (critic 2). It counts full names, short names, gsis-like and pfr-like ids, team codes and report texts of two words or more. The career-check record on the `/2` file is played in the baseline step, at the same path as the one after the write, so only the masked fields can differ. A short "If something goes wrong" list says what to send: a refusal's first line, a leak count's step, label and number (deleting nothing), or a failing test's file and name. Expected to move: only the file's sha256. Must hold: `FILE_BEFORE_RECORDS_SHA256`, `FILE_AT_V1_SHA256`, `FILE_AT_V2_SHA256`, `FILE_BEFORE_OFFICIALS_SHA256`, the loader pin and the 327 copied injuries. The custody PR adds count pins for the block.

**AB7 review fixes (2026-11-08; made-up data only).** A review found 15 issues. Each was checked against the code, and none was skipped. Eleven changed code or tests. Four changed documents only: findings 1 and 7 (the custody note), finding 8 (the `--cache` gap, above) and finding 12 (which test scans `realParts.ts`). For findings 10 and 11 the rule stayed as built at the fixes, written out in the block's `method` and in §12.3.7. The Orchestrator then ruled on both (below): finding 10's merge is now one span, and finding 11's wider window is confirmed. The committed league file, `packages/contracts` and every default-path output are unchanged. What changed:
- **Safety** (findings 1-7):
  - the custody run's printouts go to files and are scanned before they are read (above);
  - the printout guard in `standin-injuries`;
  - `--league` refused without its text;
  - an exact allowlist in "no named cases", with all-capital runs counted;
  - message-only entry points, held by a scan;
  - each side scans its own new files;
  - the custody note gives the leak-check script, counts team codes in printouts, commits one path and compares test logs against a baseline.
- **Rules** (findings 9-11): the file's-season guards; the overlap and same-team wording, tested on made-up men (a trade week; the same team at 4 and 5 weeks).
- **Inert paths** (findings 13-15):
  - the career-check reader's gate, `readerInjuryRisk`, tested through `runCareerCheck`;
  - the LEFT window's edge at 4 and 5 weeks;
  - `KEYWORD_TABLES_SHA256` (`90ed3cdf…`), the same on all three sides: sha256 over the canonical JSON of the non-injury, covid and illness patterns and every body-part pattern.

**The new guards bite** (MEASURED). As before, 29 defects were planted one at a time, the tests meant for each were run, and the source was restored, its sha256 checked each time. Every one failed its tests. The failed-test counts:
- F9: no undated check, 1; no file's-season check, 1.
- F2:
  - the check skipped, 1;
  - printed before the check, 1;
  - written before the check, 1;
  - names not counted, 2;
  - team codes not counted, 2;
  - the rows' names not held, 1.
- F3: the parse unguarded, 1; the format echoed, 2.
- F4:
  - the prefix allowed again, 1;
  - the capitals count blind, 1;
  - a name after the prefix in a source, 1;
  - a name in capitals in a source, 1.
- F5, a main printing the error object or its stack: `injuriesMain`, `officialsMain` and `developMain`, 1 each.
- F6, a planted name in each newly scanned file: attributes' `helpers.ts`, calibration's `careerAging.ts` and franchise's test, 1 each.
- F14: the window exclusive, 1; a window one week wider, 1.
- F11: another team only, 1.
- F10: the overlap keeping the first link, 1.
- F13: the helper ignoring the path, 1; the walk ignoring the helper, 1.
- F15: `plantar` dropped from the attributes copy, then calibration's original, then the franchise copy, 1 each.

**Proofs re-run** (MEASURED, 2026-11-08, 23:02-23:17Z, on the fixed tree; the sha256 over every package's source files was `f1d336f0…` at the start and end):
- the nine season runs are unchanged: A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; C `036372a3…`; D `a6798279…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`;
- P4 (a) `a581f04b…`, (b) `4ba41e48…` and (c) `6520a9f4…`;
- P5's spot run `b2095c02…`;
- the 2-season career-check at the defaults, rows `6aecb0bc…` with no `p8`;
- on P5's file with `--ability-rules`, rows `135e39ef…` with `p8` {200, 300, 20, 327}.

`pnpm verify` exits 0 on this tree (23:17-23:40Z, after the last source and test edit, `scratchpad/ab7/review2/verify.log`). Build, test and typecheck each exit 0: attributes 219 tests in 16 files, franchise 915 in 60, calibration 2,583 passed and 111 skipped in 185, engine 1,633 passed and 2 skipped in 84 (MEASURED). No file in `packages/contracts`, `engine`, `playbook`, `narrative` or `apps/game` changed, and the league file is unchanged.

**AB7 rulings on findings 10 and 11 (2026-11-08; made-up data only).** The Orchestrator ruled on the two findings the review fixes left open. The committed league file, `packages/contracts` and every default-path output are unchanged.
- **Finding 10, built: overlapping spells merge as one span.** Two or more spells of one man on two teams that overlap in time become one link, from the earliest start to the latest end. Before, the longer was kept whole. The reason: the ADR measures weeks as calendar weeks out, and the made-up trade-week man (weeks 6-8 on one team, 8-12 on the other) was really out from week 6 to week 12. The union gives 7 weeks from week 6, the same as the LEFT chain gives when the doubled week-8 row is absent, so the merge and the chain rule agree. In `injurySpells.ts` a chain is now a list of links. A link holds its spells in start order, the spell that ends last (on a tie in end, the longer, then the sort order) and its calendar weeks out (the latest end less the earliest start). `joins` reads the earlier link's last-ending spell (its end type, team and last missed week) and the later link's first spell (its start, and its start index for the season-end rule). The kind is the first known spell's, in start order. A third spell that overlaps any of a link's spells on another team joins it, and each merge counts in `counts.merged`. `WEEKS_MEASURE` is now typed "weeksOut" alone: a merged link's games missed would be the distinct game weeks any of its spells missed, and that path is not built. `method.overlap`, the code comments and §12.3.7 say the new rule.
- **Finding 11, confirmed: the LEFT window holds for the same team.** A man let go while hurt and signed again by the same team while still out has the same injury, and the 4-week window bounds both cases alike. No code change; the ADR, the custody runbook and the code comments now say "confirmed by the Orchestrator".
- **Tests** (`injurySpells.test.ts`, MEASURED): the trade-week man gives one record from week 6 with 7 weeks out; man 12 (weeks 5-8 and 7-8) still gives one record, 5-8. Three new made-up men: two overlapping links followed by a third spell that starts 4 weeks after the later-ending link's last missed week, so it chains (from the earlier link's last week it would be 7, past the window); three overlapping links, one span of 7 weeks; and a season-end chain into a merged link, read from its first spell. The pins: merged 6 (was 2), chained across a season end 4 (was 3), chained after leaving 4 (was 3), 29 records of 20 men, and every record's weeks summed. `method.overlap` is checked word for word. Attributes: 219 tests in 16 files pass.
- **The plants bite** (MEASURED; each planted alone, the tests run, the source restored and its sha256 checked): the old rule (the longer kept whole), 3 failed tests; the end fields from the earliest link, 3; the chain into a merged link read from its last-ending spell, 3. One more plant changed nothing: comparing a third spell with the last-ending spell alone, not every spell of the link. That one is equivalent, since two spells of one team in one season come from one timeline and never overlap.
- **The custody runbook** is rewritten for another project thread (the money and cap thread, which holds the sealed tables): bundle in, bundle out, no push, the leak check from `/mnt/project-files/`, the sealed table placed only after `git check-ignore` lists its path, the `/2` career-check record played in the baseline step at the same path, a counts-only report scanned before it is copied, and an "If something goes wrong" list (the custody paragraph above).
- **Proofs re-run** (MEASURED, 2026-11-08, 23:50Z to 2026-11-09 00:02Z, on the final tree; the sha256 over every package's source files was `328de5c9…` at the start and end). The importer is not on the season path, and these show it: the nine season runs are unchanged (A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; C `036372a3…`; D `a6798279…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`); P4 (a) `a581f04b…`, (b) `4ba41e48…` and (c) `6520a9f4…`; P5's spot run `b2095c02…`; the 2-season career-check at the defaults, rows `6aecb0bc…` with no `p8`. One edit came after them, a comment alone (`pastInjuries.ts`, what `merged` counts), so the final tree's source sha256 is `896ab34d…`.
- **`pnpm verify`** exits 0 on this tree (2026-11-09, 00:03-00:24Z, after the last source and test edit). Build, test and typecheck each exit 0: attributes 219 tests in 16 files, franchise 915 in 60, calibration 2,583 passed and 111 skipped in 185, engine 1,633 passed and 2 skipped in 84 (MEASURED). No file in `packages/contracts`, `engine`, `playbook`, `narrative` or `apps/game` changed, and the league file is unchanged.

**AB7 custody handoff review fixes (2026-11-09; made-up data only).** A review of the step above found 13 issues: 7 in the runbook and the leak-check script, 6 in the merge's tests. Each was checked against the code or reproduced on made-up rows, and none was skipped. One finding (a tie in start) is answered by a sentence, not code. Only a code comment changed in `src`; the committed league file, `packages/contracts` and every default-path output are unchanged.
- **The leak-check script** (`injurynames.mjs`, now sha256 `b13bdb0f6fb3baf527a916a224a87175f4bf2b073b47d01a79e769e231aa5c68`; it was `058bc747…`):
  - It now imports the parquet reader by a file URL. Given the runbook's `.` as the repository folder, the old script handed `import()` a relative path, which Node reads as a package name, so every real scan stopped at once (reproduced, MEASURED: `ERR_MODULE_NOT_FOUND`; the fixed script gets past the import).
  - Report texts are now counted with every kind token (`real:<class>`) set aside, and without the block's `method`. A class name split into words ("groin hip", "back neck", "knee mcl") could match a real text that lists two body parts. On made-up rows with the texts "Groin, Hip", "Back, Neck" and "Knee MCL", the old script counted 3 in the block, 2 in the records and 2 in a "by kind" printout. The fixed one counts 0 in each, and still counts 1 for a planted text written out in prose (MEASURED).
- **The runbook:**
  - Step 5 (`standin-officials`, which has no dry run) runs only when both the officials snapshot and the referees' sealed table that built the file are kept. Its printout is never opened, since the leak check reads no referee names. It is checked by `grep -c` counts and the league file's sha256 before and after, and a write stops the run before the commit.
  - It lists the network hosts (`github.com`, GitHub's release-asset hosts, `registry.npmjs.org`) and installs with `--frozen-lockfile`.
  - Step 0 scans the league file itself, as a baseline. The file is one long line, so after the commit the diff holds all of it, with its made-up stand-in names; step 10 compares against that baseline, and "The bar" now agrees with step 10.
  - It sets `$D`, the snapshot folder, from the folder names alone, and says what to send when there is none.
  - Before the bundle, step 10 checks that the branch holds one commit, changing the league file alone.
  - A scan that exits non-zero is a stop: the step and exit code are sent, and no file is opened.
- **This note** names where the runbook goes for the other thread, not a path in this thread's scratchpad.
- **The merge's tests** (`injurySpells.test.ts`, five made-up men):
  - a later-starting spell that ends first (one span 5-11, 7 weeks, healed week 12), and the same followed by a third spell that chains only from the earlier spell's last missed week;
  - a tie in end (2024's bye week makes the two spells' last missed weeks differ), where the next spell chains only from the longer spell's;
  - an overlap in the file's own season, open at the cut only when read from the spell that ends last;
  - two spells that touch: chained after leaving, not merged.

  The pins now: merged 10, chained after leaving 7, chained across a season end 4, open at the cut 4 (2 with a copied injury), the file's season's others 1, 33 records of 24 men, one MAJOR record (MEASURED).
- **A tie in start**, answered in words: when two merged spells start the same week, the season-end rule reads the start index of the one whose team sorts first. The code comment and §12.3.7 say so. Reading any tied spell at index 0 instead would let one team's first week stand when the other team shows earlier weeks of his, against "his first game of the next season".
- **The plants bite** (MEASURED; each planted alone in `injurySpells.ts`, the test file run, the source restored and its sha256 checked). Failed tests:
  - the newest spell always the last, 3;
  - the span's end from the newest spell, 2;
  - `healed` from the last-sorted spell, 1;
  - on a tie in end, the shorter, 3;
  - the open-at-cut check reading the earliest spell, 2;
  - touching spells merged, 2.

  The earlier plants still bite: the longer kept whole, 3; the end fields from the earliest spell, 5; the chain into a merged link from its last-ending spell, 3. Comparing a third spell with the last-ending spell alone is still equivalent, with 0.

**AB7 custody run (2026-11-09).** The real past injuries are in the committed league file. The thread that holds the sealed tables (the money and cap thread) ran the runbook in its own container: bundle in, bundle out, no push. Its one commit, `a9056b8`, sits on AB7's tip `f4e8247` and changes the league file alone: sha256 `e9852a70…` before, `5ee5b8d59def6c3274ae7a89ee645d5935ccb0d37a35d4276846e37936e7555f` after (`standin-development/3`). It read injuries snapshot `2026-11-09` (manifest sha256 `ac87cbb8185b18b6f2c4ad51a4cd0a37ce750084900a2f0d8b43231068a3ed18`). Its report holds counts only, and this thread read nothing else of the run. No contracts file changed.
- **What the block holds** (MEASURED, the custody report; this thread's checks and pins agree):
  - Names agree for 2,528 of 2,528 men.
  - Team games and spells read, by season: 2019 512 and 192; 2020 512 and 295; 2021 544 and 400; 2022 542 and 556; 2023 544 and 701; 2024 544 and 838; 2025 544 and 1,121; 2026 188 and 607. The cut left out 178 of 2026's games.
  - 1,413 men hold 3,881 records.
  - By kind: knee 559, ankle 556, hamstring 418, unknown 393, concussion-head 327, shoulder 257, groin-hip 225, foot-toe 206, back-neck 171, chest-ribs-abdomen 164, calf-shin 157, hand-wrist 149, illness 104, quad-thigh 103, elbow-arm 68, achilles 14, other 10.
  - By band: SHORT 2,569, LONG 788, MAJOR 524.
  - Left out from the file's own season: 390 chains open at the cut (305 of them men with a copied injury, 85 without) and 210 others. 22 copied injuries had no open spell.
  - Chained across a season end 169 times and after leaving a roster 19 times; overlapping spells merged 2 times.
  - No row had a blank game type. Non-football spells left out, by season from 2019: 2, 4, 5, 7, 5, 3, 6, 7.
  - Officials (step 5) were not run, since no officials snapshot was kept. `standin-development` printed `/3`: 2,528 of 2,528 men with growth records, 327 injuries copied, 1,413 men with an injury history.
  - On the new file the custody thread's tests matched its baseline: attributes 219 passed; calibration 2,583 passed and 111 skipped; franchise 915 passed. D was `a6798279…` and E `a3b82c8b…`. The 2-season career-check rows at the defaults were `6aecb0bc…` before and after; the masked records were equal and had no `p8`.
  - The leak check counted 0 for every label over the block, the records, the commit and its message, and the printouts. Scanned as a printout, the league file itself gave the same baseline before and after: full names 1, short names 0, gsis-like and pfr-like ids 0, team codes 14, report texts 7. So those counts come from the file as it was already committed on main, not from AB7. The importer's owner should look at them. For the full name, the GUESS is a made-up stand-in name that matches a real one when case and accents are ignored.
- **Intake checks** (this thread, counts only; the script in `scratchpad/ab7/intake/`, not committed). All passed:
  - (a) The range `f4e8247..a9056b8` is one commit and lists the league file alone.
  - (b) `withoutPastInjuries` of the new file gives `e9852a70…` back to the byte. The pins hold (`FILE_AT_V2_SHA256`, `FILE_BEFORE_RECORDS_SHA256`, `FILE_AT_V1_SHA256`, `FILE_BEFORE_OFFICIALS_SHA256`, the loader pin `b080396c…` and the 205/122/2 copied injuries). Attributes ran 219 tests, and six of the nine calibration test files that read the file ran 105, all passing. `pnpm verify` ran the other three (`careerCheck.test.ts`, `capCheckWiden.test.ts`, `careerCheckRun.test.ts`), and they passed too.
  - (c) The block is `standin-injuries/1`, season 2026, `asOf` 2026-11-09, `through` 2026-10-23, seasons 2019-2026, with the manifest sha256 above. Its `method` is deep-equal to `pastInjuriesMethod(2026)`, its counts equal the report's, and it sits just before `officiating`. `standin-development` on a scratch copy printed "unchanged".
  - (d) Every record passes: a kind of the 17, weeks a whole number of 1 or more, `since` ≤ `healed`, healed before 2026's first day, nothing in 2026 (ruling D1), and each man's records in the code's order. Every key is a stand-in id of the file, the block's men are in the file's order, `pastInjuriesProblem` gives null, and each of the 1,413 men's `condition.injuryHistory` equals his block entry, as the key after `injury`. Totals equal the report's by kind and by band. No record is DAY_TO_DAY. 327 − 305 = 22 copied injuries had no open spell.
  - (e) An allowlist scan read every string in the block and in every `condition.injuryHistory`: 23,307 values and 94,594 keys. 0 fell outside the allowlist, which holds the known keys, stand-in ids of the file, the 17 kinds, phase names and the version, date, sha256, fetch-time and `method` strings the code writes. Two planted strings, one in a record and one in `method`, each counted 2 (a key and a value).
- **Pins** (`attributes/test/standinDevelopment.test.ts`, "hold the custody run's real past injuries, by count"). The test reads the committed file and pins:
  - `asOf`, the manifest sha256, the seasons and the block's eight counts;
  - the men, records, kinds and bands, counted again from the records rather than read from `counts`;
  - the 22 copied injuries with no open spell, the 1,413 men with a history, and the records' sha256 (`d0916bc3…`, over the JSON of `pastInjuries.players`).

  No test pins the committed file's whole sha256. `e9852a70…` appears as `FILE_AT_V2_SHA256` and in two comments, and each means "the `/2` file" or "without AB7's additions", so none moved. Three plants each failed the new test alone (1 of 27 failed; the source was restored and its sha256 checked each time): a pinned count changed, a count changed in a scratch copy of the file, and one record taken off a scratch copy (from the block and from his history). With the record taken off, every other test still passes, so only the pin catches it. The tests that must not read the histories still read history-free copies: attributes' `atV2()` (`withoutPastInjuries`), and calibration's `plain` and its group-path reads, which passed unchanged.
- **What the histories move** (MEASURED, spot path only, seed homie-1, one season, with the `/2` file from `f4e8247` as "before"):
  - (a) `season --development --injuries --ability-rules`: the out file is `6520a9f4…` before (P4(c)'s, unchanged) and `90b210ff…` after, so it differs. The header now prints "Past injuries (P8): 1413 men's histories, seeded into injury memory once". The figures below come from the full stream through `runRealSeason` with a scratch driver, as in P4(c):
    - events 11,686 before and 11,696 after; injuries 2,408 both times.
    - By band: DAY_TO_DAY 810 → 821, SHORT 980 → 976, LONG 307 → 306, MAJOR 311 → 305.
    - By age at the file's date: ≤25 1,016 → 1,018, 26-30 1,088 → 1,085, 31+ 275 → 276, men not in the file 29 → 29.
    - Concussions 179 → 174, of them time-loss 124 → 121.
    - Men who missed games 908 → 902. Here that means men with an injury of 1 week or more drawn in the regular season or playoffs, copied injuries apart.
    - Repeat marks: heals with a durability fall went 185 → 365. Of them, heals after a concussion went 123 → 120, after another kind 62 → 223, and after a copied injury 0 → 22.
    - In-run injuries in memory with an earlier one of the same kind (repeats): 111 → 360. Of them, concussions 16 → 34; by age ≤25 49 → 94, 26-30 46 → 206, 31+ 16 → 60.

    So the counts and lengths of injuries barely move in one season. What moves is the repeat weight on them: about 3 times the repeats and twice the durability marks, mostly in men 26 and older.
  - (b) The 2-season d5b-t1 career-check (arm `both`) with `--ability-rules`: rows `df718d89…` before, with `p8` {0, 0, 2, 327}; and `bde6b496…` after, with `p8` {seededMen 1,413, seededRecords 3,881, seededConcussions 329, copiedMapped 327}. 329 = the 327 P8 concussions plus the 2 copied ones.
  - (c) From the block alone, by age at the file's date (MEASURED; REAL beside it only where the repo already has it):
    - ≤25: 352 of 1,169 men (30.1%) have a record, 0.52 records a man.
    - 26-30: 832 of 1,096 (75.9%), 2.25 a man.
    - 31+: 229 of 263 (87.1%), 3.10 a man.
    - All: 1,413 of 2,528 (55.9%), 1.54 records a man, 2.75 a man with one. Mean weeks 4.08.
    - Men with a concussion record: 4.4%, 16.5% and 14.4% by group.
    - Records by the season they began, 2019 to 2025: 188, 283, 371, 539, 680, 799, 1,021. The window opens in 2019, so the oldest men's earlier careers are missing and 31+ reads low.
    - `injury-rates.md` (REAL, 2019-2024 time-loss football spells, a different count) has no share of men with a history. Its band shares by weeks out are SHORT 57.9%, LONG 19.2% and MAJOR 22.9%, against the block's 66.2%, 20.3% and 13.5%. The block drops chains open at the cut, and a spell still open at a season's end with no chain ends there, so its long tail is shorter. Its body-part shares are knee 14.8%, unknown 11.1% and concussion/head 8.8%, against the block's 14.4%, 10.1% and 8.4%.
  - **For AB9:** AB9 tunes the spot-path injury panels (repeat shares, durability by number of concussions, the concussion rows "the real side's way") and the retirement review's seeded memory with these histories in. The repeat rate and the durability marks are the readings that move (above). The priors hold 2025 and 2026 rows (the held-out note above), so these panels must not be graded against 2025-or-later targets.
- **From here on** the spot-path panels and AB9's readings move. Rows from before this commit cannot pool with rows after it without an explicit `--build`, since records carry the league file's sha256 and the build fingerprint.
- **Default paths unchanged** (MEASURED, 2026-11-09 02:22-02:32Z, on this tree). D and E now read the new file: A `63febe8b…`; B `--save` `66108c69…` and `--load` `8f7f112a…`; C `036372a3…`; D `a6798279…`; E `a3b82c8b…`; F `--save` `e1dafb12…` and `--load` `329818b2…`; G `4a51db00…`. The 2-season d5b-t1 career-check at the defaults gives rows `6aecb0bc…` with no `p8`.
- **`pnpm verify`** exits 0 on this tree (2026-11-09, 02:33-02:55Z, after the last test edit; only this note's last line came after). Build, test and typecheck each exit 0: attributes 220 tests in 16 files (219 and the new pin), franchise 915 in 60, calibration 2,583 passed and 111 skipped in 185, engine 1,633 passed and 2 skipped in 84 (MEASURED). No file in `packages/contracts`, `engine`, `playbook`, `narrative` or `apps/game` changed, and the league file is still `5ee5b8d5…`.

**AB-L built (2026-11-14; NEW-2; not inert, so it re-pins instead of proving inertness).** The inside linebackers' overall now reads acceleration in place of gap discipline. It is built on branch `aging-m9`, on top of aging-m8 (`fa9f181`, AB7's tip), in four commits plus this note: `0db4ecc` (the player-checks records brought up to date at `fa9f181`, records only), `3dc78ff` (contracts), `ff4e48e` (the generator, its tests and the re-pins) and `0004cee` (the player-checks records with AB-L). It is its own step and its own PR. The stand-in league file does not change (sha256 still `5ee5b8d5…`). Every number below is MEASURED on 2026-11-14 unless it is marked otherwise.
- **The contracts edit (`3dc78ff`).** The owner typed *"Yes on NEW-1 and NEW-2"* on 2026-11-14. In contracts `measures.ts`, `INSIDE_LB.core` now ends in `acceleration` where it ended in `gapDiscipline`. The slot is the same, `secondary` and `keyPhysical: ["speed"]` are unchanged, and a comment names the edit. `positionOverall` at MLB and ILB reads it. It is the step's only contracts edit, `src` or test. The overall's own tests are in `attributes/test/abl.test.ts` (`ff4e48e`), not in contracts' tests, for that reason: at MLB and ILB the core holds `acceleration` and not `gapDiscipline`, gap discipline alone no longer moves the overall, and acceleration +10 moves it by exactly 0.7 / 8 × 10 (the CHOSEN formula, 0.7 × the core mean over 8 core ratings).
- **Found when the edit was measured as typed.** A probe ran on aging-m8 with the one-line edit and nothing else, 01:17-01:43Z (`scratchpad/abl/measure.md`, reviewed).
  - The generator (`attributes/src/fictional/generate.ts` `rateAttributes`) draws each rating at its tier in `PROFILES`, which is `POSITION_PROFILES`. Core is drawn at mean 60, secondary at 45 and the rest at 22 (the generator's CHOSEN tiers). `acceleration` is a body rating, drawn from the measurements whatever the profile says. So the edit as typed would drop `gapDiscipline` from the core tier to the rest tier. The made-up league's 96 MLB and ILB (homie-1, 2027) fell from a mean of 65.02 to 23.40, and made-up draft classes fell the same way. Real stand-ins keep their imported values (mean 63.71).
  - The engine reads gap discipline in one place, the zone-run gap-integrity roll (`resolve/runBlock.ts`, d100 + gapDiscipline / 5), and that roll's result only breaks exact `blockMargin` ties (`runGame` `selectGap`). So the drop barely changes play. The review found that the game digests moved mostly because the roll's logged modifier changed.
  - As typed, 7 attributes hash pins and 61 calibration game pins failed (`pnpm -r --no-bail test`): the gen golden folds v1-v7, the season path, and the ADR-089 S1-S4 gen pins. Each of those would have had to be re-recorded under ADR-089's K11.
- **Option A, as built (the owner's choice).** `rateAttributes` keeps drawing gap discipline at the core tier for MLB and ILB. So every man's ratings are drawn exactly as before. The overall changes, and with it chart order and what follows the slot (a made-up league's slot ids and, with growth on, the growth record, career snaps, patience and, under aging "ability", fade shift and rookie age drawn on the id's fork; the tests bullet below). The Orchestrator put this to the owner on a decision card on 2026-11-14, with A recommended, and the owner chose *"Keep creating them as today"* (02:44Z). What `ff4e48e` built:
  - attributes `fictional/profiles.ts` has `DRAWN_AT_CORE` (MLB and ILB: `gapDiscipline`) and `isDrawnAtCore(position, id)`. Only `rateAttributes` reads the table (`positionOverall` never does), and it holds only ratings that are not already in that position's core. The `PROFILES` comment names the exception.
  - `generate.ts` `rateAttributes` calls `isDrawnAtCore` in place of `profile.core.includes(id)`. The draw order and the random stream are unchanged. Its three callers follow the same rule: the made-up league (`generate.ts`), draft classes (`draftClass.ts`) and the real importer (`importer/real/rate.ts`, which drew the stand-in league file's ratings).
  - Nothing else in `src` changed. The overall still sorts what it sorted before: the generator's depth order (a made-up league's slot ids follow it), the weekly depth step with growth on, cut-down day and the draft boards. Emergency fills, retirement's `bestProfile`, the money path (the league year's `marketCurves`, `valuePlayer` and cap-casualty score through its `rate`, and the GMs' look-ahead, `cap/ahead.ts` `expectedOverallPath`, which reads `overallWithCarry` at the man's own position), the staff meeting (`meeting/strength.ts` `teamStrength`, `meeting/projection.ts` `projectTeam`) and the mood steps (`mood/steps.ts`: the aging units' `expectedOverallChange`, `thinSpots` and the watch grades) still score men by it. With growth on, an inside linebacker's look-ahead now follows acceleration, which fades with age (aging's SPEED group), where it followed gap discipline.
  - Tests, in the new `attributes/test/abl.test.ts`. A ratings hash covers each man's name, position and sorted attribute values. It leaves out ids, chart order and the overall, since a made-up league's ids follow chart order, which is what AB-L moves. It is taken over `development.test.ts`'s league (seed `rosters-1`, 2027, 32 teams) and draft class (seed `w`, draft 2027). It is pinned at the base tree's values (`fa9f181`, the same script run there): league `8f81e54de49979434c49fae5899e489a2c591af18d795b2bbb8484465dd4ce6e`, class `f96b73222ede639d509c6ae9ba4e856200fd7b4c8cecb9d2a7001b3eb8244e0c`. aging-m9 gives the same two. The MLB and ILB gap-discipline means are 63.677 in the league (96 men) and 54.5 in the class (40 men) on both trees. A test holds them within 10 of the core mean and more than 25 above the rest mean, and another checks that `DRAWN_AT_CORE` holds no id already in that position's core. The review added the overall's own two tests (above) and three cases on the league of seed `rosters-1` (2027): growth off, growth on, and growth on under aging "ability". In each the ratings hash is the base's (the same value in all three), and a hash over the whole state of every man not listed MLB or ILB equals the base tree's (MEASURED at `fa9f181`: off `ab382879…`, growth `6403f7e1…`, "ability" `e7dae46d…`). In that league 6 men on 3 teams swap slots. So with growth on only inside linebackers differ, and only in what follows the slot: the id, and the growth record, career snaps, patience and (under "ability") fade shift and rookie age drawn on the id's fork (only a rookie-to-be's age is drawn there, and an older man keeps his own: one man's age moves 22 → 23; MEASURED by the review). The same three cases also pin this: a hash over the MLB and ILB men with the id, growth, career snaps, fade shift, patience and (under "ability") age taken off, so that each man's body and carry stay in, equals the base tree's (MEASURED at `fa9f181`: off `d756d30e…`, growth `3614516c…`, "ability" `fcf37840…`). And three new cases, on draft class `w` with growth off, on and under "ability", check that the whole class but its stored `overall` equals the base tree's (MEASURED: `776bcaa1…`, `81b1da6b…`, `7cfa8f03…`), so a class moves only through that map.
  - Runs. attributes passes 232 tests in 17 files (220 in 16 at `fa9f181`) and contracts 110 in 21 (as at `fa9f181`), and both packages' build and typecheck exit 0. `pnpm verify` on the final tree exits 0: engine 1,633 passed and 2 skipped, franchise 915, calibration 2,583 passed and 111 skipped. Those calibration counts are the custody run's, and the 41 gated files were skipped, as before.
- **Re-pinned: 12 constants in 7 attributes tests, and no other pin.** Each is a sha256 of whole generator output, re-read until the tests were green. The tests that failed were 6 in `development.test.ts` and 1 in `draftClass.test.ts` ("leave the class as main makes it under position"). 12 values moved because several tests check more than one. Each block's docstring (`BEFORE`, `WITH_GROWTH`, `WITH_RECORDS`, `MAIN`) says it was re-recorded for AB-L, and why. The 4 league pins (`league`, `league2`) move because inside linebackers' slots follow the new overall and a man who swaps slots takes that slot's id (with growth on, also the growth, career snaps and patience drawn on the id's fork). The 8 draft-class pins move only through the overall a class stores for each prospect (`GeneratedDraftClass.overall`, `draftClass.ts`): players, combine and the class list are identical, and only `overall` differs, for 39 of the 40 MLB and ILB prospects in class `w` and 17-18 of 19 in `dev-hash-2` (MEASURED by the review). Old → new:
  - `development.test.ts` `BEFORE.league`: `faed695b…` → `229962a1b1d4f71e51285dd4f83f125e8c61a641abd8b6d6f0f9917e04ac2d58`
  - `BEFORE.league2`: `b1f29101…` → `dd484d9d9ca13015abddfa8a9e4a328696b482ba70742145c4bbd6684b66c159`
  - `BEFORE.draftClass`: `1c308980…` → `2fb3462bde2a3d69e5540360070df5d3fba1c2fda6828f5109dcafae4970e0f5`
  - `BEFORE.draftClass2`: `05931e4f…` → `f2c8e223aa370a39423d299afef03fdb831d75a0e6816ba4917e871815d1666d`
  - `WITH_GROWTH.draftClass`: `ff63aaf6…` → `62e48ed5037d59f91611b72591d6f9a8884e9ab43de13de3498e73e12993b26d`
  - `WITH_GROWTH.draftClass2`: `318b54e4…` → `130ba070df9090524a92699a594d4f44642b0bf3efe2a030331e44a01829b39e`
  - `WITH_RECORDS.league`: `740c3d6b…` → `4be5bb6a9552c68803d1b4b330983d6f4ac3a0b7dadc3d04823e6092bdcfa89f`
  - `WITH_RECORDS.league2`: `000ffb6d…` → `dd6e5e196e21cce64c6c854cf506b6fa730d01166bea2db5d32bb69e77163ad0`
  - `WITH_RECORDS.draftClass`: `58b21c0e…` → `cbd242b5da5c70411ba5a546cf4aaba38917e10f3ffd569318bb06c7efc0c36d`
  - `WITH_RECORDS.draftClass2`: `a3096636…` → `ac72a89e1620bfc712d018272e6569ab0f96641b40c4e956c7b7277eada09bd0`
  - `draftClass.test.ts` `MAIN.off`: `1c308980…` → `2fb3462b…` (the same value as `BEFORE.draftClass`)
  - `MAIN.on`: `58b21c0e…` → `cbd242b5…` (the same value as `WITH_RECORDS.draftClass`)

  No golden, season-path or pocket pin moved, so no K11 re-record is needed, and `reports/adr-089-step0.filed.json` is untouched. Two records were played again: `reports/player-checks.*` and `reports/player-checks-standin.*`, brought up to date at `fa9f181` (`0db4ecc`) and then with AB-L (`0004cee`), below.

**The nine reference runs** (seed homie-1). The base is `fa9f181` in `scratchpad/wt-m`, played 02:37-02:43Z, and aging-m9 as first built (the generator commit before the review's edits, which changed a comment in `src` and nothing else there), played 02:43-02:49Z, one tree at a time. The same ten hashes came again, played twice: 04:22-04:30Z on the code before the second review's edits (which changed comments in `profiles.ts` and nothing else in `src`), and 05:43-05:50Z on the final code (`ff4e48e`'s `src`) (MEASURED). The base gave the reference hashes, so it is clean. From here on the aging-m9 column holds the reference runs: the steps above AB-L prove inertness against it (full sha256).

| Run | Base | aging-m9 | |
|---|---|---|---|
| A, switches off | `63febe8b…` | `6d2f873f3e0bd7631200f940a4a95dc1d95c9577732fd8e55edaabe944a0108f` | moved |
| B `--stop-after 9 --save` | `66108c69…` | `e30cb316112aaa2bd523e7399ef4468a6d2f436c73f0fa4db23286dfe61d604a` | moved |
| B `--load` | `8f7f112a…` | `8cd371b79a3cd66df83c3279f77352c9587addcbf8839d2edff3c9cfcabffc17` | moved |
| C, made-up league, growth and injuries on | `036372a3…` | `0aed227e20ee47d4b770db7d45419d901fb31d872e9812629d9f235c538b8a95` | moved |
| D, stand-in league, switches off | `a6798279…` | `a67982795d9f2d8fcc03edb2223df1350f1a83e202e3d47966edeab6d1880046` | same |
| E, stand-in league, growth and injuries on | `a3b82c8b…` | `a6f462fd1d6b02404dab690ac169cd74082c68d32c4df3bb8c8e0d8cf625e84e` | moved |
| F `--save` | `e1dafb12…` | `394038a40c4710ba5a84fd151c44dbaebb9f085f1acaf408a9fc848974f56595` | moved |
| F `--load` | `329818b2…` | `0d7e2212a96f5ceedb5e6de24fb77c1bc500651aba53022eba5f0929c01ba308` | moved |
| G, growth only | `4a51db00…` | `60eff358230c9baf192af3f778e36230aa44d2248d00af4a5ff00723dc6cbe41` | moved |
| W8, made-up league, growth and injuries on, `--stop-after 8 --save` (not one of the nine) | `a802003b…` | `3157560ab856a9243361e2b70edc8c391f0c4f22f8ac35e042614123f8bd90b2` | moved |

How far each run moved. Score counts compare games with the same game id in both trees.
- **A and B, switches off: two men, and nothing else.** The generator numbers a position's slots after it sorts them by overall. So on team T01 the two MLB men (MLB0 and MLB1) swapped slots, with their names, bios, ratings and measurements. 2 of 1,696 players differ, and the league's structure, rosters and bracket are equal.
  - In A only `GAME_COMPLETED` events differ (11 of 322), the first at index 10, in week 1. 10 games have other scores, every one of them T01's (T01 played 17), and 1 game changes winner. Other men start at MLB, so the scores move.
  - B `--load` is the same as A: 10 games, the first difference at index 10.
  - B `--save`: the world differs only in `players` (the same 2 men) and `season`. 5 of 134 results differ, with 1 winner change.
- **C and F `--load`, growth and injuries on.** The same 2 men swap slots at the start. With growth on, each also takes the other slot's growth record, career snaps and patience, which are drawn on a fork keyed by the slot's id; every other man is as on the base (the `rosters-1` cases in `abl.test.ts`). The first differing event is index 142, in camp: a `POSITION_BATTLE_DECLARED`, where aging-m9 declares T14's MLB battle and the base declares T15's QB battle. After it the run cascades through depth charts, injuries, morale and relationship events, and contracts. 39 of 285 games differ, 10 winners change, and the champion moves (T20 → T10).
  - F `--save`: 12 of 134 results differ. Two teams differ, in `depthChart` and `stance` only, with the same roster sets. 394 players differ in their growth records.
  - W8: 10 of 120 results differ. Two teams differ, in `depthChart` and `stance` only, with the same roster sets. 355 players differ in their growth records.
- **G, growth only.** The first differing event is index 86, in camp. 16 games differ, 6 winners change, and the champion moves (T07 → T27). The same 2 men swap slots at the start, each with the other slot's growth record, career snaps and patience.
- **E, the stand-in league with growth and injuries on.** The 2,528 players are identical at the start. The first differing event is index 1,007, the first week-1 game (the same game, T06 at T05: 23-72 on the base, 73-29 on aging-m9), with no differing event before it. So what moved is the start-of-season order at inside linebacker, which the weekly depth step sets by the overall with growth on. 78 games differ, 19 winners change, and the champion moves (T13 → T08).
- **D does not move.** With the switches off, the stand-in league plays the file's own charts, which are ESPN's order from the importer. Nothing re-sorts them, so the overall is never read. The file holds no overall. Its ratings were drawn at import through `rateAttributes` (`importer/real/rate.ts`), by profile tier, and option A leaves that draw as it was, so the file is still what its importer makes. So the file does not change, and all its pins pass. Under the edit as typed, or any option that moves the tier, a re-import would have drawn stand-in MLB and ILB gap discipline at the rest tier, and the file would have gone stale against its importer until a re-import under the custody rules (or a decision to keep it knowingly).
- **The cause** is the overall sort at inside linebacker alone. No rating moved, and the only men who differ at the start of any run are the 2 slot-swapped men (in their ids and, with growth on, their id-keyed draws).

**ADR-089's corpora** (03:45-03:51Z; a scratch driver over `buildGeneratedLeague` and `genSeason` on both trees, hashes and team ids only, not committed).
- The golden gen 50 and the gen-season corpus on seed set 1 play the league of seed `pk-01` (2027). That league is byte-identical on both trees, and set 1's 272 games give the same per-game digests (fold `fnv1a:978e3430` on both).
- Seed set 2 plays `pk-02`, where team T24's two MLB men swap slots (2 of 1,696 players; teams equal). 17 of its 272 games differ, all 17 of T24's, the first at index 11, with 2 winner changes (fold `fnv1a:e4dad32f` → `fnv1a:d0bd5fc9`).
- No ungated test plays set 2's gen season, which is why every pin holds. The flat corpora have no generator sort.

**The career check** (2-season d5b-t1, arm `both`, defaults, the stand-in league walk).
- The rows are `6aecb0bc…` on the base and `77f048aaf565e6d1868be8491dd146766c02560278a0b5aedc79edb89adbb5cd` on aging-m9. The base was re-run with the same driver and gave `6aecb0bc…`, and an instrumented copy of the base gave it too. aging-m9 gave the same value in both of its runs.
- The two records have the same keys (no `p8`). Apart from `seconds` only `rows` differs, and inside it the version, seed, first season, seasons and switches are equal. 4,392 leaf paths differ: `file` 13, `perSeason` 3,541, `careers` 11, `usage` 777, `draftWeek8` 4, `draft` 12, `market` 2 and `exits` 32. After the first change of depth order at inside linebacker the whole walk cascades.
- `file`, the league file's own picture at the start: the overall's mean goes from 66.603 to 66.647 and its sd from 7.553 to 7.530. The starters' mean goes from 69.830 to 69.839 and the backups' from 63.445 to 63.523, so the gap goes from 6.385 to 6.316.
- `draftWeek8` starter seasons [starters, men]: season 1 [11, 32] → [18, 32], season 2 [16, 32] → [19, 32], season 3 [15, 32] → [12, 32], seasons 4-7 [29, 108] → [32, 108].
- With `--ability-rules` the rows go from `bde6b496…` to `e8320177a71d221d9b2fa47bad9affdacb10cedbccb3da5f7c2029d3ba54b1c7`, with `p8` unchanged.

**Player-checks** (records only, in two commits: `0db4ecc`, then `0004cee`). Both records are played at their committed headers' defaults: 20 seeds (`spread-1` to `spread-20`), four arms, run as shards 1/2 and 2/2.
- **Brought up to date first (`0db4ecc`).** The records on main were made on 2026-10-24 (`5380fe2` / `7dd6b76`). 473 commits came after them up to `fa9f181`, among them AB2 to AB8, NEW-1 and D5b tuning round 1 (`9de8927`, the learning rate), and the league file was another then (`bb55709a7656`; now `5ee5b8d59def`). So `0db4ecc` plays both records again at `fa9f181`, the tree under AB-L, with no code change (code fingerprints: made-up `dcdec343a1cc`, stand-in `7314074755b9`; played 03:47-04:46Z). `0004cee` then holds AB-L's change alone, played at the final AB-L code (fingerprints `2472456d30b1` and `49d29d82e353`; played 05:42-06:38Z).
- **What the refresh moved (2026-10-24 → `fa9f181`; not AB-L).** Win spread: made-up development 2.93 → 2.70, injuries 2.78 → 2.60, both 2.62 → 2.72, off 2.81 → 2.81; stand-in development 2.82 → 2.81, injuries 2.49 → 2.60, both 2.51 → 2.53, off 2.79 → 2.79. Growth at ages 21-22 (development arm, first group): made-up +3.36 → +2.29 a year, stand-in +2.90 → +1.75. GUESS: mostly D5b tuning round 1 (`9de8927`), which lowered young men's learning rate on purpose (not bisected). The off arms' top rows do not move.
- **What AB-L moved (`fa9f181` → AB-L).**
  - Stand-in, off arm: the games, and every row read from play, are identical (win spread 2.79, best record 14.7, worst 3.3). Only the starters-and-backups row moves, because it reads the overall: backups 63.4 → 63.5 and the gap 6.38 → 6.32, at camp and at the year's end (in the JSON only `summaries[off].gap` differs). That matches the career check's `file` gap (6.385 → 6.316, above).
  - Made-up, off arm: the charts move with growth off (as run A does). Win spread 2.81 → 2.81, best record 14.5 → 14.6, teams with 13 or more wins 6.4% → 6.3%, with 4 or fewer 8.8% → 8.9%, the better record wins 71.3% → 71.2%; the starters-and-backups gap 11.34 → 11.31.
  - With the switches on, win spread: made-up development 2.70 → 2.69, injuries 2.60 → 2.60, both 2.72 → 2.73; stand-in development 2.81 → 2.82, injuries 2.60 → 2.60, both 2.53 → 2.55. So AB-L moves no arm's win spread by more than 0.02. §11's paired differences against `off` on these 20 seeds have a standard error of about 0.08 (injuries -0.30 is 3.7 standard errors), so these moves are well inside the seeds' noise (MEASURED moves; the noise comparison is a reading).
  - Growth at 21-22: made-up +2.29 → +2.28, stand-in +1.75 → +1.75. The LB group's injury rate a team-game: made-up 0.187 → 0.187 (injuries arm) and 0.188 → 0.189 (both); stand-in 0.268 → 0.269 and 0.267 → 0.269.
  - Neither report has an inside-linebacker row; the LB group's rows are the nearest.

**For AB9: three items from the review (findings 3-5).** None of them is built here.
- **AB9-L1: the overall read across positions (finding 3).** Read at the inside-linebacker profile, safeties and corners gain about +5 overall (acceleration) and outside linebackers +1.6 (MEASURED by the review). Two steps score men by the overall at a position that is not their own. Emergency fills (franchise `players/steps.ts`, the coordinator's `best`) rank by `positionOverall` at the needed position. Retirement's `bestProfile` (`players/retirement.ts`) reads a man who was not charted that season at the profile where his overall is best. With the edit as typed, `bestProfile` put 139 of 2,528 men at an inside-linebacker spot before and 276 after (the probe). Under option A (the 2-season d5b-t1 career check, arm `both`, instrumented copies of both trees, counts only; base → aging-m9):
  - Defaults. Fills 156 → 153 in all. At an inside-linebacker spot 10 → 12, all at MLB and all from the practice squad. By listed position: CB 4 → 4, ILB 3 → 3, MLB 2 → 2, SS 1 → 2, WR 0 → 1. There are no retirement reviews (the default retirement is `unsigned`).
  - `--ability-rules` (retirement by choice). Fills 158 → 171. At MLB 10 → 13, listed CB 2 → 6, ILB 4 → 3, MLB 2 → 3, OLB 1 → 0, SS 1 → 1. Reviews 5,120 → 5,099. Reviews read at an inside-linebacker profile 323 → 467, and of them read through `bestProfile` 90 → 229. Those 229 were listed ILB 88, SS 41, OLB 34, CB 24, MLB 20, FS 10, QB 4, DE 3, RB 2, WR 2 and K 1. The base's 90 were ILB 67, MLB 9, OLB 7, SS 3, DE 2, CB 1 and K 1. Men listed MLB or ILB but read at another profile: 55 → 25.
  - So AB-L changes who is called up at MLB, and how retirement reads uncharted defensive backs and outside linebackers. AB9 decides whether either step should keep scoring by the overall at a position not his own (for example, only inside his listed group), and reads the retirement panels with this in mind.
- **AB9-L2: inside linebackers' ages on the stand-in league with growth on (finding 4).** Week 8 of 2026, seed homie-1, development and injuries on (a scratch driver through `runRealSeason`, since the season command will not save the stand-in league). The base and aging-m9 give the same ages.
  - 126 inside linebackers on the 53s: 53 aged 25 and under, 65 aged 26-30 and 8 aged 31 and over, mean 26.13. MLB 23 men (10 / 11 / 2, mean 26.00), ILB 103 (43 / 54 / 6, mean 26.17).
  - All men on the 53s: 1,718 on the base and 1,720 on aging-m9, mean age 26.53 on both.
  - The made-up league at week 8 of 2027: 96 inside linebackers (74 / 20 / 2, mean 23.75) on both trees.
  - One season reaches no year turn. So the aging effect NEW-2 is for (LB 31 and over, about 11.2% → 6.7% in the sim, GUESS, §12.7) shows only in AB9's 20-season check.
- **AB9-L3: counting inside-linebacker starters (finding 5).** franchise's `STARTERS` has MLB 1 and ILB 0. So at week 8 above, 12 of the stand-in league's 126 inside linebackers count as starters (5 / 5 / 2, mean 26.08) and 114 do not. At league start the review found 103 of its 123 inside linebackers (the men listed ILB) counted as no starter.
  - Counted as the top 2 of the MLB and ILB charts pooled (each man's rank in his own chart, MLB first on a tie; CHOSEN), the stand-in league's starters are 63 men (27 / 30 / 6; mean 26.21 on the base, 26.19 on aging-m9), half of its inside linebackers.
  - The made-up league: 32 by `STARTERS` (24 / 7 / 1; mean 23.78 → 23.75) and 64 pooled (47 / 15 / 2; mean 23.92 → 23.91), two thirds of them.
  - AB9's readers count inside-linebacker starters pooled.

**Records that may go stale with no test to catch them.**
- **cap-check** (ADR-085, `reports/cap-check.*`), **draft-check** (ADR-086, `reports/draft-check.*`) and **mood-check** (ADR-096, `reports/mood-check.md`) walk the stand-in league, where cut-down day, the league year's market and the GMs' look-ahead, the draft boards and the mood steps read `positionOverall`. Inside linebackers' overalls moved (on the stand-in league +0.60 a man, sd 1.00, at league start; the probe), so these walks move as E does (GUESS). Their threads re-run them at their next step.
- **The staff meeting** (ADR-081) reads the overall too (`teamStrength`, `projectTeam`) in every walk with the staffs on. ADR-081 has no committed record that reads it (`reports/group-weights.*` plays a flat league through the engine alone), so its moves show only in the walks listed here.
- **The career-check baseline** (v7, not committed) and every `data-cache/career-check/<build>/` row. The walk moved (above). Records carry the build fingerprint, so rows from before AB-L cannot pool with rows after it without an explicit `--build`. AB9 re-plays its baseline on a tree with AB-L before it grades.
- **ADR-089.** The golden 50, the season path and every S1-S4 pin hold, and the corpus on seed set 1 does not move (above). So the golden and set-1 readings of steps 0 to 4 do not move under option A, and nor does pocket step 5's work where it plays them. Seed set 2's gen-season corpus does move (T24's 17 games). So the set-2 gen halves of these no longer reproduce on a tree with AB-L: step 0's measures, step 1's closed records and `test/fixtures/adr089-step1-set2/`, and the records and amendment readings of steps 2 to 4. They stay dated history, since each record carries its commit and fingerprint. The pocket thread decides whether a named ADR-089 amendment entry says so (K11). Pocket step 5 (on `claude/pocket-fix`, not read here) moves only where it plays seed set 2's gen season, and the pocket thread checks that.
- **ADR-090's step 1 and step 3 reports** do not move. Step 1 plays the golden 100 (flat and `pk-01`), and step 3 reads seed set 1 alone (`snapSpots/step3.ts` calls `genSeason(1, …)`).
- The 41 gated calibration test files did not run in `pnpm verify`. Any of them that plays the stand-in walk with growth on, or set 2's gen season, may now be stale (GUESS).
- **franchise `meeting/projection.ts` `YEARLY_CHANGE`** (ADR-081 M1, the staff meeting's projection) is MEASURED from the made-up record of 2026-10-24 (starters, development arm, "How far players move in a year": 21-22 +3.36, 23-24 +2.12, 25-26 +1.24, 27-28 +0.73, 29-30 +0.05, 31-32 -0.87, 33+ -1.74). The record brought up to date at `fa9f181` (`0db4ecc`) shows +2.29, +1.02, +0.63, +0.45, -0.04, -0.85 and -1.67: young men now gain about a third to a half less, from the steps before AB-L (above), not from AB-L. The constant is not changed here, since that would move the meeting's projections. AB9 (or ADR-081's owner) decides; until then it cites numbers the record no longer shows.
- **ADR-087's own D5b "Floor" ruling (§11)** quotes the stand-in record's win spreads of 2026-10-24. Those values are now dated (it says so); the records as made again are in the player-checks bullets above.
- Earlier notes in this section quote the old nine hashes and the old career-check rows. They stay as dated history.

### 12.10 NEW contracts edits (each needs the owner's typed yes; NEW-1 and NEW-2 have it, 2026-11-14)

| Edit | What | Why | Recommendation |
|---|---|---|---|
| NEW-1 (owner: yes, Q3 2026-11-07; typed yes 2026-11-14; landed with AB8) | One more reader line in the `TrueAttributes` reader comment (`contracts/src/players.ts`): franchise's retirement step reads true ratings (the rating-fall term only; the injury term now reads only public injury bands, §12.4.3, so no lasting-mark read is needed) | Retirement must see how far he really fell; four franchise truth readers were listed before it; five are listed now. The five are ADR-087's: other ADRs' truth reads were never listed (§7; NEW-5) | Yes. Fallback without it: use his drop in snap share instead |
| NEW-2 | The INSIDE_LB profile: swap gapDiscipline for acceleration | Real inside linebackers are young | Owner chose "change it now" (Q4, 2026-11-07); typed yes 2026-11-14; made-up ratings kept as today (option A, the owner's choice on a decision card, 2026-11-14 02:44Z). Own step AB-L (§12.7), its own PR, built 2026-11-14 (`3dc78ff`; §12.9, the AB-L note) |
| NEW-3 | A `longSnapping` rating plus the LS profile | Snappers have no rating of their own | Owner: wait until bad snaps are part of the game (Q5, 2026-11-07); not made |
| NEW-4 | A contact count on the growth record | Seeding real veterans' past wear | Not asked now |
| G1 (typed yes 2026-11-27 20:08Z) | `PlayerDevelopment.timing?: number`, his growth timing, a hidden draw in [0, 1) | Each man's own growth curve: when in his career he learns most (§12.13) | Built with §12.13, switched off |
| G2 (typed yes 2026-11-28 16:47Z) | `GameParticipation.uses?: { attr, n }[]`, every rating his rolls named in a game | Snap growth by the ratings he used (§12.13) | Built with §12.13; filled only under the curve |
| G3 | A second hidden growth level for the body | Body 99s | Not made: AB9 round 8 found it a weak lever (§12.13) |
| NEW-5 | Reword the `TrueAttributes` reader comment (`contracts/src/players.ts` and `docs/design/contracts.md`) so the five franchise steps it names are called ADR-087's, or list every franchise reader of truth (also ADR-081, ADR-085 step 13, ADR-094 and ADR-096, §7) | The comment's "only … plus five franchise steps" was already short of the truth before NEW-1 (found in NEW-1's review, 2026-11-14) | A comment only; no step waits for it. Asked with a later step; then a franchise test could check the readers against the comment |

### 12.11 Notes for other threads

- **M1, money.** Send the retirement shape (§12.4.2-12.4.4) before AB8: the moments, `retire()` calling `releasePlayer(c, at, { reason: "RETIRED" })`, the dead-money years, and the clawback left to them.
  - **Answered (2026-11-08).** The money thread: the salary is forfeited, guaranteed or not. Only the proration not yet counted accelerates, option bonus included, split at June 1. IMMEDIATE, SLOW and LATE stay in the players' steps, which run before the league year's steps. There is no clawback. AB8 built it to that answer (§12.9, the AB8 note); the clawback (`ContractYear.springBonus.clawbackOnRetirement`) and the money-ahead term's reading of `cashOwed` stay theirs to change.
  - **Reviewed (2026-11-08).** The money thread reviewed AB8 and found no defects. It confirmed that earned bonuses stay charged, kept no clawback, and asked that money ahead leave out the bonuses already earned, so the two agree. That is built (§12.9, the AB8 money-thread follow-up).
- **M2, money.** `expectedOverallChange` / `expectedOverallPath` gain an `aging` option. That thread decides when its callers read it, and when it removes `cap/value.ts` `legacyRuleAge(age, position)`, `ageFactor` and `termFor(age, position)`.
  - **The ask for AB9** (AB3 review, through the Orchestrator): an arm or switch in which `cap/ahead.ts` passes the run's aging options (and so each man's shifts) to `expectedOverallPath`. The toy's projections (§12.2.8) assume teams that foresee D's curves; the sim's teams under `--aging ability` foresee by the position path today. With that arm, AB9 can tell the curves' effect from the foresight's. Without it, AB9 reports the confound beside every row it compares with a projection.
  - **Landed (2026-12-16, PR #108, the cap thread).** Every view ahead now foresees the aging the players' steps give the men: `runSeason` passes their options (`aheadAgingOf`, the players' `agingSwitches`, growth included) as `LeagueYearConfig.aheadAging` and `DraftStepsConfig.aheadAging`, unless a config brings its own, and `cap/ahead.ts` spreads them into `expectedOverallPath` and `expectedOverallAt` (`AheadOptions.aging`). At the defaults (position aging, standard growth) there are none, so the default walk reads today's rules as before. Under `--aging ability` the teams foresee the ability path, and under `--growth curve` the typical man's curve, so the GMs' read stays blind (§12.13). The set AB9 graded on its joint panel with cap step 14's pieces (§12.18) foresaw the aging the same way (its tree's `runSeason` handed the players' `agingSwitches` to every view ahead), so for runs on main the confound above is closed. `cap/value.ts`'s position rules stay the money thread's.
- **M3, money.** `expectedAvailability` gains a `spot?` option, and (AB5) a `chart?` to read his key from when no spot is passed; under `injuryRisk: "spot"` with neither he takes the no-key rule. That thread decides which its callers pass.
- **M4, cap and market.** The sim over-exits now: starters gone is 0.186 against 0.037, and back on a 53 is 0.740 against 0.854 (MEASURED, grade, main). Own-choice retirement will add to that a little. The fix is in the market and cut-downs. The cap thread's step 14 already closes more than half of it on its 5-season panel (back on a 53 80.7% against main 74.7%; MEASURED by the cap thread, `/mnt/project-files/design/step14-ages/exits.md`). Of the misses left there, 38% are unsigned free agents who retire under §6.1's patience rule (half in the bottom quarter at their position) and 15% are signed then cut on cut-down day and never picked up. Re-measure the exit rows on the first joint panel (M5) before anyone tunes for them.
- **M5, cap step 14 (agreed with the cap thread, 2026-11-07).** The redesign is tuned once, against the step-14 market. Every AB9 tuning panel plays a local merge of this branch with the cap thread's step-14 head (`claude/project-thread-b4ukr0`, frozen for the panels; the cap thread sends each new head), graded on the D5b bands, with a REPORT row for the undrafted share inside each age group (25 and under, 26-30, 31 and over; REAL 2022-24 in `/mnt/project-files/design/step14-ages/`). Step 14 stays off main until the pair passes; then step 14 goes to the owner first as its own PR, and the redesign PRs follow on top. Each AB step's inertness proof stays against main.
- **M6, trades (ADR-095 step 5; noted at the rebase onto d8ad413, 2026-11-07).** Main's ADR-095 steps 2-3 add trade money (`tradePlayer`) and give `TRADE_EXECUTED` its `pieces` and `capMoves`, but nothing in any package's `src` calls `tradePlayer` and no package emits the event, so the walk makes no trade and no AB1 row moves (READ; and the d5b-t1 2-season career-check rows on the new base are the old base's, `7ee56f89…`, MEASURED). Two of the career-check reader's rows read a trade wrongly once trades run in the walk:
  - **Rookie-cut.** A pick traded before his first week 1 reads `movedKept` (on another team's lists, never let go by his drafting team: kept), where the REAL count puts him under "another team" (not kept). So the row would undercount not-kept picks against REAL. A pick traded, then cut by his new team and claimed by a third, also reads `movedKept`, since `readPicks` marks a release by the drafting team only. The fix then: `readPicks` marks a pick traded on a `TRADE_EXECUTED` with a `PLAYER` piece naming him, and `rookieCutOf` counts him not kept, as REAL does.
  - **Veteran signings by age** (`capMoveAges`). `lastTeams(contracts)` is taken before the season, and a trade moves the contract's team with no `CONTRACT_SIGNED`, so a re-sign with his new team reads "new team" in the trade's own season. The fix then: take his team from the contracts as they stand at each `CONTRACT_SIGNED`, or apply each `TRADE_EXECUTED` to `lastTeam` as the season's events are read.
- **M7, mood (ADR-096; noted at the rebase onto d8ad413, 2026-11-07).** The mood step's "aging units" blame on the GM (franchise `mood/steps.ts` `agingUnits`: each team's units whose starters are expected to slip most next year, the league's worst quarter) calls `expectedOverallChange(player, { at, starter: true, rules })` with no aging options, and `MoodStepsConfig` has no field to carry them. So under `--mood --aging ability` the players age on the ability path, each with his fade shifts, while the blame ranks units on the position path with none. The two paths can rank differently, since their foresights differ a lot for some men (§12.9's AB3 note, `expectedOverallPath` over 3 years at shift 0: RB at 26, +0.14 on the position path against −1.59 under D; QB at 32, −1.60 against +0.83). It is display only: nothing in the sim reads mood (`Team.mood`, the mood memory and `PUBLIC_MOOD_UPDATED` feed only the mood step itself and `mood-check`; READ, every package's `src`), and the default aging is untouched. It is the same class of caller as `cap/ahead.ts` under M2, but M2 names only the money thread's callers, so it is recorded here. It stays on the position path until the Orchestrator decides.
  - **The plumbing, if wanted** (inert by default): `MoodStepsConfig` takes `Pick<AgingOptions, "aging" | "abilityCurves" | "techniqueKnee" | "smartsSnaps">`, `agingUnits` spreads them into `expectedOverallChange`, and calibration's `realSeason.ts` and `capCheck.ts` pass `mood: { ...agingOf(input.players) }` (`{}` at the defaults). A test shows that the blamed units follow the ability path under `--aging ability`.
  - **Until then**, AB9 lists it beside M2's confound wherever it reads mood. `mood-check` takes no aging flags, so it plays the position path either way.

### 12.12 The owner's answers (2026-11-07 12:15Z)

The six questions went to the owner in plain football words, recommended answer first, in the plan
doc's section "The redesign worked out, and six questions"
([plan](https://claude.ai/artifact/EdBiiswtV5vGCmypxftPm4); its text is
`/mnt/project-files/design/aging-redesign/owner-section.md`). That is the wording he answered. His
answers: *"1. Yes 2. Yes 3. Yes 4. Change it now 5. Wait until bad snaps are part of the game 6. We
don't have to worry about men who retire quietly after being let go because we have our rule that
they will quietly retire after not ending up on a roster for two seasons. We can focus on our
rostered retirements matching real life rostered retirements without having to account for soft
retirements after being let go."*

| | Question | Answer | What it sets |
|---|---|---|---|
| Q1 | Start the technique fade with the fit (from 29, gentle) and try the owner's steeper fade from 31 as a test run beside it, keeping whichever matches real careers better? | **Yes** | TECHNIQUE starts at 29 with the fitted slope (§12.2.1); the steeper fade is the `techniqueKnee` option, tuning arm AB9-T3 (§12.2.5) |
| Q2 | Five growth numbers change together (the learning floor 0.15 to 0.08, workouts ending by about 25-28, smarts from snaps 0.6 to 0.45, passing from snaps, slow smarts on), as one fitted set in one PR rather than one knob family per PR? | **Yes** | AB3 lands variant D as one fitted set (§12.2.1, §12.6). Each part keeps its own constant, so a later round can split them |
| Q3 | Retirement's rating-fall term reads his true ratings (NEW-1), or his drop in playing time instead? | **Yes** (NEW-1) | The rating-fall term reads true ratings (§12.4.3). NEW-1's line in contracts waited for its typed name ("yes on NEW-1"). The owner typed *"Yes on NEW-1 and NEW-2"* on 2026-11-14, and the line landed with AB8 |
| Q4 | Inside linebackers: swap gap discipline for acceleration in their profile (NEW-2) now, or leave it as a known miss? | **Change it now** | NEW-2 lands as its own step, AB-L, after AB0 and before the AB9 panels, once its typed name ("yes on NEW-2") comes (§12.7). The typed yes came on 2026-11-14, and AB-L was built the same day as its own PR (§12.9). The owner also chose, on a decision card the same day (02:44Z), that made-up inside linebackers keep their gap discipline as today (option A), so no man's ratings move. The overall moves, and with it chart order and what follows the slot (with growth on, a made-up man's id-keyed growth record, career snaps, patience and, under "ability", fade shift and rookie age; §12.9). It is not inert |
| Q5 | Long snappers: a snapping rating (NEW-3) now, or wait until bad snaps are part of the game? | **Wait until bad snaps are part of the game** | No NEW-3. LS 31 and over is reported as a known miss (§12.7) |
| Q6 | Tune retiring to the real retired list alone, and send the exit gap to the money and market thread? (The plan proposed aiming a little above the list, for men who retire quietly after being let go.) | **Yes**, with no allowance above the list | Own-choice retiring of rostered men is tuned on `retired-signed` to the real retired-list rates as they are (§12.4.5). §6.1's rule already retires the men nobody signs within two seasons, so quiet retirements after being let go need no allowance. The all-exits target goes to M4 (§12.11) |

**Told to the owner with the questions** (no answer needed beyond Q2 and Q6):
- The injury rates "by spot" were counted by each man's fine listed position (corner, free safety,
  guard and so on), because the real files do not show where men lined up on game day. The game
  applies them by the spot his team plays him.
- Slower healing at 31 and over for back and rib injuries is real but below the usual bar of proof,
  so it goes in as a test run the check can drop. Concussions get no age rule; the repeat rule covers
  them.
- Retiring does not read an injury's lasting mark, since the mark is hidden; it reads a long injury
  this year from his public report, and the mark still counts through his durability and his rating
  fall (§12.4.3).
- On paper, the new curves shorten careers (fewer men reach five seasons). Careers are already too
  short, so the test run reports this beside the money and market thread's work.
- The made-up rookies' first-season ages in the scratch model were a year young. Fixing that changed
  the fitted numbers; the main picture (body abilities fade early, passing and smarts late) is the
  same.

**Not asked.**
- Making the new rules the growth-on default (AB11) needs no new answer: R1-R3 already cover it.
- Switching growth and injuries on by default (Q8) still waits for the 20-season check (played with
  the cap thread's step 14, §12.11 M5), and comes back to the owner then.

### 12.13 Each man's own growth curve (`growth: "curve"`; edits G1 and G2)

**Status.** Built switched off, 2026-11-28. It carries out the owner's answers on where top players
come from (2026-11-27 14:06Z and 20:08Z, plan doc "Where top players come from",
https://claude.ai/artifact/Ff3CQ3UhLtKD4pL82SvmJT, revision 14). Contracts edits G1 and G2 only:
- G1, the owner's typed yes 2026-11-27 20:08Z (*"yes on edit G1"*);
- G2, the owner's typed yes 2026-11-28 16:47Z (*"yes on edit G2"*);
- G3 (a second hidden level for the body) is not made: AB9 round 8 found the split a weak lever, and
  the plan doc recommended skipping it.

**The owner's rulings it carries out** (2026-11-27).
- No hard age rule ends growth. Each man gets a hidden personal curve, most of them lower than today's
  typical one. A top player is a high curve, a high start, playing time and a young age; playing time
  alone must not mean big gains.
- Playing time counts more than practice: practice 1.6 and snaps 2.4 points a year (not the full swap
  to 1.2 and 2.8). Workouts at a third.
- Snap growth follows the ratings a man actually used in plays (a back never thrown to gets no
  receiving growth from his snaps); practice stays general. Spots with far fewer snaps are allowed for.
- GMs must not see the curve.
- The timing mix starts at 40% early, 40% steady and 20% late developers.

**The switch.** `growth`, an aging option (`AgingOptions.growth`, franchise `players/aging.ts`):
`"standard"` (the default: today's growth, to the byte) or `"curve"`. It acts only with development on
and `aging: "ability"`, plays its own fitted set (so it refuses `abilityCurves`), and is recorded in
`PlayerMemory.switches` only as `"curve"`. Calibration takes `--growth standard|curve` on `season`,
`career-check` and `player-checks`; it needs the ability path, and the rules are named
`ability-curve…` in records and caches.

**What it changes** (franchise `players/growthCurve.ts`, `aging.ts` `GROWTH_CURVE_SET`):

| Part | Today (`standard`) | The curve | Label |
|---|---|---|---|
| His level | the stored growth draw (lognormal, median 1, sdLog 0.25) | the draw to the power 1.5 (median 1, sdLog 0.375) | CHOSEN (AB9 g8m) |
| His timing (G1) | one timetable for all | early (today's), steady or late, 40/40/20, from `PlayerDevelopment.timing`, else from his id | mix CHOSEN (owner); steady and late timetables GUESS |
| Practice and snaps, points a year | 2.8 and 1.2 | 1.6 and 2.4 | CHOSEN (owner) |
| Body-plus-practice share | 0.4 | 0.2 | GUESS |
| Snap growth by use (G2) | every rating by his snap share | each rating by his rolls of it per snap over the median man's (`USE_YARDSTICK`, at most one in ten snaps); a rating no play rolls keeps the full share | MEASURED (20 flat-league games), the 0.1 top CHOSEN |
| Technique's snap points | at the set's floor | at a 0.25 floor (practice still at the set's) | CHOSEN (AB9 g12 against g13) |
| Fades | set D | D's starts and caps with every `per` doubled, but strength from 26 at 0.6 a year (AB9 run C, §12.18) | CHOSEN (AB9 g3g; run C) |
| Learning floor | D's 0.08 | 0.15 | CHOSEN (AB9 g4f) |
| Workouts by age | D's [[22, 1], [25, 0.1], [28, 0]] | a third: [[22, 0.33], [25, 0.033], [28, 0]] | CHOSEN (owner) |
| Smarts from snaps | 0.45 per 1,000 | 0.15 | CHOSEN (AB9 g10s) |

**Hidden from GMs, coaches and fans.** Under the curve, every read of the year ahead
(`expectedOverallChange`, `expectedOverallPath`) is blind to his level and timing: it reads the
typical man's (the mean level, about 1.0728, and the timing mix's mean learning rate). A measuring
caller may pass `truth: true`. The end-of-season meeting's projections read the typical growth, 1
(`MeetingStepsConfig.growth`, which calibration sets under the curve). The money side's look-ahead
(`cap/ahead.ts`) on main still walks the position path with no aging options; when the cap thread
lands M2 (§12.11), it should pass `growth` with the rest, so the GMs' read stays blind.

**The contracts edits.**
- **G1** `PlayerDevelopment.timing?: number` (`players.ts`): when in his career he learns most, a hidden
  draw in [0, 1), fixed for life. Franchise cuts it at 0.4 and 0.8. Nothing writes it yet: the made-up
  classes and the stand-in league file can draw it on their own stream in a later step. Until then the
  curve reads one from his id (FNV-1a), the same for the same man in every run.
- **G2** `GameParticipation.uses?: { attr, n }[]` (`league.ts`): every rating his rolls named in a
  game, opposed or not, counted once a roll. The season runner fills it only when asked
  (`participationFrom(…, { uses: true })`), and calibration asks only under the curve.
  - Known limit: a check with more than two actors credits its first actor only (a stunt call's
    partner too), and roll modifiers name no player.
  - Known limit: seven ratings are never rolled yet (touch, release, pullSkill, spectacularCatch,
    ballSecurity, puntHangTime, pocketPatience). They keep the full snap share.
  - The engine naming each roll's player is engine work, after the pocket fix.

**As tuned** (MEASURED, AB9 g12, 4 tune seeds, 20 seasons, on the local joint tree with step 14,
the seat value, record sight and durability × 0.037; grade
`/mnt/project-files/design/aging-redesign/ab9/growth/g12-4s.md`; the league file's year 0 or REAL
in brackets):

| Measure | g12 | File or REAL |
|---|---|---|
| League level, 2036-2045 mean | 66.26 | 66.4 (file) |
| 99s a season | 36.3 | 40.5 (file) |
| Technique 99s | 14.9 | 21.5 (file) |
| Smarts 99s | 6.3 | 5 (file) |
| Share 31 and over | .119 | .101 (REAL) |
| Mean age | 26.40 | 26.27 (REAL) |
| Picks not kept | .305 | |
| GATE rows | 9 pass, 15 fail (1 not resolvable, 2 other) | |

**The same rules as g12.** The switch plays the same franchise rules as g12's local tree. MEASURED:
six made-up men of 22 to 33 were each played two years as a starter and as a backup, with rolls by
rating, and walked three years blind and true. The output was byte-identical between this build with
`growth: "curve"` and g12's tree at `8608b1d`.

**Not the default.** The curve was tuned against step 14's market, which is not on main. The gaps
left are on the market side (veterans signed again, starters gone after the cut-down; §12.11 M4 and
the cap thread). The injury refit follows on top of it. Making it the growth-on default comes back
to the owner after the joint 20-season check passes (§12.11 M5).

**Inert by default** (tests: franchise `players.growthCurve.test.ts`; calibration
`agingFlags.test.ts`, `participation.test.ts` and `realSeasonPlayers.test.ts`).
- With `growth` absent or `"standard"`, the development week, the walk and the meeting are main's to
  the byte, on both paths, whatever a week's rolls say.
- No who-played report carries `uses` unless asked.
- No save records `growth` unless the curve acts.
- The two contracts fields are optional, so old saves and files load.

**Left for later.**
- A GM's read of "growth so far" (judging the curve from how far a man has grown, as the injury record
  is read). It needs a ratings history; the cap thread looks at it first.
- Drawing G1's number in the made-up classes and the stand-in file.
- Real-league comparison rows on the list-based measures.

### 12.14 Men whose deals run out weigh retiring too (`freeAgentsRetire`)

**Status.** Built switched off, 2026-11-28; the owner chose to keep it off (2026-11-29, decision
card "Give veterans an extra push to retire when their contracts run out?": "No, keep it off"). This
section lands the two reader fixes and the term, built off; the a(age) refit below lands with AB9's
tuning. The cap thread found (step 14's spring checks, counted on OverTheCap and nflverse, 2016-22,
deals of 1.5% of the cap or more) that our older men whose deals run out are signed again far more
often than real men, and handed it here on the owner's card tap (2026-11-28 20:53Z, "Hand it to the
aging work"): own-choice retirement for free agents, and the 33+ starters mix, are this ADR's. No
contracts edit.

**Why the retired list misses them.** §12.4.5 tunes own-choice retiring to the real reserve/retired
list (Q6: "with no allowance above the list"). The list holds only men under contract for the season
it is read in (nfl-careers.md: a man who retires unsigned, or after his release, gets no code). A
veteran who stops when his deal runs out is never on it, and in our game he only loses the money term
(§12.4.3), so he almost never stops: of the men 29 and over whose deals ran out, ours retired before
signing again 2%/5%/13% (29-30/31-32/33+, MEASURED, base below), and everyone else was signed.

**The rule.** One term, `FREE_AGENT_CHANCE.noDealAhead` (franchise `players/retirement.ts`), added to
his own-choice logit at each moment when he has no deal for the coming regular season: a free agent,
or a signed man in his deal's last year at IMMEDIATE (`hasDealAhead`). Nothing else changes: a man
with a deal ahead weighs exactly what he weighed before, so the retired-list fit (§12.4.5) stands for
the men the list holds. It reads nothing but his deals (R1). Value: 1.9, the start value (GUESS),
never fitted: the owner kept the term off, so it carries no fitted value. Two smaller values were
measured as arms (see "The fit").

**The switch.** `PlayersConfig.freeAgentsRetire` (franchise `players/steps.ts`), which needs
`retirement: "choice"` (it throws otherwise) and is recorded in `PlayerMemory.switches` only when on.
Calibration takes `--free-agents-retire` on `season`, `career-check` and `player-checks` (refused
without `--retirement choice` or `--ability-rules`); the rules are named `choice-fa`. Off, every
output is main's to the byte (tested: franchise `players.freeAgentRetire.test.ts`).

**Two reader fixes** (calibration `season/careerCheck.ts`; they change no game result).
- *A last-year deal ended by his own retirement counts as an expiry* (`openExpiries`): before the
  league year turns, retired, never signed again. OverTheCap counts it this way.
- *The retired list's men are read apart* (`RetirementRead.last`, `retiredNextYear`'s
  `ownSignedLast`): a man signed when he retired, yet with no deal covering the coming regular season
  (`comingSeason`), is in his deal's last year; the real list never holds him. The `retired-signed`
  row adds "own choice with a deal for the coming season" beside "own choice while signed". Rows
  written before the split show none there.

**The real targets** (REAL, COUNTED by the cap thread; 29-30/31-32/33+):

| | REAL |
|---|---|
| Signed again within a league year | .86/.77/.62 |
| Starters' share of the men whose deals ran out (half his side's snaps in games played, 4+ games, no QB/K/P/LS) | .73/.78/.69 |
| Signed again, starters | .90/.90/.72 |
| Signed again, the rest | .81/.64/.61 |
| Of the unsigned, back on a 53 within two seasons | .11/.04/.04 |

The term is read against the starters' row: a team wants nearly every starter back, so a starter who
is not signed again mostly chose to stop. The rest's row is mostly teams passing on role players, the
market's part (the cap thread's seasons view, a switch, off). Guard rails (nfl-careers.md): starters
gone and back on a 53 by age.

**The fit.** Two parts.

- *a(age), refit on the list's own men.* AB9's a(age) (§12.4.5, tuned on the joint tree with cap
  step 14) was fitted on "own choice while signed", which counts men in their deal's last year, whom the list never holds. So men with a deal
  for the coming season retired at about half the list's rate from 29: .004/.015/.013 at
  29-30/31-32/33+ against the list's .013/.023/.030 (MEASURED against REAL). Refitted offline on each
  man's inputs at each own moment (4 tune seeds, 12 seasons, about 61,000 man-years),
  `RETIREMENT_CHANCE.byAge` (25 and under/26-28/29-30/31-32/33+) is .0025/.0074/.0185/.0348/.0495
  (was .0018/.0047/.0106/.0182/.0202); every other term stands. Over 20 seasons (3 tune seeds,
  injured reserve on) the men with a deal ahead retire .012/.023/.031 (MEASURED). This is Q6 read the
  list's way and needs no new ruling. Older starters gone (guard rail) come to .07/.13/.21 against
  .08/.12/.21 (MEASURED against REAL).
- *The push for men with no deal ahead: off, the owner's answer.* Measured on the refit (20 seasons,
  tune seeds; 29-30/31-32/33+):

| | refit, push off | push 0.5 | push 1.0 | REAL |
|---|---|---|---|---|
| Signed again within a league year | .98/.93/.84 | .96/.86/.79 | .94/.84/.75 | .86/.77/.62 |
| Signed again, starters | .97/.93/.85 | .95/.86/.81 | .94/.86/.76 | .90/.90/.72 |
| Signed again, the rest | .98/.92/.78 | .96/.85/.69 | .92/.80/.71 | .81/.64/.61 |
| Starters gone | .07/.13/.21 | .07/.15/.20 | .07/.17/.22 | .08/.12/.21 |
| Back on a 53 the next season | .78/.69/.60 | .77/.68/.59 | .77/.67/.59 | .80/.74/.72 |

  The push brings starters' re-signing toward real but takes 31-32 starters gone and back on a 53
  further from it. What is left is the free-agent market's: of the men signed again within a league
  year, the share back with their own team is .32/.25/.20 against the real .32/.32/.46 (MEASURED on
  the refit, by the cap thread; REAL, COUNTED, OverTheCap 2016-22), so at 33+ other teams sign about
  twice the real share. That is the cap work's, not this term's; its seasons view, measured as an arm
  on the refit, keeps more older men in the league but leaves the re-signing rate where it was. The
  owner kept the term off (2026-11-29).
- *Where the refit lands.* AB9's a(age) was local tuning on the joint tree with cap step 14 (§12.9,
  AB9), so the refit landed with AB9's tuning in its own PR after step 14's (step 14 merged first,
  2026-12-16, with every later piece off), together with the years term the first fit set (0.025;
  §12.18).

**The 33+ starters mix.** Starters' share of the men whose deals ran out was .80 at 33+ before
injured reserve (REAL .69). With the cap thread's injured reserve and the refit it is .73/.74/.71
(MEASURED, REAL .73/.78/.69). No rule of its own.

**Left for later.**
- Why other teams sign older free agents about twice as often as real ones (the cap work's).

### 12.15 The stop chance when his own team lets him go (`letGoStop`)

**Status.** Built switched off, 2026-11-30, sized and shown to the owner before any merge. The owner
handed the rest of the 33-and-over re-signing gap to this ADR (cap thread's decision card, 2026-11-30
03:12Z, "Hand it to the aging work": check whether our 33+ men decline too slowly, and size a chance
a man stops when his own team lets him go, to real counts; narrower than §12.14's push, which stays
off). No contracts edit: the man retires through the own-choice path with today's `OWN_CHOICE` reason.

**The decline check first.** Our men past 33 do not decline too slowly (MEASURED, 3 tune seeds, 20
seasons, against REAL `NFL_CAREERS`): stayers lose playing time about as fast as real ones at 33 and
over, and players 34 and over are 2.8% of the 53s against 2.9%. What is off comes earlier: offensive
linemen, interior defensive linemen and tight ends lose playing time about half as fast as real ones
from 28 to 32 (AB9's tuning), and quarterbacks 34 and over are too few (7% of QBs against 13%). The
steeper technique fade (`--technique-knee`) changed ages 28-32 little and made quarterbacks past 33
fade too fast; it stays off. So the 33+ gap is other teams' demand for men their own team let go:
ours signed .90/.84/.74 of them (29-30/31-32/33+), REAL .81/.69/.47.

**The rule.** At the SLOW moment (`OFF_RESET_FA`, the day after the new league year, before the
first free-agent signing), a free agent whose deal (not a practice-squad deal) ended `EXPIRED` or
`VOIDED` at today's league year, and paid 1.5% of the cap or more a year (cap hits over its real
years, over the cap of the league year it was signed in: the real counts' own men), stops with the
chance for his age and role, `LET_GO_STOP` (franchise `players/retirement.ts`). A starter is a man
who started last season (`startedIn`: half his side's snaps); no position is read. Draws come from
the retirement stream, forked `stop/<season>` then by player id. Men under 29 never stop this way.

| | 29-30 | 31-32 | 33 and over |
|---|---|---|---|
| Starters | .02 | .00 | .10 |
| Everyone else | .15 | .24 | .20 |

CHOSEN: sized over 20 seasons on 3 tune seeds of the AB9 joint panel (the stand-in league, growth,
injuries and the ability rules on, with the cap thread's step 14, asks from bidders and its scratch
medical read), to the REAL counts (COUNTED by the cap thread, OverTheCap 2016-22 with nflverse
rosters, deals of 1.5% of the cap or more, no K/P/LS). Health is not in the rule: real men coming off
long injuries stop more often, but those cells hold 3 to 6 men; the team-side medical read covers
them.

**The switch.** `PlayersConfig.letGoStop` (franchise `players/steps.ts`), which needs
`retirement: "choice"` (it throws otherwise) and is recorded in `PlayerMemory.switches` only when on.
Calibration takes `--let-go-stop` on `season`, `career-check` and `player-checks` (refused without
`--retirement choice` or `--ability-rules`); the rules are named `…-stop`. Off, every output is
main's to the byte (tested: franchise `players.letGoStop.test.ts`).

**The sizing** (MEASURED, 3 tune seeds, 20 seasons each; 29-30/31-32/33+). Three arms: one chance by
age alone (.10/.15/.36) took too many older starters out of the league (starters gone .09/.18/.31);
splitting by role fixed that, but it also reached men on small deals, so too few older men were back
on a 53; keeping it to deals of 1.5% or more, the group the real counts cover, fixed that.

| | Without it | With it | REAL |
|---|---|---|---|
| Signed again within a league year, starters | .95/.90/.82 | .93/.90/.75 | .90/.90/.72 |
| Signed again, the rest | .87/.82/.71 | .80/.70/.53 | .81/.64/.61 |
| Starters gone | .06/.13/.21 | .07/.13/.20 | .08/.12/.21 |
| Of the unsigned, back on a 53 within two seasons | .16/.13/.09 | .12/.07/.04 | .11/.04/.04 |
| Back on a 53 the next season | .77/.70/.59 | .77/.69/.59 | .80/.74/.72 |

The real role cells are small (starters 39 to 56 men an age band, the rest 13 to 24), so the rest's
row is direction only. The injury tables do not move (33 and over: .268 of game weeks missed hurt,
1.57 injuries per snap against the spot's rate), as expected: the rule does not change which men
reach 33.

**Left for later.**
- Back on a 53 at 33+ stays .59 with and without it (REAL .72), and our own teams re-sign .18 of
  their 33+ men whose deals run out (REAL .29): the cap work's own-team gap.
- Other teams still sign 33+ starters let go by their own team more often than real ones (.73
  against .59, REAL n 39).
- The owner said yes to the doctors' read at camp and on cut-down day for men under contract
  (2026-12-01 14:04Z, typed: "Yes, before the stop chance."). It changes which men reach 33, so these
  sizes were checked again with it on, and they hold (MEASURED, 3 tune seeds, 20 seasons): starters
  signed again .93/.90/.72, the rest .80/.62/.64, of the unsigned back on a 53 within two seasons
  .12/.06/.03 (REAL .90/.90/.72, .81/.64/.61, .11/.04/.04).
- The sizes are re-checked when AB9's tuning lands, in its own PR after cap step 14's (merged
  2026-12-16).

### 12.16 The push to retire after injuries (`hurtRetire`)

**Status.** Built switched off, 2026-12-02, sized and shown to the owner before any merge. Our older
players get hurt too often (MEASURED, 3 tune seeds: at 33 and over about 1.5 injuries per snap
against the spot's rate, REAL .93), and the owner chose to try the players' side next (decision card
in the aging thread, 2026-12-02 04:12Z, "Hurt veterans retire more"). No contracts edit: the man
retires through the own-choice path with today's `OWN_CHOICE` reason.

**What came before it.** Real teams and players move on from older men who get hurt: regulars hurt
once leave 1.24/1.28/1.48 times as often as healthy ones (29-30/31-32/33 and over), hurt twice or more
1.21/1.42/1.19 (COUNTED, nflverse 2013-23). Ours did not: .90/.79/.80 and .90/.82/.79, with the
doctors' read for men under contract and the stop chance on. Test runs on the teams' side (teams
weighing a man's injury record four times as heavily) barely moved the injury load (1.47 to 1.42 at
33 and over); the strongest players'-side test (every injury pushing hard, totals held by age band
only) moved it to 1.39 but put too many older starters out of the league (33 and over, .33 gone
against a real .21). The reason: the same player's injuries rise with age about as real ones do
(29-30 to 33 and over, 1.59 times; REAL 1.66), so the gap is who is left, and real careers sort
injury-prone players out season by season from their first years.

**The rule.** At each own-choice moment, a player 29 or older (his age in the season reviewed) who
had an injury that cost him a week or more (not day-to-day) in the regular season of the league year
reviewed is more likely to retire, and a healthy player his age less. Within each age band (29-30,
31-32, 33 and over) and role (free agent; signed and started the season reviewed, `startedIn`; signed
and did not), `HURT_RETIRE.logit` (1.5) is added to the log-odds of each hurt man's moment chance,
then one shift is taken off everyone in the group so its mean chance is today's. So the same number
retire in each band and role as today: a hurt man retires in place of a healthy one, and the AB9 age
table still gives the real retired-list rates. With `letGoStop` on, the stop chance of the let-go
men is pushed the same way, by age band and starter or not. Draws are today's (same forks); no
position is read.

**The sizing** (MEASURED, 3 tune seeds, 14 seasons, 2029-39, on the AB9 joint panel with the read for
men under contract and the stop chance; 33 and over unless named).

| | Without it | Logit 3.0 | Logit 1.5 (CHOSEN) | REAL |
|---|---|---|---|---|
| Regulars hurt once leave, against healthy ones (29-30 / 31-32 / 33+) | .90/.79/.80 | .92/1.00/.95 | .96/.93/1.04 | 1.24/1.28/1.48 |
| Regulars hurt twice or more (29-30 / 31-32 / 33+) | .90/.82/.79 | .91/.89/1.10 | .76/.87/1.06 | 1.21/1.42/1.19 |
| Injuries per snap against the spot's rate | 1.47 | 1.49 | 1.49 | .93 |
| Starters gone the next season | .241 | .271 | .250 | .212 |
| Starters signed again within a year | .722 | .654 | .688 | .72 |
| The rest signed again within a year | .637 | .481 | .561 | .61 |

CHOSEN: 1.5, the largest push that keeps the re-signing and starters-gone shares within the runs'
noise (about .03); 3.0 cost older men their next deal. A hurt man's retirement odds are about 4.5
times a healthy man's of his age and role, in line with the most common reason real players retire,
cumulative injuries and health (REPORTED by the owner, 2026-11-29; not counted).

**What it does not do.** Kept inside the real retirement totals it closes only a small part of the
gap in who leaves after injuries, and the injury load does not move. The rest is our teams letting
healthy older regulars go too often (33 and over leave .46 a season, REAL .30), the own-team 33+ gap
the owner left for the joint tuning (2026-11-30). A hurt starter losing his job to the backup who
played well is the other real path, with the snap sharing after the pocket fix.

**The switch.** `PlayersConfig.hurtRetire` (franchise `players/steps.ts`), which needs
`retirement: "choice"` (it throws otherwise) and is recorded in `PlayerMemory.switches` only when on.
Calibration takes `--hurt-retire` on `season`, `career-check` and `player-checks` (refused without
`--retirement choice` or `--ability-rules`); the rules are named `…-hurt`. Off, every output is
main's to the byte (tested: franchise `players.hurtRetire.test.ts`). Re-checked when AB9's tuning
lands, in its own PR after cap step 14's (merged 2026-12-16).

### 12.17 Two pieces of the injury refit, switched off: the durability slope (`durabilityPerPoint`) and each man's injury record (`keepInjuryRecord`)

**Status.** Built switched off for AB9's injury refit, after the owner chose to match all three real
injury tables: everyone by age, men who lasted against men gone before, and the same men over time
(decision card in the aging thread, 2026-11-27 13:54Z, "Match all three real tables"). Neither is a
tuned value of the default game: each is its own switch, off by default, and AB9's tuning PR asks the
owner before the graded walk plays either. No contracts edit: both live in franchise options and
`PlayerMemory`, which the save keeps as franchise's own.

**The durability slope (S3).** Today a man's durability moves his injury risk by
exp(-0.02 × (durability - 65)) (CHOSEN). Real players differ far more than ours in how injury-prone
they are: the frailty variance at 28 and under is .226 with each team-season's level taken out (REAL,
nflverse 2013-24, counts only), against .058 in our walk (MEASURED), about four times as much.
`durabilityPerPoint` x plays exp(-x × (durability - 65) - (x² - 0.02²) × 72) in its place. The second
term holds the mean factor over the generator's durability mix (sd 12) where it is today, so the
league gets hurt as often as now and only who gets hurt moves. x = .037 (computed from the real
variance, √ln(1 + .226) / 12) is what AB9's runs play; at 0.02 it is today's formula exactly; it
takes a plain decimal above 0 and at most 0.2. It acts on injuries on either path, and expected
availability (the games ahead a man is expected to be fit for, which the cap thread's keep, cut and
re-sign calls read) takes the same slope when its caller passes it. On the tuning seeds at .037
(MEASURED, 4 seeds, 2026-11-27) the risk side matched: frailty variance .194; next season's injuries,
hurt this season against not, 1.34 (REAL 1.39); the same men from 29-30 to 33 and over +62% (REAL
+66%). But men who lasted to 33 still looked like men gone before (.94 to .99, REAL .54 to .70): a
sturdier man lasts longer only where teams and players act on who gets hurt, which is the record
below and §12.16.

**Each man's injury record.** `keepInjuryRecord` keeps, by season, each man's O and E. O counts his
regular-season injuries in games and practice that cost a week or more (not day-to-day, not illness or
life away from football, and not a stand-in's real injuries from before the league). E counts what
the same draws would give a typical man (durability 65, no age factor, no recent return) at his
snaps, his practice and his spot. `injuryRecordRead` sums his seasons for a reader. A reader should
shrink O/E toward the league's pooled ratio r, (O + k × r) / (E + k), with k about 4.4 expected
injuries (REAL: one over the frailty variance), so a man with little exposure reads near the league
and a long record near his own. The owner said yes to that read for teams (the cap thread's
durability read, 2026-11-27 14:07Z); it lands in the cap thread's own PR, which reads this record.
The record only counts: it adds no draw and changes no event or other field, and a retired man's
record is forgotten with the rest of his memory. Test runs with teams reading durability (4 tune
seeds; once the true durability, once the record) moved who lasts only a little (lasted against gone
.78 to .91, REAL .54 to .70), so it is one small lever among several.

**The switches.** Franchise `PlayerStepsConfig.durabilityPerPoint`, recorded in
`PlayerMemory.switches` only when not 0.02, with injuries on; and `PlayerStepsConfig.keepInjuryRecord`,
which needs injuries on (it throws otherwise) and is recorded only as true. Calibration takes
`--durability-per-point <x>` and `--keep-injury-record` on `season`, `career-check` and
`player-checks`, each refused where injuries are off; the rules are named `…durability<x>…` and
`…injuryrecord…`. Off, every output is main's to the byte (tested: franchise `players.injuries.test.ts`,
`players.availability.test.ts`, `players.spotLengths.test.ts` and `players.injuryRecord.test.ts`;
calibration `agingFlags.test.ts` and `careerCheckRun.test.ts`).

### 12.18 AB9's tuned values in the switched-off rule set: the retirement table and strength's fade

**Status.** Two of AB9's tuned values land on main, each inside a rule that is off by default, so
every default output is unchanged. Both were part of the set graded on AB9's joint panel with cap
step 14's pieces (four tune seeds, 20 seasons: 13 of the 25 graded rows pass, the rest waiting on
work outside these two, such as snap sharing after the pocket fix and the engine's win spread). No
contracts edit.

**The retirement table, fitted on the men with a deal ahead** (`RETIREMENT_CHANCE`; acts with
`retirement: "choice"`). The age table a(age) and the years term were fitted together so that men
with a deal for the coming season, the only men the real reserve/retired list holds, retire by their
own choice at the list's rates (§12.4.5; the owner's Q6, read the list's way, §12.14). At the start
value of the years term (0.15 a credited season past six) the table had to fall from 31-32 to 33 and
over to give the real rates, against §12.4.6's test 2; at 0.025 (CHOSEN, the largest round step that
keeps the table rising with age) it rises. The table, 25 and under / 26-28 / 29-30 / 31-32 / 33 and
over: .0025 / .0074 / .0185 / .0348 / .0495 (FITTED; the start values were the list's own .0020 /
.0050 / .0128 / .0232 / .0295). §12.14 has the fit and what it moved.

**Strength fades from 26 under the growth curve** (`GROWTH_CURVE_SET.STRENGTH`; acts with
`growth: "curve"`). Older offensive linemen, interior defensive linemen and tight ends kept their
places too long: their overall reads their core skills and strength, not speed, and the same starters
lost almost nothing a year into their early 30s (MEASURED on the joint panel's week-8 charts: OL
+0.2 / -0.5 / -1.4 a year at 28-29 / 30-31 / 32-33, against -1 to -3.6 for edge rushers,
linebackers, corners and receivers). The owner asked to check older linemen's ratings against the
younger men behind them (2026-11-30 21:47Z, "Do it"), adding that speed, quickness and endurance
should fade. Three arms were run (3 tune seeds, 14 seasons): strength from 27 at 0.824; that plus
footwork following agility; and strength from 26 at 0.6 (run C, CHOSEN; the set had doubled D's
from 28 at 0.412). Run C reads no position and moves only these groups:

| Share of the week-8 53s aged 31 and over | Before | Run C | REAL |
|---|---|---|---|
| Offensive line | .195 | .110 | .108 |
| Interior defensive line | .179 | .117 | .097 |
| Tight end | .164 | .134 | .098 |
| Running back | .049 | .025 | .047 |
| Edge | .053 | .044 | .086 |

The offensive linemen who stay lose snaps from 28 about as real ones do: -3.1 / -4.8 / -8.4 / -9.1 /
-12.8 / -10.5 points of snap share a year at 28 to 33, against REAL -5.2 / -5.7 / -9.7 / -9.3 /
-13.0 / -11.0 (before: -1.2 / -3.1 / -4.5 / -6.2 / -6.5 / -9.3). MEASURED against REAL. Left as they
are: interior linemen who stay at 31 and 32 now lose more than real ones (-9.7 and -13.7 points a
year, against -5.3 and -5.0), running backs at 31 and over run half the real share (their core reads
power, a strength rating), and tight ends stay high. Endurance does not fade into playing time until coaches share the snaps (ADR-097,
built after the pocket fix).

**Tests.** Franchise `players.retirement.test.ts` pins the table and the years term, and
`players.growthCurve.test.ts` pins the set (every fade doubled from D's but strength's). Off, every
output is main's to the byte.

### 12.19 The own choice's age table fitted per man with a deal (`dealRates`)

**Status.** Built switched off, 2026-12-19, on the owner's card tap (2026-12-19 00:01:35Z, "Yes,
refit it switched off"), after the fit of the money weight that the owner asked for (card tap
2026-12-18 23:32Z, "Yes, build it switched off") found that the real counts cannot fit the money
weight. No contracts edit: the switch lives in franchise's players' steps and their memory.

**Why.** In long walks the cap thread saw dead money pile up season after season (the "dead money
spiral"), part of it from players retiring with bonus left on their deals. Our retirements leave about
two and a half times the real dead money (MEASURED against ESTIMATED: a team-season carries 1.09% of the
cap from retirements against a real 0.43%; 6% or more in 44 of 640 team-seasons against 1 of 128; the
counts are aggregates in the project files, `design/aging-redesign/retirement-money/`).

**What the fit found.** Four tune seeds, seven seasons, the long check's rules (the s14 set with
`--money-rules`, no trades); every signed man logged at each own-choice moment (scratch logging, not
in the code) and the model replayed offline on the real count's own group: men on a final-week 53
holding a deal for the coming season (27,953 man-seasons; the replay expects 201 own-choice
retirements where the runs had 220, MEASURED).

1. The money weight (`moneyAhead`, 4, GUESS) cannot be fitted. With today's rates by age held, every
   weight from 0 to 40 gives the real split by deal size about equally (the likelihood moves by less
   than 2 across the range; men 29 and over lean slightly to small weights, younger men to large ones).
   It stays 4.
2. Per man with a deal, our older men retire too often:

| | 25 and under | 26-28 | 29-30 | 31-32 | 33 and over |
|---|---|---|---|---|---|
| REAL, per man with a deal for the coming season (COUNTED, 2021-24) | .0022 (8 of 3,606) | .0055 (10 of 1,819) | .0151 (9 of 597) | .0198 (6 of 303) | .0237 (5 of 211) |
| Ours with §12.18's table (MEASURED, replay) | .0022 | .0059 | .0156 | .0304 | .0448 |
| Men on a final-week 53 holding a deal: REAL | .98 | .95 | .88 | .82 | .72 |
| ... ours (MEASURED) | .90 | .80 | .73 | .69 | .57 |

§12.18's table was checked with the retirements of men with a deal counted over every man on a
final-week 53 (the grade's row "own choice with a deal for the coming season"), against the list's
rates over every credited man. The two agree only while the same share of men hold a deal. Fewer of
our older men do, so the ones who do retire 1.5 to 1.9 times as often as real ones at 31 and over.
§12.18 is unchanged; where it says the fit gives men with a deal the list's rates, that holds in that
row's count, not per man with a deal.

The real count: nflverse's weekly rosters (a man on a 53, active or inactive, in the last regular
week of Y-1) and OverTheCap's contracts table (a deal whose years cover Y); he is a retirement when he
is on the reserve/retired list (code R02) in a regular-season week of Y. Six real men of 31 and over on
the list had no deal covering Y. All six were in their deal's last year (a team may place such a man on
the list before his deal runs out), so they compare with our men who retire in a deal's last year, not
with these rows. 2025 is held out and never read.

**The rule.** With `dealRates`, the own choice reads `RETIREMENT_CHANCE_DEALS`: today's model with the
age table refitted so that our men on a final-week 53 holding a deal for the coming season retire at
the real rate per such man. Every other term, the money weight among them, and every draw are today's.
Every man the own choice reaches reads the table, so men in their deal's last year and free agents (who
carry no money term) take it too: neither group has a real rate per man of its own to fit, and the list
never sees a free agent. FITTED: .0025 / .0069 / .0179 / .0225 / .0257 for 25 and under / 26-28 / 29-30 / 31-32 / 33 and over
(§12.18's: .0025 / .0074 / .0185 / .0348 / .0495). Leaving out one seed at a time moves 31-32 between
.0216 and .0228 and 33 and over between .0252 and .0262. The table still rises with age, by at least a
tenth a band. With `freeAgentsRetire` it reads `FREE_AGENT_CHANCE_DEALS`: the same table and §12.14's
no-deal-ahead term (GUESS).

**What the replay expects** (4 seeds, a league year). Retirements with a deal fall from 10.1 to 8.3;
from deals of 2% of the cap or more, from 3.9 to 3.2; at 31 and over on such deals, from 1.6 to 1.0. In
the grade, "own choice while signed" comes to the real list at 31 and over (2.6% and 3.2% against 2.3%
and 2.9%), and "own choice with a deal for the coming season" falls below it (1.4% and 1.3%), since our
older men hold fewer deals: a market gap (§12.14), not retirement's.

**Check runs and the long grade (MEASURED).** Check runs (4 tune seeds, 7 seasons, the switch on, no
trades, a build with #134): per man with a deal .0034 / .0070 / .0143 / .0239 / .0235 (REAL .0022 /
.0055 / .0151 / .0198 / .0237). The long grade: 4 tune seeds × 20 seasons, the s14 set with
`--money-rules` on main c7a293b (trades and early classes on), without and with the switch (aggregates
in the project files, `design/aging-redesign/ab9/joint/`: `base-4s`, `deal-4s`, `deal-compare.txt`):

| Without the switch → with it (REAL) | 31-32 | 33 and over |
|---|---|---|
| Own choice while signed, a year | .038 → .022 (.023) | .052 → .024 (.029) |
| Own choice with a deal for the coming season, over every final-week man | .016 → .011 (.023) | .019 → .008 (.029) |
| Starters gone | .191 → .165 (.116) | .246 → .216 (.212) |
| Back on a 53 within two years | .624 → .648 (.741) | .596 → .618 (.724) |
| Signed again within two years (deals of 1.5% of the cap or more) | .798 → .844 (.710) | .707 → .713 (.580) |

The GATE holds at 14 of 25 either way (one row moves, the ten-season career family, from FAIL to not
resolvable). "Own choice while signed" lands at the real list at 31-32 and below it at 33 and over,
lower than the replay expected on today's main with trades. Own-choice retirements fall from 31.1 to
23.9 a season among signed men and from 22.5 to 18.7 among men without a deal that day (free agents,
and the let-go stop, whose own rule the switch leaves alone). The share of men 31 and over rises from
.090 to .092 (REAL .101), 34 and over from .017 to .019 (.029). Retirement dead money a team-season,
league years 2027-44, falls from 0.79% of the cap to 0.65% (REAL 0.43%, ESTIMATED); team-seasons with 6%
or more, from 88 to 74 of 2,304 (REAL 1 of 128); the largest, from 42.6% to 25.0%. The cost: more men of
31-32 sign again (about three seed errors), since fewer free agents retire. The undrafted share (.192 →
.189, REAL .257) and the win spread (2.47 → 2.40, REAL 2.75) move by less than one and a half seed
errors.

Recount, 2026-12-25 (REPORTED by the cap thread, ADR-085): counted as the walk counts its expiries
(deals that ran their course, extended in their last season, or played out by a man who stopped before
they ran out; age on September 1 of the last season), real signed again is .790 at 31-32 and .658 at 33
and over (SE .037 and .039), in place of .710 and .580, which counted every deal by its planned last
year. Against it, .798 sits on the real rate and .844 about one and a half real SEs above it.

**What it does not do.** About two thirds of our retirements from deals of 2% of the cap or more follow
a long injury that season (4.2 of 6.5 a league year, MEASURED). Real injured men on such deals retire
more too (29 and over, on injured reserve at the last regular week: about 4%, 3 of 78, against 1.4%, 6
of 416, on the 53; COUNTED), but ours lean on it harder. Fitting the long-injury term and the hurt push
(§12.16) to the real rate for injured men by deal size is the next lever, not built.

**The switch.** `PlayersConfig.dealRates` (franchise `players/steps.ts`), which needs
`retirement: "choice"` (it throws otherwise) and is recorded in `PlayerMemory.switches` only when on,
after `hurtRetire`. Calibration takes `--deal-rates` on `season`, `career-check` and `player-checks`
(refused without `--retirement choice` or `--ability-rules`); the rules are named `…-deal`. Off, every
output is main's (tested: franchise `players.dealRates.test.ts`, calibration `agingFlags.test.ts`).

## Conjoined mechanisms

Development and injuries are separate mechanisms that both change who plays and how well. Each has
its own switch, and D5a prices them alone and together (three arms) before either becomes the
default. Inside development, aging and growth are priced together, since one without the other is
not a football year. The weekly depth chart by coach style (§3.1) only matters once players change,
so it is priced inside each arm, with a check that a league of incumbent-loving coaches and one of
form-chasing coaches differ in who starts but not in how the league's ratings spread.

## Implied scope (unruled, not built here)

- Injured reserve, real replacement signings, practice squad, and what an injured player costs
  under the cap (ADR-085).
- Perception: what each team believes about a player's development and lasting injury costs.
- News stories about breakouts, declines and injuries (through perception for ratings; injuries are
  public).
- The owner's weekly practice plan as a decision (Spec #5, "practice allocation"), and setting his
  own depth chart in the game (the same situations and feelings apply, §3.1).
- Players holding views of their coach in general (ADR-084's later step with Spec #14). The strain a
  sudden demotion causes is not unruled: F3 ruled it, and it is built with that step, reading E5.
- Preseason games (season shell).
- Storylines nudging growth (narrative petition).
- In-game injuries (engine, after the pocket fix).
- Retirement in Spec #14.
- Coaches' own growth (Spec #11), which this ADR does not cover.

## Inertness proof

Claim: **while `--development` and `--injuries` are off, this ADR changes nothing the sim produces
and no output file.** The design note changes no file in `packages/` or `apps/`. As built, every new
field is optional and absent means "never changes"; the generator fills the new fields only when
development is switched on, and its new draw uses its own random stream (tested: the league and its
files are identical with the switch off); the season command stops where it does today and passes
the same players to the same resolver. Engine, playbook, play-callers and calibration's test leagues
and arms are not touched, so ADR-073's measurements cannot move. With the switches on, season
results do change, which is the point; D5a measures by how much before the owner decides on the
default.
