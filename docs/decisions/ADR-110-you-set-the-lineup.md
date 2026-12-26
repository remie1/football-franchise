# ADR-110: You set the lineup

- **Date:** 2026-12-26
- **Proposed by:** Orchestrator, for `packages/contracts`, `packages/franchise`, `packages/host` and `apps/game`
  (`ui-layout`). Thread "Plan the visual game design".
- **Status:** ACCEPTED. Part two of the Building (ADR-109 D12). The owner had it in the playable link and then typed "Yes,
  make contract edits H13." (2026-12-26 15:13Z, this thread). It is in and the lineup is yours to set.
- The choice itself (`SET DEPTH_CHART`) is in contracts since H2 (ADR-098). The interface thread handed this part over
  on 2026-12-26: the order is kept by `franchise` and carried in the save.

> Phase note: no engine or play code changes. A franchise whose user sets nothing plays the season it played before.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| Each week's last day rebuilds every chart by the men's listed positions; the starters it named last week hold the jobs | `players/depthChart.ts`, `positionWeek` | COMPUTED (read) |
| A man in two positions' lists is used once a unit, by the binding's order; a spot with nobody left takes the neighbor's first man | `playbook/src/personnel.ts` | COMPUTED (read), and played: ADR-109 D7's test |
| In week 11 of seed `iron` the owner's team has nobody healthy at left tackle and at center | the kept save after week 10 | COMPUTED |
| Between a team's first and second man at a position the coordinator sees 8.6 rating points in the middle case; 3 or fewer in about one case of five, more than 10 in about two of five | 32 teams, saves after weeks 5, 10 and 17 of seed `iron`, 1,479 pairs | COMPUTED |
| A man's practice grades sit 4 or more points off what his coordinator sees in him in about one case of four, half of them above | the same saves, 5,117 men | COMPUTED |
| The mean of a man's last four game grades is 57.5 or more in one case of ten, 42 or less in about one of eight | the same saves, 4,044 men | COMPUTED |
| Where "close", "clearly", "better" and "good" begin | from the three rows above | CHOSEN |
| That a coach asks his coordinators first, tells the team when the week begins, and that a man who loses his job while hurt takes it easier than one benched out of nowhere | football judgment; the sizes are ADR-087's `MORALE_HIT` | CHOSEN |

## 1. Need

The whiteboard in the Coaches' Room shows who plays on Sunday, and somebody else decides it. Setting the lineup is the
first thing a head coach does, and the injury report makes it a real choice every week: who fills in at left tackle, does
the old starter get his job back, has the young corner earned it.

## 2. Contracts edit H13 (the owner's typed yes, 2026-12-26 15:13Z)

Additions only, and only for your own team. What your coordinators think of your men, in words. No ratings (ADR-098 §4).

```ts
// host.ts, added to DepthChartView
  /** H13: your order at every position and what your coordinators make of it. There whenever `editable` is true, and only then. */
  orders?: PositionOrder[];

/** H13 (ADR-110): who is in line at a position of yours. */
export interface PositionOrder {
  position: Position;
  /** You have set it, and it stays so until you give it back (`SET` with an empty order). Else your staff set it after each game. */
  yours: boolean;
  /** Whose words these are. Absent while nobody holds that job: then they are nobody's, and a screen leaves them out. */
  coach?: { role: StaffRole; name: string };
  /** Everybody in line, first to last, the hurt in the place they come back to. */
  men: ManInLine[];
  /** Everybody else on the active roster, the best here first. */
  others: ManInLine[];
}
export interface ManInLine {
  player: PlayerId;
  says: CoachWord;
}
/** H13: what your coordinator makes of a man at a position. He can be wrong about him. */
export interface CoachWord {
  /** Where he would have him among the men in line, or among all of them when nobody is in line: 1 is his first choice. */
  place: number;
  /** How he sees him against the man he has one place ahead: about even, or well behind. Absent for what lies between, and for the first. */
  gap?: "EVEN" | "WELL_BEHIND";
  /** How he has looked in practice lately, against what he makes of him. Absent for what lies between, and while he is out. */
  practice?: "BETTER" | "WORSE";
  /** How his last games went. Absent for what lies between, and while he is out. */
  games?: "GOOD" | "POOR";
}

// host.ts, added to LineupSpot (ADR-109 H12)
  /** H13: an order of yours has him here. */
  yours?: true;
  /** H13: he starts for this man, who is ahead of him here and plays another position because you have him there. */
  standsInFor?: { man: ManName; at: Position };

// host.ts, TeamNote (ADR-109 H12): `untold` on LINEUP and SPOT_WON
  /**
   * The lineup changed. `you`: by your own decision, not your staff's. H13: `untold`: it comes of what you have decided, and
   * nobody has been told yet: that happens when the next week begins. (`you` is false then at a position you have given back.)
   */
  | { kind: "LINEUP"; position: Position; up?: ManName; down?: ManName; why: DepthChartSituation; you: boolean; untold?: true }
  | { kind: "SPOT_WON"; position: Position; man: ManName; you: boolean; untold?: true }
```

And the lines that go with it:

```ts
// host.ts, HostChoice
  /** H2, H13: men of your active roster, each once, first choice first. Empty gives the position back to your staff. */
  | { kind: "DEPTH_CHART"; position: Position; order: PlayerId[] };

// host.ts, the header, after "no player ratings at all until the perception system exists (ADR-098 §4)"
 * The one thing that comes of them is H13 (ADR-110): your own coordinators' blurred read of your men, in words and in
 * order, never a number.

// players.ts, at TrueAttributes
 * ADR-110 H13: that same read by the coordinators reaches the screen for your own team, in words and in order only.
```

## 3. The design

**D1. A position is yours once you set it.** Your staff keep every position you leave alone, exactly as before. One you
set stays as you set it, week after week, until you give it back. Then the men you had brought in from other positions go
home at once, the others stay in line as they are, and your staff look at it again after the next game.

**D2. Trying costs nothing.** What you set stands on the board at once and is what plays next. Nobody is told, nobody's
mood moves, and until you press Advance you can change your mind as often as you like: taken back, it is as if you had
never touched it, to the last byte of the save. The game keeps your changes two seconds after the last one, at once when you
leave for the main menu, and with the week when you press Advance.

**D3. The team hears it when the week begins.** Then the change is a fact like any other (`DEPTH_CHART_CHANGED`, `decidedBy:
"HUMAN"`), with the same reasons as every coach's, read off what the man himself can see: the job was open, his play had
slipped, or it came out of nowhere. He takes it as any player does (ADR-087's `MORALE_HIT`). An open competition at a
position you set is over, and you named the winner. In camp and the preseason every change is open competition. A change
at a position you have just given back is your staff's (`decidedBy: "NPC"`), since the position is theirs again.

**D4. Hurt men keep their place in your order.** The next healthy man plays. When the hurt man is fit he has his job back,
unless you have put the other one ahead of him meanwhile: then he has lost it while he was hurt, and is told so when he
is back. A new man comes in at the end, a man who leaves is gone from the order, and an order with nobody left in it goes
back to your staff.

**D5. Anybody may play anywhere.** An order may hold men who are listed elsewhere, since the owner's rule is that nothing
goes by a man's position. A man has one starting job on each side of the ball. If your order at another position needs him,
he plays there; if it doesn't, because the man ahead of him is healthy again or you have taken him out of it, he goes home to
his own job by himself. While he is away somebody moves up in his place. None of this is told as a benching, since nobody
lost a job. (Two orders that both want him away from home: the one you set last counts. The rule is deferred acceptance:
positions choose by your order, men want the job away from home first; it always ends in the same place.)

**D6. Your coordinators have their say, in words.** The offense's, the defense's or the special teams' coach says who he
would start, how close it is, who has looked good in practice and who has played well: from his own read, which is off by
as much as he is (ADR-087's blur); the number itself is not shown. He says it for men from other positions too. Of a man who is out he says
only where he stands, and he never calls a man's play good when that man's form has just dropped, which is what the man
would be told if he lost the job for it. He does not stop you.

**D7. What a change will cost is said before you make it stick:** "Woodard will not see it coming." No meters. (Not "He has
done nothing to lose the job", which can contradict what the coordinator says of him two lines below.)

**D8. A change stands in the log once.** The page "This week" shows it at once, marked as yours and as not told yet. What
happens between two games belongs to the week before the later one, so once told it is the same line in the same place and
no news again after the game.

**D9. In the room.** Tap a line of the lineup, on the paper or on the whiteboard, and that position's page opens: the men
in line with a button up and down, what your coach says of each, the hurt with their week, "Somebody else", and the way
back to your staff. On the board the men you have put there stand in blue, in your hand.

**D10. Who may.** A head coach from day one. In the rookie season the head coach sets the lineup; it is yours when he
hands you the job. A franchise that began before men could get hurt has no weekly lineup (its squads are rebuilt from the
seed), and says so.

## 4. Not in this step

- **How good a man is, as a range.** The owner, a minute after the typed yes: "You said that we see no ratings. I thought
  that we decided to show a range." (2026-12-26 15:14Z.) That is the rule: a range, never the exact number (Spec #6 §2,
  Spec #8 §6, the owner's answers of 2026-11-06). So the sentence proposed for contracts' `host.ts` lost its last three
  words, "never a number". Ranges for everybody wait for the scouting system (Spec #6). A first step needs no more than
  what a coordinator already sees of your own men: his read of each man at each position, as a range as wide as he
  usually misses by. That is contracts edit H17: amendment 1, below.
- The returner, who plays how many snaps, packages of your own, whether a hurt man plays.
- Handing the lineup back as a duty (`SET DUTY`); that belongs to your headset at your own place (step 5 of the places).
- What your coordinators think of being overruled (ADR-084's views).
- A younger man's look in a lost season as a reason of its own for your changes.

## 5. Rejected

- *One switch, "I set the lineup", for the whole team.* You would have to mind 22 positions to change one.
- *Telling the men at every tap.* Trying things out would leave scars.
- *A list for each position with only its own men.* It leaves you nobody to choose when both left tackles are out.
- *A warning you have to click away.* The owner wants warnings that inform and never block.
- *Keeping your order in the host.* The season could not play it, and a save carried on elsewhere would forget it.

## 6. How it is kept

`PlayerMemory.orders` (franchise's own memory in the save, `world.development.depthMemory`), by team, so more than one
person can hold a team later: the positions set, in the order they were set, each with its men; and, while there are
changes nobody has been told of, the chart as it was before them. One function answers what the orders make of the chart
between two weeks and what the team will hear of it. Setting an order, the log's untold lines and the telling itself all
use it, so they cannot disagree.

The telling is a day step of its own (`players:orders`), on the first day after the save. The weekly step reads the orders
where it sets each position.

The host says which spots of the next lineup your orders decide, and who starts only because the man ahead of him plays
somewhere else for you (`yours`, `standsInFor`). The screens repeat it and work nothing out.

The host's list of names from franchise grows by two: `setLineupOrder(save, team, position, order)`, which gives the save
back with the order in it, and `lineupOrders(save, team)`, which reads it (Charter Amendment 18).

## 7. Consequences

- A coach can now lose games by his lineup, and men's trust with it.
- The host's `SET` answers for the depth chart. Duties still answer "in a later build".
- A `DEPTH_CHART_CHANGED` can be decided by a human. Nobody read the field before but the host's log.

## 8. Steps

1. `franchise-engine`: the memory, the two functions, the telling, the weekly rule. Tests: no orders, the same season to
   the byte; set and taken back, the same save to the byte; the same commands, the same save; a season with orders saved
   and loaded every week is the season played through; every event label; men listed elsewhere.
2. The host: `SET`, `orders`, the untold lines, the log's weeks. Tests: what is set is who plays the next game's snaps.
3. `ui-layout`: the position's page, the board's names as buttons, your hand on the board.
4. The Orchestrator: H13 (typed yes 2026-12-26); `contracts-guardian` reviews; one pull request with ADR-109.

## 9. Conjoined mechanisms

None that need pricing: nothing changes for a team whose user sets nothing, and no rate is tuned here.

## 10. Implied scope

- The command line's `season --load` honors the orders of a save it carries on. It cannot set any. Unruled.
- What happens to a user's orders when he loses the team (fired, or away to another one). They must go. Unruled until
  the playable game gets there.

## 11. Inertness proof

Without orders the weekly step takes today's path and the new day step does nothing: the season's events, men and charts
are byte-identical (step 1's test). Played through the host with the code before and after: seed `iron`, day one to the
championship, every save the same to the last character. And the other way round, whole seasons with orders: three seeds,
up to 25 random orders a week, as many as 22 positions held at once, silly ones among them (a back at nose tackle, a
linebacker at tight end). No week failed, saved and loaded every week or not, and in all 102 cases the eleven sent out most
in the plays' own pictures were the eleven on the board the evening before, but for two men who got hurt or healthy in the
three weeks between the first day and the first game.

## Amendment 1 (H17): how good he takes a man to be

- **Date:** 2026-12-26. **Status:** ACCEPTED. The owner had it in the playable link and then typed "Yes, make contracts
  edits H14, H15, H16 and H17." (2026-12-26 18:13Z, this thread). It came into the game with the City (ADR-111).
- **Need:** the owner's rule is that a man's rating is shown as a range and never as the exact number (section 4, first
  point). Your coordinators already have a read of each of your men, off by as much as they are. This shows it.

| Claim | Source | Kind |
|---|---|---|
| The true overall lies inside the range for 90.7% of men at their own position, and for 85.1% of the looks at another one | all 32 teams, saves of seed `iron` after weeks 1, 9 and 14 and the divisional round: 6,891 men, 144,711 looks | COMPUTED |
| Two ranges of the same man differ by exactly what his true overalls differ in 11.1% of cases, which is luck | the same saves | COMPUTED |
| Nine in ten of the ranges at home are 6 to 8 points wide, the others 4 or 10 | the same saves | COMPUTED |
| One and a quarter standard deviations either side | counted on the same men: 1.0 leaves out nearly one in five, 1.5 one in 25 | CHOSEN |

```ts
// host.ts, beside CoachWord
/** H17 (ADR-110, amendment 1): how good somebody takes a man to be, on the scale of the ratings (0 to 99), in whole numbers. Never the rating itself. */
export interface RatingRange {
  low: number;
  high: number;
}

// host.ts, added to CoachWord
  /**
   * H17: how good he takes him to be at this position. He is right about most men, not about all. A better eye sees a man
   * more narrowly, and the same coach sees him less sharply away from the position he is listed at. Absent while nobody
   * holds the job.
   */
  range?: RatingRange;

// host.ts, the header: "and no player ratings at all until the perception system exists (ADR-098 §4). The one thing that
// comes of them is H13: your own coordinators' blurred read of your men, in words and in order." becomes
 * and no player's rating itself until the perception system exists (ADR-098 §4). What comes of them is H13 and H17: your
 * own coordinators' blurred read of your men, in words, in order and as a range, never the exact number.

// players.ts, at TrueAttributes, in place of H13's line
 * ADR-110 H13, H17: that read reaches the screen for your own team, in words, in order and as a range, never as it is. Away
 * from the position a man is listed at, what is said of him has a draw of its own, which the depth chart does not use.
```

ADR-098 §4 says that views carry "no player ratings at all" until the perception system exists. From here on that reads: no
player's rating itself. Your own coordinators' ranges of your own men are the one exception.

**D11. The range is his read, as wide as he usually misses by.** Its middle is what he makes of the man, recent play and
practice included, so it moves a little from week to week. Its width comes from his eye alone and is the same for every man
he sees at home, so a width tells you how good your coordinator is and nothing about the man. The place he gives a man
and the range come from the same read and never contradict each other.

**D12. Away from his own position he misjudges a man anew.** Until now his read of a right guard at center was his read at
guard plus the true difference between the two, so two ranges side by side would have given that difference away to the
point. What he says now has a draw of its own for each position. This is for what he says only: who plays is decided as
before, for your team and for every other.

**D13. On the screens** it stands under a man's name on a job's page, "68 to 78" with a band on a scale from 30 to 99, the
same scale everywhere; on his own page in the Locker Room ("How Drew Hollis rates him"); and in the squad list, in place of
his height and weight, which are on his page. No middle, no color that judges a man, and nothing while the
coordinator's job is open.

**Not in this step:** other teams' men, single skills, free agents and rookies. They need the scouting system (Spec #6),
which can use the same `RatingRange`. A man on your practice squad has no range either, since the orders hold the 53. And a
coordinator misjudges a man anew each season (ADR-087), so a range can jump when the year turns; that he should know a man
better the longer he has him is the scouting system's to say.

**What a sharp player can work out:** a narrower range than the one shown, by comparing the first day of a season with
later weeks, since what a man shows in practice is closer to the truth. Not the number: the coach's own error stays the
same all season. And how good his coordinator's eye is, from the widths, which is meant.

**Kept as it was:** charts, events and games are the same to the byte (franchise's own tests of ADR-110 pass without a
changed expectation). Only the order in which "Somebody else" lists men from other positions can differ from before.

