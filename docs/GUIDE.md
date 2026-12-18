# The project in plain words

A short tour of what this game is, what each part does, what is built, and what is waiting.
It is written for someone who knows football but has not read every design note. The formal
rules live in `ARCHITECTURE_CHARTER.md`, and the full working history lives in `HANDOFF.md`.
This page points into both and should stay short. Update the "Where things stand" section when
a big piece lands.

_Last updated: 30 November 2026._

## What the game is

A single-player American football management game that runs in the browser. You coach and run
the front office of one team: you call or set the plays, build the roster, manage the salary
cap, draft and sign players, and live through seasons. Every play is simulated, not scripted:
players' ratings and the two play calls meet, the dice roll, and the result comes out as a
stream of events (snap, rush, throw, catch, tackle, and so on).

Three ideas run through everything:

- **One record of what happened.** Each simulated play writes a list of events. The play log,
  the stats, the realism checks and (later) the storylines are all built by reading that list.
  Nothing keeps its own private notes about what happened.
- **Same seed, same game.** All the dice come from one seeded random number generator. Run a
  game twice with the same seed and you get exactly the same game, down to every event. That is
  what lets us change one thing and measure what it did.
- **Real football as the yardstick.** We simulate whole leagues and compare the numbers
  (completion rate, sacks, interceptions, yards per carry and so on) against real NFL seasons.

## The parts

The code is split into packages. Each has one job, and they may only talk to each other through
the shared types in `contracts` (with one approved exception: the realism checker is allowed to
run the play simulator).

| Part | Folder | What it does | Built? |
|---|---|---|---|
| Shared types | `packages/contracts` | The agreed shapes everything uses: players, ratings list, play calls, events, the dice, save files. Changing it needs a written proposal and your yes. | Yes |
| Play simulator | `packages/engine` | Simulates one play at a time, and whole games: pre-snap reads, the pass rush and the pocket, routes and coverage, the throw and catch, runs, special teams. | Yes, being tuned |
| Playbook | `packages/playbook` | The play cards: formations, pass and run concepts, protections, defensive calls with their fronts, coverages, pressures and disguises. | Yes |
| Realism checker | `packages/calibration` | Runs thousands of games and compares the results with real NFL numbers. Also holds the computer play-callers used for testing, and the "ladder" checks (described below). | Yes |
| Player ratings | `packages/attributes` | Makes the made-up league's players and their ratings (ADR-079); will later turn real data into ratings for real rosters. | Made-up rosters: yes. Real data: not started |
| Front office | `packages/franchise` | Runs the calendar, schedule, standings and playoffs (the season shell), the coaching staffs: hiring and firing (ADR-080), and how the staff get on (ADR-084), and players growing, aging and getting hurt week by week (ADR-087, switched off by default). Will add the cap, player contracts, free agency and the draft. | Yes: the season shell, coaching staffs and their relationships (none of it affects games); player growth and injuries (off by default) |
| Storylines | `packages/narrative` | Writes the news from what happens in games: each week's headlines, the playoff race, the playoffs and a season review today (ADR-082); storylines, press and reputation later. Fan and media mood (ADR-096 step 2, off by default) and the weekly team podcast's rundown and hot takes (step 3), printed from a saved season; the script and voices come later. | Started: the season's news |
| Game screen | `apps/game` | The browser app: menus, dashboards, the play log. It only displays; it decides nothing. | Not started (a game viewer has its own thread now) |

The order the parts are meant to be built in is in the Charter, section 6. Play simulator and
realism checker came first. Front office and the game screen were started early on 21 October
2026, by your choice, in work that does not touch the simulator.

## How a play works, in short

1. **The calls.** Each side picks a play card. A defensive call is said the way a call sheet
   says it: personnel, front, coverage, then tags (for example "Nickel Over Tex, Fire, Cover 3,
   Show 2"). Some calls carry a disguise: what the offence is shown before the snap is not what
   is played.
2. **Before the snap.** The quarterback reads the look, may be fooled by a disguise, and may
   change where he goes with the ball. How far he is allowed to stray from the call is the
   coach's **leash**, and whether he stays inside it depends on his **discipline** rating.
3. **After the snap.** Time moves in half-second steps. Blockers and rushers fight, the pocket
   holds or breaks, receivers run routes against coverage, the quarterback reads and throws or
   scrambles or is sacked, and the catch, run after catch and tackle are rolled.
4. **The record.** Every step writes events. The play log you would see in the game is printed
   from those events.

## How we check it is realistic

- **League runs.** We simulate full leagues and compare their numbers with real NFL seasons.
  Each number has a target range. Some are inside it, and several are not yet.
- **Ladder checks.** For each important rating we build test teams that differ only in that
  rating, low to high, and check the better player always does better. These run on every
  change and are most of the test time. They check that ratings matter in the right direction,
  not that the numbers are realistic.
- **Arms.** When we try a change, we run the same games (same seeds) with and without it. Each
  version is called an "arm". Because the seeds match, any difference comes from the change.
- **The backlog.** Every known realism problem has a numbered entry in
  `docs/decisions/CALIBRATION-BACKLOG.md`, with what is known, what was tried and what would
  prove it wrong.

## How decisions get made

- **Design notes (ADRs).** Each real decision gets a numbered note in `docs/decisions/`, from
  ADR-001 up (ADR-089 is the latest in the repo at the time of writing; ADR-077's design note
  is still in the project files). A note states the problem, the
  proposal, the questions for you, and later your rulings and what was measured.
- **Your rulings.** Questions come to you as plain football questions. Nothing that changes the
  shared types is built without your typed yes, and nothing is merged into `main` without your
  yes. Claude does the merge itself once you say yes.
- **Checks before merging.** `pnpm verify` (build, tests, type checks) must pass, and GitHub
  runs the same checks on every pull request.

## Where things stand

**Just finished (the play simulator):**

- **The front and pass rush (ADR-073).** The defence shows a rush before the snap, the
  quarterback grades the pressure he sees, and the line can slide its protection to it. All six
  steps are merged. Step five added play-caller version 6, which draws the blitz and the line
  stunt on their own and adds the Creeper. Step six added disguised fronts (the Mug and the Stem)
  in version 7 and moved the test league to it, so the league now plays with all of it at once:
  the line's slide check, the blitz and the stunt drawn on their own, the Creeper and the
  disguised fronts.

**Biggest known problem:** the pocket collapses too early. About 86% of dropbacks are under
pressure, against about 35% in the NFL (backlog entry 100). This drives too many sacks, too few
completions and odd target shares. The play cards' read orders are already fixed (backlog 171,
merged). Measured with play-caller version 4, on the snaps where the pocket held, the targets
spread nearly as they do in the NFL; the rest of the gap is the pocket. The front work is finished,
so the pocket fix comes next. Its design will take in what a free blitzer really changes (the
quarterback's feel for the rush, his mobility against the rusher's speed, hot and deep routes, and
down and distance), and its questions go to you before anything is built. The pocket fix (ADR-089)
is being built in twelve steps; step 0 added the instruments and filed every prediction; step 1
built a new block clock behind a switch that is off, which with the switch on for measurement
brought pressure down to about a third of dropbacks while interceptions rose, and you chose to
finish the pocket before the interception design and to merge it (numbers in
`packages/calibration/reports/adr-089-step1.md`). Step 2, also behind the switch, makes the
quarterback react to a rusher half a second away, to one who reaches him, or to his count running
out, instead of to the pocket's running tally, and starts the pressure warning at one second
instead of two; default play has still not changed. With the switch on, against step 1's clock on
the same games, pressure fell from 32% to 28% of dropbacks on the flat-rated test league and from
33% to 29% on the made-up league, and sacks rose by 0.2 to 0.4 per 100 dropbacks. Four of the five
graded pocket predictions held; on the made-up league pressure fell 0.02 points further than the
predicted range, which is reported as filed. The interception check, as amended before step 2, did
not trip. Step 2's numbers are in `packages/calibration/reports/adr-089-step2.md`; you chose to merge
it with its switch off (30 October 2026). Step 3, also behind the switch, times a rusher nobody
blocked from where he stood at the snap, how fast he is and how deep the quarterback drops, blocks
a rusher somebody got a hand on late and weakly, and keeps the quarterback from stepping up when a
rusher is coming at him from in front; default play has still not changed. With the switch on,
against step 2 on the same graded games, pressure fell from 28% to 22% of dropbacks on the
flat-rated test league and from 29% to 23% on the made-up league, and sacks fell by 0.5 to 0.7 per
100 dropbacks (a second set of games read the same on the flat league, and 30% to 25% with sacks
down 0.9 on the made-up one); the interception check did not trip. But too many pressures still
come quickly and from rushers nobody blocked (three of the four graded pocket predictions missed),
and you chose to accept the misses as they stand and to merge step 3 with its switch off (1 November
2026); a protection design stays open for later (numbers in
`packages/calibration/reports/adr-089-step3.md`). Step 4, also behind the switch, makes a rusher who
reaches the quarterback win or lose a rated tussle with him (the quarterback can shake him off and
go on), and gives the throw a short motion during which a rusher can still hit him; the shared
types gained a hit event, the tussle's roll and the release time, each with your typed yes (7
November 2026). Default play has still not changed. With the switch on, against step 3 on the same
graded games, pressure held at about 22 to 23% of dropbacks, hits or sacks rose from about 3 to about 7
per 100 dropbacks on the flat-rated test league and from about 3.5 to about 10 on the made-up league,
sacks fell by about 0.7 per 100 dropbacks, and the quarterback held the ball about a quarter of a
second longer, because the throw now takes time. The interception check did not trip. Seven of the
twelve graded predictions held. Five missed: on today's line the tussle leaves slightly too many
sacks on the made-up league, takes away a little too many hits on the flat one, and leaves too
large a share of hits ending in sacks on both; and later throws do not draw more hits, which the
design answers by choosing step 5b's block clock on the pressure curve instead. These go to you
to accept as they stand or to try a fix first, and to merge with the switch off (numbers in
`packages/calibration/reports/adr-089-step4.md`; the record is ADR-089 Appendix I).

Step 5a, also behind the switch, gives the quarterback a proper clean-pocket routine: he finishes
his drop before he throws, and when his count runs out with nobody open he checks down to a man
who is at least partly open, steps up once and starts his reads again, or breaks out of the pocket.
His count for each kind of read was fitted to how long real quarterbacks hold the ball in a clean
pocket. Default play has still not changed. Measured on a test bench where no rusher gets near him,
he now holds the ball about 2.2 seconds, up from 1.9 to 2.1 (the target is 2.26 to 2.56),
completions hold, and interceptions fall. One graded prediction missed: he breaks out of a clean pocket far too
often, about 13 times in 100 dropbacks on the flat-rated test league and 7 on the made-up one,
against a real-based 2 to 6. That goes to you to accept or to stop for a fix; the next step's
escape limit is where it would be fixed. Step 5b, choosing how long blocks hold, has not run: on 26
November 2026 you chose to wait for the new pressure count, so the plan now runs step 6, then step 7
(with your new rating for how well he judges the time a rusher needs, and his acting on his own
guess), then 5b on your count, then steps 8 to 11. Step 5a goes up as its own pull request with the
switch off (numbers in `packages/calibration/reports/adr-089-step5a.md`; the record is ADR-089
Appendix J).

You chose to merge step 5a with its switch off (27 November 2026). Step 6, also behind the switch,
gives the quarterback his ways out when the pocket runs out on him: he can throw the ball away in
the pocket once a receiver has reached his break, he gets one escape a play, a rusher on the side he
breaks to can catch him and he can shake that rusher off, his receivers get a fresh chance to come
open, and when time runs out on the run he either runs or throws it away. A scramble that gains
nothing now counts as a sack, as the NFL scores it. Your answers set three of the rules: with his
one escape spent in a clean pocket he holds and keeps reading, until step 7 builds your own rule for
that moment with the new rating; only scrambles that gain nothing count as sacks; and a catch by a
rusher he never saw counts as seen until step 7. The shared types gained what these need, with your
typed yes (28 November 2026). Default play has still not changed. With the switch on, eight graded
predictions missed: the planning had told you to expect five of them and that two more might miss,
and the eighth is a summary check that fails when any check it gathers fails. He throws the ball
away too often: about 7 times in 100 dropbacks on the made-up league against at most 5, because when
time runs out on the run he throws it away about 3 times in 4, and about 18 in 100 when pressured
against 7 to 11, most of it in the pocket, where he already threw it away too often before this
step. Scrambles that gain nothing make 28% of sacks against 5 to 15, he leaves a clean pocket a
little too rarely, and every hit outside the pocket is a sack, because a throw on the run cannot
draw a hit yet. Step 5a's miss comes back to you as you asked: on the same test bench, he now breaks
out of a clean pocket about 2.4 times in 100 dropbacks on the flat-rated test league and 1.4 on the
made-up one, down from about 13 and 7, so inside the 2 to 6 target on the first and under it on the
second, and the choice between accepting that miss and stopping for a fix is yours again. One check,
which plays every game again with every play call flipped left for right, got a fairer test after
its old one failed: at this step the old test fails about 7 times in 10 even when nothing is wrong.
You were asked about it on a card (29 November 2026), and until you answer, work goes on with the
fairer test, under which the check passes. Step 6 goes up as its own pull request with the switch
off (numbers in `packages/calibration/reports/adr-089-step6.md`; the record is ADR-089 Appendix K).

You chose the fairer test for the left-right check, accepted step 6's misses and step 5a's miss as
it now stands, with step 6's changes as its fix, and chose to merge step 6 with its switch off
(30 November 2026). Step 7 starts after the new rating (its working name is Pocket Feel) comes to
you for a yes.

**Next after the pocket fix:** the made-up league intercepts about 6.8% of passes against the
NFL's 2.3%, because tipped balls go to the fastest reactor and strong passers throw into covered
windows. Its fix is designed right after the pocket fix, measured on the fixed pocket.

**Designed and ruled, waiting to be built:**

- Pre-snap motion (ADR-074), after the front work.
- Each defensive coordinator disguising in his own way (ADR-075).
- The weekly game plan that baits the quarterback's checks (ADR-076). The offence's answer is
  not designed yet.
- The running back's own blitz read at the snap (ADR-077, ruled but not yet in the repo), after the front work, switched on
  only once the pocket fix works.
- Where every man stands at the snap (ADR-090, ruled 30-31 October 2026): a spot in yards for all
  22 players on every play, drawn in the game viewer. Disguises cost ground (a Mug backer and a late
  rotation really stand there at the snap), and a poor disguiser cheats toward his job. Its first
  steps change no game and can land while the pocket fix is measured; step 2, the pocket fix's
  free rushers, is built behind the pocket fix's switch (ADR-089 step 3, 31 October 2026).
  Step 0 is built (31 October 2026): the spot tables and the pre-snap steps as code
  no game calls yet, checked over every call against every formation and against your August
  alignment ranges (`pnpm --filter @ff/calibration snap-spots`,
  `packages/calibration/reports/adr-090-step0.md`). Step 1 is built (31 October 2026, your typed
  yes for contract changes S1, S2 and S5): every play now records where all 22 men stood at the
  snap, and the game viewer draws it at the top of a play's details. No game changed: every pinned
  game is the same once the picture is set aside (`snap-spots -- --step 1`,
  `packages/calibration/reports/adr-090-step1.md`). Step 3 is built (31 October 2026): the stem
  plays out at the line and the picture shows how it ended (the stem below).
- The stem called by the Mike (ADR-091): he times MOVE against the quarterback's count with his
  Awareness and Play Recognition, the line can be caught moving, and offside is enforced by the
  NFL's own rules. Each defensive coordinator stems at his own rate, about 9 times a game on
  average. Its first step is built (31 October 2026, your typed yes for contract changes M1 to
  M4 and R2 to R4): wherever the defense wears a Stem, the quarterback's count, the Mike's timing,
  each lineman's shift, the snap on movement and the center's re-call now play out at the line,
  are recorded, and show on the snap picture. Nothing after the snap reads them yet, so no game
  changed. On today's 4 stems in 100 snaps, they worked about 70 times in 100 and were caught 15
  to 19 times (`snap-spots -- --step 3`, `packages/calibration/reports/adr-090-step3.md`). The
  stem's effects, and each coordinator's rate, come once the pocket fix finishes measuring.
- The battle over the snap count (ADR-092): the defensive coordinator's film study and the Mike's
  ear decide how well the defense knows the count, and the offensive coordinator fixes it during
  the game. Built with the stem's first step, with every coordinator at 50 for now: in the two
  test leagues the read climbs from 35 to 40 in the first quarter to 48 to 55 after halftime, and
  the offensive coordinator changes his count about once a game. You chose to have the count matter on every
  snap (jumping the count, false starts) in a design of its own after the pocket fix, with
  officials who sometimes miss a call.
- Penalties called by human officials (ADR-093, approved 31 October 2026, all eight questions ruled):
  every foul enforced by the NFL's rulebook, players who foul through their Discipline, and
  officials who miss some fouls, sometimes flag a close play that wasn't one, and work in 17 crews
  with their own leans, all sized to real NFL flags (three seasons in detail, thirteen for how
  crews and the league's standard move). Nobody counts missed calls, so how much the officials
  miss is your call, fenced in by the league's own grading (you chose 2 in 3 of the holding seen
  and 1 in 20 judgment flags wrong). An assistant head coach offers challenges with an honest
  percentage, under the NFL's real challenge rules. Step 1 is built (6 November 2026): the
  officials' rolls, and the league's 17 crews, made with the league, given at most one game a
  week each (never the same team twice in four weeks), saved, and carried into each new season
  at 0.68, your answer. Step 1b gives the stand-in league copies of the 17 real crews under
  made-up referee names, kept as their records show, your answer (`standin-officials`). A
  stand-in season now plays 2026, or 2027 with the copies carried one winter (the default with
  growth and injuries off; with either on, it plays 2026). No game uses a crew until step 2.
  Step 0, the rulebook, is built (14 November 2026): plain functions that take one down and its
  flags and give back the choices the team fouled against has (a few are folded together or left
  out), each with the NFL's yards, spot, down and clock, or, for a case a later step builds, which
  step that is; and a computer coach's pick among them. Every rule in it, and the challenge rules
  too, was checked against the 2026 NFL rulebook, row by row: 4 of the 36 rows held as written,
  and the other 32 are corrected to the rulebook. On your answer, a computer coach declines a
  penalty when declining leaves the other team facing fourth down. Nothing calls it yet, and the
  fouls themselves still come after the pocket fix.

**Started outside the simulator (21 October 2026):** a game viewer for the browser, a season
shell for the front office, faster CI, and this guide.
Season shell: a made-up 32-team league, its schedule, standings with the full NFL tiebreakers
(checked against the real 2020-2024 playoff seeds), the playoffs and a whole season through the
real sim. **Save and load:** stop a season after any week, save it to a file, and carry on later;
the season comes out exactly as if it had never stopped
(`season -- --seed X --stop-after 9 --save league.json`, then `season -- --load league.json`).
Team rosters (ADR-079, 22 October 2026): every team has its own 53 made-up players, rated on one
absolute scale for every position (a guard's speed and a corner's speed on the same ruler), with
the best player at each spot starting. Seasons play with these squads by default.

**Coaching staffs (ADR-080, 22 October 2026):** every team has a head coach, two coordinators, a
special teams coordinator and a computer-run president, with careers, contracts and 20 seasons of
made-up history. Presidents hire and fire head coaches, head coaches pick their coordinators, and
`pnpm --filter @ff/franchise staff-check` compares the turnover with NFL numbers. Coaches do not
affect games yet; that waits for the front work (ADR-073) and ADR-075. Saves keep the coaches (23 October
2026): every coach, their contracts and each team's staff go into a `--save` file, and `--load`
carries on with them.

**News (22 October 2026, ADR-082):** a news desk writes up to four headlines a week from a
season's results: routs, comebacks, upsets, streaks, the last unbeaten team, division leaders, and
who has clinched or been knocked out. Every playoff game gets a headline, and a season review
closes the year. Save a season with
`pnpm --filter @ff/calibration season -- --seed <seed> --out season.json`, then
`pnpm --filter @ff/narrative news -- --season season.json` prints its news and saves it for the
game viewer: run `pnpm --filter game dev` and open the News page. The season command also prints
each week's headlines as it plays.

**Relationships (ADR-084, 23 October 2026):** each staff member has a view of you and of each
colleague, running both ways (close, good, professional, strained or broken), nudged by everyday
choices, swung by big moments and, now and then, by a storyline about the coaches. Built so far:
the record of every view, how each drifts back to what the two men's personalities make normal,
grudges, and the moves the coaching carousel makes by itself (a hire, a firing, an extension, the
season's results). Since 31 October 2026, a season played with `--development` or `--injuries`
runs the coaching carousel after the playoffs on that season's real results, and the views drift
week by week through the year; `--save` keeps the new staffs and their views. A sour coordinator
may refuse a new contract, a head coach's opinion counts when he judges his coordinators, and a new
head coach weighs how well an inherited coordinator's style fits. The news covers the coaching
carousel (each head coach fired and hired, a coordinator roundup) and prints unnamed leaks from sour
staff rooms. Next, the end-of-season meeting, where views will set how hot arguments get. Views never change a
game.

**Players grow, age and get hurt (ADR-087, built 24 October 2026, off by default):** with
`--development` and/or `--injuries` on the season command, every player's ratings move a little
each week (young players gain, players past about 30 lose, more of it in the offseason, playing time
and coaching help), injuries happen in games, in practice and away from football with lengths and
kinds measured from six real NFL seasons, hurt players sit out or play hurt, each head coach sets
his depth chart his own way, teams short of a player sign a street free agent, and free agents
nobody signs retire. The season then runs on to the end of the league year, and a save carries all
of it. With both switches off a season is exactly what it was. The single-season checks
(`pnpm --filter @ff/calibration player-checks`, `reports/player-checks.md`) compare it with the NFL;
switching it on by default waits for the 20-season check, after the draft and cap threads' year
turnover. The real-player stand-in league now carries growth records and today's injuries too (step
1, `pnpm --filter @ff/attributes standin-development`), so both switches run on it, in its own 2026 season. The 20-season check is built (`career-check`, 6 November
2026), and its first tuning round slowed learning so that most of it comes in a player's first two seasons
(7 November). Real counts for the owner's 6 November aging rulings are in: injuries by age and by spot,
rookie ages, the retired list, signed again and exits by age, the league file recounted the real way
(`standin-recount`), and each player's expected games available ahead (`expectedAvailability`, for the
cap). Next is aging by ability group, with no rule by position.

**Fans and media have a mood (ADR-096 step 2, built 7 November 2026, off by default):** with
`--mood` (beside `--development` or `--injuries`) every team's fans and local media hold a mood from
-100 (furious) to +100 (thrilled) about the team, the head coach, the GM, both coordinators and up
to six players they are watching. It moves after each game by how far the result beat or missed
what the two rosters said, how it happened (a rout, a blown lead, a late loss, a home loss) and any
streak; the offense's and defense's shares go to their coordinators, and the GM also answers for a
thin roster behind a hurt starter, an aging unit and next year's cap. Fans swing hard and fast;
the media move slower and stay near the record. Firings, hires, big signings and first-round picks
move it in the offseason, and in weeks without a game it settles back. Nothing in the game reads it
yet; the weekly podcast will (step 3 on). `mood-check` plays many seasons to see that fans are not
furious all the time (`reports/mood-check.md`).

**The podcast's rundown (ADR-096 step 3, built 16 December 2026):** `pnpm --filter @ff/narrative podcast
-- --season season.json --team <team>` prints, for a season played with `--mood` and saved with `--out`,
the outline of each episode of the team's local show: one after every game and one at each offseason
moment. Each episode lists its talking points in show order (cold open, the game, the trend, the mood,
next week, the long view, an empty storyline slot), each with the facts it may use and a tone from the
fans' mood, and the hot takes that are live (bench him, fire him, trade him, go get a man who can be
had, pay him, tank), hottest first. Nothing in it is invented: every fact is read off the season.

**Your coach's personality (ADR-083, ruled 23 October 2026, not built):** your type builds up from
how you answer people, shown as five meters on your coach page. Only your main trait counts, and it
changes only when another trait clearly overtakes it. It waits for the first conversation (the
end-of-season staff meeting).

## Words you will see

| Word | Meaning |
|---|---|
| ADR | A numbered design note (Architecture Decision Record) in `docs/decisions/`. |
| Arm | One version of the game in a with-and-without comparison run on the same seeds. |
| Backlog entry | A numbered known problem in the realism backlog. |
| Caller (v3, v4, v5...) | The computer play-caller used in test leagues. A new version is a new set of habits, kept separate so old measurements stay comparable. |
| CI | The automatic checks GitHub runs on every change. |
| Contracts | The shared types every part uses. Not player salary contracts. |
| Disguise / mask / look | What the defence shows before the snap when it is not what it plays. |
| Events / event stream | The record of everything that happened on a play, in order. |
| Inert | A change that is built but switched off, proven to move no numbers. |
| Ladder | A set of test teams that differ only in one rating, low to high. |
| Leash | How far the coach lets the quarterback stray from the called play, 0 to 100. |
| Rung | One step on a ladder or on the leash scale. |
| Seed | The number that starts the dice. Same seed, same game. |
| SE | Standard error: the size of a difference that could just be luck. |
| Tunables | The adjustable numbers inside the simulator. |

## Where to look next

- `ARCHITECTURE_CHARTER.md`: the rules of the project.
- `docs/design/`: the design specs for each part (the play simulator's is `match-engine.md`).
- `docs/decisions/`: the design notes and the realism backlog.
- `HANDOFF.md`: the detailed working history, in our shorthand.
