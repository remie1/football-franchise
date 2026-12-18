# ADR-102: Player personality, first part: the sheets, weekly mood, the locker room, character reads and the president

- **Date:** 2026-12-18
- **Proposed by:** Orchestrator, for `attributes` (making the sheets; the stand-ins' public record),
  `franchise` (weekly mood, the room's reading, character reads in the draft, the president) and
  `contracts` (petitions P1-P4). Thread "Plan ongoing storylines across the league".
- **Status:** proposed. It rests on the six questions of the real NFL stories doc
  (https://claude.ai/artifact/VfmKDfqd7QJEcFGiK2a4yu), still open, and takes its recommended answers
  (all a) until the owner answers them; three new questions are in §12. Nothing is built.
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
- **Player growth** does not read mood in this first part (question Q7). `unruled`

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
- **The real NFL stories doc's questions, taken at their recommended answers until ruled:** Q1 a
  (personality right after ADR-100 step 2), Q2 a (stand-ins lean on their public football record,
  never off-field or health), Q3 a (four new traits: football identity, body control, leadership,
  edge), Q4 a (the off-field line, for later notes), Q5 a (the president gets a personality, stays a
  computer character), Q6 a (the president may fire a coordinator over the coach after two warnings
  and a losing run: the behaviors note's).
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
- **Boards:** whether a team marks a prospect down for his read is question Q8 (recommended: yes, each
  GM by his own taste, small enough that the draft's position mix and starter rates hold).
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
- **Hands-on** (overruling the GM or coach, hiring an untested favorite, Q6's coordinator firing) is read
  by the behaviors note.

## 9. Contracts edits (proposed; each needs the owner's typed yes at build)

- **P1** three player ratings in the attribute registry at the next schema version, every position,
  mental, fixed for life (the aging group `FIXED` with volatility and discipline): `footballIdentity`,
  `bodyControl`, `leadership`. With ADR-101's G4 (`learning`), whichever lands first takes version 6
  and the other adds to it, one migration each.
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

1. Contracts P1-P3 (typed yes).
2. **The sheets:** attributes fills made-up players and draft classes (own stream); the stand-in
   importer step `standin-personality` leans the stand-ins (§4.2) in place. Franchise reads the sheets
   only with the switch on (`--personality`, off by default); with it off, today's defaults stand.
3. **Weekly mood and the room:** franchise's weekly step (§5, §6), `LOCKER_ROOM_READ`, the injury
   effect, edge acceptance; the season command's `--personality`; the news desk reads the room for its
   headlines (`LOCKER_ROOM` storyline's first stages).
4. **Character reads in the draft:** reads, interviews, flags and leaks, P4 (typed yes), boards per Q8.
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

On top of the real NFL stories doc's Q1-Q6, which this note takes at their recommended answers:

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

Proposed. Waiting on the owner's answers to the real NFL stories doc's Q1-Q6 and to Q7-Q9.
