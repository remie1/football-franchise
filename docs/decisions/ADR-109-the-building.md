# ADR-109: The Building in the game: your men, your coaches and the injury report

- **Date:** 2026-12-26
- **Proposed by:** Orchestrator, for `packages/contracts`, `packages/host`, `packages/calibration`,
  `packages/franchise`, `apps/game` (`ui-layout`) and `assets/scenes`. Thread "Plan the visual game design".
- **Status:** ACCEPTED. The owner had the whole of it in the playable link and then typed "Yes, make contract edits H10,
  H11 and H12." (2026-12-26 15:10Z, this thread). They are in, the host fills them, and the Building is in the game.
  It came together with its second part, ADR-110: you set the lineup.
- **The look, as shown to the owner:** three rooms with a real week on their boards, in the plan
  https://claude.ai/artifact/8ArqribrqBTNva1hhicib7
- This is step 4 of ADR-106.

> Phase note: no engine or play code changes. The league of a new franchise does play differently: its men get hurt,
> grow and age, by the rules the season command already has (ADR-087).

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The owner picked the great hall for the inside and wants the view from above too, for what is outside it | card 2026-12-25 03:06Z and message 03:08Z, this thread | COMPUTED (read) |
| Growth and injuries are built and merged, and the host plays without them | `packages/host/src/host.ts`, header; ADR-087 | COMPUTED (read) |
| With both on, the host plays a whole season, playoffs and all, saving and loading every week | 3 seasons of the host's league, seeds `iron` (twice, once with the user's team named) and `oak`, scratch copy | COMPUTED |
| New franchise 2.5 s (1.2 s today), a week 3 to 4.6 s and week 1 up to 6.6 s (about 3 s today), a playoff week 0.9 to 2.4 s | the same runs, this machine | COMPUTED |
| A save is 8.2 MB on day one, 13.6 MB when the regular season ends, 14.8 MB at the end (4.4 MB today) | the same runs | COMPUTED |
| A season has 1,784 injuries: 537 day to day, 777 of one to three weeks, 203 of four to eight, 267 longer | seed `iron` | COMPUTED |
| It has 1,718 changes on the depth charts, 813 of them for an injury and 653 for a starter coming back, and 150 open spots | seed `iron` | COMPUTED |
| A team has about 5.5 men out after week 4, 9 after week 12 and 11 at the season's end | seeds `iron`, `oak` | COMPUTED |
| Every team has a full lineup for its next game in 1,620 of 1,632 team-weeks; in the other 12 a man is signed before the game | the function a game's lineup comes from, on every weekly save | COMPUTED |
| In about 1 of 57 spots a man plays away from his own position | the same | COMPUTED |
| A team's log is about 137 notes a season, 22 KB | the same | COMPUTED |
| A shirt number kept in the player's record survives a save, a load and a week of play: over 3 whole seasons nobody's changed and no team had one twice | seeds `iron` (twice) and `oak`, `rosterView` on every weekly save | COMPUTED |
| The save is refused when the user's team is named to the staff steps but not to the save's own check | `makeSave`, `checkViews` before this step | COMPUTED |
| A season saved and loaded every week is the season played through, to the last game, man, coach, event and end-of-season meeting | seeds `oak` (your own team, a head coach fired in week 5) and `iron` (rookie season, one fired in week 8), 23 weeks each against one straight run | COMPUTED |
| Of 1,741 men the report said were due back for a week, 1,733 were fit for it; the other 8 had fallen ill or been hurt again by then | the same two seeds | COMPUTED |
| A film is 0.66 to 0.81 MB and takes 6 to 22 ms to make; a week's 16 take 9 MB of memory; squeezed for the browser's storage one is some 50 KB | one week, this machine | COMPUTED |
| The four windows of one team take 2.6 ms together; the log is 24 KB at week 11 | seed `iron` | COMPUTED |
| The Building's pictures and films are 38 files, 40.4 MB | `assets/scenes/building.json` | COMPUTED |
| Every room, board and paper is right in eleven weeks of one season (the first day, weeks 2, 6, 10, 11, 12 and 18, and four mornings of the playoffs) and in six other teams' colors | looked at one by one in a browser, seeds `iron` and `maple` | READ, by eye |
| A season begun before this step goes on in the new game, without injuries, and says so | one season of the old playable link, carried on in the new one | COMPUTED |
| How the writing on the boards looks, how near the camera goes, how faint a shut door's name is | made by eye | CHOSEN, by eye |

## 1. Need

You can sit at your desk, look around the league and watch your game. You cannot meet your own men yet, nor the
coaches who work for you, and nobody is ever hurt. The Building is where a team lives during the week.

## 2. Contracts edits H10, H11 and H12 (the owner's typed yes, 2026-12-26 15:10Z)

Additions only. All of it public in the league: an injury report, a depth chart, a résumé. Never what an injury costs a
man for good (ADR-087 §7). And nothing about how good a man is: you will see that as a range, never as the exact number
(Spec #6 §2, Spec #8 §6), and it comes with the scouting system (ADR-098 §4; a first step is proposed in ADR-110 §4).

The text as the owner approved it. `packages/contracts` holds it, with H13's additions (ADR-110 §2).

### H10. Your men

```ts
// players.ts, in PlayerBio
  /**
   * ADR-109 H10: the number on his shirt, his for good: he takes it with him to another team, unless somebody there
   * wears it. Absent until he is handed one.
   */
  number?: number;

// host.ts, added to RosterRow
  /** H10: on his shirt. */
  number: number;
  /** H10: in whole inches and whole pounds. */
  heightIn: number;
  weightLb: number;
  /** H10: how he came into the league. */
  draft: PlayerBio["draft"];
  /** H10: he is on the injury report. */
  injury?: InjuryNote;

/** H10 (ADR-109): a hurt man, as an injury report has him. */
export interface InjuryNote {
  /** In plain words: "hamstring". */
  what: string;
  since: CalendarStamp;
  /** AWAY is his life away from football. */
  where: InjurySetting;
  /** He is hurt and plays. */
  plays: boolean;
  /** How many weeks he still misses; 0 when he plays. */
  weeks: number;
  /** The first week he is due back for: a playoff week as long as his team can get there. Absent when he plays, and when his season is over. */
  back?: SeasonWeek;
}
```

### H11. The coaches

```ts
// host.ts: VIEW gets the window "STAFF", for any team
/** H11 (ADR-109): a team's coaches: the head coach, the offense, the defense, special teams. */
export interface StaffView {
  team: TeamLabel;
  coaches: CoachRow[];
}
export interface CoachRow {
  /** Absent for you. */
  staff?: StaffId;
  role: StaffRole;
  name: string;
  /** This one is you. */
  you: boolean;
  age?: number;
  /** What he likes to run, in plain words: "Tampa 2". */
  scheme?: string;
  /** His first season in the job he has now. */
  since: number;
  /** The last season he is signed for. */
  through?: number;
  /** Every job he has held, the present one first. Empty for you. */
  jobs: CoachJob[];
}
export interface CoachJob {
  level: CoachingLevel;
  role: StaffRole;
  employer: string;
  from: number;
  /** Absent while he holds it. */
  to?: number;
  /** His teams' regular seasons over it. */
  record: WinLossTie;
  /** Seasons that reached the playoffs, and that won it all. */
  playoffs: number;
  championships: number;
}
```

### H12. The lineup and the team's log

```ts
// host.ts, added to DepthChartView
  /** H12: who takes the field in the next game, spot by spot, the hurt left out. */
  lineup: LineupSpot[];

/** H12 (ADR-109): a man by name. `position` is the one he is listed at. */
export interface ManName {
  player: PlayerId;
  name: string;
  number: number;
  position: Position;
}
export interface LineupSpot {
  unit: "OFFENSE" | "DEFENSE" | "SPECIAL_TEAMS";
  /** The position whose men come first for it, or the kick returner's spot, which is nobody's own. */
  spot: Position | "KR";
  /** Absent when nobody healthy is left for it: a man is signed before the next game, if there is one. */
  man?: ManName;
  /** He is listed at another job and fills in. Never the returner; and a nose tackle, say, does not fill in at tackle. */
  fillsIn: boolean;
}

// host.ts: VIEW gets the window "TEAM_LOG", for any team
/** H12: a team's season as everybody was told it, week by week, oldest first. Its men are named as they are today. */
export interface TeamLogView {
  team: TeamLabel;
  /** Whether men get hurt in this franchise: one that began before the league had injuries goes on without them. */
  injuries: boolean;
  /**
   * A week's games are on its last day, and what happens after them belongs to it until the next week's are played. The last
   * one is the week just played, whether or not there is news of it.
   */
  weeks: { at: CalendarStamp; notes: TeamNote[] }[];
}
export type TeamNote =
  /** `weeks`: as he was told that day; 0 when he plays. */
  | { kind: "HURT"; man: ManName; what: string; where: InjurySetting; plays: boolean; weeks: number }
  /** After missing time. */
  | { kind: "BACK"; man: ManName; what: string }
  /** The lineup changed. `you`: by your own decision, not your staff's. */
  | { kind: "LINEUP"; position: Position; up?: ManName; down?: ManName; why: DepthChartSituation; you: boolean }
  | { kind: "OPEN_SPOT"; position: Position; men: ManName[] }
  | { kind: "SPOT_WON"; position: Position; man: ManName; you: boolean }
  | { kind: "SIGNED"; man: ManName };
```

The `GAME` window (H9) also answers for the last game of your next opponent. Its shape allows that already
(`GameView.yours` is absent); only the words in its comment change.

### The lines that go with them

`contracts-guardian` read the four edits (H10 to H12 here, H13 in ADR-110) before they were asked for: the shapes are
needed and about as small as they can be, no name clashes, and an older save loads as it is. No save version step is
needed: an older build carries a newer save's orders along and ignores them. What is said elsewhere in contracts and would
no longer be true goes in with them:

```ts
// host.ts, the header: "ADR-098 H1-H3 and H5, ADR-107 H6-H8, ADR-108 H9, ADR-109 H10-H12: the game host's messages. ..."
export type HostWindow =
  | "HUB" | "SCHEDULE" | "STANDINGS" | "ROSTER" | "DEPTH_CHART" | "WEEK" | "PLAYOFFS" | "GAME" | "STAFF" | "TEAM_LOG";

// host.ts, HostCommand
  /** H6, H11, H12: a window about one team. Any team's; yours when none is named. */
  | { kind: "VIEW"; window: "SCHEDULE" | "ROSTER" | "DEPTH_CHART" | "STAFF" | "TEAM_LOG"; team?: TeamId }
  /**
   * H9: a game of yours, play by play. None named: your last one. H12: also the last game of your next opponent. An ERROR in
   * plain words when the host has no film of it.
   */
  | { kind: "VIEW"; window: "GAME"; game?: GameId }

// host.ts, HostView
  | { window: "STAFF"; view: StaffView }
  | { window: "TEAM_LOG"; view: TeamLogView }

// host.ts, GameMan.number (H10: the league keeps the numbers now)
  /** On his shirt (`PlayerBio.number`). The host hands one to a man who has none. */

// host.ts, DepthChartView.editable
  /**
   * Whether you may set it today: your own team's, once the ROSTER duty is yours, while your season has a game left. Never in
   * a franchise that began before men could get hurt: its squads stay as they are.
   */

// events.ts, at TRUTH_LAYER_EVENT_TYPES
 * Exception (ADR-109 H12): that a man is healthy again, and who he is, is public. The host may read an `INJURY_HEALED`'s
 * `player` and nothing else of it.
```

## 3. The design

**D1. Two views.** You arrive in the great hall, with a room behind every wall of glass. "See it from above" shows the
grounds, for what is not in the hall. People walk through the hall by day.

**D2. A room opens when it has something real to show** (ADR-106 D3). The others keep their sign, dimmed, with what
they wait for, and cannot be entered.

| Room | What is real in it | Its board |
|---|---|---|
| Locker Room | every man at his stall: number, name, age, size, how he came, his place in the lineup, hurt or not; his season so far, off the log | his number on the near stall's shirt and over the stalls |
| Training Room | the injury report: who, what, since when, who plays through it, who is back when; your next opponent's too | this week's report, in marker |
| Rehab Center (from above) | the men who are out four weeks or longer | their names and the week they are due |
| Coaches' Room | your coordinators and their résumés; the lineup for the next game, what changed this week and why | the lineup, the hurt crossed out |
| Film Room | your games again, any play; the last game of your next opponent | the two marks and the score |

| Shut | Waits for |
|---|---|
| Draft Room | the draft in the playable game |
| Your GM | contracts and trades in the playable game; the made-up league's GMs have no names of their own yet |
| Owner's Office | the owner's storylines |
| Weight Room, Indoor Field, practice fields, the tower | practice plans |
| Dining, equipment, the bus, the gate | something to tell |

**D3. The board first, the paper beside it.** What a coach would write stands on the room's real board, in marker, so
the room says it at a glance. The paper beside it says the same in full, for reading, for the keyboard and for a
screen reader, and holds everything the board has no room for. Once your season is over both say so, and nobody is
"due back" for a game that will not be played.

**D4. Injuries and growth are on in every new franchise,** by the season command's default rules (`--development
--injuries`). They are switches of the save, so a franchise that began without them goes on without them, and its
Training Room says so ("Nobody gets hurt in this franchise: it began before injuries were part of the game.").

**D5. Your team is yours.** The season is told which team you coach: the computer then sets no direction for it and
fires nobody on it, and your coordinators hold a view of you, as they do of each other (none of it shown as a number).
In the rookie season the head coach still runs the team, so it is named only when the job becomes yours.
`RealSeasonInput` hands the team on to the steps that already take it, and `makeSave` takes the campaign, so its own
check knows about you.

**D6. A number for good.** The host hands every man on a team a number once (ADR-108 D11's rule, now by the league's
seed as well: the made-up league gives its men the same ids whatever the seed) and keeps it in his record. A new man
gets a free one. A man who leaves keeps his in his record and wears it at his next team too, unless somebody there has
it. Older saves get theirs when they are loaded.

**D7. The lineup is the season's own answer.** Who plays is settled play by play, when `@ff/playbook` binds the men of a
package to its roles off the week's chart. The board shows the two packages the callers use the most, three receivers and
the nickel, bound by that same code (`offenseOnPaper`, `defenseOnPaper`: a spot stays empty where a play would throw).
A test plays a week and holds every team's board against the men its plays sent out. `@ff/calibration/host` offers it as
`nextLineup`, one more name on the host's list (Charter Amendment 17).

**D8. Films.** The host keeps your games of this sitting (ADR-108 D10) and every team's last one, since whom you meet
next is sometimes known only when the week is over; it shows yours and your next opponent's, no others. The screens keep
the newest 60 films in the browser's own storage, some 50 KB a game, so they are there after a reload. A film goes by
its game, its two teams and the score, since every franchise numbers its games alike. Where the browser keeps nothing
(a private window) the films last until the game is closed. A save still holds none.

**D9. Every team's own Building.** The painted walls, shirts, seats and signs take the team's colors and logo by code,
as in the Office and at the Stadium.

**D10. Without WebGL 2 or with the pictures off** the rooms are a list on the desk ("The Building", in the version of
the office that is paper only), and each opens as a plain page with the same words. With "still" pictures the rooms are
shown, nothing moves by itself, and the camera cuts where it would walk.

**D11. The paper and the picture share the window.** What you picked stands in the middle of the part the paper leaves
free, measured from the paper itself, in the Office and the League too. In a short window (a phone held sideways) the
paper lies at the window's edge, so that a board can still be read.

**D12. Part two: you set the lineup.** It has a design note of its own, ADR-110, and one contracts edit (H13: what your
coordinators make of each man, in words).

## 4. Not in this step

- Statistics. The engine is still being tuned and its season totals are far from the NFL's.
- Injured reserve. It needs the money side of the league, which the made-up league does not have yet. Men who are out
  for the season stay on the roster, and a team signs a man only when nobody it has can fill in.
- How the players feel. The locker room's mood is built and off (ADR-102); it comes with the storylines.
- Setting who practices, or whether a hurt man plays.

## 5. Rejected

- *Injuries as a number or a bar.* Trainers talk in weeks.
- *Working out the lineup in the host or in the screens.* The season has one rule for it already.
- *A log for each room.* One log serves the Coaches' Room, a man's own page and the desk.
- *Opening every door with something made up behind it.* It would teach you to distrust the rooms that are real.

## 6. Consequences

- A new franchise plays a different season than the same seed did before this step. Older saves are not touched.
- A week takes about a second longer to play. A save is 8 MB on day one and 15 MB at the season's end; today it is 4.
- The host's list of names from other domains grows by one (`nextLineup`).
- The host's own tests take 56 seconds instead of 50 (this machine).

## 7. Steps

1. The Orchestrator writes H10 to H12 (typed yes 2026-12-26); `contracts-guardian` reviews.
2. `calibration` hands the user's team on and offers `nextLineup`; `franchise` lets `makeSave` take the campaign, and
   two faults in its saves go, which showed as soon as a season was saved every week: after a head coach was fired in
   midseason the coaches were read back a season ahead, so nothing more happened to them that year; and a league without
   contracts came back with an empty book, so a team that had signed one man took all others for leaving at its
   end-of-season meeting.
3. The host: growth and injuries on, numbers, the three views, the opponent's film. Tests: same seed, same save; a
   season saved and loaded every week is the season played through; nothing hidden in any view.
4. The pictures' list (`assets/scenes/building.json`) and pack.
5. `ui-layout` builds the hall, the view from above and the five rooms.
6. Checked in a real browser in several teams' colors, by day and night, large and phone-sized; the playable link.
7. Part two (D12), in the same pull request. The thread that builds the play-caller (S4) agrees that it is ours: the
   order you set is kept by `franchise` and carried in the save.

## 8. Conjoined mechanisms

Growth and injuries go on together in the playable game. They are separately priceable and were priced: ADR-087 played
each alone and both together (`player-checks`, four arms). Nothing is tuned here.

## 9. Findings, for the owners of those domains

- **Some injuries last oddly long.** In one season (seed `iron`) 11 of 171 concussions keep a man out for more than 17
  weeks, the longest for 48; ribs, backs and groins do the same. That belongs to ADR-087's injury tables. Unruled.
- **A league walked with the draft or with trades but without the salary cap** may still hold a half-filled book of
  contracts in a straight run (read in the code, not measured). The playable game has neither yet. Unruled.
- **In the rookie season the computer's head coach can be fired in midseason,** as any other. The tutorial's story
  (ADR-098 step S6) has to know. Unruled.
- **The street runs out of kickers and punters.** It opens with three made-up squads' men (`reservePool`, ADR-087 §5.3),
  so with three of each. After that a team in need takes the best man left: in week 9 of seed `iron` one team's punter is
  a 258-pound linebacker. Unruled.
- **A number could be taken from a man on a reserve list.** Numbers are kept in the order roster, reserve lists, practice
  squad. Once a team has reserve lists (the money side of the league), a newcomer to the roster who already wears a
  reserve man's number would take it from him. Nobody is on such a list today. Unruled.

## 10. Implied scope

- The command-line `season` keeps growth and injuries off unless asked. Unruled.
- The president and the general manager have no names of their own in the made-up league, so `STAFF` leaves them out.
  They come with their rooms. Unruled.
- The coordinators' views of you, and of each other, are kept and not shown. Unruled.
- Watching another team's game beyond your next opponent's last one. Unruled.

## 11. Inertness proof

Without a user's team (`RealSeasonInput.userTeam` absent, as in every command-line run) every step of the season is
handed exactly what it was handed before, and calibration's tests of whole seasons pass unchanged. The golden games are
untouched: no engine or play code changes.
