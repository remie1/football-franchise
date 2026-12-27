# ADR-108: Game day at the Stadium: your game, play by play, from the top row

- **Date:** 2026-12-26
- **Proposed by:** Orchestrator, for `packages/contracts`, `packages/host`, `apps/game` (`ui-layout`) and
  `assets/scenes`. Thread "Plan the visual game design".
- **Status:** ACCEPTED. The owner was shown one play in the look below and then typed "Yes, make contracts edit H9"
  (2026-12-26 02:41Z, this thread). H9 is in, the host fills it, and the Stadium is in the game.
- **The look, as shown to the owner:** https://claude.ai/artifact/7RmnbQ1oHV92R7uxm2aYvt (the plan:
  https://claude.ai/artifact/8ArqribrqBTNva1hhicib7)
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
| A `GamePlay`'s score, clock, spot, down, catches, runs, sacks and interceptions agree with the box score | 84 exported games (72 `legacy`, 6 `pocket-1.s6l`, 6 `pocket-1.s7l`), 16,274 plays; held by `packages/host/test/film.test.ts` | COMPUTED |
| A filmed game is about 0.7 MB as JSON and 2 MB in memory, and takes about 10 ms to make | the same games | COMPUTED |
| Every play of those games can be staged, and ends where its film says | 16,274 plays; in about 1 of 100 two men stand in one place for a moment or a man runs faster than a man can | COMPUTED |
| A game watched whole takes 46 to 58 minutes; its big plays alone (D5), 23 to 41 of them, 6 to 12 | 9 games of the host's own league, seeds `iron-0`, `iron-5`, `iron-9` | COMPUTED |
| The Stadium's pictures are 8 files, 7,241,568 bytes; 5,054,700 of them come before the first play, 1,952,079 on a phone | `assets/scenes/stadium.json` | COMPUTED |
| How the men move between those facts, the camera, the crowd | made by eye in the study | CHOSEN, by eye |
| Twenty yards make a gain a big play | - | CHOSEN, by judgment |

## 1. Need

Game day is where the franchise is won or lost, and today the playable game shows a score. The Stadium shows
your game being played: the field from the top row, 22 men doing what the engine says they did, and what TV
puts over it. For that the screens need the played game, and no view hands it over yet.

## 2. Contracts edit H9 (the owner's typed yes, 2026-12-26 02:41Z)

All of it facts anybody in the stands could have seen, plus your own side's call. No dice, no targets, no
ratings, no openness number (ADR-098 §4). Additions only, in `contracts/src/host.ts`.

**H9a. A window for a played game.** `VIEW` gets the window `GAME`, with a game's id, or none for your last one.
It answers with a `GameView`: the game (`LeagueGame`), both squads that day (name, position, shirt number, height,
weight, skin tone), every play in order, the drives, the points of each quarter, and the box score
(`PlayerGameLine`, ADR-100 S3).

A play (`GamePlay`) has:

- its kind: run, pass, punt, kickoff, field goal, extra point; and from scrimmage its number, from 1, the same as
  `CallPrompt.play` (a kick has none);
- how it starts: quarter, clock, down, distance, the spot, who has the ball, the score;
- both calls in plain football words: concept and formation; coverage, front, personnel and the call's tags. A
  screen shows the other side's call only when the play is over;
- where all 22 stand at the snap (`SnapPicture`, ADR-090) and what each was sent to do, as film shows it afterwards
  (`PlayJob`): a route, a block, a rush, a man or a zone to cover. The league names only the kicker and the
  returner on a kick;
- on your own offense, the order the quarterback reads his receivers in (part of your own call) and whom he looks
  at when. The other side's order and looks are never sent;
- what happened, in order (`PlayBeat`), with its second after the snap up to the throw, the sack or the run:
  - before the ball is gone: a receiver held up at the line, how open he is in the engine's five words (no window,
    covered, tight window, open, wide open), the pocket's state, a rusher loose (how, past whom, and how close he is,
    in seconds), the quarterback's moves in the pocket and out of it, a hit on him, the sack;
  - the throw: to whom, what kind of ball, and whether it was on the money, catchable or off; or thrown away, and why;
  - what became of it: caught, dropped, out of reach, broken up, tipped, picked off;
  - the runner: who has the ball and through which gap, every block and how it went, a defender outrun, a missed
    tackle, nobody left in front of him, the tackle;
  - the kick and its return;
- how it ends: yards on the field, where the ball is then, clock, score, and whether the ball was lost.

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

**D5. At your pace.** Play, pause, slow motion, run it again, one play on, on to the next drive, on to the end; or
big plays only: points, the ball lost, a try at a field goal, a gain of 20 yards or more. Dragging looks around, one
key goes back to the TV camera. Any play that has been seen can be shown again, and then the game goes on where it
stood.

**D6. No spoilers.** From Advance until your game is over, no other place in the game says how it ended, and the
league's other scores of that week are kept back with it. "Skip to the final score" is always there. Inside a play
the line under the picture marks what has happened only once it has been seen. The franchise is saved when the final
score is out; a page closed before that plays the same week again, which is the same game.

**D7. Without WebGL 2, without its pictures, or with "still" pictures,** game day is the play log, the drives and the
box score in the broadcast look; with "still" pictures the field is one click away. For everybody else those pages
are.

While your game is on you are at the Stadium: the other places cannot be opened, and leaving asks whether to stay
or to skip to the final score.

**D8. A place for your call.** The lower left, where the call's plate is: the coordinator's call in large, one key
takes it, the other options one step behind, no time limit (ADR-098 §6.2, step S4).

**D9. The host builds the plays, off the event stream alone** (`packages/host/src/film.ts`; Iron Rule 3). Where the
stream has no event for a fact (a sack, a tackle, an interception) it is read as the box score reads it. The same
function serves a call prompt's `played` (H9b), so it is exported and takes a game's events so far. Before a kickoff
the `GAME` window could answer with both squads and no plays, which step S4 needs to dress the field.

**D10. Your games of this sitting.** The host keeps your own played games in memory. A save holds none, so after a
load the window says in plain words that the film was not kept.

**D11. What the league does not keep yet, the host hands out:** shirt numbers by the NFL's rule (5-1-2), the numbers
a position usually wears first, the same every time for the same squad; and a skin tone drawn by the man's id, alike
at every position. A man with an `Appearance` keeps his own.

**D12. The staging is the screens' own** (`apps/game/src/gameday/`), made from the film alone and without chance: the
same play is staged alike every time. It runs in a worker of its own, two plays ahead.

**D13. The pictures** are the photo with its painted field taken out, where the sun falls on it, how far away every
seat is, the near goal posts cut out, a film of the people in front, and one player's body made by our own script:
`assets/scenes/stadium.json` lists them, and the pack is `stadium-1.tar` in the project folder. The photo's camera
was measured from its own lines (`gameday/look/stadium.ts`), so another photo needs that measured again.

## 4. Rejected

- *Handing the screens the event stream as it is* (today's `ff-game` shape). It names ratings and carries every
  die, and each new field of the engine would reach the screens without anybody deciding it. A list of what is
  told is safer than a list of what is left out.
- *A free camera flying over the field.* It needs the whole stadium in 3D, which would look worse than the photo.
- *A number for how open a man is.* The engine's five words say what the stands could see.

## Conjoined mechanisms

None that change a number: this ADR changes no simulation.

## Findings, for the engine's owner

The film and the box score differ in three places, each a rule of the box score's own. Nothing was changed there.

- **One tackle in five is credited to nobody.** The box score reads the tackler off the last contest the runner lost
  by the dice; a partial tackle or a hit he won by a few points still brings him down, and then no one gets it. The
  film names the man who brought him down: 5,292 tackles over 72 games, 1,103 of them not in the box score. A sack
  on a scramble has the same gap under the newer pocket rules. Unruled.
- **A touchdown catch counts its yards past the goal line.** A route 15 yards deep from the 6 gives a 15-yard
  touchdown in the box score, 6 on the film and in the drive. Unruled.
- **A tackle is rolled, and may be credited, after a catch in the end zone.** The film stops at the catch. Unruled.

## Implied scope

- The men the league does not name on a kick (twenty of them) are staged with men of the squads and never named.
  Coverage and return units come with ADR-104. Unruled.
- Where the quarterback and the rushers stand, second by second, is in the stream of the newer pocket rules
  (`POCKET_PLACES`) and not in H9. When those rules become the plain game's, the film should get it: a petition of
  its own. Unruled.
- Jersey numbers belong to the league. Until it keeps them, the host hands them out by the NFL's number rules, the
  same every time for the same squad. A petition of its own. Unruled.
- Weather and kickoff times are not in the league yet, so night and rain stay the player's own switches (ADR-107
  D7). Unruled.
- Watching another team's game, and keeping film in a save. Unruled.
- Crowd and stadium sound. Unruled.
- Every team plays in the same stadium, painted in its own colors. A stadium of its own for each city needs a photo
  and a measured camera each. Unruled.

## Inertness proof

The host watches the games it already plays (`onGame`); the same seed gives the same season with and without it
(a host test). The golden games are untouched.

## Amendment 1: real players

- **Date:** 2026-12-26. **Status:** RULED, and merged on 2026-12-27 (pull request 197, the owner's card). The owner's
  goal is "we need to get the game graphics to the standards of today's leading games" (2026-12-24 20:24Z), and they said yes
  to real players step by step (card, 2026-12-26 19:21Z): one man first, a film of him in a real play, the other men and
  movements only after they like him. They saw the film: "The 13-second film looks great!" (2026-12-26 21:02Z), and said yes to
  the rest: the big linemen, the officials and about 13 more movements (card, 2026-12-26 21:05Z). This amendment puts the
  first man into the game. It takes the place of D13's "one player's body made by our own script" for the players; the
  officials keep it until theirs is in.
- **The plan with its prices:** https://claude.ai/artifact/2rw7mvyTzM9C11inZi4Utx
- No contracts edit, no change in the host, the engine or the season. The picture and the staging's bodies change, nothing else.

| Claim | Source | Kind |
|---|---|---|
| The model as made has 489,188 triangles; made light it has 14,000, and 5,200 for a phone | `assets/scenes/stadium.json`, the files themselves | COMPUTED |
| Before the first play 7,832,055 bytes come in, 5,054,700 until now; on a phone 3,233,058, until now 1,952,079 | the same list | COMPUTED |
| The hand can zoom in until about 16 yards fit across the picture; the film showed him at 3.5 to 4.6 | `look/show.ts`, the film | COMPUTED (read) |
| Where a man runs, how fast, which way he faces, and when things happen are the same to the last number with the new bodies | the 237 plays of the test game and 195 of another, staged by main's code and by this | COMPUTED |
| A picture 20 yards wide with the ball in its middle shows none of the field once the ball is 14 yards up over the middle of it; kickoffs and punts climb 22 to 27 yards | the seat's place and height; the 40 kickoffs and punts of the test game | COMPUTED |
| How far a stride goes and how long a foot is down at each speed | as in D3's staging, unchanged | CHOSEN, by eye |
| How close the close-up camera is, and how it opens for a throw | seen on the test game's plays | CHOSEN, by eye |

**A1. One real body, bound to the bones we have.** The players wear a real 3D model: a helmet with its facemask, his face behind
it, pads, folds, laces, a belt. It was made with Magnific from our own picture sheet, made light, and bound to the same 14
bones, up to four a point. The staging (D12), the ball in his hands and the officials rest on those bones and stay as they are. What he
lost by being made light is kept in three pictures of his skin: which way it faces, its own shades, and how open it lies
to the sky. His team's colors, number, name and mark are painted on by code, so one body serves all 32 teams.

**A2. More bodies come by name.** This one is `lean`. A `big` one for the heaviest men and an `official` follow.
Who wears which goes by the man's own weight, never by his position (the owner, 2026-11-06: nothing is based on somebody's
position). Until then a heavy man is this body made wider.

**A3. The movements are a file, not code.** `movement.json` holds one even stride of a real sprint and one of a sprint start: for each
of the 29 joint angles its mean and six waves. The staging still says where he goes and how fast, and the stride is laid
on the ground he covers, so no foot slides. Below a slow jog he walks by the poses we made by hand. New movements go into
the same file.

**A4. Made for a closer look.** The map of shadows covers only what the picture shows, so it gets finer as the camera comes
closer. Blades of grass, seen from the seat's own low angle, are laid over the photo's grass where it can no longer show any,
and stand in front of his shoes. Names are on the backs. The far goal posts stand still: the crowd behind them sways in the
photo, and its map (`crowd.png`) now leaves the posts out.

**A5. The camera comes closer.** By hand it goes in until 4.5 yards fit across the picture, over the field; over the stands it
stays where it was, because the photo has no more to show there. A new button, "Close up" (key C), lets the TV camera follow
the ball from close: about 8 yards across, wider while the ball is in the air. A ball that climbs high would leave only the
stands behind it, so the camera lets it go and swings ahead of it: to whoever waits for it, or to the posts, and there it
comes down to him. It works with slow motion and "run it again", and stays on until it is pressed again. The seat stays in
the top row (D1).

**A6. Phones get a lighter man:** 5,200 triangles and pictures a quarter of the size, by the same switch that gives them the smaller photo.

**A7. The body, its pictures and the movements are bought work** and stay out of this public repository, like the photos. They are in
the pack `stadium-2.tar`. The tests stage plays with a stride of their own.

**Rejected.** *The rig the model could have come with.* Its bones are not ours, and the staging, the ball and the officials would
have had to change with them. *Whole movements played as they were taken.* Their feet would slide as soon as the play asks for
another speed or another way to go. *Hand-made players from a shop,* about $30 to $75: not needed, the owner likes this one.

**Implied scope.** Blocks, tackles, falls, throws, catches and stances are still the poses we made by hand, so two men pass
through each other a little when they meet. Everybody has one face. An automatic close replay after a big play. All unruled.

## Amendment 2: real men who block, tackle, kick and officiate

- **Date:** 2026-12-27. **Status:** RULED, and merged on 2026-12-27 (pull request 200, the owner's card of 13:53Z). The owner had said yes to the
  plan (card, 2026-12-26 21:05Z: "the big linemen, the officials and about 13 more movements, blocks and tackles first", never more than
  10,000 credits in all). Eight movements were enough, and 5,910 credits are spent in all. It takes up what amendment 1 left open:
  A2's other bodies, and "blocks, tackles, falls, throws, catches and stances are still the poses we made by hand".
- No contracts edit, no change in the host, the engine or the season. What decides a play is told by the film (H9) as before; only
  how the men do it changes.

| Claim | Source | Kind |
|---|---|---|
| A player has 14,000 triangles and an official 9,000; on a phone 5,200 and 4,000 | the files in `assets/scenes/stadium.json` | COMPUTED |
| Before the first play 11,175,993 bytes come in, 7,832,055 until now; on a phone 4,430,678, until now 3,233,058 | the same list | COMPUTED |
| Of 4,085 times a hand holds another man, 20 are off their place by more than the test allows | `test/contact.test.ts` | COMPUTED |
| While two men push each other their helmets are in each other in 12 of 2,627 moments | the same test | COMPUTED |
| A kicker's foot comes to 11 to 15 cm from the middle of the ball as he strikes it: it touches it | every kick of a saved game, on the bought movement | COMPUTED |
| Next to his hips no hand goes faster than 13 meters a second, no foot faster than 12, no elbow or knee faster than 10.1 | `test/body.test.ts`, twelve plays | COMPUTED |
| Making a play takes about .45 seconds, .8 before this amendment's last step made the sums faster | 16 plays on the build machine | COMPUTED |
| From 263 pounds at 6 feet 2 on a man wears the big body | `builds.ts` | CHOSEN, by eye |
| How low a blocker bends, how far apart two men stand while they push, how long a man lies before he gets up | seen on the test game's plays | CHOSEN, by eye |

**B1. Three bodies.** `lean` and `big` for the players, by a man's own weight and height and never by his position, and `official`. Each
is a real 3D model made light and bound to the same 14 bones. The officials' striped shirt, their caps (the referee's is white) and the stripe
down their trousers are painted on by code, as the teams' colors are. Our own hand-made body is gone.

**B2. Eight movements, as parts and not as films.** `movement.json` now holds three strides (a sprint, a start, the steps of a man who pushes),
seven acts (standing about, a tackle with the way up again, a man run into who falls on his back and gets up, a throw, a catch, a kick off the
ground, a punt) and two stances. An act also says how far the man moves over the grass in it, so nobody slides while he falls or gets up. Which
act a man does, when, and where he is stays with the staging (D12): it is told where in the act he is, never how his joints turn. The
change from one act to another takes the longer the farther the joints have to go.

**B3. Hands on the other man.** The staging says who has hold of whom: a blocker's hands go to the chest, a tackler's arms round the hips. When both
bodies are worked out, the arms alone are turned so that the hands are there. A hand that cannot reach lets go; an arm is never made longer.

**B4. A tackle is made by two.** The tackler comes in from where the film has him, takes hold and goes down with the man. They come to lie
beside each other and not in each other, they get up one after the other, and those who come late stop before the pile.

**B5. Helmets go past each other.** Two men who push drive with their heads down. Where two helmets would meet in one place both men bend aside
a little at the waist, each to his own left or each to his own right, whichever is less for the whole push.

**B6. The kick is the clip's own way.** Where the kicker is next to the ball at every moment of a kick is the real man's, and his run is laid so that he comes
to it on the right foot. The ball leaves at the moment the foot meets it. A try at the posts then flies as a real one does: over the hands at the
line, about 27 feet up between the posts (15 from 49 yards and farther), and on into the seats, where somebody keeps it. Until now it only just got
over the bar. The posts at both ends are drawn in front of a ball and of men behind them.

**B7. A pass knocked away** meets the hand of a man beside the receiver, not a point in front of both of them.

**B8. Phones** get lighter bodies here too. The words over the play's line are left out where they would run into the snap or the end of the
play; names glide with their men in slow motion.

**B9. A long lens leaves the stands out of focus.** Close to a man or to the goal posts one point of the photo is 3 to 13 pixels wide on a full
HD screen, and the crowd looked smeared. What lies behind the field now goes out of focus as the lens gets longer, as on TV: from 7 times the
seat's own lens on, and fully at 12. The grass, the men, the ball and the goal posts stay sharp, and so do the stands for a player who takes the
camera to them himself. The soft copy of the photo is made once, on the player's own machine, so the picture pack does not grow.

**B10. Bought work stays out of this repository** (A7): the pack is `stadium-3.tar`. The tests play with small movements of their own, so they
need none of it.

**Rejected.** *Letting physics throw the men about.* It would decide for itself where a runner is brought down, and that is the film's to say; and
it is not the same on every machine. *Clips of two men together.* They fit one size of man and one angle, and every tackle comes from another.
*Moving the men until no two bodies touch.* It makes them tremble, and in football they do touch.

**Implied scope.** Everybody has one face, and every passer and kicker is right-handed. While men get up, an arm or a leg still
goes through another man now and then (in 4 of 100 moments of getting up). An automatic close replay after a big play. All unruled.

## Amendment 3: sharp grass up close

- **Date:** 2026-12-27. **Status:** PROPOSED until its pull request is merged. The owner's goal is "we need to get the game graphics to the
  standards of today's leading games" (2026-12-24 20:24Z). Amendment 2 brought the camera close to real men who stood on a blurry enlargement of
  a photo. This is the first half of what a card of 2026-12-27 recommends as the next step for game day: sharp grass, then close replays.
- No contracts edit, no change in the host, the engine, the season or the staging. Only the picture changes. No credits were spent.
- It takes the place of A4's "blades of grass, laid over the photo's grass".

| Claim | Source | Kind |
|---|---|---|
| Close to a man one point of the photo is 3 to 13 pixels wide on a full HD screen | amendment 2, B9 | COMPUTED |
| The patch of turf is 2.2 meters square, with 744,947 blades; the middle eight tenths of those that are seen stand 13 to 30 mm high | our own program that grows it, the picture it made | COMPUTED |
| Before the first play 12,929,832 bytes come in, 11,175,993 until now; on a phone 4,688,593, until now 4,430,678 | the list `assets/scenes/stadium.json` | COMPUTED |
| A close picture takes 1.03 to 1.06 seconds to draw without a graphics card, 1.15 to 1.23 until now; another one .88 to 1.02, .97 to 1.0 until now | two plays at 1920 by 1080, five pictures each, on the build machine | COMPUTED |
| While the camera drifts, a place on the grass changes by 1.3 of 255 shades, the enlarged photo by .9: it does not shimmer | 24 pictures, seen through a blur of .8 pixels | COMPUTED |
| From which zoom on the ground is drawn (1.3 to 2.8 times the seat's lens), how much of the photo's own lumps stays, how worn the paint is | seen on the test games' plays | CHOSEN, by eye |

**C1. Close up the ground is drawn, not enlarged.** From 2.8 times the seat's own lens on, all of the grass is ours; wider, it is the photo, and between
the two one turns into the other. Its colors stay the photo's: sun and shade, stripes, worn places. A picture of the ground from straight above
(`ground.webp`) holds them, without paint, posts or people.

**C2. A real patch of turf.** Our own program grew it blade by blade, with this evening's low sun on it, and looked at it from the seat's own low
angle. Two pictures hold it: the light on the blade that is seen at each point, and how high that blade stands. The patch is laid like a
honeycomb, moved its own way in every cell and in two sizes, so nobody sees it repeat. It lies fixed on the photo, because the camera never
leaves its seat, so nothing swims when the camera turns or zooms.

**C3. Everything lies on blades.** Paint and shadows are looked up where the blade stands that is seen, so their edges break up on the grass, and worn paint
is on the tall blades and not on the low ones. Shoes, hands, the ball and the markers sink in: the blades in front of them hide them.

**C4. The white border, the markers, the ball.** The border round the field is drawn as wide as the photo has it. The 12 orange markers of the end zones are
small boxes that stand in the light, where the photo has its five and where the NFL has the others. The ball has its leather, seams and laces.

**C5. Who stands on the sideline stays the photo's.** `ground.webp` also says where somebody stands; round his edge the photo itself is asked whether a
point is still him or the ground behind him.

**C6. The map of the sun without the goal posts.** `sun.png` took the yellow of the near crossbar for sunlight, and the letters under it were lit as by a
lamp. They no longer are.

**C7. The pack** is `stadium-4.tar`. A phone gets the patch in a quarter of its size.

**Rejected.** *A larger photo.* No enlargement shows blades that the photo does not have. *Millions of real blades in every picture.* A phone could not draw
them, and the camera sees them from one place only, so a picture of them does the same. *Grass made up by noise in the shader*, as amendment 1
had it over the photo: it never looked grown.

**Implied scope.** The people on the sideline and the stands are still the photo, and soft from close by. The grass does not bend or tear where men run.
An automatic close replay after a big play comes next. All unruled.


## Amendment 4: big plays are shown again up close

- **Date:** 2026-12-27. **Status:** PROPOSED until its pull request is merged. The owner's goal is "we need to get the game graphics to the
  standards of today's leading games" (2026-12-24 20:24Z). A game of today, and every broadcast, shows its big plays again: close, slowly, with
  the team's colors coming across the picture. This is the second half of what amendment 3 began.
- No contracts edit, no change in the host, the engine, the season or the staging. No new pictures and no credits.
- D5 stands. A replay is one more thing game day does by itself, and every button that leads on ends it at once.

| Claim | Source | Kind |
|---|---|---|
| A game has 35 to 52 replays, 398 in nine games. The test league scores far more than the NFL does, so a real score would bring fewer | nine whole games of the test league, planned with the finished code | COMPUTED |
| A replay lasts 3.9 to 9.2 seconds, 6.3 on average, beside half a second of the band before it; all of a game's last 3.6 to 5.4 minutes | the same | COMPUTED |
| At the moment itself the man it is about is more than half hidden by others in 109 of 492 looks; 67 of them are at the 115 sacks, where the tackler comes from behind the pile | the same: how much of him the men in front of him cover from the seat | COMPUTED |
| A look straight from the seat had its place up to 1.2 yards beside the middle of the picture at the near end, .5 at midfield, .3 at the far end | the photo's own sums from field to picture, for 50 places | COMPUTED |
| Broadcasts of the NFL show a play again close and in slow motion, with the network's or the league's mark coming across the picture before and after | how it is seen on TV every week | GENERAL KNOWLEDGE |
| How fast time runs, how close the camera goes, how long the band takes, how far the iris opens | looked at on sacks, runs, catches, picks, field goals and stops of the test games | CHOSEN, by eye |

**E1. Which plays, and when.** The big plays of D5 and every sack. A play is shown again once, when it has ended and the game goes on by itself: never
while it is paused, and not on a look back. The switch "Replays after big plays" is in Settings and in the dressing room, and it is on.

**E2. What is shown.** One or two looks at the moments that made the play, read off the film and the finished staging, never thought up: the tackler and
his man for a sack, a safety and a stop on fourth down; how the runner came through the line or slipped the last tackler; the catch, the pick or the hand that
knocked the ball away; the goal line; the kick and the ball on its way to the posts. A runner's moment is the first in which he can be seen
from our one seat (D1), past the men in front of him. No moment is shown twice. From the seat a ball that went wide can look good once it is past the posts, so
the camera leaves it there and goes down to the officials behind them, who raise both arms or wave it off.

**E3. Time runs slowly, and slowest in the moment itself:** seven tenths of its usual pace on the way there, a quarter in it, six tenths after it. The stands go
slowly with it. The camera stays with the man and goes in on him.

**E4. A band comes across the picture** before and after it, slanted, in the colors of the team that did it, with its mark. Under it the picture changes, and it waits
there when the next play is not ready. Where less motion is asked for, nothing sweeps: the color and the mark fade in and out.

**E5. The camera opens its iris** for a close look into the shade, up to twice the light, as a TV camera does there. White stays white. "Close up" has it too. The wide TV
picture, the stands and every place in the sun keep the light they had.

**E6. What is told stays as after the play:** the score strip, the light-bulb board, the clock. Of the names over the men only his is there, no trail follows the
ball, and nothing is painted on the grass. A small tag says that this is a replay.

**E7. Phones.** Held upright, a phone has room above and below and none beside, so the camera goes in closer there. The two officials under the far posts
both stay in its picture.

**E8. What the camera looks at is in the middle of the picture,** all over the field. It aims at where the photo has a place, and no longer straight from the seat, which
was up to a yard off at the near end: a fifth of a close picture. The TV camera and "Close up" have it too, so their pictures move by that much there.

**Rejected.** *A camera on the sideline or behind the goal line.* The stadium is a photo from one seat; another place needs new pictures of the stands,
which is a step of its own. *The whole play again from the snap.* "Run it again" does that, and forty times a game it would be too long. *One slow pace from
beginning to end.* It is either too slow on the way or too fast in the moment. *A brighter picture everywhere in the shade.* The wide picture lives from its low sun.

**Implied scope.** In a crowd a tackler can still be hidden at the moment itself: the seat is where it is. A line with what the man has done today would need the host to
send it. Sound is a step of its own. All unruled.
