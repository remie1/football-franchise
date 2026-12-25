# ADR-102: Player personality, first part: the sheets, weekly mood, the locker room, character reads and the president

- **Date:** 2026-12-18
- **Proposed by:** Orchestrator, for `attributes` (making the sheets; the stand-ins' public record),
  `franchise` (weekly mood, the room's reading, character reads in the draft, the president) and
  `contracts` (petitions P1-P4). Thread "Plan ongoing storylines across the league".
- **Status:** design questions ruled by the owner 2026-12-18: the real NFL stories doc's Q1-Q6
  (https://claude.ai/artifact/VfmKDfqd7QJEcFGiK2a4yu; §2) and this note's Q8 and Q9, typed at 23:31Z, and
  Q7 by card at 23:52Z ("News and the room only for now", a; §12). Contracts edits P1, P2 and P3 approved
  by the owner's typed yes of 2026-12-18 23:22Z ("Yes, make contracts edits P1, P2 and P3.") and made:
  P2 and P3 with step 1, P1 with step 2 (§14). P4 approved by the owner's typed yes of 2026-12-19 16:10Z
  ("Yes, make contracts edit P4") and made with step 4. Steps 1 to 5 built (step 5, the president, needs no
  contracts edit: its three ratings are P2's).
- **Origin:** the owner's ask of 2026-12-18 12:39Z (real NFL stories, player personality on scouting
  reports, incidents tied to game facts such as an injury), and the owner's answers 3 and 4 in the
  rosters thread of 12:49Z (skills for getting on the same page; the room woven into interactive
  storylines; a leader who helps in one mix and splits the room in another; players who want an
  edgy assistant fired).

> Phase note: like ADR-081, ADR-084, ADR-094, ADR-096 and ADR-100, this is story work started before
> Charter §6 reaches it, on the owner's direction. Nothing here touches the engine, playbook,
> play-caller or calibration measurement code. Everything runs behind one switch, off by default;
> with it off, every game, deal, pick and firing is the same as today.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| Spec #14 designs 21 weighted needs, one volatility rating, five personality types, "winning hides grievances", stage-shifted needs, qualitative staff reports and the engagement director | `docs/design/player-personality.md` §1-§6 | COMPUTED (read) |
| Every player's sheet is empty today: `{ needs: {}, type: "quiet" }` (plus ADR-087's `patience`) | `attributes/src/fictional/generate.ts` line 258, `fictional/draftClass.ts` line 152, `importer/real/standins.ts` line 242 | COMPUTED (read) |
| The stand-in league's 2,528 players all read type `quiet` with no needs; their volatility is rolled, mean 50.2, SD 15.4 | `leagues/standin-2026-10-23.json`, counted | COMPUTED |
| Morale moves only on depth-chart changes (ADR-087 E5, ADR-094 W3), scaled by volatility, and nothing reads it | `franchise/src/players/depthChart.ts` `MORALE_HIT`, `moveMorale`; grep of `franchise/src` for `.morale` | COMPUTED (read) |
| One sample season moves morale 2,787 times, almost all small (starters returning +0.6 on average, injury cover +2.0, a sudden demotion -4.0) | `season --seed story-3`, the stand-in league, `--development --injuries --mood` | COMPUTED |
| Contract talks already weigh five needs (money, winning, playing time, loyalty, contract structure) with fixed defaults and an age reweighting | `franchise/src/cap/negotiation.ts` `needWeights` | COMPUTED (read) |
| A head coach's style match with the roster already reads each player's `coachingStyle` need and type | `franchise/src/staff/style.ts` `rosterFit`, `staff/tables.ts` `STYLE_MATCH` | COMPUTED (read) |
| Presidents judge their head coach and GM against what they expected, corrected by their talent evaluation, in the offseason and weekly in season | `franchise/src/staff/offseason.ts`, `staff/midseason.ts` | COMPUTED (read) |
| The engagement director and strength staff seats exist as roles but no team has one | `contracts/src/players.ts` `StaffRole`; `franchise/src/staff/buildStaff.ts` | COMPUTED (read) |
| The attribute registry is at schema version 5 (Pocket Feel); ADR-101 also proposes a rating at the next version | `contracts/src/registry.ts`; ADR-101 §9 G4 (PR #135) | COMPUTED (read) |
| A team holds about 45 formal interviews at the combine | search result in the real NFL stories doc | REPORTED (not re-read) |
| Our win carry-over from one season to the next is 0.14-0.15 against the real 0.34 | the rosters thread's counts (`best-teams-win-too-often`) | REPORTED (project memory, not re-counted) |
| nflverse's play-by-play names the player behind each flag and the flag's kind | nflverse play-by-play columns `penalty_player_id`, `penalty_type` | REPORTED (schema, not re-read here) |
| No free data table lists holdouts or trade requests | the nflverse tables the project reads (schedules, rosters, play-by-play, contracts, trades) carry none; not searched further | REPORTED (not searched) |
| The owner's rule that every player carries every active rating (ADR-079 Q3) is held for made-up players, the importer and the committed stand-in file | `attributes/test/generate.test.ts`, `rate.test.ts`, `standinPocketFeelFile.test.ts` | COMPUTED (read) |
| An NFL club may name up to six captains for a season (since 2007; several named seven in 2019) | en.wikipedia.org "National Football League team captains", read 2026-12-24 | REPORTED (step 6's leader line) |
| Every share, weight, threshold, rate and size below | none | CHOSEN (judgment; checked at step 6) |
| Rating, event and storyline names | none | CHOSEN, provenance NONE |

## Conjoined mechanisms

Five things are designed here: the filled sheets, weekly mood, the room's reading, character reads in
the draft and the president's traits. They are separately priceable, and each build step switches on
alone. The checks of §11 run each alone against the switch off, then all together. The room's effect
on the field is not here: it is ADR-101's (focus and discipline), behind its own switch.

## Implied scope

- **Behaviors** (holdouts, hold-ins, trade requests, rehab rifts, retirement watch, benching to
  protect the cap, players against an assistant, the president's overrides) are the next note, built
  on this one. Here mood and the room are read and reported; they do not yet make anyone act. `unruled`
- **Contract talks** (`negotiation.ts`) and the **style match** (`style.ts`) read the filled sheets
  only with the switch on. Moving them to all 21 needs is the behaviors note's. `unruled`
- **The engagement director seat** stays empty until the reports have a screen (the game host). Until
  then own-team reads sharpen with tenure alone. `unruled`
- **The user's own coach personality** is ADR-083's, unchanged here.
- **Player growth** does not read mood in this first part (Q7 a, the owner, 2026-12-18): whether it
  ever does is the behaviors note's.
- **Off-field stories and a man's public image** (Q4 b) are the behaviors note's: they come from the
  game's own rolls, kept vague, never from a real man's record.

## 1. Need

Nearly every story the owner asked for starts from a player's personality meeting a moment: an
injury, a contract year, a losing streak, a first-round pick at his position, a coach who rubs him
the wrong way. Spec #14 designed that machinery, and nothing fills it: every sheet is empty, mood
moves only on depth-chart changes, and nothing reads mood. The locker room (the owner's answer 4) and
ADR-101's game-day room both wait on it, and so do twelve of the new storylines.

## 2. What this rests on

- **Spec #14** (owner's design, its decisions 1-4): hidden sheets, read through staff; needs shift
  with career stage; volatility is individual and position sets only dependency (§1.1); the players'
  survey (later).
- **The real NFL stories doc's questions, answered by the owner 2026-12-18:** Q1 a (personality right
  after ADR-100 step 2), Q2 a (stand-ins lean on their public football record, never off-field or
  health), Q3 a (four new traits: football identity, body control, leadership, edge), Q4 b (everything
  the real league has, the harsher things kept vague, "legal trouble", "a suspension"; and a man the
  public dislikes for a vague offense costs the team that signs him in fan and media mood: the
  behaviors note's, with ADR-096), Q5 a (the president gets a personality, stays a computer
  character), Q6 b (the president never fires a coordinator the coach backs; backing him costs only
  the room).
- **The seam with ADR-101, agreed 2026-12-18:** this note owns personality, leadership, edge, mood and
  the weekly room reading; ADR-101 owns familiarity and the room's only reach to the field (focus,
  discipline, install speed). The seam is one reading a week per team and per position group, 0
  neutral (ADR-101 §6.1, G3), named here (P3).
- **No trait is good or bad by itself** (the owner on ADR-083): the mixtures make the stories.

## 3. The sheet

Each player carries:

| Part | What it is | Where |
|---|---|---|
| Needs | 21 weights (Spec #14 §2), each 0 to 2, 1 typical | `personality.needs` (exists) |
| Type | demanding, players' coach, cerebral, fiery, quiet (Spec #11 §5's types) | `personality.type` (exists) |
| Volatility | how fast his mood moves, both ways | rating `volatility` (exists) |
| Football identity | from "a full life beyond football" (low) to "football is his whole life" (high) | new rating (P1) |
| Body control | from "trusts the team's doctors and plan" (low) to "wants his own people and his own timing" (high) | new rating (P1) |
| Leadership | how far his mood carries to others | new rating (P1) |

Coaches carry **edge** (P2): how demanding and abrasive he is. ADR-101 reads it for install speed; here
it sets how fast a unit accepts or turns on him (§6.3). It shows on a candidate's report as a hiring
risk, in words.

**Needs shift with career stage** (Spec #14 decision 2) at read time, never in the stored weights, by
one shared curve: young men weigh playing time and role clarity up, men in their prime money,
influence and production, veterans winning, the championship window and stability. Contract talks'
age reweighting (`needWeights`) becomes this curve's first reader.

**Leadership is a disposition; its reach is earned.** How far a man's mood carries is his leadership
times his standing: a starter more than a backup, more with each season on the team, more for a man
paid among the team's top ten. A rookie with high leadership reaches a few men; the same man in his
fifth season reaches the room.

## 4. Making the sheets

### 4.1 Made-up players and draft classes (attributes)

Rolled on the player's own stream, apart from every rating draw, so no other number moves:

- **Needs:** every weight starts near 1; three of the 21 are his top needs, drawn by base shares
  (winning, money and playing time most common; spite and reunion rarest), at 1.5 to 2; one or two are
  near 0 (he does not care). CHOSEN.
- **Type:** the coaches' shares (franchise's `PERSONALITY_SHARES`, kept as a twin in attributes), so
  the style match has the same spread on both sides. CHOSEN.
- **Football identity** mean 60, **body control** mean 40, **leadership** mean 40, SD 18 each, clamped
  1 to 99, independent of each other and of position. CHOSEN.
- No position rule anywhere (Spec #14 §1.1; the owner, 2026-11-06).

### 4.2 Stand-ins (attributes' importer, Q2 a)

A stand-in is rolled the same way, on his own stream, then leaned by what his public football record
shows. The record is read only by the importer (Charter rule 7); what leaves it is each man's leaned
ratings and weights, never the record:

| Record (free tables) | Leans |
|---|---|
| Unsportsmanlike conduct, taunting and unnecessary roughness flags per 1,000 snaps over his last four seasons (nflverse play-by-play) | volatility up, in the top 5% only |
| Seasons with each team against his talent: a good player who changed teams often, or one who stayed through two deals with the team that drafted him (nflverse rosters, the contracts the importer already copies) | loyalty need down, or up |
| Re-signed early with his own team, or left as a free agent for the biggest deal (the copied contracts) | loyalty or money need up |

- **Not used:** holdouts and trade requests (no free table lists them; question Q9), off-field
  reports, health beyond the injury history ADR-087 P8 already copies.
- Most men have no record worth a lean and keep their fresh roll. A lean is a nudge of the roll
  (personality is hidden; the record is noisy), never a copy of a real man.
- Written in place into the league file's players, as `standin-pocket-feel` writes Pocket Feel: a
  second run changes nothing, and the file's pins move once, deliberately.

### 4.3 The president

Each president rolls **patience**, **hands-on** and **players' voice** (P2) at league start, also for the
stand-in league (real owners are not copied: Iron Rule 6 keeps the owner narrative-only, and the
president stands in for him). Money is left to the cap work.

## 5. Weekly mood

After each week's games, each man's mood (`condition.morale`, -100 to 100) moves by his needs:

```
change = rate(volatility) × [ Σ stage-weighted need × this week's score of that need
                             × (1 − winning damper, on the negative scores only) ]
         − pull × (mood − his resting mood)
```

- **Scored each week** from facts the season already has: winning (his team's last four games),
  playing time (his snap share against what his standing expects), role clarity (moves of his spot,
  the E5 situations), money (his pay against his market value, more in a contract year), coaching style
  (the style match with his head coach and his unit's coordinator), loyalty (seasons here; a coach he
  came with leaving), the championship window (his team's course and stance, ADR-094, against his
  stage), positional competition (a high pick at his position this year), spite (a game against a team
  that cut or traded him), and the room itself (last week's reading, small, so the loop cannot run
  away).
- **Not scored weekly:** production waits for player game lines (ADR-100 step 4); market, geography,
  business market, reunion, facilities, contract structure, organizational competence, influence and
  co-stars weigh at signings (the behaviors note).
- **Winning hides grievances:** a winning team damps every negative score, up to most of it on a team
  that wins three of four; losing lets each land in full.
- **An injury surfaces them** (the real stories' first finding): while he is out four weeks or more the
  winning damper is off for him, he is away from the building (his reach into the room halves), and
  body control adds a weekly sour note until a plan he trusts exists (the behaviors note's rehab plan;
  in this part, a slow sour note scaled by body control).
- **The pull** brings each man back toward his resting mood a little each week, so a grievance fades
  unless its cause stays.
- Today's depth-chart moves keep moving mood as they do now (E5), on the same scale.
- **Mood never touches play** in this part: it reaches the field only through the room, and only once
  ADR-101's switch is on (focus and discipline).

## 6. The locker room

### 6.1 The reading

Once a week, after the mood step, each team's room is read: one number for the team and one for each
position group, -100 (lost) to 100 (united), 0 neutral (P3, ADR-101's G3).

```
room = Σ reach_i × mood_i / Σ reach_i,   reach_i = 1 + leadership_i / 100 × standing_i × 3
```

Standing runs 0 to 1 (§3). A group's reading is the same sum over the group's men.

### 6.2 When a leader backfires (the owner's answer 4)

- **His needs unmet:** a leader's own mood below -30 counts double on the downside: his grievance
  spreads.
- **Two strong voices:** two leaders of high reach whose moods sit 60 or more apart split the room;
  the reading drops by the split, even when the average looks fine.
- **Loyal to a coach who left:** a leader whose coach was fired sours (the loyalty score), and his
  reach carries it.
- **A style clash with his head coach:** a leader whose type clashes with the coach's (the style match)
  pulls the room against the coach while the team loses.
- A leader on a winning team with his needs met lifts the room: the same trait builds unity in one mix
  and splits it in another.

### 6.3 The edgy coach

Each unit's room also reads its coordinator's (and the head coach's) acceptance: a high-edge coach is
accepted faster while his unit wins and its men are steady, and turned on faster while it loses with
volatile men. ADR-101 reads the same acceptance for install speed. A turned unit is where the players'
revolt against an assistant starts (the behaviors note; storyline `PLAYERS_VS_ASSISTANT`).

### 6.4 Sizes

How often rooms are lost is CHOSEN and checked (§11): a few a season league-wide, mostly on losing
teams with a soured leader, never on every losing team. ADR-101's real counts (losing streaks alone
do not raise fouls) set the bar it must not cross.

## 7. Character reads in the draft

- **What a team reads:** each prospect's volatility, football identity, body control, leadership and
  top needs, through its own error, smaller the better its scouting director reads people
  (`readAccuracy`: in the registry today for the engagement director and read by nothing yet; the
  scouting director rolls it too), and much smaller for the 45 or so prospects it interviews at the
  combine (its own board's top prospects, plus any with a public question mark).
- **The public read** (background checks and college coaches) is coarser and shared.
- **Red flags:** a read that crosses a concern line (a very low football identity, or high volatility
  with low discipline) is a flag. A flag can leak, and a leak moves the public read and every board
  that leans on it (the real Tunsil and Sanders falls); the team whose own read was better gains.
  Leaks are told by the draft buzz (P4) and later by `DRAFT_FALL`.
- **Boards (Q8 a; the owner: a big GM trait, many flavors, not black and white):** each GM holds a
  tolerance for each kind of risk: temper (high volatility with low discipline), effort (low football
  identity), his own doctors (high body control), off-field trouble (Q4 b) and a leader who can split
  a room. They are open keys on the GM, drawn on his own fork like ADR-095's `frontOfficeStyle` (no
  contracts edit): one level for the man plus a spread for each kind, so GMs run from character first
  to talent first, and mix (one forgives a temper, not a lack of effort). Within his tolerance a read
  changes nothing; past it the prospect is marked down in proportion; far past it he is off the board
  (the team's "will not draft" list). One man can be off one board, marked down on a second and fully
  valued on a third, so a gifted man with a flag falls to the most tolerant team that needs him. Sizes
  CHOSEN and checked: ADR-086 D7's position mix and starter rates still pass, and a few prospects a
  draft fall a round or more for a flag.
- **The user's pick (the owner):** when a highly rated man with a flag falls to the user, the report
  says why in words and the choice is the user's. `DRAFT_FALL` tells it either way, and the man passed
  on can come back as the one who got away. The same tolerances read trades and free agency in the
  behaviors note.
- **After the draft:** a team's read of its own men sharpens each month he is there; other teams' reads
  stay foggy, so they misjudge your men and you theirs.
- **In words** (Spec #14 decision 1): the read becomes a scouting report's character section ("all
  football", "wants his own trainers", "a quiet leader", "money will matter") when the game host has
  a draft screen; no numbers.

## 8. The president's traits

- **Patience** scales his firing chance against what he expected, in the offseason and in season, with
  the league's total firings held at the real counts staff-check already compares (ADR-080 C5, ADR-094
  §8): an impatient president fires sooner, a patient one later, the same number a season overall.
- **Players' voice** lets the room weigh in his verdict on the head coach: a lost room heats the coach,
  a united one cools him.
- **Hands-on** (overruling the GM or coach on a signing, hiring an untested favorite; never firing a
  coordinator the coach backs, Q6 b) is read
  by the behaviors note.

## 9. Contracts edits (proposed; each needs the owner's typed yes at build)

- **P1** (approved 2026-12-18; made with step 2, §14) three player ratings in the attribute registry at the next schema version, every position,
  mental, fixed for life (the aging group `FIXED` with volatility and discipline): `footballIdentity`,
  `bodyControl`, `leadership`. They take version 6 (`MIGRATION_V5_TO_V6`); ADR-101's G4 (`learning`)
  takes the next free version with a migration of its own (agreed with the rosters thread, 2026-12-18).
- **P2** four coach ratings in the coach registry: `edge` (every coach), and the president's
  `patience`, `handsOn`, `playersVoice`.
- **P3** the weekly room reading, ADR-101's G3 by name and shape: a franchise event
  `LOCKER_ROOM_READ { team: TeamId; room: number; groups: Partial<Record<PositionGroup, number>> }`, each
  -100 to 100, 0 neutral, once a team a week in the season. Absent (switch off) = neutral.
- **P4** the draft buzz (ADR-095 X5) carries why a prospect moved: `reason?: "CHARACTER"` on its
  prospect entries, set when a flag leaked.
- **No edit:** the sheet's needs and type already exist; mood is `condition.morale`; `MORALE_CHANGED`
  already carries a reason (the need's id); the room's memory and the reads live in franchise's steps'
  memory, saved as it is.

## 10. Build steps (each its own pull request; nothing merges without the owner's yes)

1. Contracts P2 and P3 (typed yes 2026-12-18; built, §14).
2. **Contracts P1 and the sheets:** the three ratings join the registry, and attributes fills made-up players and draft classes (own stream); the stand-in
   importer step `standin-personality` leans the stand-ins (§4.2) in place. Franchise reads the sheets
   only with the switch on (`--personality`, off by default); with it off, today's defaults stand.
3. **Weekly mood and the room:** franchise's weekly step (§5, §6), `LOCKER_ROOM_READ`, the injury
   effect, edge acceptance; the season command's `--personality`; the news desk reads the room for its
   headlines (`LOCKER_ROOM` storyline's first stages).
4. **Character reads in the draft:** reads, interviews, flags and leaks, P4 (typed yes), and the GMs'
   tolerances on the boards (Q8 a, §7).
5. **The president:** traits at league start; patience in firings with the totals held; players'
   voice reading the room.
6. **Checks** (§11), then the behaviors note.

## 11. Checks (pass marks set before tuning; none is a stiff rule)

- **Switch off = today:** every game, deal, pick and firing of the sample seasons unchanged, and the
  calibration pins with them. A pin that hashes a player's whole record moves once, deliberately,
  when the sheets are filled (step 2).
- **Firings:** with patience on, head coach and GM firings a season within staff-check's real bands
  (the same counts it prints today).
- **Mood:** on 20 seasons of the stand-in league, the share of men below -50 is higher on losing teams
  than winning ones; a grievance with its cause gone fades within about six weeks; no team's mood runs
  to an end and stays (CHOSEN marks).
- **Rooms:** lost rooms (below -50) a few a season league-wide, at least two thirds of them on losing
  teams with a soured leader, and never more than a quarter of losing teams (CHOSEN marks).
- **The draft:** with Q8's board term on, the round-1 position mix and starter rates still pass
  ADR-086's D7 marks; flags leak a few times a draft.
- Each alone, then together, against the switch off (Conjoined mechanisms).

## 12. Questions for the owner

On top of the real NFL stories doc's Q1-Q6 (answered, §2). The owner answered all three on 2026-12-18:
Q8 a and Q9 a typed (23:31Z; Q8 with more, §7), and Q7 a by card (23:52Z, "News and the room only for
now"), once the stories doc had laid out what option b would touch (its sections "What a player's
personality could touch" and "Mood in a player's growth"). Before the behaviors note, mood moves only the
news and the room; whether it ever touches growth is decided there.

- **Q7** Before the behaviors note, should mood touch anything besides the news and the room?
  a) No: news and the room only (the room reaches games only through ADR-101, once that is on).
  b) Also player growth, a little (Spec #14 §3 lists a development-rate effect).
- **Q8** Should teams mark a prospect down on their draft board for his character read?
  a) Yes, each GM by his own taste, kept small enough that the draft's position mix holds.
  b) No: the read only feeds stories.
- **Q9** Holdouts and trade requests (Q2 a's list) are in no free data table. For the stand-ins:
  a) Leave them out; the flags, team changes and re-signings carry the lean.
  b) Hand-list the well-known ones from news reports.

## 13. Decision

The owner answered Q1-Q9 on 2026-12-18 (§2, §12). Steps 1 to 3 are built (§14); the others follow §10,
each its own pull request on the owner's yes.

## 14. Build record

**Step 1 (2026-12-18): contracts edits P2 and P3.** The owner's typed yes, 2026-12-18 23:22Z: "Yes,
make contracts edits P1, P2 and P3."

- `contracts/src/registry.ts`: `edge`, `patience`, `handsOn` and `playersVoice` (all career) appended
  to the coach registry after the meeting's five, so every earlier skill keeps its place.
- `contracts/src/events.ts`: `LOCKER_ROOM_READ { team; room; groups: Partial<Record<PositionGroup, number>> }`,
  ADR-101's G3 by name and shape. Nothing sends it yet.
- `franchise/src/staff/ratings.ts`: `PERSONALITY_SKILLS` keeps the four out of `COACH_SKILLS`, so
  `makeRatings` draws exactly what it drew before: every coach's sheet is unchanged, and he reads 50 on
  the four until steps 3 and 5 draw them.
- Tests: `contracts/test/personality.test.ts` (P2's order and names; P3's shape pinned with
  `typePins`), `meeting.test.ts` (G5's five still at places 19 to 23, the count now at least 24),
  `franchise/test/staff.build.test.ts` (no coach carries the four; the same sheet as before).
- `docs/design/contracts.md`: both edits.

**Why P1 waits for step 2.** The owner's rule that every player carries every active rating (ADR-079
Q3) is held by three tests: made-up players, the importer, and the committed stand-in file. A rating
added to the registry must therefore be drawn for every made-up player and written into the stand-in
file in the same change. Doing that now, and writing the sheets into the file again at step 2, would
move every pin on that file (a dozen tests' sha256 chains) twice; step 2 moves them once. Registry
version 6 was free on every branch (2026-12-18); P1 takes it, and ADR-101's G4 (`learning`), which waits
for the pocket fix, takes the next free version with a migration of its own (agreed with the rosters
thread, 2026-12-18 23:38Z).

**Step 2 (2026-12-19): contracts edit P1 and the sheets.** Approved by the same typed yes as step 1.

- `contracts/src/registry.ts`: schema version 6, with `footballIdentity`, `bodyControl` and `leadership`
  (every position, mental) appended after `pocketFeel`, and `MIGRATION_V5_TO_V6` (three adds with no default,
  so a version-5 map reads 50 on each). `docs/design/contracts.md` records it.
- `franchise`: the three join the aging group `FIXED` (they never move with age) in `players/aging.ts` and
  `players/developmentTables.ts`; an older save moves up through `RATING_MIGRATIONS`. `players/sheet.ts`
  (`readSheet`): contract talks (`needWeights`, `offerWorth`, `askingPrice`, through
  `LeagueYearConfig.personality`) and the style match (`rosterFit`, through the staff offseason's
  `personality`) read a man's sheet only with the switch on. Off (the default), every man reads the
  placeholder `{ needs: {}, type: "quiet" }`: today's defaults.
- `attributes/src/fictional/personality.ts`: the three ratings on the `personality` fork of a man's stream and
  the sheet on its `sheet` fork, with §4.1's sizes (three top needs by `TOP_NEED_SHARES`, one or two he does
  not care about, the type by `PERSONALITY_TYPE_SHARES`, franchise's shares kept as a twin), for every made-up
  player (`generate.ts`), prospect (`draftClass.ts`) and stand-in (`importer/real/rate.ts`). A fork takes no
  draw, so no other number moves.
- `attributes/src/importer/real/personalityRecord.ts` and `personalityCommand.ts`: `standin-personality` (§4.2;
  Q2 a, Q9 a) writes the stand-ins' ratings and rolled sheets in place and leans them. The leans are kept in
  the file's `league.provenance.personality`, with each leaned man's volatility from before the lean, so the
  step comes off to the byte and a second run reads his roll. Every size is CHOSEN:
  - **Temper:** unsportsmanlike conduct, taunting and unnecessary roughness flags (nflverse play-by-play, every
    game type) per 1,000 snaps (offense, defense and special teams) over the four seasons before the file's
    (2022-2025). Men with 1,000 snaps or more are ranked; the top 5% with three flags or more get +10
    volatility, the top 1% +20.
  - **Loyalty down:** a good player (stored talent standing 0.5 or more, about the top third) whose deals name
    three teams or more, at most three credited seasons a team.
  - **Loyalty up:** his first deal of two years or more after the draft is with the team that drafted him,
    or he signed a deal of two years or more with his own team before his deal's last season was over. An up
    and a down together cancel.
  - **Money up:** a new team's deal, signed after his last deal ran out, his best yearly average so far, at
    least 3% of the cap and 1.5 times the deal before it.
  - A need moves 0.5 (kept 0 to 2); the rest of the roll stands.
- The run (MEASURED; personality snapshot 2026-12-19, contracts table of 2026-10-23, sha256 `bb6f4b7d…`): 674
  temper flags among the file's men; 1,047 men ranked; the top-5% mark held 53, of whom 21 had fewer than
  three flags; volatility +10 for 23 men and +20 for 9. Loyalty down 154 and up 501 (stayed with the drafting
  team 412, re-signed early 381), 28 with both and so neither; money up 144. 694 of the 2,528 men are
  leaned; 1,834 keep their roll.
- `calibration`: its copies of the aging groups (61 ratings). The stand-in loader's `personality` switch
  (`StandInSwitches`; the season command's `--personality` comes with step 3): off, each leaned man plays the
  volatility he was rolled, so a run is today's.
- **Pins** moved once, each held three ways (the hash today; with the step taken off, the value before it;
  with Pocket Feel off too, the value before P19): attributes' `PERSONALITY_PINS` (the made-up leagues and
  classes, and six states of the committed file), franchise's two aging-group digests, and calibration's
  stand-in players.
- **Switch off = today (§11), MEASURED:** two sample seasons with growth, injuries and mood on, one of a
  made-up league (seed `adr102-a`) and one of the stand-in league (seed `adr102-b`), each played on main as it
  stood (`c7a293b`) and with this step on top: every event the same (9,891 and 10,024 events). The saved
  players differ only by the three ratings and the sheets, and the stand-in league's provenance only by the
  record. The stand-in league's money over two league years (`cap-check`, seed `adr102-c`, growth and injuries
  on, the trade market and the early classes on as by default), the same two ways: every printed count and the
  saved summary the same (each kind of deal, releases, restructures, free agents who moved, compensatory
  picks, 349 trade calls and 152 trades).
- Not here: the season command's `--personality` (step 3), and anything that reads the three ratings
  (steps 3 to 5).

**Step 3 (2026-12-19): weekly mood and the room.** No contracts edit: `LOCKER_ROOM_READ` (P3) and
`MORALE_CHANGED` were already there. Everything runs behind `runSeason`'s new `personality` input, off by default.

- `franchise/src/personality/` (new): one day step, `personality:week` (`steps.ts`), after every other step but
  the fans' mood, so it reads the day's depth-chart moves and coaching changes. Each regular-season week every
  team, and each playoff week the teams that played: every man on the roster and reserve lists moves by §5's
  formula (`needs.ts` `moodMove`); the room is read for the team and each position group (`room.ts` `readRoom`,
  §6.1 and §6.2) and sent as one `LOCKER_ROOM_READ` a team; each unit's acceptance of its head coach and
  coordinators moves (`acceptanceAfter`, §6.3). Out of the season moods hold (the behaviors note decides what
  moves them then). What the step needs to carry on exactly is kept in `people.playerMemory.personality` (each
  man's unreported move, role churn and coach tie; each team's last reading; each unit's acceptance; each
  coach's edge), which a save keeps: a season stopped at week 9 and carried on is the straight one.
- **The needs scored each week:** winning (the team's last four games, preseason left out); playing time (his
  snaps on his side against the most a teammate played there, against what his standing expects); role clarity
  (the day's depth-chart changes naming him and the battles he is in, halving each week); money (his place in
  his position's pay against his place in its talent, 1.5 times in a contract year, half on a rookie deal in its
  first two seasons; it needs the contracts book); coaching style (`STYLE_MATCH` with his head coach and his
  side's coordinator); loyalty (seasons here; a head coach he played under leaving takes 0.8 off, fading over
  eight weeks); the championship window (stance and course); positional competition (a teammate at his position
  picked in this season's first two rounds); spite (a game against a team that released or traded him; the book
  again); the room (last week's reading, small). A man out four weeks or more (bands `LONG` and `MAJOR`) gets
  body control's sour note, the winning damper off and half his reach. Each need weighs his sheet's value times
  his career stage's weight (`stage.ts`, now shared with contract talks' `needWeights`, whose numbers are
  unchanged: a test holds them to the old block). Production and the needs that weigh only at signings wait (§5).
- **Coach edge (P2)** is drawn the first time the step reads a coach, on his own fork of
  `franchise:personality:edge`, around his type's mean (demanding 65, fiery 70, cerebral 45, players' coach 30,
  quiet 35; spread 12), and kept; a stored rating wins. No hiring step draws it yet (`PERSONALITY_SKILLS`), so no
  coach's sheet moves.
- **The stream:** a man's weekly moves are reported in one `MORALE_CHANGED` (its reason the week's biggest need,
  or "rest" when the pull moved him most) once they add to 15 points either way since his last report; the depth
  chart's own moves (E5) keep their situation names. So the stream holds every point of every move, batched: his
  mood at the start plus what was reported plus what is still unreported is his mood (a test, to six places).
- With the input on, the staff carousel's roster fit and the contract talks read the players' own sheets (step
  2's readers, switched on by the same input).
- `narrative` (`stories/room.ts`): `LOCKER_ROOM` opens "uneasy" at -25 or below (the focus team's at -20),
  climbs to "lost" at -50 or below, and ends "mended" above -10, each with a headline (`headlines.json`, plain and
  punchy lines); the head coach's departure ends it quietly (the coaching beat has that news), and so does the
  season's end. One a team, not counted against Q3's cap (a reading, like the other long storylines). With
  personality off no reading comes and it never opens.
- `calibration`: the season command's `--personality` (with `--development` or `--injuries`; refused with
  `--load`, which carries on with the save's own), through `PlayerSwitches.personality` in `runRealSeason`, which
  also turns on the stand-in loader's leaned volatility (step 2's switch). A save keeps the step's events and
  memory.
- **Sizes** (`personality/rates.ts`), all CHOSEN: 5 points of mood a week for each point of the needs' sum, times
  (0.5 + volatility / 100); the pull closes 0.2 of the gap to the resting mood (0) a week; the winning damper cuts
  negative scores by 1.5 times the winning score, at most 0.75; the expected snap share is 0.25 + 0.7 times
  standing; reach 1 + leadership / 100 times standing times 3, a leader at reach 2.5, soured below -30 (double
  weight), lifted above 30 after three wins in four (double weight), two voices of reach 3 or more at least 60
  apart take half the gap past 40 off the reading (at most 40); acceptance moves 3 (winning) and 4 (losing) times
  (0.5 + edge / 100) times the winning score, scaled by the unit's volatility, with a clash push of 10 and a pull
  of 0.1; a unit is turned at -50.
- **The weekly size, MEASURED** on the stand-in league's season (seed `adr102-d`, growth and injuries on) at 4, 5
  and 6 points: lost rooms over the season 0, 1 and 1 teams; uneasy rooms 4, 9 and 10 teams; men below -50 at
  the regular season's end on losing against winning teams 6.9% against 0.7%, 15.3% against 2.1% and 24.7%
  against 4.1%; men at -100 or 100 then 1, 11 and 43. Five is the least that loses a room in a season; six adds
  no lost room and pins men at the ends. A leader line of 2.2 in place of 2.5 moved nothing that matters.
- **The season at the chosen sizes, MEASURED** (the season command; stand-in league, seed `adr102-d`, growth,
  injuries and personality on; 285 games in 76 seconds): 14,901 events, 602 `LOCKER_ROOM_READ` (32 a week and the
  playoff sides), 4,651 weekly `MORALE_CHANGED` beside the depth chart's 2,671 (reasons: playing time 1,481,
  rest 1,318, winning 1,071, the window 408, coaching style 273, then role clarity, competition, loyalty and
  injury). Moods at the regular season's end: 1st percentile -87, 5th -58, median 8, 95th 65, 99th 85. Rooms -55
  to 58; one lost room, Houston's (a team 2-10 when it was lost, with a soured leader), for its last six weeks
  ("Houston locker room splinters at 2-10" in the news); nine uneasy rooms (80 team-weeks), one mended; head
  coach acceptance -25 to 26 at the end, no unit turned. The made-up league (seed `adr102-a`): 14,904 events,
  rooms -49 to 67, no lost room, ten uneasy.
- **§11 on one season** (the 20-season check is step 6): men below -50 are far more often on losing teams
  (15.3% against 2.1%), pass; a grievance whose cause is gone loses three quarters within six weeks (a test),
  pass; no team's room ran to an end; lost rooms one a season or none, below the "a few" mark, and on a losing
  team with a soured leader. The season command keeps no contracts book, so money, spite and pay standing are
  not in its weeks and leaders are few (1.3 a team); the walks that keep one (the money check and the
  many-season checks) do not take `--personality` yet. Step 6 adds it there for §11's 20 seasons and moves the
  sizes if lost rooms stay this rare.
- **Switch off = today (§11), MEASURED:** step 2's sample seasons (a made-up league, seed `adr102-a`, and the
  stand-in league, seed `adr102-b`; growth, injuries and mood on), played on main as it stood (`7801572`) and with
  this step: the saved seasons are the same byte for byte (9,891 and 10,024 events). The stand-in league's money
  over two league years (`cap-check`, seed `adr102-c`, growth and injuries on, the trade market and the early
  classes on as by default), the same two ways: every printed count and the saved summary the same but for
  the seconds it took (each kind of deal, releases, restructures, free agents who moved, compensatory picks, 439
  trade calls and 186 trades), so contract talks' shared stage curve moved nothing.
- Tests: franchise `test/personality.steps.test.ts` (26: the scores, the stage weights against the old block,
  the week's move, the room's reading and its leaders, acceptance, the edge draw; through the walk: one reading
  a team a week, winners' rooms above losers', the same for the same seed, the stream's sum, a hurt man's sour
  weeks, a stop and carry on, the first day's memory, edges kept, and the switch off changing nothing but the
  new events and moods), narrative `test/lockerRoom.test.ts` (6), calibration `test/realSeasonPlayers.test.ts`
  (4 more: rooms read, the same games, carrying on, the stand-ins' leaned volatility).
- Not here: draft character reads (step 4), the president (step 5), the 20-season checks (step 6), and what a
  room's choices do (the behaviors note).

**Step 4 (2026-12-19): character reads in the draft.** Contracts edit P4, the owner's typed yes 2026-12-19
16:10Z: "Yes, make contracts edit P4". Everything else runs behind `runSeason`'s `personality` input, off by
default, and reaches a walk only where it plays a draft.

- `contracts/src/events.ts` (P4): a `DRAFT_BUZZ` prospect entry may carry `reason: "CHARACTER"`, told when a red
  flag on him has leaked (his range already reads it). Absent, no reason is given, as before.
  `contracts/test/personality.test.ts` pins the shape; `docs/design/contracts.md` records it.
- `franchise/src/draft/character.ts` (new), `draftCharacter`, one draft class's reads:
  - **Four kinds of concern**, each a score from 0 to 100 off the ratings: temper (volatility, and discipline
    the other way), effort (football identity the other way), his own doctors (body control), a leader who can
    split a room (leadership with volatility). Each kind's line sits about the top 3% of three made classes'
    true scores (900 men each; 98th percentiles 66, 72 to 78, 74 to 75 and 68 to 70): temper 64, effort 74,
    doctors 73, split 67. Off-field trouble (Q4 b) waits for a trait of its own, and the top needs for the
    scouting report's words (the draft screen).
  - **A team's read** of a man is its best estimate from what it has: the class's typical man, the public read
    (background checks and college coaches: an error of 14 rating points, shared by every team), and its own
    (an error of 6 + 12 × (1 − its scouting director's `readAccuracy` / 100), so 6 to 18; 50 with no director),
    each weighed by how sure it is. The 45 men a team interviews at the combine (the league's limit since 2020,
    REPORTED) read at half its error: its director's top 45 by his own list of the class, men in his top 150 with
    a public question mark (the public read within 4 points of a line) first.
  - **Flags and leaks:** a team flags a man when its read crosses a line. From OFF_DRAFT week 2, the weeks before
    the draft, a flag on a man in the public's top 100 that the public read does not show may leak: each team
    that flags him makes it leak with chance 1.2%, and one of them is drawn as the leaker. The public read and
    every other team's read then take in the leaker's measurement, so a team that read him well moves little
    and one that leaned on the public moves a lot. The draft buzz names him with the reason (P4), wherever the
    marked board now ranks him.
  - **Each GM's tolerances (Q8 a):** a level for the man (50, spread 20) and a spread for each kind about it
    (15), from 0 (character first) to 100 (talent first), drawn on his own fork of
    `franchise:characterTolerance` and held on draft day as open keys on his ratings (`toleranceTemper`,
    `toleranceEffort`, `toleranceDoctors`, `toleranceSplit`, in both staff lists, like the trade traits); a held
    key wins, and a team with no GM reads 50. His line for a kind moves up to 12 points below (character first)
    or above (talent first) the concern line.
  - **His board:** within his line a read changes nothing. Past it the man is marked down half a grade point
    for each point past (a man four points past loses two grade points, about a round after the first); eight
    points past on any kind, he is off the board (`OFF_BOARD`, a grade no pick or undrafted signing reaches).
    The public's board, the consensus every team expects the others to follow and the buzz ranks by, is marked
    from the public read at the middle GM's line, never off.
- **Wiring:** the draft step holds the GMs' tolerances and plays `runDraftDay` with `personality`, so every
  team's board goes through its reads and the consensus is marked; the buzz step reads the same class the same
  way (its leaks known from week 2); `runSeason`'s `personality` turns both on.
- **A man off a board is nobody a team could take later:** `choiceScores` leaves him out of the best a team
  could still get at his position, and the draft-day trades' read of a team's best left (`waitRatio`) skips
  him. Before, an off-board man who was the only one left at his position made the men ahead of him there look
  like must-picks (a test: 740 against 65). Found in the replays' review and the trade thread's note.
- **The sizes** (CHOSEN, every one): the lines, the errors, 45 interviews from a pool of 150, the question mark
  at 4 points, leaks from the top 100 at 1.2% a flagging team, the tolerances' 50, 20, 15 and 12, half a point a
  point, off at 8.
- **Checked on drafts, MEASURED:** the stand-in league's walk (the money check's, growth and injuries on, the
  trade market and early classes on as by default), seeds `s4-a` to `s4-d`, four seasons each: every draft day
  was played again from the same people, order and draft-day trade hook, once with the reads off and once on.
  The replay with them off matched the walk's own draft pick for pick in all 16 drafts.
  - Leaks: 2.2 a draft (0 to 5).
  - Off a board: of the public's top 300 men, a median board leaves 4 off (10th percentile 1, 90th 16, at
    most 44), so GMs run from talent first to character first.
  - Falls: men off five boards or more fell a round or more (32 picks) 30% of the time, against 8% for men no
    team flagged (the draft's own churn when any pick changes): 3.4 a draft, about 2.5 above the churn, the
    design's "a few a draft". Of first-round talents (picks 1 to 32 with the reads off), 2.4 a draft were off
    five boards or more, and 1.0 a draft slid ten picks or more: the falling talent the owner's draft-day
    conundrum asks for.
  - Round 1's position groups: in these 16 drafts (512 picks a side) receivers and linebackers rose about 1.5
    points with the reads on and defensive backs and linemen fell about as much, near two standard errors each.
    So each of eight captured draft days (seeds `r1-a` to `r1-d`, two seasons each) was played ten times more
    with the draft-day trades left out, the reads off and on under the same seed: 80 drafts, 2,560 round-1 picks a
    side. The reads changed 2.0 round-1 picks a draft, and every group's share moved 0.11 picks a draft or less
    (0.4 points), none past 2.2 standard errors (tight ends, +0.09 a draft), with the pattern above gone
    (receivers -0.05, linebackers -0.09, defensive backs +0.11, linemen +0.10). So it was noise: the ratings
    are drawn the same at every position, and the reads take no group's places.
  - Each round's picks' mean overall, off to on, moved 0.3 points or less (72.6 against 72.5 in round 1, 58.4
    against 58.4 in round 7), so the starter rates D7 counts should hold. D7's own count, over 20 seasons with
    `--personality`, comes with step 6's draft check, agreed with the draft thread.
  - Undrafted signings: 461 against 457 a draft (no team signs a man off its board).
  - The fix above changed none of these drafts: seeds `s4-a` to `s4-c`, played before it, gave the same picks.
- **Switch off = today (§11), MEASURED:** played on main as it stood (`707c793`) and with this step, personality
  off: step 2's made-up sample season (seed `adr102-a`, growth and injuries on), the same byte for byte (9,213
  events); and the stand-in league's money walk over two league years (seed `s4off-a`, growth and injuries on,
  the trade market and early classes on), whose two drafts (224 and 256 picks), draft-day trades and buzz are
  what this step touches: every event and the people after each season the same (17,860 and 21,294 events).
- Tests: franchise `test/draft.character.test.ts` (21: the tolerances' spread, holding and the middle with no
  GM; the reads by director and interview, flags, a class's order changing nothing; the marks by tolerance, the
  board and the public's board; an off-board man in `choose` and the trade read; leaks from week 2 only, a few a
  draft, on the public's top, moving the public and the teams that leaned on it more; the buzz named and
  unchanged without leaks; the draft through the walk: tolerances held, no pick off its team's board, the
  flagged men falling, every pick made once, the buzz's reasons, the same seed the same draft), contracts
  `test/personality.test.ts` (P4).
- Not here: the off-field kind (its trait), the top needs and the report's words (the draft screen); `DRAFT_FALL`
  and the one who got away (ADR-100's player storylines); reads sharpening after the draft; the tolerances in
  trades and free agency (the behaviors note); `--personality` on the many-season walks and D7 with it (step 6);
  the president (step 5).

**Step 5 (2026-12-24): the president.** No contracts edit: `patience`, `handsOn` and `playersVoice` are P2's,
made with step 1.

- `franchise` (`staff/president.ts`): each president rolls his three traits on his own fork (stream
  `franchise:personality:president`, by his id and the trait), about 50 with a spread of 15, held to 1-99, the
  first day the switch runs, and keeps them for life (a president is never hired, fired, retired or aged in v1).
  `holdPresidentTraits` writes them into his ratings in the people's staff and the coaching world alike, so a
  save keeps them and a walk's later seasons, which play other seeds, read the same man. With them:
  - **Patience** scales his chance of firing his GM or his head coach: the offseason's chance (and the chance
    of letting an ending contract run out with it) and each week's chance in season are multiplied by
    1 + span × (50 − patience) / 50, span 1 (at least 0.05; a chance never past 1). With a GM sharing the head
    coach call (ADR-094 Q8 a) the scale is on the call, since the president makes it. Patience is drawn around
    50, so the scale averages 1 across the league (a test: 1.00 over 6,000 draws) and the totals hold by
    construction; the staff check shows they hold through the years too (below). The coordinators' scapegoat
    read (a head coach who barely survived) reads the scaled chance.
  - **Players' voice** weighs the room in his own read of the head coach: that chance's log-odds move by
    −2 × players' voice / 100 × room / 100, the room being the team's last `LOCKER_ROOM_READ` as the weekly
    personality step keeps it (in season, last week's, since the staff's steps run before the personality step on
    a week's last day; at the carousel, the season's last). With a GM, his half alone. A chance of 0 (a champion)
    is never touched, and no reading moves nothing.
  - **Hands-on** is rolled and kept; the behaviors note reads it.
  - The day step (`staff:president`) is added only with the switch. `runSeason` turns it on with `personality`;
    the coaching config's `president: false` keeps it off, for §11's checks of each part alone. A president who
    holds no traits reads 50 on each, which changes nothing (a test: the offseason and midseason weeks with every
    president at 50 and no room give the same events and world as without the switch).
- **Patience's size, COUNTED anchor:** how much the real teams differ in head coach changes. From nflverse's
  schedules (each game's head coach for each side; the snapshot `standin-seasons` keeps, dated 2026-12-18),
  seasons 2002-2025, the 32 teams with moved teams kept as one: a team changed its coach in an offseason when a
  season's first coach was not the last one's (152 changes in 23 offseasons, 6.6 a year) and in midseason when a
  season had a second coach (38 in 24 seasons, 1.6 a year). A team changed 4.75 times on average, with a spread
  across teams (standard deviation) of 1.94 (from 1 to 9), and 2.68 counting midseason changes (5.94 a team). A
  league where every team had the same chance each year would also show about 1.94, but a coach just hired is
  rarely fired at once, which narrows the spread, so the fair comparison is the staff check's own league, where
  every president judged alike: 1.73, and 2.54 with midseason firings (8 seeds of 48 seasons, 16 windows of 24
  seasons); with GMs 1.70 and 2.53. With patience at span 0.5, 1 and 1.5: 1.77, 1.89 and 2.12 (2.68, 2.77 and
  3.05 with midseason firings); with GMs 1.74, 1.88 and 2.18 (2.62, 2.83 and 3.18). Span 1 brings the offseason
  spread to within 0.05 of the real one, and the spread with midseason firings a little past it, whose league
  fired in midseason less (1.6 a year against our 2.3, tuned to 2018-2025's 2.4); both inside the real figures'
  own error from 32 teams (about ±0.24 and ±0.34). Win share's year-to-year correlation is 0.30 in the check's
  league and 0.33 in the real one, so its teams' fortunes carry over a little less. The staff check now prints
  the spread on every run, beside the counted one (`NFL_HC_SPREAD`), and `--president` turns patience on there
  (its league has no locker room, so players' voice reads none).
- **Totals held, MEASURED** (the same runs, span 1 against off): head coach changes 7.17 against 7.22 a year
  (with GMs 7.23 against 7.14; NFL about 7), midseason head coach firings 2.25 against 2.32 (2.24 against 2.25;
  NFL 2.4), GM changes 3.97 against 3.99 and midseason GM firings 1.00 against 1.01 (NFL about 4 and 1), head
  coach tenure 4.47 against 4.45 seasons; coordinator changes 0.1 to 0.3 a year fewer (about 13 and 12; NFL
  10-18 and 11).
- **The season, MEASURED** (the season command; stand-in league, seeds `s5-a` to `s5-d`, growth, injuries and
  personality on): head coach firings over the four seasons 30 on main (`3d8455b`, no president), 30 with this
  step (12 in season, 18 after it) and 28 with players' voice at 0. The teams moved more than the count: five
  of main's head coach and GM firings did not happen with this step and five others did, and turning players'
  voice off changed six firings. Rooms in these seasons read -63 to 71 (10 lost team-weeks of 2,408), so the
  voice moves a chance by at most about 1.3 log-odds points, for a president who listens most in the most lost
  room, and by a few tenths in most.
- **Switch off = today (§11), MEASURED:** the made-up league's season (seed `s5-off`, growth, injuries and mood
  on), played on main as it stood (`3d8455b`) and with this step: the same byte for byte (9,785 events). The
  staff check without `--president` (seed `s5-check`, 30 seasons, GMs and views): every season's tally the same,
  its report adding only the spread.
- Tests: franchise `test/staff.president.test.ts` (13: the draw on his own fork, its spread and a held trait
  kept; holding in the staff and the coaching world once, whatever later seeds; patience's scale, its mean of 1
  and the cap at a chance of 1; nothing changes at 50 with no room; an impatient league fires more than a
  patient one, after the season and in it; players' voice heats and cools in log-odds alike and never touches 0
  or 1; the rooms read from the weekly step's memory, and more firings where rooms are lost; the day step only
  with the switch; `runSeason` turning it on with personality and off without it or by name),
  `staff.check.test.ts` (the spread over a window, and the switch keeping the year's changes in their bands),
  and `personality.steps.test.ts`, whose step 3 world now keeps the president off by name (its "changes nothing
  else" check is step 3's).
- Not here: hands-on's overrides and backing a coordinator against the room (the behaviors note, Q6 b); the
  president's traits in the news; §11's firing check with the rooms of the many-season walks (step 6).

**Step 6 (2026-12-24): §11's checks over many seasons.** No contracts edit.

- `franchise` (`season/runSeason.ts`): a part's own setting wins over the personality switch either way, so
  each part can play alone or be kept off with the switch on (§11's "each alone, then together"):
  `draft.personality` (the teams' character reads and the GMs' tolerances on draft day), `trades.personality`
  (the buzz's public read and its leaks) and `coaching.president` (the presidents' traits). Set to true without
  the switch, the part plays alone (the president then reads no locker room, which only the weekly step keeps);
  set to false with it, the part stays off. Absent, the switch decides, as before. The weekly step's memory
  (`personality/memory.ts`, `steps.ts`) now keeps, with each team's last reading, how many leaders it read
  (reach `ROOM.leader` or more) and how many of them were soured (mood below `ROOM.soured.below`); a save
  made before this step reads neither, and nothing reads them but the many-season check.
- `calibration`: the money walk (`capCheck.ts`) plays the players' personality: `players.personality` every part
  (as the season command's `--personality`), and `personalityPart` one part alone (`mood`, `draft` or
  `president`; `mood` is the sheets, the stand-ins' leaned volatility, the weekly step and the sheets' readers).
  Both need the players' switches and never go together. `cap-check` and `draft-check` take `--personality`;
  the career check's seed runner records the arm (`all` or a part) in its rows and checkpoint and refuses a
  cache of another. New command `personality-check` (`personalityCheckMain.ts`; lines `personalityLines.ts`;
  grade `personalityGrade.ts`; the command and its grade are left out of the walk's fingerprint, the lines
  are not): one seed of the career check's walk per process, arm `off`, `mood`, `draft`, `president` or `all`,
  one line a season (records, each team's weekly room with its leaders and soured leaders, every 53's mood at
  the regular season's end, head coaches and GMs hired and fired, leaks), and a grade of §11's marks.
- **The marks, CHOSEN 2026-12-24 before any arm was played** (`MARKS`): a lost room is a reading at -50 or
  below (the news desk's line); "a few a season" is a mean of 2 to 5 teams a season; "at least two thirds on
  losing teams with a soured leader" is read at the room's first reading at the line (the team's record that
  week, the leaders it read); "never more than a quarter of losing teams" in every season (losing at the
  season's end); no team's room six readings in a row at -90 or below or 90 or above; the firings in the staff
  check's bands (head coaches hired after the season 5 to 9, fired in season 1 to 4; GMs hired 2 to 7, fired in
  season 0.4 to 2) and each part's totals within 1 a season of the switch off; leaks 1 to 5 a draft; D7 holds
  when no round-1 share or starter rate moves 2 points and 2.5 standard errors from the switch off. The GM
  counts are read from each seed's eleventh season, as the staff check reads them (its ten-season warm-up):
  the walk seats every GM new on its first day.
- **The weekly mood's size, MEASURED and kept:** a first look before the long runs (the mood arm alone, seeds
  `rm-a` to `rm-c`, six seasons each) read 2.0 lost rooms a season (36 in 18 seasons, more in the later
  seasons), inside "a few", so `WEEKLY_MOOD.rate` stays 5. The same look read the lost rooms' leaders: only 21
  of 36 (58%) came on losing teams with a soured leader, under the two thirds, and 11 of them had no leader at
  all, the walk reading about one leader a team (1.01 a team-week).
- **The leader line, re-CHOSEN against a REPORTED count:** an NFL club may name up to six captains for a season
  (since 2007; several named seven in 2019), and the line read about one. `ROOM.leader` moves from 2.5 to 2.0
  (a starter needs leadership 67, a starter in his fifth season among the best paid 34). On the same three
  seeds' first three seasons (the games and moves are the same whatever the line, since mood never touches
  play): lost rooms 14, 14 and 15 at 2.5, 2.2 and 2.0; on losing teams with a soured leader 9, 12 and 14 of
  them (64%, 86% and 93%); leaders 0.83, 2.72 and 5.65 a team-week. The line moves who the room listens to,
  not how often it is lost. It is read by the room's soured and lifted weights, the acceptance's style clash
  and the memory's counts; the two strong voices keep their own line (reach 3).
- **The many-season runs, MEASURED, one seed and cut short** (`reports/personality-check.md` and `.json`): the
  five arms on seed `pc-a`, the stand-in league as main had it at `2c62535` (before ADR-088 R7's measured
  skills, PR #157, which merged while they ran), growth and injuries on with the ability rules and growth
  curves, the trade market and early classes on (build `0480004129117b8a`, rules
  `ability-curve-spot-choice+trades-classesahead`). The session's two-hour limit for background work stopped
  them at 15 of the 20 seasons (13 in the draft arm), and the second seed was never played: the walk's seasons
  slow as it ages, from about three and a half minutes each to 12 to 15 by the fifteenth, five at once on four
  cores.
- **Marks passed:** men below -50 at the regular season's end 21.6% on losing teams against 2.2% on winning ones
  (mood alone; all together 20.8% against 2.8%); no room ever read ±90 (readings from -73.6 to 75.3 in either arm); lost rooms
  on losing teams with a soured leader 36 of 36 (mood alone) and 23 of 24 (all together; the other on a team
  not losing that week), none with no leader at all; leaks 1.77 a draft (draft alone) and 1.53 (all together);
  head coaches hired after the season 7.13 (president alone) and 6.93 (all together) against 6.87 with the
  switch off, fired in the season 1.67 and 1.47 against 1.73; GMs hired after the season 3.40 and 3.00, fired in
  the season 1.20 and 1.20 (from the eleventh season, so five seasons); all together's totals held (head
  coaches +0.07 a season, GMs +0.80, ±1.11).
- **Three marks missed, narrowly, and the sizes are kept.** Mood alone lost 2.40 rooms a season (±0.38) but
  went past a quarter of losing teams in two seasons, both early (6 of 19 in 2027, 4 of 15 in 2028); all together
  lost 1.60 a season (±0.32), under "a few", its worst season at exactly a quarter (4 of 16 in 2031). The two
  marks meet near this size: with all together's worst season already at a quarter, more lost rooms would
  carry some seasons past it, as mood alone's first seasons do, and fewer would take mood alone under "a few"
  too. The arms differ most in the first three seasons (12 lost rooms against 7); from 2029 on they read 2.0 and
  1.4 a season. `WEEKLY_MOOD.rate` stays 5 and the leader line 2.0. The president alone hired 1.20 more GMs a
  season than the switch off (±0.95), past the mark of 1, over the five seasons the GM warm-up leaves; step 5's
  staff check held the same total over 30 seasons (3.97 against 3.99 GM changes a year), so patience keeps its
  size.
- **The draft, read from the checkpoints (not graded):** the draft reader's numbers in each arm's last
  checkpoint (15 drafts; 13 in the draft arm): round 1's mix by group within 2.0 points of the switch off in
  every arm, the largest linebackers in the draft arm (7.2% against 5.2%, about 1.2 of the picks' own standard
  errors), with the mood and president arms, which never touch the draft, moving as much (interior linemen
  +1.6 and linebackers +1.7 with the president alone); starter seasons by round within 1.4 points and week-8
  starters within 1.3. The grade's own D7 section reads a seed's finished rows, written when it ends.
- **Switch off = today (§11), MEASURED:** played on main as it stood (`2c62535`) and with this step: the
  made-up league's season (seed `adr102-s6a`, growth and injuries on) and the stand-in league's (`adr102-s6b`)
  the same byte for byte (10.2 and 16.1 MB); the stand-in league's money over two league years (`cap-check`,
  seed `adr102-s6c`, growth and injuries on, the market and early classes on as by default): every printed
  count and the saved summary the same but for the seconds. With personality on (`adr102-s6d`, before the
  leader line moved), the saved season was the same byte for byte too: the parts' own settings and the
  memory's counts move nothing. The switch-off arm of the long runs plays none of it (the leader line is read
  only by the weekly step).
- **Switch off on today's main, MEASURED again:** with main's ADR-088 R7 and ADR-099 work merged (`9215598`),
  the made-up league's season (seed `adr102-s6e`) and the stand-in league's (`adr102-s6f`), growth and injuries
  on, the same byte for byte with and without this step (10.4 and 16.0 MB).
- Tests: franchise `test/staff.president.test.ts` (the president on alone by the coaching config's name: every
  president holds his traits, with no weekly step's memory and no room read), `test/draft.character.test.ts`
  (the draft's and the market's own settings: alone without the switch, every GM holds his tolerances with no
  room read; off by name under the switch, the rooms read and the draft reads nothing; on by name under it, the
  same season as the switch alone), `test/personality.steps.test.ts` (each team's last reading kept with its
  leaders and soured leaders, as many soured as leaders at most; the soured-leader test now reads
  `ROOM.leader`); calibration `test/personalityCheck.test.ts` (11: the parts and their refusals, the walk
  refusing a part without the players' switches, an arm's input, cached rows and checkpoints of another
  personality refused, the line reader on a made-up season, the weekly step off, the grade's marks, the GM
  warm-up and the held totals, and the report naming each arm's seasons and why a draft section is missing),
  and `test/moneyFlags.test.ts`, whose list of the cap check's own run flags now holds `--personality`.
- Not here: the draft check (`draft-check --personality`, ADR-086 D7's own count) waits for the public draft board
  and round-1 refit now being built (ADR-086), which change the board the character reads mark; the second seed and the
  last five seasons, which need a longer run than the session allowed; the behaviors note (growth from mood,
  hands-on's overrides, backing a coordinator against the room).

**Step 6's D7, played on the public board (2026-12-25).** No code and no contracts edit.

- The draft check (ADR-086 D7's own count) with `--personality`, which step 6 left until the public draft board
  and round 1's refit on it (ADR-086 §18, PR #164) changed the board the character reads mark: seeds
  `draft-check`, `fit-x` and `fit-y`, 20 seasons each, on PR #164's head (`7ad1a052`, merged unchanged as main
  `a9f11234` the same night), against the same seeds with the switch off in that PR's own report
  (`reports/draft-check.md`). The three ran at once on four cores in
  76 to 78 minutes, inside one background task.
- **D7 holds with the reads on, MEASURED:** no round-1 share or starter rate moved 2 points and 2.5 standard
  errors (§11's mark). Round 1's groups moved 0.6 points or less (edge rushers +0.6, linebackers -0.6), starter
  seasons by round 1.2 or less (round 2 -1.2, ±0.3) and week-8 starters 1.1 or less.
- Not graded, and past both bars: round 2's share ever a starter, 2.2 points lower (±0.7). With round 2's
  starter seasons and week-8 starters each about a point lower, round-2 picks start a little less often with the
  reads on; the report gives a guess at why, not checked. Watched in the behaviors note's checks (ADR-105 §16).
- `packages/calibration/reports/draft-check-personality.md` and `.json` (the three seeds' saved numbers and the
  grade, read as `personalityGrade.ts`'s `d7Moves` reads a walk's draft rows).
- Not here: the trade thread's next change (draft-day trades read the draft's position-scaled rate) moves
  draft-day trades a little; if it moves the draft check's numbers, D7 is worth playing again.
