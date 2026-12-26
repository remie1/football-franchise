# ADR-108: Game day at the Stadium: your game, play by play, from the top row

- **Date:** 2026-12-26
- **Proposed by:** Orchestrator, for `packages/contracts`, `packages/host`, `apps/game` (`ui-layout`) and
  `assets/scenes`. Thread "Plan the visual game design".
- **Status:** PROPOSED. Nothing of it is built. The look is shown to the owner first (the page below); contracts
  edit H9 needs the owner's typed yes.
- **The look, as put to the owner:** see the plan, https://claude.ai/artifact/8ArqribrqBTNva1hhicib7
- This is step 3 of ADR-106 and step S3 of ADR-098.

> Phase note: no engine or play code changes, and no number of the simulation changes. The host hands over more
> of what it already plays.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The owner picked the top row (with the tunnel) for the Stadium | card, 2026-12-25 13:31Z, this thread | COMPUTED (read) |
| ADR-098 lists a game, "today's `ff-game` file shape", among the views, and says no view carries a player rating | ADR-098 §4 and H2 | COMPUTED (read) |
| An `ff-game` file carries every die, target and rating id the game used: 32,540 `CHECK`s in 12 games | 12 exported games, seeds `harbor-*` | COMPUTED |
| A game is about 136 scrimmage plays, 19 punts, 15 kickoffs and 14 placekicks; its raw events are about 3.5 MB | the same 12 games | COMPUTED |
| Every scrimmage play already says where all 22 men stand at the snap | `PLAY_START.snap` (ADR-090), present on 1,636 of 1,636 plays of the 12 games | COMPUTED |
| The season runner already hands each played game's events to its caller | `RealSeasonInput.onGame`, `calibration/src/season/realSeason.ts` | COMPUTED (read) |
| The words for how open a receiver is, and their bounds | `docs/design/match-engine.md` §8.4 | COMPUTED (read) |
| How the men move between those facts, the camera, the crowd | made by eye in the study | CHOSEN, by eye |

## 1. Need

Game day is where the franchise is won or lost, and today the playable game shows a score. The Stadium shows
your game being played: the field from the top row, 22 men doing what the engine says they did, and what TV
puts over it. For that the screens need the played game, and no view hands it over yet.

## 2. Contracts edit H9 (needs the owner's typed yes)

All of it facts anybody in the stands could have seen, plus your own side's call. No dice, no targets, no
ratings, no openness number (ADR-098 §4). Additions only, in `contracts/src/host.ts`.

**H9a. A window for a played game.** `VIEW` gets the window `GAME`, with a game's id, or none for your last one.
It answers with a `GameView`: the game (`LeagueGame`), the men who were on the field, every play in order, the
drives, and the box score (`PlayerGameLine`, ADR-100 S3).

A play (`GamePlay`) has:

- its number, from 1, the same as `CallPrompt.play`, and its kind: run, pass, punt, kickoff, field goal, extra
  point;
- how it starts: quarter, clock, down, distance, the spot, who has the ball, the score;
- both calls in plain football words: concept and formation, coverage and front. A screen shows the other side's
  call only when the play is over;
- where all 22 stand at the snap (`SnapPicture`, ADR-090) and every receiver's route;
- on your own offense, whom the quarterback looks to first. The other side's order is never sent;
- what happened, in order, each with its second after the snap (`PlayBeat`): a block held or lost, a rusher free,
  the quarterback on the run, how open a receiver is in the engine's five words (no window, covered, tight window,
  open, wide open), the throw, the catch, the drop, the ball knocked away or picked off, a missed tackle, the
  tackle, the sack, the kick and its return, points;
- how it ends: yards, clock, score, and whether the ball was lost.

**H9b. The plays travel with a call prompt.** `CallPrompt` gets an optional `played`: the plays since the last
prompt, in the same shape. While the game waits for your call (ADR-098 §6.2) the host cannot answer a `VIEW`, so
the prompt has to bring them.

**H9c. A group for a call.** `CallOption` gets an optional `group`, a heading in plain words ("Run", "Play
action"), because a legal offensive call is one of dozens.

H9b and H9c are for step S4 (the human play-caller). They were agreed with the thread that builds it.

## 3. The design

**D1. One seat.** The camera is the real photo's own camera, in the top row. It turns and zooms like a TV camera
on a tripod and never leaves its seat, so the stadium stays a photograph.

**D2. The field is a true football field**, painted by code on the photo's grass in the home team's colors, with
its mark at the middle. Your call is drawn on it before the snap.

**D3. Twenty-two men in 3D, doing what the event stream says.** Everything that decides the play comes from its
`PlayBeat`s: who is open, who is beaten, who misses, where it ends. Where a man runs between two of them is
staging, and decides nothing.

**D4. Broadcast look** (ADR-106's second look, `docs/design/art-style.md` §3): score strip, names over the men who
matter now, a plate for the call and one for the result. The stadium's own light-bulb board shows the same score.

**D5. At your pace.** Play, pause, slow motion, run it again, one play on, on to the next drive, on to the end.
Dragging looks around, one key goes back to the TV camera.

**D6. No spoilers.** From Advance until your game is over, no other place in the game says how it ended, and the
league's other scores of that week are kept back with it. "Skip to the final score" is always there.

**D7. Without WebGL 2, or with "still" pictures,** game day is the play log, the drives and the box score in the
broadcast look. They are one click away for everybody.

**D8. A place for your call.** The lower left, where the call's plate is: the coordinator's call in large, one key
takes it, the other options one step behind, no time limit (ADR-098 §6.2, step S4).

## 4. Rejected

- *Handing the screens the event stream as it is* (today's `ff-game` shape). It names ratings and carries every
  die, and each new field of the engine would reach the screens without anybody deciding it. A list of what is
  told is safer than a list of what is left out.
- *A free camera flying over the field.* It needs the whole stadium in 3D, which would look worse than the photo.
- *A number for how open a man is.* The engine's five words say what the stands could see.

## Conjoined mechanisms

None that change a number: this ADR changes no simulation.

## Implied scope

- Jersey numbers belong to the league. Until it keeps them, the host hands them out by the NFL's number rules, the
  same every time for the same squad. A petition of its own. Unruled.
- Weather and kickoff times are not in the league yet, so night and rain stay the player's own switches (ADR-107
  D7). Unruled.
- Watching another team's game, and any game of an earlier week. Unruled.
- Crowd and stadium sound. Unruled.

## Inertness proof

The host watches the games it already plays (`onGame`); the same seed gives the same season with and without it
(a host test). The golden games are untouched.
