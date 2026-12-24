# ADR-104: Special teams: full units, kicking conditions, and what a coverage player is worth

- **Date:** 2026-12-24
- **Proposed by:** Orchestrator, for `engine` (the kicking plays, conditions, fumbles), `franchise`
  (the special teams depth chart, game-day actives, roster value, stadiums and weather), `attributes`
  (stadium data and the long snapper's rating for the stand-in league), `calibration` (the checks) and
  `narrative` (special teams stats in the news). Thread "Make special teams players matter".
- **Status:** proposed. Design only. The owner liked the first outline on 2026-12-24 18:16Z ("I like
  your recommendations") and added the conditions that make a kick hard (§2). The owner answered
  §12 on 2026-12-24 18:37Z: 1a, 2b, 3a.
- **Origin:** the owner's question of 2026-12-23 16:29Z about core special teams players such as the
  49ers' Siran Neal, quoted in §2.

> Phase note: nothing here touches engine, playbook, play-caller or calibration measurement code,
> or moves any number or seed. Engine and play code stay frozen while the pocket fix (ADR-089) is
> measured. Every build step in §11 comes after it, behind its own switch, off by default.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| Today's kicking game is three one-roll resolvers (field goal, punt, kickoff), with no snap, hold, block, coverage or return units, fair catch, muff, fumble, return touchdown, long snapper or weather | `engine/src/game/specialTeams.ts:1-20` (its own header) | COMPUTED (read) |
| Returns read the returner's `speed` only; punt returns are capped at 45 yards and kickoff returns at 60 from the 5, so no return can score | `specialTeams.ts:213-245`, `:323-356`; `engine/src/tunables.ts` `specialTeams.punt.maxReturnYards`, `kickoff.maxReturnYards` | COMPUTED (read) |
| A punt landing inside the receiving 10 is downed; `puntHangTime` is wired but nothing reads it | `tunables.ts` `punt.downedInsideYardLine`; the `punterAccuracyAttr` comment | COMPUTED (read) |
| Kickoff: teed at the 35, touchback to the 30, touchback when `d100 + kickPower/5 >= 55` (about 60% for a 70 leg) | `tunables.ts` `specialTeams.kickoff` | COMPUTED (read; the 60% worked out from the formula) |
| Field goal: `d100 + kickPower/5 + kickAccuracy/5` against `34 + 1.5` a yard over 30; the extra point is the same check from 33 yards | `specialTeams.ts:98-138`, `tunables.ts` `fieldGoal`, `extraPoint` | COMPUTED (read) |
| The game puts three special teams men on the field: kicker, punter, and a returner who is the first unused WR, then RB, then CB on the depth chart | `calibration/src/league/snapshot.ts:140-144`, `:214-218`; `engine/src/game/types.ts:107-112` | COMPUTED (read) |
| The engine has no fumbles; the `fumble` check kind and `ballSecurity` exist, unread | `engine/src/sim/runPlay.ts:18-20`; `contracts/src/events.ts:304`; `contracts/src/registry.ts:116` | COMPUTED (read) |
| Weather is specified (`match-engine.md` §16.1, kicking -5/-15/-25 into wind) and not built | `docs/design/match-engine.md:3166-3240`; `specialTeams.ts:18` | COMPUTED (read) |
| The special teams group is worth 0.043 points of margin a game per rating point of its starters, against 0.845 for corners | `franchise/src/meeting/strength.ts` `GROUP_WEIGHTS` (calibration `reports/group-weights.md`, legacy rules) | COMPUTED (read) |
| The registry has no long snapping rating; the LS is described by blocking ratings | `contracts/src/registry.ts:121-125` | COMPUTED (read) |
| Ours: field goals made .778 against real .844; our league tries about 4.6 punts per field goal try against about 2.3 real | aging thread's kick log, 2026-12-06 (project notes "specialists-cs1-camp-duels", "specialists-kick-yardstick-class") | REPORTED |
| Real field goals 2016-2025 regular seasons: 10,277 tries, .845 made, 1.8% blocked; made .978 under 30 yards, .923 at 30-39, .786 at 40-49, .706 at 50-54, .566 at 55+ | nflverse play-by-play 2016-2025, my count 2026-12-24 | COMPUTED |
| Real extra points 2016-2025: 12,283 tries, .940 good, 0.85% blocked | same | COMPUTED |
| Real conditions on field goals, from one logistic fit (distance, distance squared and the conditions together; read as the change in makes per 100 at 45 yards against a warm, calm, dry, sea-level, turf kick): 32°F or colder outdoors -4.1 (±2.6), 33-50°F -1.2 (±1.3), wind 10-14 mph -5.1 (±1.4), wind 15+ mph -1.6 (±2.0), rain or snow -4.9 (±2.0), altitude (Denver, Mexico City) -0.2 (±2.6), grass against turf -0.5 (±1.0), the last two minutes with the kicking team tied or down 1-3 -3.5 (±2.1), after the defense's timeout ("iced") -2.5 (±1.8). In yards: cold about -2.5, wind 10-14 -3, rain or snow -3, late and close -2, iced -1.5 | same; ± is one standard error | COMPUTED |
| Coaches pick their tries by conditions, which hides part of each effect: 50+ yard tries are 19.0% of all tries, 22.0% indoors, 20.7% at altitude, 16.3% in rain or snow, 15.8% in wind of 15+ mph, 12.8% at 32°F or colder; made from 50+: .661 all, .697 indoors, .667 at altitude, .598 in rain or snow, .568 when 32°F or colder | same | COMPUTED |
| Real punts from the punting team's 40 or deeper, gross yards: all 49.1; indoors 49.5; altitude 50.3; outdoors 70°F+ 50.1; 33-50°F 47.6; 32°F or colder 46.2; wind 15+ mph 48.3 | same | COMPUTED |
| Real punts: 0.51% blocked, 27.4% fair caught, 12.9% downed, 10.1% out of bounds, 6.8% touchbacks; 1.73 returns a team-game at 8.9 yards, 0.91% of returns scoring; a muff on 2.5% of punts, the kicking team recovering 0.74%; the returning team losing another fumble on 0.32% | same | COMPUTED |
| Real kickoffs: 2023 touchbacks 73%, 25% returned; 2024 64%, 33%; 2025 21%, 74% returned at 25.9 yards, 0.29% of returns scoring, muffs on 2.2% of kickoffs, the receiving team losing a fumble on 0.50% | same | COMPUTED |
| 2025 kickoff rules: touchbacks come out to the 35; 74.5% of kickoffs were returned in 2025 against 32.8% in 2024; drives after a dynamic kickoff started at the 29.5 on average through week 4 | NBC Sports (ProFootballTalk), NFL Football Operations ("dynamic kickoff making leaguewide impact"), 2025 | REPORTED |
| Real coverage tackles 2016-2025 (punt and kickoff plays, tackler on the kicking team): about 2,032 a season, 3.7 a team-game; the league's top man averages 13.0 solo (17.3 counting assists), the 10th best 8.6 solo; about 20 men a season make 8+ solo and 1.1 make 13+; a team's top five coverage men make 57% of its solo coverage tackles; by listed position LB 33%, DB (CB, S and DB) 37%, RB 8%, WR 8%, TE 5%, LS 2% | same, players joined from nflverse `players.csv` | COMPUTED |
| Real forced fumbles by the coverage team: about 33 a season; 1.5 men a season force 2+ | same | COMPUTED |
| Siran Neal in nflverse play-by-play, 2025 regular season: 6 solo coverage tackles and 6 assisted, no forced fumble recorded on a kick (his career has 3 coverage forced fumbles in the play-by-play, 2018, 2019, 2021); the team's own count (13 solo, 2 forced fumbles) counts differently | same; the owner's message | COMPUTED (play-by-play) / REPORTED (team count) |
| Real special teams worth (expected points added on kicks and returns, net for and against, per team-game, 2016-2025): kickoffs and punts SD 0.89, 10th to 90th percentile 2.2 points; field goals and extra points SD 0.71, 1.7 points; all special teams SD 1.25, 10th to 90th percentile 3.1 points a game. Kick and return worth carries over year to year at r 0.27 | nflverse play-by-play `epa`, my count | COMPUTED |
| Real field goal operation time about 1.25 to 1.35 seconds, snap to kick | the owner's message (§2) | REPORTED |
| Cold costs a kick about 5 yards per 30°F; altitude adds 4 to 5 yards on field goals and 5 to 8 on punts; cold air about 8% denser | the owner's message (§2), from physics write-ups | REPORTED; these set the sizes in §5.4 (owner 2b); the counts above are smaller for altitude and reported beside |
| Game day: 46 actives, 47 or 48 when enough linemen are active | NFL roster rules | REPORTED |
| Every number in §5 marked "guess" | my football judgment, to be fitted to §10's checks | CHOSEN, provenance NONE |
| Names of new events and ratings (§9) | named here | CHOSEN, provenance NONE |

## Conjoined mechanisms

This ADR rules on four things that are separately priceable: (a) full units and the kick as a race
(§5.1-§5.2), (b) the placekick's snap, hold and protection (§5.3), (c) conditions: stadium, weather
and pressure (§5.4-§5.5), (d) fumbles on every play (§5.6). Each is measured alone and then jointly
(§10, arms ST-a to ST-d and ST-all). The interaction most likely to matter is (c) with (a): bad
weather makes more muffs, and muffs only exist once returns are played out.

## Implied scope

- Weather touches every play, not only kicks (`match-engine.md` §16.1 already names catching,
  footing and deep passing). This ADR builds the weather itself and its kicking effects; the
  scrimmage effects of §16.1 are named but stay off until their own measurement (§11 step 7).
- Fumbles are not a special teams feature; they come in for every play (§5.6), because a return
  fumble without a scrimmage fumble would be a stiff rule.
- Real stadiums: ADR-101 §4.4 matches our stadiums to real ones by team slot and leaves "each team's
  stadium as data" waiting "for what reads it". This is what reads it.

## Subject condition

Applies to every game the engine plays. Off by default at each step; with every switch off the game
is exactly today's.

## 1. Need

Real teams keep men on the roster for what they do on kicks and punts. Today our game cannot see such
a man. Only three special teams men are on the field, nobody covers a kick, nobody makes the tackle,
returns read speed alone, and the special teams group is worth almost nothing in margin (0.043 a
point, against 0.85 for corners). Real special teams are worth about 3 points a game between a team
at the 90th percentile and one at the 10th.

Kicking itself is too plain: a field goal is distance and two ratings, with no snap, hold, rush,
weather, stadium or pressure. Our league misses too many (.778 against .844) and punts about twice as
often per field goal try as real teams.

## 2. The owner's words

2026-12-23 16:29Z:

> "Often, players will earn a roster not because of what they currently or potentially offer between
> 1st and 3rd downs, but because of what they can do during kicks and punts. For example, the 49ers'
> Siran Neal ... combines straight-line speed and an ability to make an open-field tackle in ways that
> are likely better than a lot of players that hold 1st-3rd down roster spots ahead of him on the
> depth chart. And this is a value to teams. Maybe not as important as every-down players, but
> important enough to dedicate some roster spots to players that can shine there."

2026-12-24 18:16Z, after the first outline: "I like your recommendations. Please also consider for
field goals and extra points ... how we build out the real difficulty." The owner listed:

- **Weather and environment:** swirling gusts are harder than a steady breeze; crosswinds and
  headwinds; cold makes the ball harder and the air denser; altitude thins the air; rain and snow
  make the ball heavier and slicker and the footing worse.
- **Geometry and field:** the angle from the hash marks narrows the target on short and medium kicks;
  grass, especially late in the season or wet, can give way under the plant foot.
- **The battery:** operation time of about 1.25 to 1.35 seconds; the snap, the holder's catch, spot,
  laces and tilt; edge rushers and leaping interior linemen that hurry the kicker or force a higher
  launch.
- **Pressure:** late, high-leverage kicks; icing with a timeout.
- **How kickers handle wind:** a lower "stinger" trajectory, picking an aim point and letting the wind
  carry a straight ball, rarely shaping a draw or fade (risky if the wind dies), a shorter approach,
  a controlled tempo rather than kicking harder.
- **Punters:** the same factors, often more, because a punt is dropped from the hands, flies higher
  (45-55° against 25-35°) and relies on a spiral: cold costs 5 to 10 yards, altitude adds 5 to 8;
  into a headwind a high spiral stalls, so punters hit a line drive or a rugby punt; with a tailwind
  they hit higher and aim shorter to avoid outkicking coverage or a touchback; crosswinds exaggerate
  the spiral's drift and make directional punting harder; wind can push the drop; cold hands and wet
  leather make the catch, drop and spiral harder; and a swirling, wobbling ball makes returners muff
  it or back away and give up roll.

## 3. What we have today

See the provenance table's first ten rows. In short: one roll each for a field goal, a punt and a
kickoff; returns by speed alone; three men on the field; no weather; no fumbles; the kickoff on the
2023 rules (touchback to the 30, about 60% touchbacks, against 21% touchbacks and 74% returns under
the 2025 rules).

## 4. What the real counts say

The provenance table holds them. The ones that shape the design:

- **Coverage is a job a few men do.** A team's top five coverage men make 57% of its coverage
  tackles. Linebackers and defensive backs make 70%; running backs, receivers and tight ends most of
  the rest. That is the "core special teams" group a roster keeps.
- **A top coverage season is about 13 solo tackles**, and about 20 men a season reach 8.
- **Kickoffs matter more now.** Under the 2025 rules three kickoffs in four are returned.
- **Conditions are real but smaller than the physics write-ups suggest once coaches choose.** Cold,
  wind and rain each cost a field goal kicker about 2.5 to 3 yards and 4 to 5 makes per 100 at 45
  yards. Altitude shows nothing in the make rate, but teams try more long ones there, and punts carry
  about 1 yard farther than indoors (50.3 against 49.5). Cold costs punts about 3 yards (46.2 against
  49.1 overall), and the warm-to-freezing gap is about 4 yards.
- **Coaches already react.** Fewer 50+ yard tries in cold, wind and rain (12.8%, 15.8% and 16.3%
  against 19.0%) and more indoors (22.0%). Our computer coaches must make the same choice, or the
  conditions will look too strong.
- **Pressure and icing are small but present:** about -3.5 and -2.5 makes per 100.

## 5. Design

### 5.1 Eleven men on every kick, chosen by the special teams coordinator

- **The special teams depth chart.** The STC (an existing seat) sets, each week, units for punt
  coverage, kickoff coverage, punt return, kickoff return and field goal / extra point (protection
  and block). Each unit names its men by job: gunners and jammers, coverage lanes, wings, the
  personal protector, return blockers, the returner(s), the holder, the long snapper.
- **From the game-day actives.** The head coach names 46 to 48 actives each week (today the game
  reads every available man). A core special teams player earns his active spot here.
- **Starters are spared, as real teams spare them.** The STC weighs a starter's special teams snaps
  against his tiredness and injury risk (special teams snaps already count in injury exposure,
  `franchise/src/players/injuryTables.ts`). How much each coach spares his starters is a coach
  tendency, not a rule.
- **Who is good at it comes from ratings, never position** (owner, 2026-11-06). A coverage man is
  speed, acceleration, pursuit, tackling and block shedding; a jammer and a return blocker are
  strength and run blocking; a gunner is speed and release. The STC sees these through his
  `talentEvaluation` (as OC and DC already do, `franchise/src/players/depthChart.ts`).

### 5.2 The kick and the return as a short race

Each kick plays out in a few beats, each a roll the stream records:

1. **The kick:** distance, hang time (`puntHangTime` finally read) and placement (directional punts,
   kickoff landing spot under the 2025 landing-zone rules), each moved by conditions (§5.4).
2. **The release:** on punts, each gunner against his jammer(s); the gunner who wins arrives early.
3. **The catch:** the returner decides on a fair catch, a return, or letting it go, by hang time,
   how close the first man is and the field spot. A muff comes from the ball's flight (wobble, wind,
   cold) against the returner's catching and awareness.
4. **The lanes:** blockers against coverage men; a coverage man who sheds his block (block shedding,
   strength) gets into the returner's path.
5. **The tackle:** the first man there tries an open-field tackle: his tackling, pursuit and speed
   against the returner's elusiveness, vision and speed. A miss gives more yards and brings the next
   man. A return with every man beaten can score, at about the real rates (0.9% of punt returns, 0.3%
   of kickoff returns).
6. **The hit:** a tackle can force a fumble (§5.6).

This is a handful of rolls with the units' ratings in them, not a field simulation. Every tackle and
forced fumble names its man.

**Kickoff rules:** copy the current NFL rules (2025): touchback to the 35, the landing zone, the set
alignment. Kickers choose a deep kick, a kick into the landing zone, or (when allowed and needed) an
onside kick.

### 5.3 The placekick's battery: snap, hold, protection

- **The snap:** the long snapper's speed and accuracy. A bad snap is rare and costly (guess: about 1
  in 200 is off target).
- **The hold:** the holder's catching and awareness: catch, spot, laces, tilt. A slow or bad hold
  takes time and costs accuracy.
- **Operation time:** the snap and hold add up to an operation time around 1.3 seconds. The
  protection (wings, linemen) against the rush (edge speed, interior length and jumping) decides how
  much time there is. Short on time, the kicker hurries (less accuracy) or kicks higher (less
  distance), and some kicks are blocked, at about the real rates (1.8% of field goals, 0.85% of
  extra points, 0.5% of punts). A blocked kick can be returned.
- **The angle:** the ball is on a hash or in the middle, depending on the play before. A hash kick
  narrows the target on short and medium kicks. No free real count of hash marks exists, so this is
  geometry, fitted to keep the league's make rates (guess).
- **The punter's drop:** a bad snap or wind can push the drop and cause a shank (a punt well short of
  his normal).

### 5.4 Conditions: stadium, weather, field

- **Each stadium as data:** roof (open, dome, retractable), surface (grass or turf), altitude, and
  whether the bowl swirls the wind. Our stadiums copy the real stadium of the team slot they stand
  in for (ADR-101 §4.4).
- **Each game's weather:** drawn from the real game weather of that stadium in that month
  (temperature, wind speed, rain or snow), from nflverse's game records, so Green Bay in December is
  Green Bay in December. Wind gets a direction relative to the field that flips with the ends each
  quarter, and a gustiness (guess) that is higher in swirling stadiums.
- **The grass wears:** grass fields get softer late in the season and when wet, which raises the
  chance of a slip on the plant foot.
- **What the conditions do to a kick (sizes from the physics, the owner's answer 2b: the ball's flight
  follows the physics write-up in §2; the real counts of §4 are reported beside, never a pass mark):**
  - Temperature: a cold ball loses about 5 yards of range per 30°F, from the softer, stiffer ball and
    the denser air together; punts 5 to 10 yards in freezing games.
  - Altitude: thinner air, about 17% less dense in Denver, adds 4 to 5 yards to a field goal's range
    and 5 to 8 to a punt.
  - Humidity: left out (the write-up calls it negligible).
  - Wind: a headwind costs distance, a tailwind adds it, a crosswind pushes the ball sideways;
    gusts add spread, and a steady wind can be aimed for. Gusts hurt more than a steady breeze.
  - Rain and snow: a heavier, slicker ball; harder snaps, holds, drops and catches; worse footing.
- **The kicker and punter choose how to play it.** Into a headwind: a lower kick, or a line-drive
  or rugby punt. With a tailwind: a higher, softer punt aimed shorter. A crosswind: aim off, or
  (rarely, riskily) shape the ball. Which choice a man makes and how well he does it reads his
  `awareness` and his kicking ratings. A shaped kick that meets a dying gust sails wide.
- **The coach chooses too.** The fourth-down choice (try, punt or go) reads the conditions, as real
  coaches do (fewer long tries in cold, wind and rain, more indoors). Without this the conditions
  would show up as too many misses.
- **The returner:** a wobbling, swirling or cold ball raises muffs and makes some returners back
  away and give up roll.

### 5.5 Pressure and icing

- **Pressure:** a late, close kick (the last two minutes, the kicking team tied or down 1-3) costs
  accuracy. Each kicker's response reads the existing `clutch` trait and his composure under the
  personality sheet (ADR-102), so some kickers barely notice it.
- **Icing:** the defense may call a timeout before a kick; the computer coaches do it at about the
  real rate. It costs a little accuracy, less for steady kickers.

### 5.6 Fumbles on every play

Fumbles come in for every play, not only kicks: a ball carrier's `ballSecurity` against the hit, with
weather (§16.1 already names it) and a strip chance. Recoveries go to whoever is nearest, with a
bounce. A new defender rating for stripping the ball is proposed (§9, the stand-in thread suggested
it too). This step is the one with the widest reach, so it has its own measurement (§10).

### 5.7 Credit and stats

Every coverage tackle, assist, forced fumble, recovery, muff, fair catch, block, return and punt
inside the 20 names its man in the event stream. Season and career stats show special teams lines,
so "13 solo special teams tackles" can show up in the stats, the news, scouting and contract talks.

### 5.8 What it is worth to a roster

- **Measure it first.** Re-measure the special teams group's worth through the engine, as
  `reports/group-weights.md` did for each position group, with coverage, return and kicking
  units rated up one at a time.
- **Count it in roster and active decisions.** A man's worth is his every-down worth plus his
  special teams worth (what the STC sees of it), so a core special teams man can beat a slightly
  better backup for the last spots. How much a team values it depends on its coach and GM
  (an STC who came from special teams, a head coach who cares), not a fixed rule.
- **Pay:** contracts read the same worth, so a core special teams man earns a little over the
  minimum, as real ones do (to be checked against OverTheCap pay of men with few defensive snaps
  and many special teams snaps).
- **The stand-in league:** each stand-in's special teams ratings lean on his real special teams
  record (coverage tackles and snaps per season from nflverse), as ADR-102 leans personality on the
  real record. Real-player data stays inside the importer (Iron Rule 7).

## 6. Ratings

Almost everything exists: `speed`, `acceleration`, `pursuit`, `tackling`, `blockShed`, `strength`,
`runBlock`, `elusiveness`, `vision`, `catching`, `awareness`, `ballSecurity`, `jumping`,
`kickPower`, `kickAccuracy`, `puntPower`, `puntHangTime`, and the `clutch` trait. New, proposed:

- **Long snapping** (snap speed and accuracy). Today the long snapper has no rating that says he can
  snap.
- **Strip** (a defender's knack for knocking the ball out), with fumbles.

Some existing ratings are listed for some positions only (`vision` for backs, `elusiveness` for
RB/WR/TE); returners and coverage men of other positions need them too. That is a registry listing
change, not a new rating.

## 7. What stays

- The field goal's ladder and the league's overall make rates are fitted to real numbers; the new
  pieces move where the misses come from, not how many there are.
- No position rules: units come from ratings.
- Engine reads only `@ff/contracts`; the stadium and weather reach the engine as game-day input
  (ADR-101 §7's one door).

## 8. Order with other work

- After the pocket fix (ADR-089), like every engine build.
- Fumbles (§5.6) before the return game, because returns need them.
- Penalties (ADR-093) on kicks (holding on returns, running into the kicker, fair catch
  interference) come when fouls come into games; this design leaves room for them.

## 9. Contracts edits (proposed; each needs the owner's typed yes at build)

- **S1** `SpecialTeamsPersonnel` grows from three men to the units of §5.1.
- **S2** Events: the kick beats (release, catch or fair catch or muff, block, tackle, fumble and
  recovery) as typed events or `CHECK` kinds with named actors.
- **S3** Game-day input: stadium (roof, surface, altitude, wind character) and the game's weather.
- **S4** Ratings: `longSnap` and `strip` added; `vision` and `elusiveness` listed for every
  position.
- **S5** Game-day actives on the team's week roster.

## 10. Checks (pass marks set before tuning; real counts; none is a stiff rule)

Against nflverse 2016-2025 (kickoffs against 2025 alone):

- Field goals made by distance band within real ± 2 per 100; extra points .94 ± .01; blocked kicks
  near the real rates.
- The condition effects on the ball's range match the physics sizes of §5.4 (owner 2b), checked on
  the kick itself (range and carry), not on make rates. The real make-rate effects of §4 (cold, wind,
  rain, altitude, late and close, iced) are measured the same way (one fit, with the computer coaches
  choosing their tries) and REPORTED beside the real ones, never a pass mark. Pressure and icing have
  no physics, so they keep the real counts as their check.
- Share of 50+ yard tries by condition reported beside real (coaches who know the physics should try
  fewer long kicks in the cold and more at altitude).
- Punts: gross from deep by temperature near real; fair catch, downed, out of bounds, touchback and
  return shares; return yards; muffs and return touchdowns.
- Kickoffs: touchbacks about 21%, about 74% returned, return yards about 26, return touchdowns
  about 0.3%.
- Coverage tackles: about 3.7 a team-game; the top five men about 57% of a team's; the league's best
  about 13 solo; about 20 men at 8+.
- Special teams worth: the spread of team special teams points a game near real (SD 1.25), and its
  carry-over year to year near real (r 0.27).
- Rosters: men with few every-down snaps and many special teams snaps make up about the real share
  of 53s and actives (to be counted from nflverse snap counts at build).
- Fumbles (§5.6): real fumble and lost-fumble rates by play type.

Arms: ST-a (units and the race), ST-b (battery), ST-c (conditions), ST-d (fumbles), and ST-all.

## 11. Build steps (after the pocket fix; each its own pull request, behind its own switch, off by default; nothing merges without the owner's yes)

1. Stadiums and weather as data (franchise and attributes), no engine reads yet.
2. Fumbles on every play (engine), with their measurement.
3. The special teams depth chart and game-day actives (franchise), read by nothing new yet.
4. The kick as a race, the 2025 kickoff rules, coverage tackles and returns (engine).
5. The placekick's battery and blocks (engine).
6. Conditions on kicks, and the coaches' choices reading them (engine and play-caller).
7. Weather's scrimmage effects from §16.1 (engine), measured alone.
8. Special teams worth in roster, actives and pay (franchise); the stand-in league's special teams
   leans (attributes); special teams stats in the news (narrative).

## 12. Questions for the owner (answered 2026-12-24 18:37Z: "1. a 2. b 3. a")

1. **Weather source.** Draw each game's weather from the real history of the stadium our team copies,
   by month (recommended), or use a simpler climate per region?
2. **Real counts or physics when they differ.** The counts show altitude adding about a yard to punts
   and little to field goal makes, smaller than the write-up's 4 to 8 yards (teams already adjust).
   Fit to the real counts and use the physics only as the shape (recommended), or follow the physics?
3. **Fumbles first.** Build fumbles for every play as their own step before the return game
   (recommended), or only on kicks at first?

Rulings: weather from the real history of each stadium by month (1a); the physics sets the size of
each condition's effect on the ball, with the real counts reported beside (2b, §5.4, §10); fumbles for
every play as their own step before the return game (3a, §11 step 2).

## 13. Decision

The owner's answers to §12 are in. The design is ready for merge on the owner's yes; every build step
waits for the pocket fix, and each contracts edit in §9 needs its own typed yes at build.
