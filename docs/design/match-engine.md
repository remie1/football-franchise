# NFL Management Game - Complete Design Document

## Overview

This document contains the complete game mechanics for a play-by-play NFL simulation game focused on coaching decisions and play-calling. The simulation resolves each play through a series of dice rolls modified by player attributes, scheme matchups, and situational factors.

### Core Design Principles

1. **Dice create variance, narrative explains results** - Don't create separate modifiers for things like "clean drop by receiver" - let the dice roll high/low and assign narrative afterward.
2. **Mechanics vs. narrative** - A mechanic should only exist if it changes outcomes. If something just explains a result, it's narrative, not a mechanic.
3. **Time is continuous** - Plays resolve through ticks (0.5 second increments) where situations evolve.
4. **Location matters** - Zone-based field model tracks where every player is.
5. **Relative effectiveness** - What's "open" depends on who's throwing; what's "blocked" depends on who's rushing.

---

## TABLE OF CONTENTS

1. [Dice System & Basic Mechanics](#1-dice-system--basic-mechanics)
2. [Time & Phase Structure](#2-time--phase-structure)
3. [Zone-Based Field Model](#3-zone-based-field-model)
4. [Player Attributes](#4-player-attributes)
5. [Pre-Snap Phase](#5-pre-snap-phase)
6. [Offensive Line vs. Defensive Line](#6-offensive-line-vs-defensive-line)
7. [Pass Rush vs. Protection](#7-pass-rush-vs-protection)
8. [QB Decision-Making System](#8-qb-decision-making-system)
9. [Route vs. Coverage Resolution](#9-route-vs-coverage-resolution)
10. [Throw Execution](#10-throw-execution)
11. [Catch Resolution](#11-catch-resolution)
12. [Tipped Ball System](#12-tipped-ball-system)
13. [YAC (Yards After Catch)](#13-yac-yards-after-catch)
14. [Run Game Resolution](#14-run-game-resolution)
15. [Special Situations](#15-special-situations)
16. [Environmental Factors](#16-environmental-factors-weather-stamina-crowd-noise)
17. [Debug Output System](#17-debug-output-system)

---

## 1. DICE SYSTEM & BASIC MECHANICS

### 1.1 Standard Roll

All contested actions use: `d100 + Total Modifiers vs. Target Number`

```
STANDARD ROLL:
  Roll: d100
  Add: Sum of all applicable modifiers
  Compare: Result vs. Target Number
  
  Result >= Target Number: SUCCESS
  Result < Target Number: FAILURE
  
  Margin of success/failure may determine quality
```

### 1.2 Opposed Rolls

When two players directly contest:

```
OPPOSED ROLL:
  Player A: d100 + A's modifiers
  Player B: d100 + B's modifiers
  
  Higher total wins
  Ties: Use tiebreaker rules (usually offense wins possession ties)
```

### 1.3 Attribute Contribution

Most attributes contribute as: `Attribute Rating ÷ 5` (rounded)

Example: A player with 85 Speed contributes +17 to speed-related rolls.

### 1.4 Trait Bonuses

Special traits provide flat bonuses (typically +10 to +20) in specific situations.

---

## 2. TIME & PHASE STRUCTURE

### 2.1 Tick System

Each play resolves through 0.5-second ticks. Events occur at specific ticks:

```
TICK TIMELINE (Pass Play):

Tick 0.0: SNAP
  - Ball snapped
  - All players begin assignments
  
Tick 0.5: IMMEDIATE POST-SNAP
  - Coverage shell reveals (disguise check)
  - Blitz shows
  - Press release battles begin
  
Tick 1.0: DEVELOPMENT
  - Short routes becoming available
  - Pass rush engaging
  - QB first read available
  
Tick 1.5: MID-PROGRESSION
  - Intermediate routes available
  - Pocket integrity check
  - QB second read
  
Tick 2.0: LATE PROGRESSION
  - Deep routes available
  - Pass rush winners emerging
  - QB third read / pressure building
  
Tick 2.5: EXTENDED
  - All routes at peak or declining
  - Pocket likely compromised
  - QB must decide: throw, scramble, or checkdown
  
Tick 3.0+: BREAKDOWN
  - Routes lose separation (coverage closes)
  - Pass rush wins accumulating
  - Scramble drill or sack imminent
```

### 2.2 Play Phases

```
PHASE 1: PRE-SNAP (Before snap)
  - Alignment
  - Recognition checks
  - Audibles/checks

PHASE 2: LINE BATTLE (Ticks 0.0-1.5)
  - OL vs DL engagements
  - Gap assignments
  - Protection schemes

PHASE 3: SKILL DEVELOPMENT (Ticks 0.5-2.5)
  - Routes developing
  - Coverage assignments executing
  - RB reading holes

PHASE 4: DECISION POINT (Varies by play type)
  - QB target selection
  - RB cut decision
  - Defensive adjustments

PHASE 5: EXECUTION
  - Throw/handoff
  - Catch/tackle attempts

PHASE 6: RESOLUTION
  - Yards gained
  - Ball fate
  - Down/distance update
```

---

## 3. ZONE-BASED FIELD MODEL

### 3.1 Horizontal Zones

The field is divided into zones that track player positions:

```
       LEFT SIDELINE                              RIGHT SIDELINE
            |                                           |
            |   LEFT      LEFT    CENTER    RIGHT    RIGHT   |
            |   WIDE     HASH              HASH     WIDE     |
            |   (LW)      (LH)     (C)     (RH)     (RW)    |
            |                                           |
```

### 3.2 Vertical Zones (Depth)

```
BACKFIELD (-5 to 0 yards):
  - QB, RB, FB positions
  - Pass protection zone
  
SHORT (0-10 yards):
  - Underneath routes
  - Flat, hitch, slant territory
  
INTERMEDIATE (10-20 yards):
  - Dig, out, crossing routes
  - Seam routes developing
  
DEEP (20-35 yards):
  - Corner, post routes
  - Deep safety territory
  
VERY DEEP (35+ yards):
  - Go routes
  - Prevent coverage depth
```

### 3.3 Zone Interactions

Players in the same zone can directly interact. Adjacent zones can interact with speed/reaction checks.

```
ZONE INTERACTION RULES:

Same Zone:
  - Full interaction (blocking, coverage, tackling)
  - No penalty to rolls

Adjacent Zone:
  - Must pass speed check to interact
  - -10 to interaction rolls
  - Reaction attribute determines who arrives first

Two Zones Away:
  - Only possible on extended plays (floaters, scrambles)
  - Must have elite speed + anticipation
  - -25 to interaction rolls
```

---

## 4. PLAYER ATTRIBUTES

### 4.1 Quarterback Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Awareness** | Sees the full field accurately | Pre-snap reads, spotting disguised defenders, peripheral vision while scrambling |
| **Football IQ** | Understanding of schemes/coverages | Pre-snap read success, audible decisions, coverage weakness exploitation |
| **Decision Making** | Chooses correct targets | Processing speed (reads per tick), risk/reward choices |
| **Accuracy** | Ball placement quality | Throw placement within catch window |
| **Arm Strength** | Raw power and velocity | Deep throws, tight windows, required for certain throw types |
| **Touch** | Velocity variation | Soft passes, lobs over defenders, arc control |
| **Pocket Patience** | Willingness to hold | Time budget before checkdown/scramble |
| **Poise** | Performance under pressure | Resisting accuracy penalties from pressure |
| **Improvisation** | Off-script playmaking | Scramble decisions, finding receivers outside structure |
| **Release** | Throw quickness | Time from decision to ball release |
| **Mobility** | Movement in/out of pocket | Scramble speed, evading rushers |

### 4.2 Offensive Line Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Pass Block** | Sustaining blocks vs. rushers | Time provided in pocket |
| **Run Block** | Creating movement at POA | Gap creation, second-level climbing |
| **Strength** | Raw power | Bull rush defense, double teams |
| **Anchor** | Holding ground | Resisting power moves |
| **Footwork** | Lateral movement | Mirroring speed rushers |
| **Awareness** | Recognizing threats | Stunt pickup, blitz recognition |
| **Sustain** | Maintaining blocks | How long blocks last |
| **Pull** | Ability to pull/trap | Power/counter schemes |

### 4.3 Defensive Line Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Pass Rush** | Beating blockers to QB | Generating pressure/sacks |
| **Run Stuff** | Stopping the run | Gap control, tackle for loss |
| **Power Move** | Bull rush, push/pull | Interior penetration |
| **Finesse Move** | Spin, swim, rip | Edge rushing, counters |
| **First Step** | Initial burst | Getting off the snap |
| **Strength** | Raw power | Holding point of attack |
| **Pursuit** | Chasing plays | Backside run defense |
| **Block Shed** | Disengaging | Getting off blocks to make plays |

### 4.4 Linebacker Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Tackling** | Bringing down ballcarrier | Tackle success rate |
| **Pursuit** | Chasing plays sideline to sideline | Run support angles |
| **Play Recognition** | Reading offense | Filling correct gaps |
| **Zone Coverage** | Covering areas | Defending zones |
| **Man Coverage** | Covering players | Defending TEs, RBs |
| **Pass Rush** | Rushing the QB | Blitz success |
| **Block Shed** | Getting off blocks | Making plays vs. run |
| **Instincts** | Reading QB/RB eyes | Anticipating routes, cuts |

### 4.5 Defensive Back Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Man Coverage** | Staying with receivers | Route coverage |
| **Zone Coverage** | Covering areas | Reading QB, jumping routes |
| **Press** | Jamming at LOS | Disrupting timing |
| **Ball Skills** | Making plays on ball | Interceptions, PBUs |
| **Tackling** | Stopping after catch | Limiting YAC |
| **Speed** | Straight-line speed | Deep coverage |
| **Acceleration** | Getting to top speed | Closing on routes |
| **Agility** | Change of direction | Mirroring receivers |
| **Reaction** | Response time | Breaking on ball/routes |
| **Awareness** | Understanding routes/schemes | Anticipating breaks |

### 4.6 Wide Receiver Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Route Running** | Quality of routes | Separation creation |
| **Release** | Getting off press | Beating jam |
| **Speed** | Straight-line speed | Deep routes |
| **Acceleration** | Burst | Separation on breaks |
| **Agility** | Change of direction | Sharp cuts |
| **Catching** | Securing the ball | Catch success |
| **Catch in Traffic** | Catching with contact | Contested catches |
| **Spectacular Catch** | Difficult catches | Diving, one-handed |
| **YAC** | Yards after catch | Breaking tackles, elusiveness |
| **Run Block** | Blocking for run game | Perimeter blocking |

### 4.7 Running Back Attributes

| Attribute | Description | Primary Use |
|-----------|-------------|-------------|
| **Speed** | Straight-line speed | Breakaway runs |
| **Acceleration** | Burst | Hitting holes |
| **Agility** | Change of direction | Cuts, jukes |
| **Vision** | Reading blocks/holes | Finding lanes |
| **Elusiveness** | Making tacklers miss | Broken tackles |
| **Power** | Running through contact | Short yardage |
| **Ball Security** | Holding onto ball | Fumble avoidance |
| **Catching** | Receiving ability | Check-down targets |
| **Pass Block** | Protection | Blitz pickup |
| **Patience** | Waiting for holes | Zone scheme running |

### 4.8 Tight End Attributes

Combination of OL blocking attributes and WR receiving attributes, weighted by TE type.

### 4.9 Special Traits

Traits provide situational bonuses. Examples:

| Trait | Bonus | Triggers When |
|-------|-------|---------------|
| **Ball Hawk** | +15 to INT attempts | Defending passes in zone |
| **Clutch** | +10 to all rolls | 4th quarter, close games |
| **High Motor** | +5 to pursuit | Every pursuit situation |
| **Pass Swatter** | +20 to tip attempts | D-lineman batting passes |
| **Press Specialist** | +15 to press | Jamming at line |
| **Reliable Hands** | +10 to catch | All catch attempts |

---

## 5. PRE-SNAP PHASE

### 5.1 Coverage Shell Recognition

```
QB COVERAGE READ:

Roll: d100 + (QB Awareness ÷ 5) + (QB Football IQ ÷ 5)

vs.

Target: 50 + (Defensive Disguise Rating) + Complexity Modifier

Complexity Modifiers:
  Basic shell (Cover 2, Cover 3): +0
  Rotated shell: +10
  Heavy disguise (late rotation): +20
  
SUCCESS RESULTS:
  Beat by 30+: Perfect read (knows exact coverage)
  Beat by 15-29: Good read (knows shell type)
  Beat by 0-14: Adequate read (knows MOFO/MOFC)
  
FAILURE RESULTS:
  Miss by 1-14: Partial read (uncertain)
  Miss by 15-29: Misread (thinks wrong shell)
  Miss by 30+: Complete misread (inverted understanding)
```

### 5.2 MOFO/MOFC Identification

Modern QB reading starts with identifying the safety structure:

```
MOFO (Middle Of Field Open):
  - Two high safeties
  - Typically Cover 2, Cover 4, or Cover 6
  - Vulnerable to middle of field
  
MOFC (Middle Of Field Closed):
  - Single high safety
  - Typically Cover 1, Cover 3
  - Vulnerable to sidelines
```

### 5.3 Blitz Recognition

```
BLITZ RECOGNITION:

Roll: d100 + (QB Awareness ÷ 5) + (Center Awareness ÷ 5)

vs.

Target: 50 + (Blitz Disguise Rating)

Disguise Ratings:
  Standard blitz (LB walked up): +0
  Zone blitz (dropping lineman): +15
  Delayed blitz: +20
  0-blitz from coverage shell: +25

SUCCESS: Hot route available, protection adjusted
FAILURE: Free rusher potential
```

### 5.4 Audibles

```
AUDIBLE CHECK:

If QB has correct read AND play has audible option:
  
  Roll: d100 + (QB Football IQ ÷ 5)
  
  vs.
  
  Target: 50 + (Defense Adjustment Speed)
  
SUCCESS: Audible executed, play advantage
FAILURE: Audible executed but defense adjusts (neutral)

CRITICAL FAILURE (miss by 30+): 
  Audible miscommunication, possible penalty or busted play
```

---

## 6. OFFENSIVE LINE VS. DEFENSIVE LINE

### 6.1 Gap System

```
GAP ASSIGNMENTS:

        LT    LG    C    RG    RT    
          \    |    |    |    /
     D     C    B    A    A    B    C     D    
                    |
               (Center)

Gap Names:
  A Gap: Between center and guard
  B Gap: Between guard and tackle
  C Gap: Outside the tackle
  D Gap: Outside tight end (edge)
```

### 6.2 Blocking Schemes

#### Zone Blocking

```
ZONE SCHEME:
  - All linemen move in same direction
  - Block whoever enters your zone
  - Creates multiple potential holes
  
RB Vision Dependency: HIGH
  - RB must read blocks and find lane
  - Cutback lanes available if defense overflows
  
Resolution:
  For each gap, check if defender maintains gap integrity
  Roll: Defender Gap Discipline vs. OL Zone Execution
```

#### Gap/Power Blocking

```
GAP SCHEME:
  - Specific man assignments
  - Pulling guards/tackles
  - Double teams at point of attack
  
RB Vision Dependency: LOW
  - Designed hole
  - RB hits it decisively
  
Resolution:
  Individual blocker vs. defender matchups
  Each engagement resolved separately
```

### 6.3 Run Blocking Resolution

```
RUN BLOCK ENGAGEMENT:

For each gap in the play design:

1. Identify matchup (OL vs. DL or LB)

2. Roll: d100 + (OL Run Block ÷ 5) + (OL Strength ÷ 5)
   
   vs.
   
   Roll: d100 + (DL Run Stuff ÷ 5) + (DL Strength ÷ 5)

3. Apply scheme modifiers:
   Double team: +20 to OL
   Pulling blocker in space: -10 to OL, +10 to defender
   
4. Results:
   OL wins by 20+: Defender driven back, hole opens wide
   OL wins by 1-19: Defender sealed, hole exists
   Tie: Stalemate at LOS
   DL wins by 1-19: Penetration, hole closes
   DL wins by 20+: TFL opportunity, defender in backfield
```

### 6.4 Second-Level Climbing

```
CLIMB TO LINEBACKER:

Triggers when OL wins first-level block by 10+:

Roll: d100 + (OL Awareness ÷ 5) + (OL Sustain ÷ 5)

vs.

Target: 50 + (LB Play Recognition ÷ 5)

SUCCESS: LB engaged, clean lane for RB
FAILURE: LB free to make play
```

---

## 7. PASS RUSH VS. PROTECTION

### 7.1 Individual Pass Rush Matchup

```
PASS RUSH ENGAGEMENT:

Each tick, resolve each rusher vs. blocker:

Roll: d100 + (DL Pass Rush ÷ 5) + Move Modifier

vs.

Roll: d100 + (OL Pass Block ÷ 5) + (OL Footwork ÷ 5)

Move Modifiers:
  Speed rush: + (DL First Step ÷ 5)
  Power rush: + (DL Power Move ÷ 5) + (DL Strength ÷ 5)
  Finesse (spin/swim): + (DL Finesse Move ÷ 5)
  Counter move: +15 if previous tick was stalemate

Results per Tick:
  Blocker wins by 15+: Rusher reset, starts fresh next tick
  Blocker wins by 1-14: Rusher contained, no progress
  Tie: Slight pressure, -5 to QB accuracy if all matchups are ties
  Rusher wins by 1-14: Rusher gaining, blocker sliding
                       (SPLIT at 5 — see the note below)
  Rusher wins by 15+: Rusher wins rep, pressure/hit next tick
```

> **CONSEQUENCE OF §7.2's AMENDMENT (July 2026, ADR-033) — the 1–14 row is now two bands.**
> §7.2 no longer treats a rusher who has merely gained ground as pressure, so this row had
> to distinguish *beaten* from *losing*. The boundary is **5**, and it was **not invented
> for this table** — it is `resultTierLadder`'s `SUCCESS` boundary, the same tier scale
> every check in the game is read on, which this table already agreed with at 15
> (`STRONG_SUCCESS`), 1 (`MARGINAL_SUCCESS`) and −15 (the boundary between `passRush.bands`'
> own `BLOCKER_CONTAINS` and `BLOCKER_RESETS` rows — not a `resultTierLadder` floor; see the
> July 2026 re-banding below for why that distinction now matters).
>
> | band | margin | tier | reading | pocket floor |
> |---|---|---|---|---|
> | `RUSHER_WINS_REP` | 15+ | `STRONG_SUCCESS` | past him and travelling | COLLAPSING |
> | `BLOCKER_BEATEN` | 5–14 | `SUCCESS` | leverage won; the blocker is recovering, not controlling | PRESSURE |
> | `RUSHER_GAINING` | 1–4 | `MARGINAL_SUCCESS` | gained a step; the blocker is still in front of him | **CLEAN** |
>
> Both bands advance the pressure counter identically (+1, no reset), so the counter cannot
> tell them apart and the whole measured effect belongs to the status map. This also makes
> the two mechanisms agree for the first time: the floor says *one* tick of gaining is not
> pressure, the counter says *three* ticks of it is — **a rusher who gains ground every tick
> is still pressure, he just has to actually do it.** Previously the floor short-circuited
> the counter and that sentence was unreachable.
>
> **`passRush.bands` is a SEPARATE table from `resultTierLadder` and the July 2026 ladder
> re-banding below (ADR-052/ADR-053) does not move it.** `RUSHER_WINS_REP`'s floor of 15 is
> unaffected by the ladder gaining eight new outer rungs, and so is every number in this
> section — confirmed both by inspection (`passRush.bands` was not touched by that change)
> and by direct computation: `P(margin ≥ 15)` on the raw triangular d100−d100 distribution
> is fixed by the roll alone and is invariant under any re-partition of the ladder above 15.

> **pocket-1 (ADR-089 step 1, behind the switch; not the default until step 11)**
>
> Nothing in this section runs by default. It runs only when the tunables carry a `pocket-1`
> block and its rules stamp, and `DEFAULT_TUNABLES` carries neither, so default play is the
> table above, unchanged. The switch is read once a play (`sim/pocketRules.ts`), from closed
> sets only: no block and no stamp is `legacy`; `passRush.beatClock` (with or without its push
> window) plus `passRush.approach` plus an `engineRules { name, overlayDigest }` stamp is
> **shape S**; `passRush.repClock` plus `passRush.approach` plus the stamp is **shape L**. Any
> other mix (both clocks, a clock without the card, the card without a clock, a block without a
> stamp, a stamp without a block, a name that is not `pocket-1` or `pocket-1.<step>`, an empty
> digest) is refused before a die is thrown. A `pocket-1` pass play copies the stamp's name and
> digest onto `PLAY_START`'s payload as `rules`; a `legacy` play has no `rules` key. **Every value
> below is provisional** (ADR-089 §4.1: both shapes are built at step 1, and one shape and its
> value are chosen at step 5b; none is an ADR-061 candidate).
>
> **Shape S, the breaking time** (`resolve/beatClock.ts`). Each blocked rep is still drawn once
> (ADR-059), with latent margin m. Right after it, one uniform `U = 1 - next()` in (0, 1] is drawn
> on the fork `rush/beat/<the rep's rngLabel>` and published as a `pass_rush_beat` CHECK (die
> `uniform`, raw and total U, margin m and its tier, no attributes tested, `rollRef` the rep's
> `rngLabel`). The breaking time is
>
> ```
> T = theta * exp(-beta * m / 41) * (-ln U)^(1/k)
>     theta 11 s, k 2, beta 0.5            (all provisional)
> ```
>
> and the block is beaten on the first tick at or after T, or never in the play when T is past
> `clock.maxTick`. T is computed with `Math.exp`, `Math.log` and `**`, the first such math on a
> play path, and is never published: it reaches the stream only through the tick it picks (first
> tick at or after T, to within 1e-9 of a tick), so a runtime whose `Math.log` differs by an ulp
> can move a beat only when T lands within that of a tick boundary. **No per-tick jitter die is drawn under S** (an amendment to ADR-059, noted
> there). Each tick reports a margin set by the beat, through the same bands and counter table
> as the rows above: `min(0, m)` before the beat tick, and `max(15, m)`, RUSHER_WINS_REP, from the
> beat tick on. That tick's `pass_rush_tick` CHECK carries no `roll` and no `opposedRoll`, and its
> `rollRef` names the beat. On the beat tick the threat is built once by `threatFromWonRep`, with
> the travel table unchanged, and its `rollRef` is the beat's label.
>
> **The push window (shape S only, `passRush.beatClock.pushWindow`).** A POWER rep whose latent
> margin is 1 to 14 (provisional) shows the bull rush before it breaks. With t_b its beat tick, it
> reports `min(m, 4)`, RUSHER_GAINING, on t_b - 1.0 s (the length is provisional), and
> `max(m, 5)`, BLOCKER_BEATEN, on t_b - 0.5 s. A window tick before the play's first tick is
> dropped. The window's length must be a whole number of tick steps, at least two, so its first
> tick is a played tick before its second; any other length is refused before a die is thrown. The 4, 5 and 15 are not dials: they are read from `passRush.bands` (BLOCKER_BEATEN's
> floor less 1, BLOCKER_BEATEN's floor, RUSHER_WINS_REP's floor). The window throws no die.
> S without the window is an information arm only.
>
> **Shape L, the gradual clock** (`passRush.repClock.fullExpressionSeconds`, R). It uses today's
> dice and fork labels; only the reported margin changes:
> `margin_t = round(min(t, R) * (repMargin + jitter_t) / R)`. R is 5 s (provisional), and 8 s is
> the priced point. From t >= R it is today's tick; a play ends at 6.0 s, so at R = 8 every
> margin stays capped below today's.
>
> **The approach card** (`passRush.approach`, published as `RUSH_THREAT.approach`). It is
> computed once, when a threat is built, with no die, taking the first row that fits:
>
> | engine facts | approach |
> |---|---|
> | origin UNBLOCKED, or a pickup BLOWN_UP | FREE |
> | a looper the line never touched (LOOPER_FREE), or a twist's penetrator | THROUGH |
> | a man somebody got a hand on (RAN_THROUGH, LATE_EXCHANGE) | ARC if EDGE, THROUGH if INTERIOR |
> | won rep, EDGE, SPEED or FINESSE | ARC |
> | won rep, POWER, latent margin 1 to 14 (the card's range, provisional): under S, the range alone; under L, the range and BLOCKER_BEATEN reported before RUSHER_WINS_REP (ADR-089 Appendix F, F1 option (b)) | PUSH |
> | any other won rep (under L, also a POWER rep of 15 or more, or one not BEATEN before its win) | THROUGH (ARC if EDGE) |
> | a matchup not beaten | BLOCKED (never on a threat) |
>
> At step 1, free runners keep today's timing with these labels; step 3 changes their timing, not
> their labels.
>
> **pocket-1.s3 (ADR-089 step 3, behind the switch; measured, not the default).** Three more blocks, each
> optional and each refused when malformed or mixed wrongly, never ignored: `blitzPickup.freeRun`
> (the free-run clock, §7.4 below), `blitzPickup.lateBlock` (the late, weak block, below) and
> `pocket.climbLane: "FRONT"` (§7.2's climb lane reads no FRONT threat). An s3 pass play needs the
> snap picture on its calls (`PlayCalls.snap`, ADR-090 S5) and is refused before a die without it.
> The **late block**: a man somebody got a hand on (RAN_THROUGH, a LATE_EXCHANGE whose looper had a
> blocker) is not a free runner but is blocked from `t_e` (1.0 s) and weakly (`w` 0.1) by the man
> who touched him, with m the touching CHECK's margin turned round. Under S one uniform is drawn on
> `rush/beat/<the touching CHECK's rngLabel>` after every pickup and stunt CHECK, published as a
> `pass_rush_beat` CHECK whose `rollRef` is the touching CHECK, and
> `T = t_e + w * theta * exp(-beta * m / 41) * (-ln U)^(1/k)`; from `t_e` each tick is a dieless
> `pass_rush_tick` naming it (0 before the beat tick, `max(15, m)` from it), with no push window and
> no rep, step-1 beat or `:jitter` die. Under L (petition P17) there is no beat: from `t_e` each
> tick draws two d100s, `rush/t<tick>/<rusherId>:late` and `rush/t<tick>/<toucherId>:late:<rusherId>`
> (the toucher's die names the man he blocks, so no label repeats), jitter as today's tick, and
> margin `round(min(t - t_e, w R) (m + jitter) / (w R))`, published as a rolled `pass_rush_tick`
> whose `rollRef` is the touching CHECK, with no rep and no `:jitter` die. Beaten (S: the beat tick;
> L: a RUSHER_WINS_REP tick), his threat keeps his origin, names the touching CHECK, takes the row-3
> approach above and travels as a won rep does from that tick. Under a bundle with the
> free-run block every `RUSH_THREAT` publishes `distanceYards` and `closingSpeed`, both or neither
> (petition P5): a free runner the clock timed carries the clock's pair (his path from his snap
> spot, over his whole time from the snap), a won rep and a beaten late block the nominal pair, and
> a free runner on today's set time neither. Legacy, s1 and s2 publish neither.
>
> **pocket-1.s4 (ADR-089 step 4, built behind the switch; P6, P7 and P8 in contracts
> since `3e385e4` and on the stream since the lift `09a269f`; measured at step 4,
> ADR-089 Appendix I; not the default).** Two more blocks: `pocket.contact` (the arrival
> contest) and `throwExec.motion` (the throwing motion). Since the lift the engine
> writes the stream shapes below, and the gate stays: a test that withholds P6, P7 or
> P8 (`pocketRulesUnder`) still has every bundle carrying either block refused before a
> die. The rules: **throw first, FIGHT only.** The throw checks run before contact, as
> today; a throw on a tick with a threat ARRIVED is a hit, `QB_HIT` ARRIVAL (P7), with no contest.
> The automatic sack (§7.2) becomes the **arrival contest**, under the sack's own condition: the
> arrived threats resolve in the grid's order (`etaTick`, then the priority alignment, then the
> lower PlayerId). The play's first contact is a rated CHECK `arrival_contest` (P6) on
> `rush/t<tick>/<rusherId>:contest`: two d100s, the rusher's (tackling/5 + speed/5) on that label
> then the quarterback's (strength/5 + agility/5) on his own, `rush/t<tick>/<quarterbackId>:contest:<rusherId>`
> (one label a roll, ADR-004), at most one approach tilt (BEHIND or NEVER: rusher +10,
> the quarterback's agility not read; a seen PUSH or BLOCKED: quarterback +20, the rusher's speed
> not read; the free-run clock: rusher +10), RUSHER_SACKS at a margin of `boundary` (5) or more,
> else QB_SHEDS. Any contact after the play's first shed is the **second arrival**, one d100 on
> `:contest2`, RUSHER_SACKS at 16 or more (0.85 at target 15). RUSHER_SACKS is the sack: a
> `QB_HIT` SACK naming the CHECK stands right after it (its approach, from and `seen` on the stream;
> a sack with no contest, as under rules without the contact block, writes none), and the box
> score credits it to that CHECK's rusher. QB_SHEDS writes `QB_HIT` SHED
> naming the CHECK and puts his existing threat back (PUSH 1.0 s, every other approach 0.5 s; no
> new rep, beat or tick die), published DELAYED; the tick's threat list, its nearest arrival, the
> status read on it and what forces him are then rebuilt before §7.2's move branch (no second
> `POCKET_STATUS`). A man whose ARC threat was live when the quarterback stepped up comes from
> BEHIND from that STEP_UP on. The **motion**: the ball leaves at the decision tick plus
> `rho = rho0 - (release - 70) / rhoD` (0.3 s and 400; the quarterback's `release` rating), written
> as `THROW.releaseSeconds` (P8) on every aimed throw (no throwaway, no motion after an escape). The
> earliest rusher not ARRIVED whose contact time is at or before the release, compared in whole
> milliseconds, is `QB_HIT` THROWING, and the throw takes the IMMEDIATE accuracy row with today's
> poise refund; the ball still goes. Under ADR-089 step 7's step-up sized by the drop
> (`stepUpSizing`), and only there, a man not yet ARRIVED whose contact time is at or before the
> decision tick, compared in seconds, races no throw on that tick: the sizing's walk (0.7 s in
> shotgun, AM-20, CHOSEN) can move a man off the half-second grid, and on the filed delays nothing
> else puts a man not ARRIVED at or before a tick, but a beat drawn at the snap with u = 1, which
> lands exactly on a tick: the bound skips him under the leaf, and elsewhere step 4's race writes him
> THROWING at his own tick, as it has since step 4. The release stays in whole milliseconds, the
> contract's only millisecond comparison. Without the leaf the race is the one above, so every
> earlier stream replays (MEASURED: compared in whole milliseconds on every rule set, the bound moved
> `POCKET_1_S5A_PINS`' F2 and F4 on the gen league, each by one hit whose contact fell in its tick's
> own millisecond though after the tick). A rusher's contact time (D21) is his free-run time; or the breaking time (shape
> S's beat, or shape L's crossing of RUSHER_WINS_REP's margin between the tick before the win and
> the win's) plus his travel; plus every DELAYED wait he served. Every `QB_HIT` carries his
> approach, where he came from (FRONT, SIDE or BEHIND), `seen` and his contact time. Kind T, today's
> line plus contact (the stamp, the approach card and the contact block and nothing else), plays
> today's stem and count read and reads every contact time on the published half-second grid. The
> only new dice are `:contest` (the rusher's and the quarterback's `:contest:<rusherId>`) and
> `:contest2`.
>
> **pocket-1.s5a (ADR-089 step 5a, built behind the switch; measured on the clean bench at step 5a,
> arm E9, ADR-089 Appendix J, and on the league at step 6, arm F5, Appendix K; not the default).** One
> more block, `pocket.cleanPocket` (his count's clean-pocket checklist and the drop floor, §4.6; AM-9's
> readings), read on shapes S and L only and refused under `legacy`, on kind T and without its
> stamp. The engine calls `sim/cleanPocket.ts` only when the rules carry it, so `legacy`, every
> `pocket-1.s1` to `.s4` bundle and kind T play exactly as before. **The drop floor:** before the
> first read's floor no aimed pocket throw is decided and no checkdown look is taken, pressured or
> clean; the floor is read once, from the depth class of the first read's route as run at the snap
> (after any hot conversion, guardian C9): QUICK 1.0 s, SHORT 1.5 s, INTERMEDIATE and DEEP 2.0 s. A
> screen (that route's declared `airYards` below 0: `BUBBLE_NOW` and `RB_SLIP_SCREEN` today) has
> none. Throws on the run are not bound; every pocket throwaway already waits for 2.0 s; a pressured
> must-act before the floor goes to today's movement pick. **What starts it (D26):** his count
> spent or his reads spent, at or past the floor; what forces him is today's. **The clean expiry:**
> that, while he is not forced and has not escaped, on a tick whose published `POCKET_STATUS` is
> CLEAN and which ran no arrival contest (item g, guardian C2). On it: **(a)** anyone at the normal
> bar throws, today's roll, rank push included; **(b, D23)** today's checkdown look, then the
> candidates cut to men at 30 or more and today's decision roll on `t<tick>:decision`; the
> desperation throw at 25 is not taken, and nobody at 30 goes on to the pick; **(c, D27)** the one
> ranked pick between MOVE (offered once a play, with the climb lane open by step 3's FRONT rule
> and step-ups under 2) and ESCAPE, at today's appeals at urgency 0 by definition (a tick whose
> published status is CLEAN is an unhurried tick; the Orchestrator's ruling on D27, pending the
> owner's card: from `pocket-1.s2` on, `arrival.pressureWithinSeconds` is 1.0 while
> `pocketMovement.urgencyHorizonSeconds` stays 1.5, so a threat 1.0 to 1.25 s out publishes CLEAN
> although the forced pick's rule would compute its urgency as 1; the clean pick does not read it,
> the forced pick is unchanged, and calibration counts such picks, reported and never graded),
> today's band die and rank clamp, one d100 on
> `movement/t<tick>:clean`, published as a `pocket_movement` CHECK of today's form (guardian C1).
> With one option offered the die is still drawn and the band decides nothing (guardian C4); with
> none, no die and today's end of tick. **(d) MOVE** is today's climb in full (`QB_DECISION`
> STEP_UP, every live man into the BEHIND-for-ARC set, every EDGE threat delayed 1.0 s and
> published DELAYED, one tick), then his reads restart at the first read and his count becomes the
> move tick plus one tick plus the reset (1.0 s, D33), rounded to the tick. Only the read pointer
> and the progression's read count restart; the play's `r<n>` and `a<n>` label counters keep
> counting (guardian C8). Each read-order receiver past his break (his route's rep resolved and the
> tick at or past his break) gains a window bump for the rest of the play, TRAILING +10 and EVEN +5
> (IN_FRONT none, D25), added to his base inside the decayed openness before the clamp; it never
> writes the contest position, and a misread's delta cancels it. **(e) ESCAPE** is today's escape
> roll on `movement/t<tick>:scramble`, at urgency 0 by the pick's own rule (its target 50 plus 10
> for each live EDGE threat, with no urgency term; a forced escape computes its own, as today): ESCAPED today's scramble (`QB_PURSUIT`, `QB_DECISION`
> SCRAMBLE), CONTAINED the escape's own HOLD (he may break out again at a later clean expiry),
> CAUGHT today's caught-escape sack. **D23 on the run:** after a clean break-out the desperation
> throw at 25 is not taken; the normal-bar throw on the run stays. There is no clean HOLD and no
> in-pocket clean throwaway: with MOVE or ESCAPE on, the pick always acts. Each part has its own
> switch (`d23`, `move`, `bump`, `breakOut`, `d23OnRun`, and the floor's presence); with every part
> off and no floor the block plays today's count. The three read-system budget deltas the 5a fit
> sets stay the existing leaves `qb.readSystem.<system>.budgetDeltaSeconds`. **Dice:** the only new
> family is `game:<id>/play:<n>/movement/t<tick>:clean`, at most once a tick, only on a clean
> expiry, never on a tick with a `:movement` die or a `:decision` die (guardian C3, C7). Every
> other die a clean play draws reuses an existing family (`t<tick>:decision/quality`,
> `t<tick>:checkdown:<id>:read`, `t<tick>:r<n>:<id>:read`, `t<tick>:a<n>:<id>:anticipation`,
> `movement/t<tick>:scramble`, the carrier's `scramble`, the rush ticks), and a label is drawn at
> most once a play (guardian C10). Not drawn at 5a: `t<tick>:deadline`, `t<tick>:drill:<id>`,
> `:contact`, `:dodge` and `:alarm`. The floor, the restart, the reset and the bump draw nothing.
> No event kind and no payload field is added: the debug printout marks the pick's
> `pocket_movement` line "(clean pocket)", read from its die's label alone.
>
> **pocket-1.s5b (ADR-089 step 5b, behind the switch; not measured, not the default).** `pocket-1.s5a`
> with the block clock the filed rule picks (`passRush.beatClock` for shape S or `passRush.repClock`
> for shape L at the winning point), the contest boundary still 5. No engine change: it plays the
> s5a rules above on that clock, under its own stamp.
>
> **pocket-1.s6 (ADR-089 step 6, built behind the switch; its bundle recorded at `b67e8c3` and
> measured at step 6, ADR-089 Appendix K; P9 to P12 in contracts since `d9596ce` and P20 since
> `ce6abaf`, so only the unseen answer is refused, until P21 is lifted; not the default).** One more
> block, `pocket.outs` (his outs, ADR-089 §4.6 e and f and §4.7), one leaf a part, each on or
> off for an arm, and each of the owner's options behind a leaf. It is overlay only, never in
> `DEFAULT_TUNABLES`, read on shapes S and L only and refused under `legacy` and on kind T. The
> engine calls `sim/outs.ts` only when the rules carry it, so `legacy`, every bundle before
> `pocket-1.s6` and kind T play exactly as before, and a block with every part off plays step 5a's
> outs. Its rules are written where they act: the throwaway rule in §7.2, the escape cap and the
> spent case in §8.7, and the rest in §8.8. Since the step-6 lift (`3ae42a2`) the engine writes the
> stream shapes those notes describe, and of step 6's petitions only P21 is not lifted, so a
> block carrying the unseen answer (`caughtSeen` `UNSEEN_IF_UNREGISTERED`, §8.8) is refused before
> a die; step 7's first half asked P21, and its text is in contracts since 3dfccc1. Since its bundle was recorded at `b67e8c3` (`POCKET_1_S6_DIGEST`
> `fnv1a:63141794`), calibration's `rulesTunables` builds the name, so a run, an export or a save
> may name `pocket-1.s6`, and a save is stamped `pocket-1.s6@fnv1a:63141794`.
>
> **pocket-1.s7 (ADR-089 step 7, built behind the switch in two halves; not recorded, not measured,
> not the default; the texts of P13, P14, P15 and P21 in contracts since `3dfccc1` and of P22, P23
> and P24 since `995805a`, every step-7 flag false until the lift, so every leaf that waits on one
> is refused before a die).** Two more blocks, one leaf a part, each part on or off for an arm:
> `pocket.sight` (his sight, the first half, step-7 plan §2.1 to §2.9: the registration, the alarm
> and its tables, the sidestep, the slide, D15's tie, the step-up sized by the drop, the contact
> choice and the rating signs) and `pocket.feel` (his feel, the second half, §2.12 to §2.15: his
> guess from `pocketFeel`, his feel for the tackle box, the hemmed-in pick and the grounding
> answer). Both are overlay only, never in `DEFAULT_TUNABLES`, read on shape S with its push window
> and, since the lift for shape L (`315003a`), on shape L, and refused under `legacy`, on kind T, on
> shape S without the push window and without the stamp. The feel block is refused without the sight block (his guess is of a man he
> has registered), either block without the outs block (step 7 builds on step 6), and his feel for
> the box and the grounding answer without the hemmed-in pick. The blocked catcher's `seen` (step
> 6's `caughtSeen`, §8.8) agrees with a live man's by registration (ruling G): under a registration
> that rolls (LOOKS or ONE_ROLL) a man he has not registered is unseen, so SEEN is refused with
> either, and the unseen answer is refused on a tree whose sight block carries any other
> registration. The engine calls `sim/sight.ts`, `sim/feel.ts`, `sim/hemmed.ts` and
> `sim/grounding.ts` only when the rules carry a part, so `legacy`, every bundle of steps 1 to 6,
> kind T and a block with every part off (the feel at the truth) play exactly as before. Its rules
> are written where they act: his sight and what reads it in §7.2; his reactions (the alarm, the
> slide, the sidestep, the step-up's size, the contact choice and the signs), then his feel, the
> hemmed-in pick and the grounding call, in §8.7.
>
> **Before the lift.** `step7Gate` (`sim/pocketRules.ts`) refuses, leaf by leaf and before the
> first die: LOOKS, ONE_ROLL, the alarm and the contact choice while P13 is out; the slide while P14
> is; the sidestep while P15 is; his guess from `pocketFeel` and his feel for the box while P22 is;
> the hemmed-in pick while P24 is; and the grounding answer CALL while P23 is. ONE_ROLL waits on
> P13r and P21r too (ruling F; their texts are not in contracts), and the unseen answer on P21
> (§8.8's step-6 note). No game puts a step-7 record on a stream before the lift: a test may play
> fixture plays through `simulatePassPlayWith` with the petitions it names and a `Step7Recorder`,
> which takes the records the stream cannot carry yet (each `pocket_sense`, `pocket_feel` and
> `box_feel` CHECK and each SLIDE_POCKET or SIDESTEP decision, with the place each would stand), and
> without one the log refuses each by name (`PetitionNotInContractsError`). The look target and
> J10's one-roll target are set after the lift, before any step-7 arm plays and before
> `pocket-1.s7` is recorded, by M7 on H0's streams, generated league, seed set 1: the value that
> puts the EARLY share of FRONT and SIDE threats nearest 0.90, threat-weighted, ties to the lower,
> one value for both leagues (CHOSEN, AM-20 `target`). Until then calibration's
> `POCKET_1_S7_LOOK_TARGET` and `POCKET_1_S7_ONE_ROLL_TARGET` are unset, every block that reads one
> is refused before it is built, and `rulesTunables` refuses the name `pocket-1.s7`, which is not in
> `ENGINE_RULES` until its digest is recorded. The bundle carries every part: LOOKS at the target,
> the feel at the recommended answers (`pocketFeel` for the tackle box, the grounding CALL, the
> guess read to the tenth) and step 6's outs with the unseen answer.
>
> **On shape L, the gradual clock (ADR-089's relocated 5b, AM-22 and its design note for L; built
> at `0da03b4` to `5c3a954`, revised at `e7ff104`, lifted at `315003a` once P25r was in contracts;
> the contact site offers no sidestep against a man the tick's line battle reset, `7230231`).**
> Step 7 reads threats (a threat's time, its approach and its record), and a threat is built the
> same way on both shapes, so the looks, the alarm, the guess, the slide off a live threat, the
> sidestep, the step-up, the contact choice, the hemmed-in pick and the grounding call run on L as
> written. The one difference is the bull rusher (PUSH). On S he is registered EARLY with no look
> (under the one roll, with no roll) at his push window's first report; L has no push window, and
> the owner ruled (2026-12-18) that on L he is looked for like any other rusher, at his threat's
> creation and at the top of each later half-second tick, and under the one roll draws the one roll
> at his threat's creation like anyone. On L no slide delay is owed at a threat's creation. An
> earlier rule registered him at his block's first BLOCKER_BEATEN report; on league plays 93% to
> 99.7% of those registrations came to nothing, and it was set aside. The pocket status reads L's
> rising margin before any win, so on L the pocket reads PRESSURE sooner than on S, with fewer clean
> expiries and earlier read penalties: the clock's doing, not a fault (the L points' records label
> the clauses this moves). Under question 1's answer, Today, the relocated 5b's first pass read the
> pocket worse than CLEAN on about 65 of 100 dropbacks at R = 8 on the generated league, about twice
> the charted rate, so on L's win questions 1, 3 and 16 went back to the owner (AM-10 `ifL`).
>
> **The order inside a tick** (AM-20 `tick`), each step at a named seam, the same on every arm that
> carries the part:
>
> 1. the top-of-tick looks, after the tick's threat list is built and before `POCKET_STATUS`, the
>    nearest remaining time first, then the rusher's id;
> 2. the line battle, the CHECKs of the beat looks drawn in it emitted after it, in the order of the
>    remaining time and then the rusher's id;
> 3. must act's registered part and the grade of the man who sets it, before the reads, so a LATE
>    man costs his read on the tick he is registered;
> 4. the reads and the throw checks, as today;
> 5. the contact site: each arrived man in the grid's order, his `:contact` pick, then FIGHT (his
>    contest), THROWAWAY (the ball goes and the loop ends) or SIDESTEP (the dodge);
> 6. the picks: must act's `:movement` pick when he is forced (each alarm due folds into it, D36);
>    otherwise each alarm due, one at a time in D36's order; then LANE's run (§8.7's step-7 note);
>    then the clean pick, or the hemmed-in pick in the spent case's place;
> 7. a SIDESTEP's contest, when picked, which counts as the tick's contest.
>
> The looks and the guess draw on a fork of their own, `playRng.fork("sight")` (CHOSEN, AM-20
> `labels`), so no existing draw moves; the alarm, the contact choice, the box feel, the hemmed-in
> pick, the officials' roll and the hemmed-in drill draw on the movement fork, and the dodge on the
> rush fork. Under the full `pocket-1.s7` no label is drawn twice in a play, so no `RollDetail`
> appears twice (R-4, `test/rollAccounting.test.ts`).

> **KNOWN ISSUE (logged July 2026, Phase 1 slice) — term asymmetry.**
> The rusher above carries two-to-three attribute terms (`Pass Rush` plus a move
> modifier, and a power rush adds both `Power Move` *and* `Strength`) against the
> blocker's two (`Pass Block`, `Footwork`). An evenly-rated matchup therefore favours
> the rush by roughly 15 points **structurally**, before any dice are thrown — on the
> literal formula every pocket collapses inside 1.5s.
>
> The engine currently absorbs this in a named tunable
> (`TUNABLES.passRush.blockerStructuralAdvantage: +15`, marked `INTERPRETATION`,
> settable to 0 to recover the formula as written). That is a **holding position, not a
> ruling.** Phase 3 must deliberately choose between adding a real blocker term
> (`Anchor` or `Strength` — what a human reading the two lists would say is missing, and
> which restores symmetry in attributes rather than in a constant) and keeping the flat
> term. See `docs/decisions/CALIBRATION-BACKLOG.md` §3.

> **DERIVED MECHANIC (July 2026, CALIBRATION-BACKLOG entry 73) — sustained containment retires a
> threat; the "Blocker wins by 1-14" row above is not the whole story across ticks.**
>
> ✅ **PROVENANCE MARKER — `DERIVED MECHANIC` IS A RATIFIED CONVENTION** (owner, July 2026). First
> use, and the definition below governs every later one.
>
> ### **`DERIVED MECHANIC` marks THE PARAMETER'S PROVENANCE, and cites the ruling that authorised the mechanic alongside it.**
>
> ⛔ **THE TWO HALVES HAVE DIFFERENT STATUS AND MUST BE READ SEPARATELY:**
>
> | half | status here | how to re-litigate it |
> |---|---|---|
> | **that a retirement route should exist at all** | ⚖️ **OWNER RULING** — `CALIBRATION-BACKLOG` entry 73, *"ruled on the football, regardless of price"* | a football argument to the owner |
> | ⛔ **that the count is TWO** | 🧮 **DERIVED — nobody chose it** | **move either anchor** and the count moves with it |
>
> **`"derived rather than designed"` is ambiguous about WHICH PART was derived, and almost every
> future case will be mixed in exactly this way — a RULED decision with a DERIVED parameter.** So the
> marker's scope is the *parameter*, and the authorising ruling is always cited beside it. **A reader
> then knows which half to re-litigate if either anchor moves.**
>
> Every other annotation in this section (`AMENDMENT`, `KNOWN ISSUE`, `AUTHORING CORRECTION`, and
> Appendix C's unrelated `DERIVED, NOT AUTHORITATIVE`) documents something the owner **wrote, ruled
> on, or corrected directly** — a survey confirmed **none of them fits this status**, which is why a
> fourth marker was added rather than an existing one stretched. ⚠ **The next mechanic with this
> provenance — design-silent, engine-derived, owner-ratified after the fact — REUSES THIS HEADING
> rather than inventing a fifth.**
>
> **The mechanic.** A rusher whose blocker posts `BLOCKER_CONTAINS` (margin 1–14, "contained, no
> progress") against him on **two reps in a row**, with no other band in between, has his threat
> retired — the blocker publishes `RESET`, the same already-generic event `BLOCKER_RESETS` (margin
> 15+) publishes today (ADR-007), not a new event shape or pocket-status row. **The single contained
> rep is unchanged**: it still only delays the threat's arrival by 0.5s
> (`recoverySecondsByBand.BLOCKER_CONTAINS`), exactly as this table has always specified. Retirement
> is a second-rep-in-a-row event only; a rusher who wins his rep again, or merely gains a step, before
> the second contain resets the streak to zero, matching the football read below.
>
> **Why the row needed this at all.** As specified, a rusher contained on *every* remaining tick keeps
> an ETA that recedes at exactly the rate the clock advances (`recoverySecondsByBand.BLOCKER_CONTAINS`
> equals `clock.tickStepSeconds`, both 0.5s) — he therefore never gets closer, never arrives, and
> never goes away. That is a missing mechanic, not a calibration knob.
>
> **Why two, not one and not three — the two independent anchors, not a picked number:**
>
> 1. **The design's own memory depth is one tick.** The only cross-tick memory this section specifies
>    is the counter-move modifier above ("+15 if previous tick was stalemate") — a single carried
>    slot, `previousBand`, used for exactly that one purpose. The smallest pattern expressible at
>    that depth that is not simply "any one rep" is *the same result twice running*; reaching for
>    three would invent a memory this design does not otherwise have.
> 2. **The arithmetic agrees independently.** `recoverySecondsByBand.BLOCKER_CONTAINS` (0.5s) × 2 =
>    1.0s, exactly `arrival.minTravelSeconds` — the model's own floor for how close any threat is
>    ever allowed to be, however dominant the rep that created it. Two consecutive contains buy back
>    the *entire* closest-possible cushion; delaying a threat past that point has no physical
>    referent left to describe.
>
> **What is deliberately NOT changed, and why.** The single contained rep still only delays (kept at
> 0.5s, this table's original row, untouched). Retiring on the *first* contain would delete the rep
> the counter-move rule exists to let a rusher answer with on his very next snap — a rusher held once
> is a real football event, not a beaten block, and this table's own next line already gives him a
> mechanism to fight back on the immediately following tick. Also untouched: the per-rusher pressure
> counter (`pressureProgressByBand`) — it measures cumulative disruption over the whole rep, a
> different question from "is this threat still travelling," and this mechanic does not touch it.
>
> **The measurement that justifies the threshold, computed directly against the current engine (not
> transcribed from an earlier report): across 36,030 simulated pass plays, only 1.480% of
> `BLOCKER_CONTAINS` reps (444 of 30,000) reach a second consecutive one and retire.** The remainder
> are exactly the single-tick recoveries the caution above describes. No rate expectation is or was
> attached to this figure — it is reported as evidence the threshold is not silently overcorrecting,
> not as a target. (An earlier, smaller-sample informal count on a different seed population reported
> 53 of 3310 / 1.601% for the same quantity; both samples agree on the same order of magnitude and the
> same qualitative read — the recomputed, larger-sample figure is the one carried here per this
> project's standing rule that a claim is unverified until something computes it.)
>
> `TUNABLES.arrival.containRetiresAfterConsecutiveContains: 2` is the tunable; see `packages/engine/
> src/tunables.ts` for the implementation-level derivation this note summarises.

> **DERIVED MECHANIC (July 2026, owner ruling) — TIME RETIREMENT. A threat whose whole-life ETA
> exceeds the play's own terminal tick is retired, in full, the moment that is known.**
>
> Third use of the `DERIVED MECHANIC` marker (`containRetiresAfterConsecutiveContains` above is the
> first, `pressureWithinSeconds`'s bound in §7.2 below is the second); see either of those for what
> the marker means and why its two halves are read separately. This one closes ADR-049 §9's declared
> abstention: *"no time-based or distance-based threat retirement was priced, because none exists…
> a sweep cannot price a mechanism the engine does not have."*
>
> ⛔ **THREE ROWS, NOT TWO — this dispatch's ruling covers only one of the two candidates ADR-049 §9
> named:**
>
> | half | status | re-litigate by |
> |---|---|---|
> | that a threat retires on TIME at all | ⚖️ **OWNER RULING** — this dispatch, the same reasoning as `pressureWithinSeconds`'s horizon ruling below, one channel over: a threat that cannot possibly arrive before the play ends is not pressure, it is PRESENCE | a football argument to the owner |
> | that the comparison is against the play's TERMINAL TICK | 🧮 **DERIVED** — it is `TUNABLES.clock.maxTick`, the SAME hard stop the tick loop already runs its own loop condition against ("a play that reaches this without resolving is a coverage sack"), not a value chosen for this mechanic | moves only if `clock.maxTick` moves |
> | ⛔ **GEOMETRY retirement** (a threat whose path a step-up has run him past) | **NEITHER — unruled, unimplemented** | a future football argument to the owner, on its own merits |
>
> **The mechanic.** At every point in the tick loop where a threat would otherwise be published as
> live (`TRAVELLING` on a fresh won rep, or `DELAYED` on a step-up's push-back or a recovering
> blocker's delay), if the ETA about to be published is beyond `clock.maxTick`, the SAME tick
> immediately follows with `RESET` — the same already-generic event `BLOCKER_RESETS` and entry 73's
> sustained containment both publish, not a new event shape or pocket-status row — and the threat is
> cleared. Checked uniformly over every threat, whatever `ThreatOrigin` created it; it does not reach
> §8.8's pursuit clock, which is a different mechanism (a quarterback outrunning containment) with no
> blocker to retire against.
>
> **Why geometry is left out, recorded so it is not re-litigated as an oversight.** A calibration
> instrument (`packages/calibration/src/knownTruth/geometryTimeRetirement.ts`, a post-hoc stream
> reclassifier, MEASUREMENT ONLY) priced TIME and GEOMETRY together on the reclassified stream and
> found the interaction strongly negative: TIME retires most of the same threats GEOMETRY would have,
> because a threat already beyond the play's clock is retired before a later `STEP_UP` could ever
> geometry-retire it. That is a reason to record the competition, not a reason to rule against
> geometry — it is left UNIMPLEMENTED so it is argued on its own football merits later, never
> inheriting this ruling by default.
>
> ⛔ **NO RATE EXPECTATION IS ATTACHED.** `pocket_status_distribution` — SEVERITY, the standing Tier-1
> metric — is the outcome this mechanic is priced against, not `pressure_rate`, and it is priced in a
> calibration dispatch that follows this one, not justified here. A lower-bound estimate exists from
> the post-hoc reclassifier above (holding every quarterback decision fixed at what he actually did),
> but a LIVE rule changes later `STEP_UP`/`HOLD`/`SCRAMBLE` choices and which reps are even rolled, so
> the live number is expected to differ from that bound, possibly in either direction, and a mismatch
> is not a defect.
>
> **Reachability, measured directly against the current engine.** At the committed default
> (`clock.maxTick: 6.0`), this is real but rare: 6 signature occurrences across 5 of 40,000 simulated
> plays (0.0125%) — most plays never run long enough for a fresh won rep to still be too late. The
> mechanic is not sized to a rate; this figure is reported as a reachability check (Charter §4.1), not
> a calibration target.
>
> `TUNABLES.arrival.timeRetirementEnabled: true` is the tunable — a pure ON/OFF gate rather than a
> magnitude, because the one anchor this mechanic has (`clock.maxTick`) already exists and is not
> restated; see `packages/engine/src/tunables.ts` and `packages/engine/src/resolve/rushThreat.ts`'s
> `retiresByTime` for the implementation-level derivation this note summarises.

### 7.2 Pocket Status

```
POCKET STATUS (tracked each tick):

CLEAN POCKET:
  - All rushers contained
  - QB has full accuracy, full time
  
POCKET PRESSURE:
  - AMENDED July 2026 — see the note below. Was: "1+ rushers winning by 1-14"
  - 1+ rushers either (a) having WON a rep with an arrival inside the pressure
    horizon, or (b) winning by a margin high enough to mean the blocker is BEATEN
    rather than merely losing ground
  - QB accuracy: -10
  - QB processing: -1 read capacity
  
POCKET COLLAPSING:
  - 1+ rushers won (winning by 15+) previous tick
  - QB accuracy: -20
  - QB must throw, move, or take hit
  
IMMEDIATE PRESSURE:
  - Rusher in QB's face
  - Must decide THIS tick: throw, scramble, or sack
  
SACK:
  - Rusher reaches QB before ball released
  - Play ends, loss of yardage
```

> **AMENDMENT (July 2026, owner ruling on ADR-032) — gaining ground is not pressure.**
> This section previously defined POCKET PRESSURE as *"1+ rushers winning by 1-14"*. The
> engine transcribed that faithfully; the band sat at `minMargin: 1`. **The doc was wrong.**
> Winning a rep and pressuring the passer are not the same event: a rusher who has gained a
> step at tick 1.0 with two more ticks of travel ahead of him has not affected the throw.
> Pressure in football means **the passer's platform, vision, or timing was disturbed** —
> arriving, or being close enough to force the throw. Gaining ground is neither.
>
> PRESSURE therefore now requires **either** (a) a **won** rep whose arrival falls inside the
> pressure horizon, **or** (b) a margin high enough that the blocker is **beaten** rather than
> merely losing ground. A rusher gaining by a single point against a blocker who is still in
> front of him is a CLEAN pocket.
>
> **What this amendment does NOT do.** It does not close the pressure-rate gap, and it must
> not be cited as though it had. ADR-032 measured the whole reachable domain of this band map
> at **2.382pp of pressure and 0.000pp of sack**, and showed that with **every** classification
> threshold in this section extinguished, **88.3% of the divergence survives** — the rate is
> produced by the *supply* of threats (§7.1), not by how §7.2 classifies them. This is a
> **definition correction**, banked because it is directionally right and buys nothing
> downstream. The gap itself is `CALIBRATION-BACKLOG.md` entry 40, and remains open.

> **DERIVED MECHANIC (July 2026, CALIBRATION-BACKLOG entry 1e) — the pressure horizon in
> limb (a) above is now FINITE.** §7.1's `containRetiresAfterConsecutiveContains` note is
> this marker's first use and states the convention: `DERIVED MECHANIC` names the
> **parameter's provenance**, and the authorising ruling is cited beside it because the two
> halves — that a mechanic/bound exists at all, and what its number is — have different
> status and are re-litigated differently. This is the marker's second use, reusing the
> heading rather than inventing a new one, per that entry's own instruction.
>
> | half | status | re-litigate by |
> |---|---|---|
> | that the arrival channel gets a horizon at all | ⚖️ **OWNER RULING** — this dispatch, the same reasoning as ADR-032's amendment above, one channel over | a football argument to the owner |
> | that the horizon is **2.0 seconds** | 🧮 **DERIVED — nobody chose it** | move `immediateWithinSeconds` (0.0) or `collapsingWithinSeconds` (1.0) |
>
> **The football (the ruled half).** Before this, limb (a)'s "pressure horizon" was
> unbounded (`arrival.pressureWithinSeconds = +∞`): any won rep with a live, travelling
> threat floored the pocket at PRESSURE regardless of how far out that rusher still was. A
> rusher four seconds away and one arriving next tick were the same fact to that channel.
> That is not a pressure model, it is a **presence** model — it keeps the pocket dirty
> while any rusher is alive and moving, which is every tick of every dropback — and it is
> the identical error the amendment above already ruled out of the band map: a threshold so
> wide the classification carries no information. A rusher should floor the pocket **when he
> is close enough to affect the throw**, not merely because he exists.
>
> **The value (the derived half), against its two neighbouring boundaries, not picked to hit
> a rate.** `immediateWithinSeconds` (0.0) and `collapsingWithinSeconds` (1.0) already existed
> above and fix the horizon's own width: `1.0 − 0.0 = 1.0`. PRESSURE sits one more of that
> same width beyond COLLAPSING — `1.0 + 1.0 = 2.0` — the next step of a sequence this section
> already started (0.0, 1.0, …), replicating the interval once rather than inventing a new
> one, and it lands on the engine's own 0.5s tick quantum without rounding.
> `TUNABLES.arrival.pressureWithinSeconds: 2.0` is the tunable; see
> `packages/engine/src/tunables.ts`'s comment on that field for this note's
> implementation-level derivation.
>
> **No rate expectation is attached.** `CALIBRATION-BACKLOG.md` entry 1e swept this exact
> channel across its full response curve and refused it as a `pressure_rate` lever
> (−2.440pp of a 60.6pp gap, the same shape ADR-032 found for the band map above); the Tier-1
> metric this bound is priced against is **severity** — `pocket_status_distribution` — not the
> rate, and it is priced in the calibration dispatch that follows this one, not justified here.
>
> **What is held.** This channel interacts with the **supply** of threats
> (`startsThreat`'s rep-win rate — ADR-032 §6b's redirect, "the pressure rate is a SUPPLY
> problem") and with **retirement** (§7.1's `containRetiresAfterConsecutiveContains`,
> entry 73) — both were measured **against this horizon while it was unbounded**. Any price
> taken against either mechanism before this amendment describes a configuration this
> default no longer reproduces.

> **AMENDMENT (August 2026, owner ruling — ADR-058, "arrival is authoritative for a won rep") —
> THE COLLAPSING ROW'S LITERAL *"1+ rushers won (winning by 15+) previous tick"* NO LONGER
> DESCRIBES THE IMPLEMENTATION FOR A WON REP ARRIVAL CAN SEE.**
>
> Two channels were reading one event. `pocketFloorFor` (this row) floors instantly off the
> §7.1 band table; `pocketFloorFromArrival` (the DERIVED MECHANIC two notes above) floors on
> the nearest travelling threat's time-to-arrival. For an INTERIOR rusher these cross
> together — not by design, but because `travelSecondsByAlignmentAndMove.INTERIOR` and
> `arrival.collapsingWithinSeconds` were independently derived and landed on the same value.
>
> **The decisive fact.** `pocketFloorFor` structurally cannot reach IMMEDIATE — its table's
> only non-CLEAN values are PRESSURE and COLLAPSING — so every IMMEDIATE tick on a won rep was
> *already* arrival's. Making this row authoritative over arrival, rather than the reverse,
> would leave the most severe status with no supplier: that is not a channel choice, it is
> removing the top of the ladder.
>
> **The football.** A won rep is a rusher who is past his man and travelling. What matters
> after that is how much time the passer has, which is exactly what the arrival channel
> computes; distance gradation on a won rep is the mechanic, not a cosmetic detail, and
> arrival is the channel that has it.
>
> **The rule, narrowed.** A won rep with a threat arrival can see (a live `RUSH_THREAT`) is
> floored by arrival alone — `pocketFloorFromArrival`, not this row. This row keeps flooring
> COLLAPSING for a won rep **arrival structurally cannot see**: one whose threat was time-
> retired the instant it was created (§7.1's TIME RETIREMENT note above) because its whole-
> life ETA already exceeded the play's clock. That population is rare — 6 occurrences across
> 40,000 simulated plays — and is the only one left where this row still supplies the floor.
> Every other row's mapping (BLOCKER_BEATEN → PRESSURE, etc.) is untouched.
>
> **Cost, recorded rather than absorbed silently.** ADR-033's "one won rep is sufficient" stops
> being a *structural* guarantee against a rusher past his man while the pocket reads CLEAN —
> arrival at its nearest horizon (`minTta` ≤ `immediateWithinSeconds`) does not produce that
> state, so the guarantee survives in substance, but as a *consequence* of the arrival horizons
> rather than an independent floor. Won-rep forcing now routes through `travelSecondsFor`'s
> dominance-shave heuristic, which ADR-031 marks `INTERPRETATION` and explicitly not doctrine;
> that marking is now load-bearing in a way it was not, and is the next item to revisit on its
> own terms, not inherited by this ruling.
>
> See `docs/decisions/ADR-058-arrival-is-authoritative-for-a-won-rep.md` for the full record,
> and `packages/engine/src/resolve/pocket.ts`'s `pocketFloorFor` / `packages/engine/src/sim/
> passPlay.ts`'s `previousBands` construction for the implementation this note summarises.

> **KNOWN ISSUE (logged July 2026, Phase 1 slice) — the missing "move" branch.**
> COLLAPSING gives the quarterback three options: "throw, **move**, or take hit." The
> Phase 1 engine implements *throw* and *take hit* only — step-up and scramble (§8.8) are
> out of slice scope. A QB with no available target under COLLAPSING therefore resolves to
> a sack, because two of his three options do not exist. Combined with a correct
> single-won-rep COLLAPSING rule, this produces a **56% sack rate, 74% of it at tick 1.0**.
>
> There is also no **rusher time-of-arrival model**: a rusher who wins his rep at 0.5s is
> treated as being on the quarterback immediately, rather than needing time to cover the
> ground. Sack rate cannot be calibrated at any dial setting until that exists.
> See `docs/decisions/CALIBRATION-BACKLOG.md` §2.

> **CONSEQUENCE OF §7.1's DERIVED MECHANIC (July 2026, CALIBRATION-BACKLOG entry 73) — a threat can
> now clear without a `BLOCKER_RESETS` (15+) rep.** §7.1's sustained-containment retirement (see the
> `DERIVED MECHANIC` note there) publishes the same `RESET` a 15+ margin rep already publishes, so no
> new POCKET STATUS row is added here and none of the four states above change definition. The only
> observable effect at this level is timing: a matchup that would otherwise have held a stale, never-
> arriving threat open indefinitely (the missing-arrival-model gap described immediately above) can
> now return the affected rusher's matchup to CLEAN two contained reps after the block actually held,
> rather than never.
>
> **CONSEQUENCE OF §7.1's TIME RETIREMENT (July 2026, owner ruling) — a second, independent way a
> matchup can return to CLEAN without `BLOCKER_RESETS`.** Same shape as the paragraph immediately
> above and the same non-consequence for this section's own definitions: `RESET` is published, no row
> is added, no state changes definition. The difference is WHICH stale threat it reaches — sustained
> containment answers a rusher held on the SAME block for two reps running; TIME retirement answers a
> rusher who won cleanly but too late in the down for the ground between him and the passer to matter,
> the missing-arrival-model gap described two paragraphs above, from its other side. A rusher whose
> whole-life ETA is beyond `clock.maxTick` no longer floors PRESSURE/COLLAPSING/IMMEDIATE for a play
> that was always going to end before he arrived.
>
> **AMENDMENT (July 2026, owner ruling — ADR-055 §6, "a vacated pocket has no status") — NONE OF THE
> FOUR STATES ABOVE APPLY ONCE THE QUARTERBACK HAS LEFT THE POCKET.** This section's whole subject is,
> in its own words, "the space the passer is working in." §8.8's pursuit clock describes a different
> situation — a passer who has left that space, with a defender closing on him in the open field — and
> it used to be run through this section's own arrival channel anyway: `pursuitSeconds` (1.5s) is less
> than the PRESSURE horizon derived two notes above (2.0s), so **every tick of every scramble was
> arrival-dirty by arithmetic**, regardless of anything a threat actually did (`CALIBRATION-BACKLOG.md`
> entry 82-RESULT). *"The pocket is collapsing"* became the model's only way to say *"the quarterback
> left and someone is chasing him"* — the same POS_INF-shaped error the amendments above already ruled
> out of the band map and the arrival horizon, arriving through the RELATIONSHIP between two
> individually-correct constants rather than through either one.
>
> **What changed.** `POCKET_STATUS` is not published for any tick on which the quarterback is out of
> the pocket, and the arrival channel above is not fed the pursuit clock. Nothing is lost: §8.8's own
> `QB_PURSUIT` event (ADR-054) already states `sinceTick` and `deadlineTick`, the deadline never moves
> once set, and `deadlineTick − tick` reconstructs exactly what this section's arrival floor used to
> compute — the silence is bracketed by that event and the play's terminal event, not ambiguous.
>
> **What replaces PRESSURE/COLLAPSING/IMMEDIATE's accuracy and read-capacity rows during pursuit** is
> §8.8's own note below, not this table.

> **pocket-1 (ADR-089 step 2, behind the switch; not the default until step 11)**
>
> Nothing in this block runs by default. It runs only under a `pocket-1` bundle (§7.1's pocket-1
> block) that also carries `pocket.forcing`, and `DEFAULT_TUNABLES` carries neither, so default play
> is the ladder above, unchanged; so does every `pocket-1.s1` bundle, which carries no forcing block.
> A forcing block alone, without a block clock or without the rules stamp, or with a rule outside
> its closed set, is refused before a die is thrown. It is a named amendment of this section's
> COLLAPSING row and of the use of `pocket.forcesDecision` (ADR-089 §4.3, questions 2 and 3,
> answered Half and Follows); its values are provisional, as §7.1's block says.
>
> **Must act, per rusher** (`pocket.forcing.rule` `PER_RUSHER`). COLLAPSING's "QB must throw, move,
> or take hit" applies only when a rusher is within `arrival.collapsingWithinSeconds` of him (0.5 s
> in the step-2 bundle, question 2 Half; the same leaf as the arrival floor's COLLAPSING horizon,
> not a new dial), or one has arrived, or his count runs out:
>
> ```
> mustAct(tick) = exists threat: (registered(threat) and eta(threat) - tick <= collapsingWithinSeconds)
>                                or arrived(threat)
>              or tick >= budget or readsUsed >= maxReads
> ```
>
> It replaces the status's `pocket.forcesDecision` in the quarterback's must-decide test, and the
> move branch (stand in, climb, leave, throw it away under duress) is gated by its threat part only,
> so a count that runs out with no rusher that near is still the clock's throwaway with no movement
> check. **The counter's COLLAPSING or IMMEDIATE alone, and the band floor alone, no longer force.**
> An arrival still does, IMMEDIATE included: on the tick a rusher reaches him he throws or is sacked.
> The status itself is unchanged: still the worst of the counter, the band floor and the arrival
> floor, published as `POCKET_STATUS`, and it still sets accuracy and the read penalty. Until sight is
> built (ADR-089 step 7) every threat counts as registered.
>
> **The warning, a status only** (question 3, Follows). The step-2 bundle sets
> `arrival.pressureWithinSeconds` to 1.0 s by the July rule P = C + (C - I) (0.5 + 0.5 with I = 0.0):
> the rule is applied, not amended, and it never moves on a later miss. PRESSURE from a rusher 0.5 to
> 1.0 s away no longer forces anything under must act; it still drives the pressured count, accuracy
> and the read penalty.
>
> No die, no event, no field and no choice is added: `POCKET_DURESS` (`ThrowawayCause`) is now the
> threat part's throwaway and `CLOCK_EXPIRED` the count part's.
>
> **The narrower counter, information only** (`pocket.forcing.rule` `COUNTER_LESS_SEEN`; ADR-089
> §4.3's alternative). Forcing stays the status's (`pocket.forcesDecision`), but the status's counter
> leaves out any matchup whose won rep already has a live threat the arrival floor sees (its threat
> is in the tick's threat list, origin WON_REP); every other matchup counts as above, a won rep
> time-retired at birth (which arrival cannot see) included. It changes the published
> `POCKET_STATUS`, so it extends ADR-058's band-floor rule; adopting it would need a named amendment
> of ADR-058, which ADR-089 does not list. It runs as an information arm and is not ruled on.

> **pocket-1.s6 (ADR-089 step 6, built behind the switch; its bundle recorded
> at `b67e8c3` and measured at step 6, ADR-089 Appendix K; P9 to P12 in
> contracts since `d9596ce` and P20 since `ce6abaf`, so only the unseen answer
> is refused, until P21 is lifted; not the default): the real throwaway rule.** Under
> `pocket.outs` with `throwawayRule` on (ADR-089 §4.7, question 9, answered Real rule; the reading
> AM-13 files as `throwawayRule`), a throwaway in the pocket is legal on a tick at or past his drop
> floor (§7.1's step-5a note), when the call has one, on which at least one eligible receiver's
> route has reached its break: that receiver's rep resolved and the tick at or past his depth
> class's ready time (QUICK 1.0 s, SHORT 1.5 s, INTERMEDIATE 2.0 s and DEEP 2.5 s; MEASURED,
> `route.readySeconds`). It stands in for the NFL's receiver-in-the-area test, and where the ball
> lands is not checked. It replaces the 2.0 s gate (`qb.throwawayEarliestSeconds`, MEASURED) at both
> sites in the pocket, the forced pick's THROWAWAY response and the CLOCK_EXPIRED path, and under
> the rule the old gate is never read. The floor binds the throwaway as it binds an aimed throw
> (CHOSEN). A throwaway with a hand on him is the contact choice, which is step 7's (`:contact` is
> reserved), so under the rule none comes on a tick that ran an arrival contest. There is still no
> clean throwaway in the pocket. Out of the pocket a throwaway is legal at §8.8's deadline pick by
> construction, with no grounding penalty.
>
> The engine writes `THROWAWAY.outsideTackleBox` (P10) on every throwaway of a play whose rules
> carry the throwaway rule or the deadline pick (§8.8), false in the pocket and true out of it, so
> on every one the flag equals `cause === "OUT_OF_POCKET"` (P9), and leaves it off under a block
> with neither part, as on an arm that plays another part alone; at `pocket-1.s6`, which carries
> both, every throwaway has it. In the pocket no die, no CHECK and no cause is added: a
> POCKET_DURESS throwaway still names its `pocket_movement` CHECK, and a CLOCK_EXPIRED one names
> none. With the part off, and under `legacy` and every bundle before `pocket-1.s6`, the 2.0 s gate
> stands.

> **pocket-1.s7 (ADR-089 step 7, built behind the switch; not recorded, not measured, not the
> default; every leaf that waits on a petition refused before a die until the lift, §7.1's step-7
> note): his sight and what reads it.** Under `pocket.sight` with a registration that rolls (LOOKS
> or ONE_ROLL), must act's "every threat counts as registered" above gives way to the men he has
> registered; with any other registration, or none, it stands.
>
> - **The looks** (`registration` LOOKS, arm J1; AM-4; the owner's word of 2026-10-31T01:44:06Z,
>   REAL: "there should be multiple awareness rolls. Yes, at the snap. But at other points along the
>   way."). A snap look at t0.0 for every threat on the list at the snap; a beat look on the tick of
>   the line battle that creates a later threat (a record that replaces a man's live one is not a
>   creation, and a registered man draws none); and a top-of-tick look on every later tick for each
>   live man not yet registered whose arrival is still ahead. At most one look a rusher a tick, none
>   on or after the tick he arrives, none for a man still in his block and none while he scrambles. A
>   bull rusher (PUSH) is registered EARLY at his push window's first report with no look and no
>   die; a PUSH man whose window reports no tick is looked for at his creation like anyone.
> - **The margin** (CHOSEN, AM-4). The d100 + round(`awareness` / 5) + 10 with the
>   `pocketAwareness` trait + the from term (FRONT +20, SIDE 0, BEHIND -30) + 2 x (10 - g) - the
>   target, where his remaining time in whole tenths is r10 = round((etaTick - tick) x 10) and g =
>   ceil(r10 / 5) x 5. A look at a margin of 0 or more registers him, EARLY with more than half a
>   second left (r10 above 5) and LATE otherwise; a look that does not is MISSED. NEVER is no band:
>   it is a man no look registered before contact, written as `QB_HIT.seen` false. The margin reads
>   his awareness, the trait, the threat's from-class and his remaining time and nothing else (X3):
>   the defense's call and its disguise are handed to the look, which reads none of it. Each term
>   rides on the roll as a named modifier ("awareness (look)", "Trait: pocketAwareness (look)",
>   "from FRONT (look)" and its SIDE and BEHIND forms, "closeness (look)"), so each look's chance can
>   be recomputed from the stream.
> - **Memory.** A registration holds for the rest of the play, and contact registers no one. A man
>   who comes round behind him (a step-up under an ARC man, or a won dodge) is unregistered: one
>   `:return` look at the move's tick with the BEHIND term on his new remaining time (unless he had a
>   look on that tick already), then a `:sense` look each later tick, BEHIND. Registered again, he
>   keeps the grade of the first look that registered him and sets off no second alarm.
> - **The one roll** (`registration` ONE_ROLL; arm J10, information; revision 2's sight, which AM-4
>   keeps as its information arm). One d100 when a threat is created, on the looks' labels and with
>   no closeness term: the d100 + round(`awareness` / 5) + 10 with the trait + the from term - J10's
>   own target (revision 2's terms, CHOSEN there). At 0 or more he is registered EARLY at once; from
>   the late floor, -30 (CHOSEN, revision 2), to below 0 the CHECK is LATE, and he is registered
>   LATE from the first tick his remaining time is within half a second (revision 2's LATE row,
>   CHOSEN there); below the floor it is MISSED, and he is NEVER at contact unless a later threat of
>   his rolls again. No roll at the top of a tick and none for a registered man; a bull rusher is
>   registered EARLY with no roll. A man who came round behind rolls once more, on `:return`, and
>   that roll sets his grade anew. The CHECK is P13's kind in P13r's words, and his unseen hit
>   P21r's, which the one roll waits on (ruling F). His alarm comes at D20's moment, and a man on
>   the free-run clock at the snap seen EARLY there sets his off on the first tick his own remaining
>   time is within 1.0 s (D20, ADR-089:368, CHOSEN in the design; `FREE_RUN_ALARM_WITHIN_TENTHS`),
>   never at the snap.
> - **Without a die** (`registration` FIRST_LOOK, arm J2; or the alarm or the sidestep with no
>   registration). The book registers each man at his first look's moment with no die and no CHECK,
>   EARLY when he was created more than half a second out (CHOSEN, AM-4). The alarm and the sidestep
>   read that book; the readers below do not, so they count every threat registered, as before step 7.
> - **What reads it** (AM-20 `latePenalty`, `never`, `readPenalty`, `seen`). Under LOOKS or
>   ONE_ROLL a reader of the tick's threats reads the men he has registered, by the truth of their
>   times (or by his guess, where §8.7's step-7 feel note says so): must act's first minimum at both
>   call sites, so a LATE man sets must act on the tick he is registered and a man never registered
>   sets it only by his arrival; the pick's urgency, its climb lane and the escape's no-climb-lane
>   bonus; the side-aware catch (§8.8), 10 for each registered live threat on his side and 15 for
>   each man there he has not registered, live or blocked (CHOSEN in the design); the catcher's
>   order; and `seen`: a live man is seen at contact when he is registered then, so a man never
>   registered takes the BEHIND or NEVER tilt (§7.1's step-4 note) and his `QB_HIT.seen` is false.
>   When the man who sets must act is LATE, his read capacity on that tick is one lower (CHOSEN,
>   AM-20 `latePenalty`; ADR-089:793); the throw bars are never touched. Arms J8 (the read penalty
>   from a status over registered threats) and J9 (no desperation throw on the tick a man he has not
>   registered arrives) are LOOKS-only information readings.
> - **The trait counted once** (ruling E). The trait's +10 (CHOSEN, AM-4) rides on the
>   registration's die, every look under LOOKS and the one roll under ONE_ROLL, so under either the
>   trait's budget term (0.5 s, MEASURED, `qb.pressureSensing.pocketAwarenessBudgetSeconds`, read by
>   `resolve/qbRead.ts`'s `timeBudgetSeconds`) is left out. FIRST_LOOK, a block with no
>   registration, `legacy` and steps 1 to 6 keep it.
> - **Dice and roll accounting.** The only new families are the sight fork's (CHOSEN, AM-20
>   `labels`), `<play>` being `game:<id>/play:<n>`:
>
>   | Family | Drawn | CHECK |
>   |---|---|---|
>   | `<play>/sight/t<tick>/<rusherId>:sense` | one d100 a look (LOOKS), or the one roll at a threat's creation (ONE_ROLL); at most one a rusher a tick | `pocket_sense` (P13): actors [quarterback, rusher], `testsAttrs` [awareness], the target, the margin, band EARLY, LATE or MISSED; no `opposedRoll` and no `rollRef` |
>   | `<play>/sight/t<tick>/<rusherId>:return` | one d100 at the move that puts him round behind | the same |
>
>   FIRST_LOOK draws nothing. Under LOOKS no `:sense` falls to a registered man but after a
>   `:return` (AM-4 `rollAudit`).

### 7.3 Stunts and Twists

```
STUNT EXECUTION:

When defense calls stunt/twist:

1. OL COMMUNICATION CHECK:
   Roll: d100 + (Center Awareness ÷ 5) + (Adjacent OL Awareness ÷ 5)
   vs. Target: 60 + (Stunt Complexity)
   
   Stunt Complexity:
     T/E Twist: +0
     T/T (tackle twist): +10
     Delayed twist: +15
     Triple exchange: +25

2. If OL passes check:
   - Blocks pass off cleanly
   - Normal matchups resume
   
3. If OL fails check:
   - Free rusher created (the looper)
   - Looper gets unblocked rush at QB
```

> **pocket-1.s3 (ADR-089 step 3, behind the switch).** A looper the line never touched
> (LOOPER_FREE) is timed by the free-run clock (§7.4's note below) from his own snap spot round his
> partner's, and comes from his partner's side. A missed exchange where the looper's blocker got a
> hand on him (LATE_EXCHANGE) is a late block (§7.1's pocket-1 section), not a free rusher. A record
> passed off in a twist is timed for the man who carries it at the snap.

### 7.4 Blitz Pickup

```
BLITZ PICKUP:

When extra rusher (LB or DB) comes:

1. PROTECTION RECOGNITION:
   Did protection scheme account for blitzer?
   - Slide protection: Covered if blitzer on slide side
   - Man protection: Covered if RB/TE assigned
   
2. IF HOT ROUTE AVAILABLE:
   QB must recognize and throw hot
   Uses Awareness check from Pre-Snap
   
3. IF PICKED UP BY RB/TE:
   Roll: RB/TE Pass Block vs. Blitzer Pass Rush
   
4. IF FREE RUNNER:
   Blitzer reaches QB in ~1.5 SECONDS (see the note below — this said "ticks")
   QB must throw or take sack
```

> **AUTHORING CORRECTION (July 2026) — the unit, not the value.**
> This step read *"~1.5 ticks"*. A tick is 0.5s (§2.1), so read literally that is **0.75s**,
> which is earlier than §9.2's fastest route can possibly declare — making **every blitz an
> automatic sack and hot routes decorative.** That is the same "unimplemented mechanic silently
> resolved as its worst alternative" pattern that produced the 56% sack rate, one layer up.
> The unit is corrected to seconds because it was unambiguously wrong.
>
> **KNOWN ISSUE — the VALUE is not ratified.** `TUNABLES.blitz.freeRunnerArrivalSeconds: 1.5`
> is an engine interpretation, not doctrine: at 1.5s the quick game beats a free runner and
> nothing else does, so the entire recognition-versus-pressure balance sits on it. It is
> **the first target of the Phase 3 sensitivity sweep** — see `CALIBRATION-BACKLOG.md`.
> Do not treat 1.5 as settled because the unit was fixed.

> **pocket-1.s3 (ADR-089 step 3, behind the switch; not the default).** "About 1.5" is replaced,
> for the men the arm's reading puts on it, by the **free-run clock** (`resolve/freeRun.ts`): a
> get-off, then the path from his spot in the snap picture (ADR-090) round the edge or straight in
> to the passer's launch point at the drop the offense called, run at a speed and acceleration
> read from his Speed and Acceleration (registry ids), rounded to the tenth and never clamped; a
> looper's path runs round his partner's spot, and a backer or a back under a DELAYED disguise
> waits first. Reading B (the design) puts the men nobody touched on it (UNBLOCKED, BLOWN_UP,
> LOOPER_FREE) and makes a touched man a late block (§7.1's pocket-1 section); reading C puts
> every free runner on it, a touched man his band's delay later; reading A puts only the men with
> no hand on them on it. Everyone else keeps the time above, unchanged, and so does every play
> under `legacy`, s1 and s2.

> **Note (ADR-089 step 9, M.26 and M.27; only under the optional `pocket.protection` block, off by
> default; the named build `pocket-1.s9` carries it):** after the pickups and twists at the snap, a spare
> blocker, a man of the protection given no rusher and in no pickup contest, or a lineman on the field
> the card lists nowhere, may help one rusher blocked at the snap by a named blocker; each rusher has
> at most one helper and each helper one rusher. Linemen take interior rushers and other men edge
> rushers, nearest first across the field; a man off the line with no edge rusher left may then take
> an interior one; a lineman never helps on an edge rusher. A helped rusher's positive tick margin on
> the gradual clock (§7.1) is divided by `help.divisor` (2), and the approach card (§7.1) reads his
> latent margin divided the same way when it is positive; a margin of zero or less is unchanged. No
> die is added and the helper's ratings are not read. `help.scope` is `MAX_PROTECT` (help only with
> `maxProtectMinBlockers`, 7, or more in protection, every lineman on the field counted) or
> `EVERY_SPARE` (every play, the owner's pick for `pocket-1.s9`). `PLAY_START.offense.help` names each
> pair. Without the block nothing in this section changes.

---

## 8. QB DECISION-MAKING SYSTEM

### 8.1 Reading Systems

Teams use one of three primary systems:

```
HALF-FIELD READS (Most common - 60% of NFL):
  - Pre-snap: ID coverage, choose a half
  - Post-snap: Work 2-3 reads within chosen half
  - Faster processing, but limited options
  
  Processing: 1 read per tick
  Max reads before checkdown: 3
  
FULL-FIELD PROGRESSIONS (Traditional - 25% of NFL):
  - Pre-snap: ID coverage
  - Post-snap: Work through full progression (1-2-3-4)
  - More options, but slower processing
  
  Processing: 0.5 reads per tick (takes longer)
  Max reads before checkdown: 4
  
CONCEPT READS (Spread/RPO heavy - 15% of NFL):
  - Pre-snap: ID key defender
  - Post-snap: Read key, throw based on key's action
  - Very fast, but binary
  
  Processing: 1 read per 0.5 ticks
  Max reads: 2 (then checkdown)
```

### 8.2 QB Processing

```
QB PROCESSING:

Each tick, QB can:
  1. Make a READ (see one target's status)
  2. DECIDE to throw
  3. HOLD (wait for routes to develop)
  4. SCRAMBLE (leave pocket)

READS PER TICK:
  Base: 1 read per tick
  + (QB Decision Making - 70) ÷ 20 extra reads
  
  Example: QB with 90 Decision Making
    (90-70) ÷ 20 = 1 extra read
    Can make 2 reads per tick (elite processor)
```

### 8.3 Awareness Check (Per Read)

```
AWARENESS CHECK:

For each target QB reads:

1. Calculate ACTUAL Openness (from route vs. coverage)

2. QB sees PERCEIVED Openness:
   
   Perceived = Actual + Variance
   
   AMENDED July 2026 (ADR-039 SA-09). The original text and its worked
   examples DISAGREED, and both are superseded — see the note below.
   
   Variance is SYMMETRIC ABOUT ZERO. Awareness narrows its HALF-WIDTH
   and NEVER shifts its centre.
   
   Elite QB (95 Awareness): a narrow band around the truth
     (rarely wrong, and never systematically optimistic)
   
   Average QB (75 Awareness): a wider band, still centred on truth
   
   Poor QB (60 Awareness): a wide band
     (misreads the situation in BOTH directions)
```

> **AMENDMENT (July 2026, owner ruling on ADR-039 SA-09) — awareness narrows the band; it does
> not bias the mean.**
>
> This section previously specified `+ (QB Awareness - 70) ÷ 5` annotated *"(reduces variance
> range)"*, while **its own worked examples did the opposite**: elite `-5 to +15`, average
> `-9 to +11`, poor `-12 to +8` — every range exactly **20 wide**, with only the **centre**
> moving. The prose said *variance*; the arithmetic said *bias*. The engine transcribed the
> arithmetic faithfully, so **an elite quarterback perceived receivers as MORE OPEN THAN THEY
> WERE**, and the doc's own parenthetical conceded it: *"slightly optimistic"*.
>
> **That is backwards as football.** Elite awareness means **seeing the field accurately** — a
> narrower band around the truth — not optimistically. A high-awareness passer should rarely be
> fooled *in either direction*; a low-awareness passer should be wrong *both ways*. Optimism is
> not a skill, and it is certainly not the same skill as awareness.
>
> **Both the sentence and the examples are superseded.** The sentence was right about the
> mechanism and the examples were right about nothing; they were not two readings of one rule.
>
> **The half-width mapping is deliberately left to the engine**, on the ADR-033 precedent: derive
> it from an existing scale in the game rather than inventing a constant, and state what was
> rejected. Two properties are required and are not the engine's to choose: **the distribution is
> centred on the true value at every awareness**, and **half-width is monotone decreasing in
> awareness**. Both are gateable — see Charter §4.1's monotonicity corollary.
>
> **⚠ THIS CANNOT BE MEASURED ON THE CURRENT CORPUS.** On the flat-60 synthetic league the term is
> a **constant −2 with zero variance across every quarterback**, so **no flat-league measurement
> bears on it** — this finding is *read*, never *swept*. It is the project's first
> **PHASE 2 MEASUREMENT ITEM**: a finding whose evaluation requires real attribute spread and must
> wait for `packages/attributes`. See `CALIBRATION-BACKLOG.md` entry 49.

### 8.4 Effective Openness

```
EFFECTIVE OPENNESS:

Base Openness: Determined by route vs. coverage (0-100)
  70+: Wide open
  50-69: Open
  30-49: Tight window
  15-29: Covered
  0-14: No window

EFFECTIVE Openness accounts for THIS QB's abilities:

If Base Openness < 50 (tight window):
  Window Modifier = (QB Accuracy - 70) ÷ 2
                  + (QB Arm Strength - 70) ÷ 4
                  + (QB Touch - 70) ÷ 4
  
  Effective = Base + Window Modifier

Example:
  Base Openness: 35 (tight window)
  
  Elite QB (90 Accuracy, 88 Arm, 85 Touch):
    Modifier = +10 + 4.5 + 3.75 = +18
    Effective: 53 (this is actually "open" for this QB)
  
  Average QB (75 Accuracy, 75 Arm, 75 Touch):
    Modifier = +2.5 + 1.25 + 1.25 = +5
    Effective: 40 (still a tight window)
```

> **Note (ADR-089 M.25 R74 and M.29; only under the optional `pocket.window` block, off by default; no
> named build carries it yet):** with part 1 on (`read.windowTerm: false`) the read adds no window
> modifier: Effective Openness is the perceived openness, and the read tests only Awareness. With part 2
> on (`contest.windowTerm`), when the actual openness the ball arrives into is below `contest.tightLine`
> (50), the modifier above, each rating's share rounded on its own, is taken off the defender's roll in
> the passing lane (§10.3) and in the contested catch (§11.3). Published openness and catch type do not
> change, and no die is added. Without the block nothing in this section changes.

### 8.5 Target Selection

```
TARGET SELECTION:

After processing all reads:

1. QB evaluates all Perceived Effective Openness values

2. Decision Quality Check:
   Roll: d100 + (QB Decision Making ÷ 5)
   vs. Target: 50
   
   Beat by 30+: OPTIMAL (takes best available)
   Beat by 15-29: GOOD (takes top 2 choice)
   Beat by 0-14: ADEQUATE (takes reasonable option)
   Miss by 1-14: QUESTIONABLE (may take suboptimal)
   Miss by 15+: POOR (likely takes wrong option)

3. Aggressive vs. Conservative:
   Some plays/situations push QB toward:
   - Aggressive: Higher upside targets
   - Conservative: Checkdowns, safe throws
```

> **Note (ADR-089 M.25 R74 and M.29; the same block's part 3, `sticks`):** on third and fourth down a
> receiver whose route's air yards fall short of the line to gain (the smaller of the distance and the
> yards to the goal line) has min(`cap` 20, round(`perYard` 2 × yards short)) taken off his Effective
> Openness at the read, which publishes that value. Target ranking, the throw bar, the desperation bar
> and the clean-pocket pool read it; the checkdown's bar and the choice of throw type (§8.4) read the
> openness before the discount. Without the block nothing in this section changes.

### 8.6 Unseen Defender Check

```
UNSEEN DEFENDER CHECK:

After target selected but before throw:

For each defender QB didn't directly account for in reads:

Roll: d100 + (QB Awareness ÷ 5)
vs. Target: 50 + (Defender Disguise)

Disguise Modifiers:
  Defender in QB's vision cone: +0
  Defender behind other player: +15
  Defender rotating late: +20
  QB Spy: +25

SUCCESS: QB sees them, can adjust throw or change target
FAILURE: Throw proceeds without accounting for defender
  - If defender in passing lane: Interception risk
  - If defender closing on receiver: Contested catch risk
```

### 8.7 Hold Decision

```
HOLD VS. THROW DECISION:

If no target meets QB's threshold AND pocket is clean:

Time Budget = Base 2.5 ticks + (QB Pocket Patience - 70) ÷ 20 ticks

Example: Patient QB (90 Pocket Patience)
  Budget = 2.5 + 1 = 3.5 ticks before forced decision

Each tick held:
  + Routes develop further (+5 to openness per tick up to 3.0 ticks)
    AMENDED July 2026 (ADR-046 ruling, ADR-048 landed) — the gain is
    CONTEST-CONDITIONED. +5 is now the UNIT of a ladder, not a flat rate.
    See the amendment below.
  - Coverage tightens after 3.0 ticks (-5 per tick)   [unchanged]
  - Pass rush continues (pocket may degrade)
```

> **Note (ADR-089 step 8b, M.22; only under the optional `pocket.situation` block, off by default):** the
> budget set at the snap grows by the situation term `s`, in seconds, from the down, the yards to go, a half's
> last two minutes and whether the offense trails, centered on the league's mix of situations; a clean
> move's restated count does not. THROWAWAY's appeal at must act, the contact choice and the pursuit deadline
> falls by 16 points a second of `s`. Without the block nothing in this section changes.

> **AMENDMENT (July 2026, owner ruling on ADR-046) — the openness gain is CONTEST-CONDITIONED. A
> flat gain erases the rep that earned it.**
>
> A flat `+5` was applied **identically, whatever the coverage rep produced**, which makes the §9.3 /
> §9.4 contest decide only **when** a receiver reaches a given openness — never **whether**. Hold the
> ball long enough and a receiver who was stonewalled clears every threshold a receiver who won
> cleanly cleared. **The route-running battle §9.3 exists to resolve had a half-life measured in
> ticks**, and that gets worse, not better, when `packages/attributes` makes route-running
> differences real: a mechanic that erases attribute differences makes Phase 2 look like it did
> nothing.
>
> This is a **structural insensitivity**, the same species as ADR-028's constant swallowing blocker
> quality — the number is not wrong on any scale; the **SHAPE** is wrong.
>
> **RULED: contest-conditioned, NOT proportional.** The owner's football:
>
> > **Separation is created at the break and then DEFENDED.** A corner who lost badly closes ground
> > as the route flattens; a receiver who won cleanly **holds an advantage rather than compounding
> > it.**
>
> **Proportional was refused for a specific reason: it makes the gap widen forever.** A receiver who
> wins by 30 would keep pulling away from one who won by 10, at an accelerating absolute distance,
> and that is not what happens on a route.
>
> **So the rep outcome CONDITIONS the gain rate; it does not SCALE it.** A won rep produces a higher
> gain for the ticks immediately after the break, then converges toward a lower steady rate. A lost
> rep produces little or no gain, and the defender may close.
>
> **Two constraints, SPECIFICATION and not the engine's to choose:**
>
> 1. **A receiver who won his rep by more is never less open at any later tick.** The load-bearing
>    invariant, and gated.
> 2. **Gain must not fully erase the rep's margin at any tick within the route's live window.** The
>    property whose absence created the finding: convergence means *the contest decided nothing*.
>
> ### "THE ROUTE'S LIVE WINDOW" = THE GAIN WINDOW — ruled July 2026, on ADR-048 §6
>
> **Constraint 2 binds across the GAIN WINDOW. Decay proceeds REP-INDEPENDENTLY after
> `decayStartsAtSeconds`, and that is football rather than a defect.**
>
> **The constraint was written to stop the contest deciding NOTHING** — a receiver who beat his man by
> 30 and one who lost by 5 converging in two ticks. **It was not written to make separation
> permanent.** Separation is created at the break and then defended: a corner who lost recovers ground
> as the route flattens, and **by tick 3.5 the play is either gone or has become a scramble drill
> where the original rep no longer describes anything.**
>
> > **What the flat gain got wrong was NOT that beaten receivers eventually catch up. It is that they
> > caught up BEFORE THE CONTEST COULD MATTER.**
>
> **Two facts recorded so this is not re-litigated as a tuning artefact:**
>
> 1. **The floor coming forward is FORCED BY THE RULING, NOT CHOSEN BY THE RATES.** ADR-048's test
>    re-runs the grid over **every** ladder in which a lost rep does not gain and **finds no
>    survivor.** A future reader would otherwise read the tick-3.5 convergence of `CB_ON_HIP` and
>    `CB_IN_POSITION` as a consequence of the chosen numbers. It is not.
> 2. **The cushion the flat gain gave a beaten receiver WAS ITSELF THE DEFECT**, so removing it
>    *necessarily* brings the floor forward. The two are the same change, not a fix and a side effect.
>
> **The rate mapping is the engine's to DERIVE** from an existing scale (the ADR-033 precedent:
> derive it, state what was rejected, never pick a value that makes a downstream metric behave).
>
> **LANDED July 2026 (ADR-048).** `+5` becomes the **unit** of a three-class ladder keyed on the
> `contest` column both band tables already carry, with a burst window of two ticks; every rate is an
> integer multiple of the unit. Both constraints are gated in
> `packages/engine/test/opennessContestConditioning.test.ts`, and the change is priced at **play
> scope** per `docs/design/calibration.md` §5.3's standing rule, with the instrument built before the
> change.
>
> ✅ **THE BOUNDARY CASE ADR-048 §6 BROUGHT IS NOW RULED — see "the route's live window" above.**
> Constraint 2 binds across the **gain window**; past `decayStartsAtSeconds` the decay is uniform and
> rep-independent, and the two lost-rep rows meeting at the scale floor from tick 3.5 is **football,
> not a defect.** Brought rather than tidied, which was the correct handling.

> **pocket-1.s6 (ADR-089 step 6, built behind the switch; its bundle recorded
> at `b67e8c3` and measured at step 6, ADR-089 Appendix K; P9 to P12 in
> contracts since `d9596ce` and P20 since `ce6abaf`, so only the unseen answer
> is refused, until P21 is lifted; not the default): the escape cap and the spent
> case.** Under `pocket.outs` with `escapeCap` he has one escape roll a play, forced or clean
> (`maxPerPlay` 1; ADR-089 §4.7's "Escape capped at one per play", read as one roll, the reading
> AM-13 files as `escapeCap`, CHOSEN): once a `scramble` CHECK is drawn, ESCAPE is offered at no
> later pick. The forced pick's ranking leaves it out as it leaves out STEP_UP and THROWAWAY when
> they are not offered, and the clean pick (§7.1's step-5a note) is not offered it. A play that
> rolls more than one escape today draws fewer dice under the cap.
>
> **The spent case** is a clean expiry with his move used or not offered and his one escape spent,
> so the clean pick has nothing to offer. The design did not foresee it, and every way through it
> breaks a filed word, so which way is played was the owner's question (step 6's question 1). Each
> way sits behind `escapeCap.whenSpent`. The answer came in the owner's own words (2026-11-27
> 20:59:04Z): his call by Decision Making, Discipline and Pocket Feel; he throws it away if he
> feels outside the tackle box, and inside it he waits, looks for a lane or forces one, while the
> receivers' scramble drill may free a man. Asked when that is built, the owner chose "At step 7"
> (21:41:50Z): step 6 has every passer wait, and step 7 builds the full choice once Pocket Feel
> exists. So `HOLD` is the owner's interim at step 6, filed by AM-13 (ADR-089 Appendix J, J.11) and
> each bundle's default, with the full choice at step 7; the other ways stay built behind the leaf,
> and no step-6 arm plays them:
>
> - `HOLD` (the owner's interim at step 6): no die, no throwaway and no CLOCK_EXPIRED. He publishes
>   `QB_DECISION` HOLD and keeps reading, so a man at the normal bar, or at 30 or more on a later
>   expiry tick (D23's bar, CHOSEN), still gets the ball. These holds are counted apart.
> - `TODAYS_PATH`: no die, and the path after the pick runs as at 5a, a CLOCK_EXPIRED throwaway
>   where the throwaway gate allows one (§7.2: the real rule, or without it the 2.0 s gate), else a
>   hold.
> - `SECOND_ESCAPE`: the clean pick offers ESCAPE once more, the play's one second escape roll; once
>   it is drawn the case holds (CHOSEN).
> - `BELOW_30`: no movement die, and today's decision roll over the tick's candidates with no floor,
>   in place of D23's 30; with nobody read, a hold.
> - `CONTAINED_DOES_NOT_SPEND`: a CONTAINED roll does not spend the escape (one he won or was caught
>   on does), so ESCAPE is offered again at a later pick, and in the one spent case left, a
>   quarterback who shed a caught escape (§8.8), he holds.
>
> **How often, as a bound.** Under the cap a play reaches the spent case only after its first escape
> roll was CONTAINED, or CAUGHT and then shed under §8.8's contact, so at most 4.6 per 100 clean
> dropbacks on flat and 2.6 on gen (MEASURED on E9's first seed set, ADR-089 step 6's plan §2.3).

> **pocket-1.s7 (ADR-089 step 7, built behind the switch; not recorded, not measured, not the
> default; every leaf that waits on a petition refused before a die until the lift, §7.1's step-7
> note): his reactions.** Each part has its own leaf in `pocket.sight` and plays alone on H0's tree
> as well as in the bundle; a part played alone draws no look, so every threat counts as
> registered from his creation, EARLY when created more than half a second out (CHOSEN, AM-20
> `arms`). Unless a bullet names other dice, each pick is today's ranked pick: one d100 +
> round(`poise` / 5) + round(`awareness` / 5) against 50, bands SOUND, RUSHED and PANICKED taking
> the first, second and third option (MEASURED, the build's `pocketMovement` tunables).
>
> - **The alarm** (`alarm`; AM-4's alarm; AM-20 `approachTables`). A man registered EARLY sets off
>   one alarm a play, at the first decision after the look that registers him: the snap look's on
>   his first tick (the owner's "Yes, at the snap", REAL), a beat look's on the tick he enters the
>   list, a top-of-tick look's on that tick, and a bull rusher's on the first status tick after his
>   push window's first report. None for a man registered LATE and none after he came round behind;
>   an alarm due while his threat is off the list waits for his next threat. On a forced tick every
>   alarm due folds into must act's one pick (D36: counted fired, no `:alarm` CHECK); otherwise each
>   is picked in D36's order on `movement/t<tick>/<rusherId>:alarm`, over his approach's table at
>   urgency 0, each pick seeing the moves before it (CHOSEN, AM-20). The tables (CHOSEN, AM-20,
>   ADR-089:822-827), each in its written order, which ties keep:
>
>   | Approach | Options and base appeals |
>   |---|---|
>   | PUSH | HOLD 60, SLIDE_POCKET 45, ESCAPE 20 |
>   | ARC | STEP_UP 60 (climb lane open), HOLD 45, ESCAPE 25, SIDESTEP 40 (climb lane shut) |
>   | THROUGH | SLIDE_POCKET 60, ESCAPE 40, SIDESTEP 40, HOLD 30 |
>   | FREE | SIDESTEP 60, ESCAPE 45, HOLD 30 |
>
>   HOLD, STEP_UP and ESCAPE keep today's rating terms and urgency slopes (MEASURED, the build's
>   appeals); SLIDE_POCKET has no rating term and STEP_UP's slope, -2, and SIDESTEP no rating term
>   and a slope of 0 (CHOSEN, AM-20). THROWAWAY comes last, at today's appeal, where it is allowed. A
>   table names SLIDE_POCKET only with the slide's part and SIDESTEP only with the sidestep's. Must
>   act ranks over the table of the man who set it, at must act's urgency; without a table, today's
>   list.
> - **The slide** (`slide`; AM-20 `slide`; P14). Once a play he slides the pocket: off a bull rush
>   (the PUSH man DELAYED 1.0 s, owed before his beat and served when his threat is created), off a
>   man straight through (the THROUGH man DELAYED 0.5 s), or on a clean expiry with no threat, as
>   the clean pick's MOVE when the climb lane is shut (CHOSEN, AM-20). Each DELAYED keeps the
>   threat's own `rollRef`. It is offered where the table names it, against the alarm's man or the
>   man who set must act, and where no table applies (arm J4's must act) at its own appeal, 55 with a
>   slope of -2 (CHOSEN, AM-20), when the man who set must act is PUSH or THROUGH and the climb lane
>   is shut. Its side is D15's, away from the man it is off first, and it is never toward a
>   registered live threat (it is not offered when D15 could send it there). Where D15's rules tie,
>   the `tieBreak` leaf (SLIDE_SIDE_THEN_FIRST_READ, arms J0 and JF; CHOSEN) takes the card's slide
>   side, then his first read's route side, then the parity of the pick's face; without the leaf,
>   parity. Slide-sooner: each live man on that side he has not registered arrives one tick sooner
>   (CHOSEN, AM-20), never before the next tick, re-published TRAVELLING, so it arises only under a
>   registration that rolls. It writes `QB_DECISION` SLIDE_POCKET with its direction. No die of its
>   own: the pick's die decides, and the side is a rule.
> - **The sidestep** (`sidestep`; AM-20 `sidestep`; P15; ADR-089:834). Once a play, against a man
>   he registered EARLY whose approach is FREE, ARC or THROUGH and who is within 1.0 s and not yet
>   there (0 < r10 <= 10; at contact no window test; CHOSEN, AM-20), never on a tick that already ran
>   a contest. It is offered where the table names it, at the alarm against the alarm's man and at
>   must act against the man who set it, and where no table applies (arm J3's must act) at its own
>   appeal, 40 with a slope of 0 (CHOSEN, AM-20). The dodge: the rusher's d100 + round(`agility` / 5)
>   on `rush/t<tick>/<rusherId>:dodge` against the quarterback's d100 + round(`agility` / 5) +
>   round(`awareness` / 5) on `rush/t<tick>/<quarterbackId>:dodge:<rusherId>`, no tilt,
>   RUSHER_CONNECTS at a margin of the boundary, 5, or more, else QB_DODGES (CHOSEN, AM-20). With
>   every rating 60 he dodges 65.14 times in 100 (INFERRED, exact over the faces; AM-20 files 65.1). A
>   won dodge delays the man by 0.5 + max(0, (speed - 50) / 50) s, rounded up to the half-second tick,
>   so 0.5 s at speed 50 or less, 1.0 s from 51 to 75 and 1.5 s from 76 (CHOSEN, AM-20), published
>   DELAYED naming the `:dodge` CHECK, and the man comes round behind (§7.2's step-7 note). A lost
>   dodge puts the man's hands on him: his contact contest follows (§7.1's step-4 note), with no
>   second choice at contact. It writes `QB_DECISION` SIDESTEP.
> - **The step-up sized by the drop** (`stepUpSizing`; AM-20 `stepUp`; D22). A step-up's delay is
>   the card's drop over 7 yards a second, to the nearest tenth: 1.0 s under center (7.0 yards) and
>   0.7 s in shotgun (5.0 yards) (the 7 CHOSEN, AM-20; the drops MEASURED, the playbook's cards). The
>   walk reads each live man's approach: every ARC man and every other EDGE man who is not THROUGH
>   is DELAYED (an ARC man climbed under still comes round behind, as today); a THROUGH man he has
>   not registered comes to the next tick, re-published TRAVELLING; a registered or dodged THROUGH
>   man and an INTERIOR man who is neither are not walked. A delay that would push an arrival past
>   the clock's last tick is cut to end there, and a threat created on the step-up's own tick is not
>   walked. Each DELAYED keeps the threat's own `rollRef`. §7.1's step-4 note has the race's bound
>   under the sizing. No die; without the leaf the climb is today's.
> - **The contact choice** (`contactChoice`; AM-20 `contactChoice`; D14; question 9, answered Real
>   rule). At the contact site (§7.1's step-7 note, step 5) each arrived man with a choice
>   (registered, not NEVER; on a tree without a registration that rolls, every man) gets one pick on
>   `movement/t<tick>/<rusherId>:contact` at the arrival's urgency, 3 (MEASURED: the 1.5 s horizon,
>   `pocketMovement.urgencyHorizonSeconds`, over the 0.5 s tick), over: FIGHT, 40 +
>   (`strength` - 70) / 5 + (`agility` - 70) / 5, +10 against PUSH or BLOCKED, slope 0 (CHOSEN,
>   AM-20); THROWAWAY, today's appeal, 25 + (`decisionMaking` - 70) / 3 + (`awareness` - 70) / 4 + 8
>   an urgency step (MEASURED, the build's appeals), where the in-pocket rule allows one, never
>   against a man on the free-run clock, from BEHIND or on a caught escape; and SIDESTEP where he is
>   eligible, at his table's SIDESTEP base with no climb-lane test (FREE 60, ARC and THROUGH 40), or
>   without the alarm at its own appeal, 40 (CHOSEN, AM-20). Each term is rounded on its own. Ties
>   go FIGHT, THROWAWAY, SIDESTEP. With every rating 60, FIGHT scores 36 (46 against PUSH or
>   BLOCKED) and THROWAWAY 44 (INFERRED, the appeals' arithmetic). FIGHT publishes HOLD and his
>   contest follows; THROWAWAY is `QB_DECISION` THROWAWAY, `QB_HIT` ARRIVAL and then a POCKET_DURESS
>   throwaway naming the `:contact` CHECK, and the ball goes; SIDESTEP is the dodge above, a win
>   ending his contact. A NEVER man gets no pick, only his contest. On the leaf step 6's bar on a
>   throwaway on a contest tick lifts, and the leaf is refused with the information order
>   CONTEST_BEFORE_THROW.
> - **The rating signs** (`signs`; AM-20 `signs`; question 11, answered Yes). `poise` is accuracy
>   under pressure and leaves HOLD's appeal wherever HOLD is ranked (today's list at must act, and a
>   table's HOLD row), so HOLD moves by -round((`poise` - 70) / 2): +20 at `poise` 30, +10 at 50, +5
>   at 60, 0 at 70 and -10 at 90 (INFERRED). The pick's die keeps its `poise` term, `pocketPatience`
>   stays in HOLD (question 11's named exception), and the picks that rank no HOLD are untouched.
> - **Dice and roll accounting.** The only new families (`<play>` as in §7.2's step-7 note):
>
>   | Family | Drawn | CHECK |
>   |---|---|---|
>   | `<play>/movement/t<tick>/<rusherId>:alarm` | at most one a rusher a play, none on a tick that draws must act's `:movement` | `pocket_movement` (P13's roll accounting), then the `QB_DECISION` it picked |
>   | `<play>/movement/t<tick>/<rusherId>:contact` | at most one a rusher a tick, on a tick he stands ARRIVED | `pocket_movement`, then FIGHT's HOLD, the throwaway or the dodge |
>   | `<play>/rush/t<tick>/<rusherId>:dodge`, then `<play>/rush/t<tick>/<quarterbackId>:dodge:<rusherId>` | at most one dodge a play, the quarterback's face right after the rusher's | `arrival_contest` (P15), band RUSHER_CONNECTS or QB_DODGES |
>
>   The slide, the tie, the sizing, the walk and the signs draw nothing. The slide and the sidestep
>   add the choices SLIDE_POCKET and SIDESTEP (P14, P15) and no event kind.

> **pocket-1.s7 (ADR-089 step 7, built behind the switch; not recorded, not measured, not the
> default; every leaf that waits on a petition refused before a die until the lift, §7.1's step-7
> note): his feel, the hemmed-in pick and the grounding call.** These run only under `pocket.feel`,
> each behind its own leaf. The owner's two questions are leaves: the tackle-box rating
> (`pocket.feel.boxRating`) and the grounding answer (`pocket.feel.grounding`, CALL or COUNT); so is
> AM-21's filed reading of the tick (`pocket.feel.guessTick`). AM-21 files the answers, and the
> bundle's default is the recommended ones, `pocketFeel` and CALL, with the guess read to the tenth.
>
> - **His guess** (`guess` POCKET_FEEL; AM-21 `guess`; P22; played under LOOKS only). At the look
>   that registers a man (a bull rusher at his push window's first report), one d100 on
>   `sight/t<tick>/<rusherId>:feel`, face f, fixes his miss for that man for the play as a whole
>   number E, in percent: E = round(100 x s x z), z the standard normal quantile of (f - 0.5) / 100
>   (`FEEL_Z`, frozen as literals) and s his miss size by `pocketFeel`, 0.33 at 30, 0.25 at 50 and
>   0.10 at 70, straight lines between and held beyond (CHOSEN, AM-21 `missSizes`), with halves going
>   away from zero. z of face 101 - f is minus z of face f, so E's mean over the faces is 0 at every
>   rating (INFERRED): his guess is right on average. A man registered again after he came round
>   behind keeps his first miss. From the draw on, his guess of that man's time left in whole tenths
>   is g10 = floor((t10 x (100 + E) + 50) / 100), t10 the true time left in tenths, an integer test,
>   never a float. Under TO_THE_TENTH (AM-21's filed reading, CHOSEN) must act reads g10 <= 5 (its
>   half second, MEASURED, `arrival.collapsingWithinSeconds` under `pocket-1` from step 2), the
>   SIDESTEP window g10 <= 10 (its 1.0 s, CHOSEN, AM-20), and the orders it sets by g10, the
>   smallest first, an equal g10 going to EDGE (`arrival.simultaneousArrivalPriority`), then the
>   rusher's id; AT_MOST_HALF compares the product t10 x (100 + E) itself. What reads his guess:
>   must act's registered part at both call sites and the man who sets it, so D36's fold and must
>   act's table; the SIDESTEP window (its "not yet there" stays the truth); D36's order; and D15's
>   SET_OFF and NEAREST, at an escape and at a slide. The looks, the arrivals, the contact, the
>   status, the urgency, the catcher's order and his accuracy read the truth: "The hit and the sack
>   still come when the rusher really gets there" (the hand-out page for the `pocketFeel` rating). A
>   bail, a must-act pick set off by his guess while the true time left was more than half a second
>   (CHOSEN, AM-21 `bail`), has no field of its own: calibration counts it from the stream.
> - **His feel for the tackle box** (`boxFeel` FEEL; AM-21 `boxFeel`; P22). It is read at the
>   hemmed-in pick only, once a play, before the pick. His true spot there is inside the box (CHOSEN,
>   AM-21, as step 6 records every in-pocket throwaway with `outsideTackleBox` false), so feeling
>   outside is always wrong. One d100 on `movement/t<tick>:box`, face f, with no modifier, is his
>   feel: OUTSIDE when f is at most 100 x his wrong-feel chance, else INSIDE. The chance is its own
>   value, set equal to the miss sizes at his rating (0.33 at 30, 0.25 at 50 and 0.10 at 70,
>   straight lines between and held beyond; CHOSEN, step-7 plan §2.13), and the test is read
>   exactly, in twentieths: OUTSIDE when 20 x f is at most 660 at a rating of 30 and below,
>   660 - 8 x (rating - 30) up to 50, 500 - 15 x (rating - 50) up to 70 and 200 at 70 and above
>   (INFERRED from the chance), an integer test, never a float. The rating is the owner's tackle-box
>   answer, each read by registry id: `pocketFeel` (One rating, the owner's answer of
>   2026-12-01T18:59:29Z, REAL) or `awareness` (Two judgments, built, its CHECK's words beyond P22
>   as landed, so it waits on a petition of its own). At the truth no `:box` is drawn and he feels
>   INSIDE.
> - **The hemmed-in pick** (`hemmed`; AM-21 `hemmed`; P24; arm JF2; the owner's words of 2026-11-27
>   20:59:04Z, REAL, in the spent-case note above). It takes the spent case's place on the play's
>   first clean expiry with his move used or not offered, his one escape spent (contained or shed,
>   never won, since a clean expiry needs him in the pocket) and nobody open, once a play, so it
>   comes only under the escape cap. His feel for the box first, then one pick on
>   `movement/t<tick>:hemmed` at urgency 0, its `rollRef` naming that tick's `:box` CHECK (none at
>   the truth), over the list for what he feels, each option at AM-21's appeal with a slope of 0
>   (CHOSEN), ties in the written order:
>
>   | He feels | Options and appeals | All 60 |
>   |---|---|---|
>   | OUTSIDE | THROWAWAY 68 + `decisionMaking` / 4, LANE 55 + `pocketFeel` / 2, DRILL 38 + `decisionMaking` / 4 | 66, 50, 36 |
>   | INSIDE | DRILL 55 + `decisionMaking` / 2, LANE 55 + `pocketFeel` / 2, FORCE 35 - `discipline` / 2 | 50, 50, 40 |
>
>   Each term is round((rating - 70) / divisor), a half going toward plus infinity; the last column
>   is INFERRED. THROWAWAY ends the play: `QB_DECISION` THROWAWAY and a POCKET_DURESS throwaway
>   naming the `:hemmed` CHECK, `outsideTackleBox` false, with today's runoff. DRILL gives each
>   eligible receiver with a defender on him one drill rep (step 6's, §8.8, its `scramble_drill`
>   CHECK naming the `:hemmed` CHECK), whose burst steps (step 6's two, CHOSEN), +20 TRAILING,
>   +10 EVEN and none IN_FRONT at the build's 5 a step and burst multiples 2, 1 and 0 (MEASURED,
>   `route.opennessGainPerTick` and `route.contestGain`), go to his openness in the pocket, then
>   HOLD; a man with nobody on him gets no rep. LANE is HOLD, and his run, an escape roll, comes on
>   the first later tick that is not forced and ran no contest, with his lane open (no registered
>   live FRONT threat under the climb lane rule FRONT, no INTERIOR threat under INTERIOR); must act
>   drops it. FORCE is the escape roll now, its target raised by 10 (CHOSEN). A LANE or FORCE escape
>   is the play's second, counted apart from the cap. On later expiries the spent case runs as
>   answered.
> - **The grounding call** (`grounding` CALL; AM-21 `grounding`; P23; Rule 8-2-1, REAL). A wrong
>   throwaway, the hemmed-in pick's THROWAWAY on a tick on which no eligible receiver's route has
>   reached its break (step 6's in-pocket rule, §7.2), is intentional grounding. After the THROWAWAY
>   and before `PLAY_RESULT`: a `FOUL` (INTENTIONAL_GROUNDING, the quarterback, the offense,
>   DURING_PLAY, on the pick's tick, at the line of scrimmage less the card's drop, naming the
>   `:hemmed` CHECK, `flagged` as the officials judged it); the officials' `official_sees` CHECK, one
>   d100 on `movement/t<tick>:hemmed/officials` at a plain foul's seen chance, 95 in 100 (CHOSEN,
>   ADR-093 §5.2), times the crew, let-them-play and road factors, with grounding's crew weight 0
>   (its crew SD is 0%, REAL, ADR-093:463), naming the `:hemmed` CHECK; and on a flag the defense's
>   `PENALTY_OPTION` (ACCEPT, or after the two-minute warning ACCEPT or ACCEPT_NO_RUNOFF) and its
>   `PENALTY`, naming the `:hemmed` CHECK: loss of down and 10 yards from the previous spot, cut to
>   half the distance, or the spot of the pass when that is worse, and a safety from the end zone
>   (REAL, the rulebook). The play stays an incomplete pass; `applyPlayOutcome` takes the
>   enforcement, and the game loop reads the safety, the runoff and the clock from the stream. With
>   no officials' context (the bench, a harness) the call reads an average crew, period 1 and a score
>   of 0 to 0 (CHOSEN). The NFL flags it 1.21 times in 1,000 scrimmage snaps (REAL, ADR-093:541).
>   Under COUNT the engine writes nothing, and calibration counts the would-be grounding from the
>   stream.
> - **Dice, events, the statline and the printout.** The only new families (the drill's aside,
>   which is step 6's `movement/t<tick>:drill:<receiverId>`):
>
>   | Family | Drawn | CHECK |
>   |---|---|---|
>   | `<play>/sight/t<tick>/<rusherId>:feel` | one a registered rusher a play, right after the look that registers him | `pocket_feel` (P22): actors [quarterback, rusher], `testsAttrs` [pocketFeel], no target, margin E, band LONG (E above 0: he thinks he has more time than he has), SHORT (below 0) or EXACT; `rollRef` the registering look's `pocket_sense` CHECK, none for a bull rusher |
>   | `<play>/movement/t<tick>:box` | at most one a play, just before the hemmed-in pick | `box_feel` (P22): actors [quarterback], target 100 x the chance, margin the face less the target, band OUTSIDE at a margin of 0 or less, else INSIDE; `testsAttrs` the answer's rating; no `rollRef` |
>   | `<play>/movement/t<tick>:hemmed` | at most one a play | `pocket_movement`, `rollRef` the `:box` CHECK when one was drawn |
>   | `<play>/movement/t<tick>:hemmed/officials` | CALL only, at most one a play, at a wrong throwaway | `official_sees`, naming the `:hemmed` CHECK, as the `FOUL`, the `PENALTY_OPTION` and the `PENALTY` do (P23) |
>
>   Under the full `pocket-1.s7` no label is drawn twice in a play. No event kind and no payload
>   field is added beyond P13 to P15 and P22 to P24. No statline branch is step 7's: the hemmed-in
>   THROWAWAY is a pass attempt as every throwaway is, a dodge credits no sack, and the `FOUL` and
>   the `PENALTY` feed no line. The debug printout prints his looks and his guesses in a section of
>   their own ("SIGHT AND FEEL"); his feel for the box and the alarm's, the contact choice's and the
>   hemmed-in pick's `pocket_movement` rows by label; a hemmed-in DRILL's reps; SLIDE_POCKET and
>   SIDESTEP as decisions; a DELAYED naming a `:dodge` CHECK as the dodge's; a TRAVELLING the slide
>   or the step-up publishes as that decision's effect, never as a won rep; and the `FOUL`, the
>   officials' CHECK, the `PENALTY_OPTION` and the `PENALTY` in a FLAGS section. Every play of a
>   legacy game and of steps 1 to 6 prints as it did (`test/pocketS7.render.test.ts`, digest for
>   digest).

### 8.8 Scramble Decision

```
SCRAMBLE TRIGGER:

QB scrambles when:
1. Pocket collapses AND no hot route
2. Time budget exceeded AND no open target
3. Strategic decision (designed scramble/QB run)

SCRAMBLE VISION:

When scrambling, QB vision cone changes:
- Forward cone: Full awareness
- Direction of run: Reduced awareness (-20)
- Back toward line: Very limited (-40)

RECEIVER SCRAMBLE RULES:
On scramble trigger, receivers:
1. Stop running routes
2. Find open grass
3. Work back toward QB's vision cone

Scramble Resolution:
  QB Improvisation + Mobility vs. Pursuit
  See Phase 6 for full resolution
```

> **AMENDMENT (July 2026, owner ruling — ADR-055 §6) — PURSUIT HAS ITS OWN ACCURACY, READ-CAPACITY AND
> DECISION-FORCING RULES, NOT §7.2's.** Once the escape succeeds, the passer is out of the space §7.2
> classifies, and §7.2's `POCKET_STATUS` stops being published for the rest of the play (see §7.2's own
> amendment note). A throw released mid-pursuit, and the reads that lead to it, are still governed by
> real mechanics — they are just pursuit's own, not the pocket ladder's:
>
> | quantity | rule during pursuit | anchor |
> |---|---|---|
> | accuracy penalty on a throw released mid-pursuit | flat `-10`, not escalating with the pocket ladder | ⛔ **`RULED, NOT DERIVED` — see below** |
> | QB read capacity per tick | flat `-1`, not escalating with the pocket ladder | ⛔ **`RULED, NOT DERIVED` — see below** |
> | when the desperation (lower-bar) throw threshold applies | exactly the tick before the pursuit deadline forces the ball down anyway | 🧮 **DERIVED — zero new magnitude** |
>
> **RULED (owner, July 2026), AFTER THIS SECTION REPORTED THE QUESTION AS OPEN.** ⚠ **The two-halves
> convention applies, and the halves have different status.** That a penalty exists at all is now
> ⚖️ **OWNER RULING**: *a quarterback throwing while scrambling, with a pursuer inside 1.5 seconds, is
> LESS ACCURATE than one throwing from a clean pocket — true independent of any measurement.* Shipping
> `0` was not a neutral abstention; it was a claim, and the claim was false — before this ruling a
> scrambling passer carried `pocket.accuracyModifier`'s `-10`/`-20`/`-30` on every throw, so `0` quietly
> **removed a 10-to-30 point accuracy penalty from every scramble throw**, in a subsystem measured
> completing 39.6% against a real ~64.6%. The MAGNITUDE, by contrast, is ⚠ **PROVISIONAL — CARRIED, NOT
> DERIVED**: no anchor of the shape `containRetiresAfterConsecutiveContains`'s or `pressureWithinSeconds`'s
> (two independent structural facts already in the model, converging on one number) exists for "how much
> does throwing on the run with a pursuer closing cost a quarterback's accuracy" or "how many fewer
> receivers can he process a tick while doing it" — this section states a vision-cone penalty on the READ
> (the −20/−40 above, already wired) and states nothing about the THROW or CAPACITY. Both constants are
> set to the pocket ladder's own `PRESSURE` row (`-10` accuracy, `-1` read capacity): a scrambling passer
> is DISTURBED but not COLLAPSED-UPON, and reusing PRESSURE's numbers asserts nothing new about
> magnitude while refusing to assert that scrambling is free — the smallest claim available that is not
> false. Marked `RULED, NOT DERIVED` rather than `DERIVED MECHANIC` for exactly that reason: the
> mechanic's existence is ruled, but the magnitude is carried, not derived, and may not be cited as
> evidence about scramble accuracy until it earns a derivation or a football argument of its own. See
> `packages/engine/src/tunables.ts`'s comment on `scramble.accuracyModifier` for the full accounting and
> the marker survey that produced `RULED, NOT DERIVED`.
>
> **The derived one.** Every pursuit tick still reaches a genuinely open target through the ordinary
> throw threshold, unconditionally — that check does not change during pursuit. The lower, DESPERATION
> bar (§8.5) is available starting on the single tick immediately before the pursuit clock would force
> the ball down anyway (`sim/passPlay.ts`'s own tuck rule), giving the passer exactly one last chance at
> a mediocre-but-live target before the mechanical run-it-out takes the decision away from him. This
> reads only `pursuitSeconds` (above) and the engine's own tick step, both already ratified elsewhere —
> no third number was added to produce it. An earlier draft forced the lower bar on EVERY pursuit tick
> (derived from "the progression order is already gone the instant he leaves the pocket, so there is no
> tick on which holding is the answer") and that reading proved too strong: it measurably let a
> quarterback who missed a disguised blitz complete or check down instead of eventually being run down,
> inverting §5.3's own protected finding that a missed blitz is the most dangerous snap in the sample.
> See `resolve/scramble.ts`'s `pursuitForcesDecision` for the full account, kept rather than smoothed
> over per this project's standing rule that a wrong premise is reported, not erased.

> **pocket-1.s6 (ADR-089 step 6, built behind the switch; its bundle recorded
> at `b67e8c3` and measured at step 6, ADR-089 Appendix K; P9 to P12 in
> contracts since `d9596ce` and P20 since `ce6abaf`, so only the unseen answer
> is refused, until P21 is lifted; not the default): his outs.** These rules run
> only under `pocket.outs` (§7.1's step-6 note), each behind its own part's leaf. A reading the
> design leaves is CHOSEN and is one AM-13 files; where a part was the owner's question, AM-13
> files the owner's answer (ADR-089 Appendix J, J.11), and that answer is each bundle's default.
>
> - **Where a failed scramble starts** (`scrambleStart`; the owner's step-6 question 2).
>   `ZERO_GAIN_ONLY`, by the owner's answer "Only no-gain runs" (2026-11-28 16:49:40Z): only a
>   scramble run that gains nothing is moved back, ending where he is, at minus the card's
>   `dropDepthYards` (5.0 yards shotgun and 7.0 under center, D22; MEASURED, the playbook's cards),
>   and every other run keeps its yards. `EVERY_RUN`, played only as information (H2L, HB2L): every
>   scramble run starts there, the design's words (ADR-089 §4.6 f and §4.7), so its zone events
>   count from there and a tackle in the first zone can end behind the line. The run's dice do not
>   change. Under `ZERO_GAIN_ONLY` the
>   zone events are the run as played (zone 1, 0 yards), and only `RUN_RESOLUTION.yards` takes the
>   minus 5 or minus 7, as a designed run's tackle for a loss already breaks the zone sum; the debug
>   printout words it "tackled behind the line". Before step 6 no scramble run loses yards: it
>   starts at 0 and no tackle band pays less (0 of about 25,000 scramble runs over the eight probe
>   corpora; MEASURED, ADR-089 step 6's plan §2.2).
> - **The failed scramble scored as a sack** (`failedScrambleSack`; ADR-089 §4.7, question 8,
>   answered Sack). The rule, written once here: on a play whose `PLAY_START` carries
>   `scoring.failedScramble` "SACK" (written only under the part), a `RUN_RESOLUTION` of carry type
>   SCRAMBLE with yards at or below 0 is a sack. Its yards are sack yards, it is not a rush, and it
>   is credited to the run's tackler (the defender in the last tackle contest he lost, the box
>   score's ADR-010 inference) as a sack with no tackle and no tackle for a loss, as a sack in the
>   pocket is (CHOSEN). Every reader applies "the marker, carry type SCRAMBLE, yards at or below 0"
>   before its own branches, because without the scramble start every failed scramble gains exactly
>   0. The marker is needed because 65 to 71 in 100 scramble runs gain exactly 0 today (MEASURED,
>   ADR-089 step 6's plan §11.1), and rescoring them without one would change legacy box scores. No
>   die and no event changes for it.
> - **Pursuer speed and Mobility's weight** (`pursuit`; CHOSEN). The escape target gains
>   `round((S - 70) / 5)`, S the highest Speed among the card rushers on the side he breaks to, live
>   or blocked, and 0 when that side holds none; that man joins the `scramble` CHECK's actors and
>   Speed its `testsAttrs`. The roll's Mobility term goes from `round(Mobility / 5)` to
>   `round(Mobility / 10)` plus a flat 7 named "Mobility centering", so a 70 quarterback's roll is
>   where it was and more mobility still helps, by less. Improvisation stays at `/ 5` (MEASURED,
>   `scramble.attrDivisor`).
> - **No late horizon sack** (`noLateHorizonSack`; CHOSEN). The pursuit deadline is
>   `max(escapeTick + tickStepSeconds, min(escapeTick + pursuitSeconds, maxTick))` (0.5 s, 1.5 s and
>   6.0 s; MEASURED, the build's tunables), and the play runs one tick past `maxTick` only for a
>   live scramble whose deadline is past it; that tick runs the scramble's own logic only (his
>   reads, a throw on the run, the deadline). An escape at 5.0 or 5.5 s reaches its deadline at
>   6.0 s and one at 6.0 s at 6.5 s, so no escape runs off the clock into the horizon coverage sack.
>   The desperation bar in the note above reads the same deadline, so it moves with it.
> - **Escape direction** (`direction`; D15, D16; P11). The side he breaks to is the first of four
>   rules that decides it: (1) on a forced pick, away from the live threats inside must act's half
>   second (D32; MEASURED, `arrival.collapsingWithinSeconds`) that set the reaction off, when every
>   one of them with a side is on one side; (2) else away from the nearest live threat with a side,
>   `simultaneousArrivalPriority` breaking exact ties; (3) else toward the side with fewer card
>   rushers; (4) else by the parity of the pick's own d100 face, odd LEFT and even RIGHT
>   (mirror-balanced in distribution, CHOSEN in the design). This holds for a uniform
>   face but not for the faces that reach PARITY, since a clean pick that offers
>   both the climb and the escape takes the escape only on faces 1 to 25 for a flat
>   passer, which gives LEFT about 0.8 points of PARITY's breaks on flat and
>   about 0.45 points of its decisions that name a side (INFERRED; ADR-089
>   Appendix K, K.8). A clean break-out has nothing that set it off and starts
>   at (2). A man's side is his matchup's card side and a looper's his partner's
>   (D16), read once at the snap and never from the threat. No die. The side is published as
>   `QB_DECISION.direction` (P11) on the SCRAMBLE of an escape he won and on the HOLD of one he was
>   contained on, and nowhere else: a caught escape publishes no decision (its contact names the
>   man), and the deadline's decision carries none, because he is already running that way. Alone,
>   nothing reads the side.
> - **The side-aware catch** (`sideCatch`, with the direction; ADR-089 §4.7, question 17, answered
>   Yes). The escape target becomes `50 + 10 x live + 15 x unregistered + 5 x urgency` plus the
>   pursuer term, counting the men on his side (50 and 5 MEASURED, `scramble.target` and
>   `scramble.perUrgencyStepPenalty`; 10 and 15 CHOSEN in the design), in place of today's 10 for
>   each EDGE threat on either side (MEASURED, `scramble.edgeThreatPenalty`). Every live threat is
>   registered until step 7, so the unregistered men are the card rushers on his side still in their
>   blocks whom he had not checked, by the band of the pick that offered the escape: SOUND checked
>   them all, RUSHED only the men in front (INTERIOR, in front of him by the card's rule for a man
>   without an arc; INFERRED), and PANICKED none. The roll's actors are the quarterback, every live
>   threat and the blocked card rushers on his side. A caught escape's catcher is the first
>   unregistered man on his side (card order), else the nearest live threat on his side, else
>   today's man, else nobody. Without the caught escape as contact a blocked man's catch is a sack
>   with no sacker. At the baseline a RUSHED or PANICKED break-out with one unchecked man is caught
>   about 16 times in 100 instead of about 1, and with two about 31 (INFERRED, the roll's
>   arithmetic).
> - **The caught escape as contact** (`caughtAsContact`; ADR-089 §4.7; P20). A caught escape that
>   names a man is a contact with him, built at the escape site: for a blocked man from the card
>   (approach BLOCKED, from FRONT for INTERIOR and SIDE for EDGE), for a live man from his approach
>   and alignment. Its `contactSeconds` is the tick of the escape roll that caught him (ticks are
>   seconds from the snap). The contest is step 4's by rule on P6's labels (§7.1's step-4 note):
>   before the play's first shed the rated contest, the rusher's d100 on
>   `rush/t<tick>/<rusherId>:contest` and the quarterback's on
>   `rush/t<tick>/<quarterbackId>:contest:<rusherId>`; after it the second arrival, one d100 on
>   `rush/t<tick>/<rusherId>:contest2`; with step 4's tilt for the catch's tilt class. When that
>   label was already drawn for him on that tick, no die is drawn and the catch is his sack
>   (CHOSEN), so no label repeats. RUSHER_SACKS is his sack, and its `QB_HIT` SACK credits him in
>   the box score. On QB_SHEDS the ball is still in his hand in the pocket: he holds the tick
>   (`QB_DECISION` HOLD, with no direction), a live catcher's threat goes back by his approach and
>   is published DELAYED, as step 4's shed, a blocked man stays in his block, and later contacts
>   follow step 4's rules. A catch that names nobody stays today's sack with no sacker.
> - **Seen or unseen** (`caughtSeen`; the owner's step-6 question 3). `SEEN`, by the owner's answer
>   "Seen for now" (2026-11-27 21:00:01Z), until step 7 builds his sight and decides it: every
>   contact stays seen, as `QB_HIT.seen` reads before step 7, with the design's "unseen if
>   unregistered" acting at step 6 through the 15 alone. `UNSEEN_IF_UNREGISTERED`, not chosen, makes
>   an unregistered blocked man's catch unseen, so it takes the rusher's tilt (BEHIND or NEVER) in
>   place of the quarterback's (PUSH or BLOCKED), and it waits on petition P21's lift (its text is in
>   contracts since 3dfccc1). With equal
>   ratings and the boundary at 5 (MEASURED, the step-4 bundle) the rated contest is a sack about 55
>   times in 100 when the catch is unseen and about 29 when it is seen (INFERRED, the contest's
>   closed form at the step-4 bundle's tilts).
> - **The scramble drill** (`drill`; ADR-089 §4.6 e; P12). At every escape he wins, clean or forced,
>   after the pursuit clock and the threat resets and before the SCRAMBLE decision, each eligible
>   receiver (on a route, his rep resolved) runs one fresh rep against the defender already on him,
>   in his read order and then card order. A covered man rolls one d100 on
>   `movement/t<tick>:drill:<receiverId>` (reserved by P18, drawn under `pocket.outs`). In man
>   coverage it is his d100 plus his side of his route's own rep (Route Running, Agility and the
>   Route Technician trait), against the defender's side with no die: the d100's mean, 50.5, in
>   place of his die (CHOSEN), plus his Man Coverage, Agility and the Shutdown trait, through the
>   man band table. In zone it is his d100 plus Route Running and the Route Technician trait against
>   the zone rep's own target, through the zone band table. There is no release carry-over either
>   way. The band is where the defender stands after the drill, TRAILING, EVEN or IN_FRONT; a man in
>   a hole is TRAILING with no die. The rep is a `scramble_drill` CHECK (P12): actors the receiver
>   then the defender, `target` the defender's side, `band` the position, `testsAttrs` the ratings
>   read on both sides, `rollRef` the escape's `scramble` CHECK. It moves openness only: two burst
>   steps (CHOSEN) of the route's gain by position, +20, +10 or 0 at the build's 5 a step and burst
>   multiples 2, 1 and 0 (MEASURED, `route.opennessGainPerTick` and `route.contestGain`), go onto
>   the base the scramble's climb starts from, then today's +8 a tick to 85 (MEASURED,
>   `scramble.opennessGainPerTick` and `scramble.maxOpenness`). No contest position is written, so
>   every contested catch still reads his coverage rep's (D25).
> - **The drill by break lane** (`drillBySide`, with the direction and the drill; D24). At an escape
>   toward a side, a route breaking to that side (LW or LH for LEFT, RH or RW for RIGHT) or to the
>   middle (C) keeps the drill's two burst steps, and one breaking to the far side gets one (+10, +5
>   or 0; CHOSEN). A route that states no `breakZone` is in the middle lane. No die.
> - **Run or throw it away at the deadline** (`deadlinePick`; ADR-089 §4.6 f; P9, P10). At the
>   pursuit deadline, with nobody at the normal bar and no desperation throw taken (none after a
>   clean break-out, D23 on the run), he picks between RUN and THROWAWAY on one d100, today's
>   `pocket_movement` CHECK on `movement/t<tick>:deadline` (reserved by P18, drawn under
>   `pocket.outs`): the d100 plus `round(poise / 5)` plus `round(awareness / 5)` against 50, bands
>   SOUND, RUSHED and PANICKED (MEASURED, the build's `pocketMovement` tunables). It ranks two
>   options of its own at urgency 0, since every threat was reset at his escape: THROWAWAY is
>   today's throwaway appeal, 25 plus `(decisionMaking - 70) / 3` plus `(awareness - 70) / 4`, and
>   RUN is that base plus the run margin plus today's escape terms, `(mobility - 70) / 1.5` plus
>   `(improvisation - 70) / 1.5`, each term rounded (MEASURED, the build's appeals). SOUND takes the
>   first option and any band below it the second; THROWAWAY is first on a tie. RUN is today's
>   deadline run, with no direction. THROWAWAY is `QB_DECISION` THROWAWAY and a `THROWAWAY` with
>   cause OUT_OF_POCKET (P9), `rollRef` the `:deadline` CHECK and `outsideTackleBox` true (P10), at
>   0 yards with today's throwaway runoff.
> - **K9, the run margin** (`deadlinePick.runMargin`; the reading AM-13 files as `runMargin`).
>   The step-0 filing's margin, 10, is the smallest whole margin at which a quarterback at the 70
>   baseline ranks RUN strictly first at every urgency 0 to 3 (margin + 5u > 8u; MEASURED,
>   `FILED_RUN_MARGIN` in `calibration/src/pocket/contest.ts`), and the filing re-derives it by the
>   same inequality when the deadline reads another range. The deadline reads urgency 0 alone, so
>   the margin is 1 (CHOSEN by that rule): a 70 quarterback ranks RUN first, 26 against 25. Reading
>   urgency 3 with the margin at 10 ranks every quarterback the same way, so that choice changes no
>   play. Under either a flat runner ranks THROWAWAY first (his escape terms trail his throwaway
>   terms by more than 1), so a flat deadline pick throws it away about 75 times in 100, and gen's
>   about 73 to 76 (INFERRED, each runner's ratings), against about 88 runs in 100 after a failed
>   drill in the data (REAL, ADR-089 §4.6 f). The design's other base, THROWAWAY gaining RUN's
>   mobility terms, is not built; both are fitted at step 10.
> - **Dice, events and the printout.** The only new families are `movement/t<tick>:deadline`, at
>   most once a play, and `movement/t<tick>:drill:<receiverId>`, once for each covered receiver at
>   each escape he wins. The caught escape's contest draws step 4's `:contest`,
>   `:contest:<rusherId>` and `:contest2` labels at the escape site, and every label is drawn at
>   most once a play. The start, the scoring rule, the pursuer, the horizon rule, the direction, the
>   side terms, the lanes and the cap draw nothing. No event kind is added: P9 to P12 add a cause,
>   two payload fields and a CHECK kind to events the stream already carries, and
>   `PLAY_START.scoring` is the engine's own payload. The debug printout marks the deadline pick's
>   `pocket_movement` line "(deadline: run or throw it away)", read from its die's label alone;
>   prints a SCRAMBLE DRILL section with one row a rep, the direction on the decision that carries
>   it, the OUT_OF_POCKET throwaway, and a caught escape's contact "at the caught escape"; and words
>   a scramble that ends behind the line "tackled behind the line", a sack under the marker.

---

## 9. ROUTE VS. COVERAGE RESOLUTION

### 9.1 Release Battle (Press Coverage)

```
RELEASE VS. PRESS:

At Tick 0.5, if CB is in press:

Roll: d100 + (WR Release ÷ 5) + (WR Agility ÷ 5)

vs.

Roll: d100 + (CB Press ÷ 5) + (CB Strength ÷ 5)

Results:
  WR wins by 20+: Clean release, route on time, CB beat
  WR wins by 10-19: Clean release, route on time
  WR wins by 1-9: Release but delayed 0.5 ticks
  Tie: Delayed 1.0 tick
  CB wins by 1-9: Delayed 1.0 tick, CB in phase
  CB wins by 10-19: Delayed 1.5 ticks, CB in trail technique
  CB wins by 20+: Route disrupted, WR must improvise
```

### 9.2 Route Development

```
ROUTE DEVELOPMENT:

Each route has a development time:

Quick Routes (0-5 yards): Ready at Tick 1.0
  Slant, hitch, quick out, flat
  
Short Routes (5-10 yards): Ready at Tick 1.5
  Curl, out, dig, crossing
  
Intermediate Routes (10-20 yards): Ready at Tick 2.0
  Post, corner, deep out, seam
  
Deep Routes (20+ yards): Ready at Tick 2.5-3.0
  Go, fade, deep post, deep corner

Route Timing Modifiers:
  Jam at line: +0.5 to +1.0 ticks
  WR Speed (vs. depth): May arrive early
  Play-action: +0.5 ticks available (more time)
```

### 9.3 Man Coverage Resolution

```
MAN COVERAGE:

At route break point (when route "opens"):

Roll: d100 + (WR Route Running ÷ 5) + (WR Agility ÷ 5)

vs.

Roll: d100 + (CB Man Coverage ÷ 5) + (CB Agility ÷ 5)

Separation Results:
  AMENDED July 2026 (ADR-039 SA-08). Labels re-pointed onto §8.4's
  EXISTING five bands — one band DOWN from where they used to read.
  See the note below.

  WR wins by 30+:   5+ yards separation  -> 70  WIDE OPEN floor  (§8.4: 70+)
  WR wins by 20-29: 3-4 yards separation -> 52  OPEN             (§8.4: 50-69)
  WR wins by 10-19: 1-2 yards separation -> 38  TIGHT WINDOW mid (§8.4: 30-49)
  WR wins by 1-9:   half yard separation -> 30  TIGHT WINDOW flr (§8.4: 30-49)
  Tie:              even, bracket        -> 25  COVERED          (§8.4: 15-29)
  CB wins by 1-9:   CB in phase, trail position   -> 22  COVERED       (RULED July 2026 — was 25)
  CB wins by 10-19: CB on hip, can contest        -> 15  COVERED floor (held)
  CB wins by 20+:   CB in position for PBU/INT    ->  6  NO WINDOW     (held)
```

> **AMENDMENT (July 2026, owner ruling on ADR-039 SA-08) — the labels move; the scale does not.**
>
> §9.3's separation words and §8.4's openness numbers disagreed, and the audit found **both middle
> rows reading one band optimistic**. The resolution is **§8.4's scale, unchanged** — the labels here
> are re-pointed onto its existing five bands.
>
> **Why the scale does not move.** §8.4's thresholds are **load-bearing**: they are consumed by the
> effective-openness math and the tight-window modifier. **Adding a band there would change QB read
> mechanics to fix a labelling problem.** §9.3's words are *descriptive output of a separation
> contest* — they map onto the scale, they do not extend it.
>
> **Why one band down is right as football.** *Half a yard of separation is COVERED* — the throw has
> to be perfect and the defender can play the ball. **1–2 yards is a tight window.** Calling half a
> yard a "tight window" was flattering the receiver, and every read downstream inherited the
> flattery.
>
> **⚠ THE WORD "CONTESTED" LEAVES THE OPENNESS VOCABULARY ENTIRELY.** It was overloaded across two
> subsystems: here for *pre-throw geometry*, and in §11.1 for *catch resolution* — a usage ADR-039
> SA-14 has just sharpened. **It is reserved for §11.1.** An openness scale and a catch-contest scale
> sharing a term is how a reader conflates a pre-throw geometry with a post-throw event, and this
> document did exactly that for its whole life. Do not reintroduce it here under any spelling.
>
> ### RE-RULED July 2026 (ADR-043) — the first version was not arithmetically satisfiable
>
> **The original ruling mapped LABELS while the column is ORDINAL, and ignored row 5.** It put rows 3
> and 4 both into `covered (15-29)` while `CB_IN_PHASE` **already sits at 25 inside that interval** —
> so honouring *"tie → covered, low end"* **inverts the column**, and avoiding the inversion forces
> rows 3–4 into `26-29`, **compressing two distinct outcomes into four points of scale**, which is
> worse than the label imprecision it was fixing. An implementer following the recorded list would
> have written four cells and shipped an inverted column.
>
> **The corrected column above is monotone by construction, and every value sits inside the band its
> label names.** The substantive change: **row 4 lands at the tight-window FLOOR (30), not inside
> covered.** Half a yard of separation is the **boundary case** — the throw must be perfect and the
> defender can play the ball — and **30 is exactly where §8.4 draws that line.** Rows 1 and 2 keep the
> correction that motivated SA-08: they were reading one band optimistic.
>
> ### ⛔ SCOPE ENLARGED — this is now a SCALE CORRECTION ACROSS §9.3 AND §9.4, and must not land as §9.3 alone
>
> The derived consumer enumeration (ADR-043) surfaced three consequences **nobody proposed**, and two
> are disqualifying for a §9.3-only change:
>
> 1. **`targetSelection` would rank man and zone candidates on TWO DIFFERENT MAPPINGS.** That is not a
>    magnitude shift, **it is an incoherence** — it changes *who gets the ball*. **A scale used by two
>    producers cannot be corrected for one.** §9.4's zone bands are re-pointed in the same change, or
>    the change does not happen.
> 2. **`qb.throwThreshold` and its siblings** (`checkdown.threshold`, `desperationThreshold`, both
>    spellings of the tight-window boundary) would make the quarterback **materially more reluctant to
>    throw** — longer holds, more sacks, more throwaways — **with nothing erroring and no test pinning
>    those populations.** That is a **mechanic change riding inside a labelling fix**, the pattern this
>    project has refused every time it has appeared.
>
> **Therefore: the threshold consumers are enumerated and PINNED BEFORE the values move.**
>
> **In scope, same change:** `zoneCoverage.bands.1` is labelled *"open"* in §9.4 and holds **70 —
> §8.4's `wide open` FLOOR.** That is this very defect one table over, and it is **in scope**, not a
> separate finding.

> **LANDED July 2026 (ADR-045)** — §9.3's column, §9.4's zone bands and `zoneCoverage.bands.1` in one
> change, with the threshold consumers enumerated and pinned first. The QB-reluctance consequences are
> **priced separately** (ADR-045 §3) and nothing was compensated for.

> ### THE 25/25 TIE — RULED July 2026: `CB_IN_PHASE` 25 → 22
>
> ADR-045 landed the ruled five rows and **held** rows 6–8, which left `EVEN_BRACKET` (a dead-even
> rep) and `CB_IN_PHASE` (the corner has **won** the rep) **both at 25**. A tie, not an inversion — so
> the monotonicity gate accepted it — and it was **brought rather than tidied**, correctly.
>
> **Ruled: `EVEN_BRACKET` stays 25; `CB_IN_PHASE` moves to 22.** The football: **in phase, the
> defender has leverage** — he is between the receiver and the ball, or he has the hip, and **he can
> play the throw.** *Even* means neither has won, and **the receiver at least has the option of
> winning late.** Those are different situations and the column must not call them identical.
>
> **Why 22 and not lower:** it keeps `CB_IN_PHASE` comfortably inside `covered (15-29)`, leaves room
> beneath for rows 7–8 (15 and 6, both held), and preserves the roughly even spacing the rest of the
> column has. The full column is `70 / 52 / 38 / 30 / 25 / 22 / 15 / 6` — **strictly decreasing.**
>
> *(Standing instruction, same reasoning that refused `26-29`: if rows 7–8 could not have fit beneath
> 22 monotonically, that comes back as a question — it does not get solved by compression. They fit.)*
>
> **Also ratified:** `catching.contestedMaxOpenness` **40 → 30**. Not a choice — ADR-040's argument
> re-run against the re-pointed table returns the **same row**, and the alternative it weighed got
> *weaker* because SA-08's amendment deleted the "(contested)" parenthetical that rejection rested on.
> **The reclassification is nil** — the same five rows are contested before and after — which is the
> evidence it is not compensation. **Non-separability was confirmed by the compiler, not argued:** the
> type pin made `pnpm typecheck` red, which is the pin working exactly as ordered.

### 9.4 Zone Coverage Resolution

```
ZONE COVERAGE:

1. Determine which zone the route enters
2. Check if zone defender is present in that zone

If Zone Defender in same zone:

Roll: d100 + (WR Route Running ÷ 5)
vs. Target: 50 + (Defender Zone Coverage ÷ 5)

Results:
  RE-POINTED July 2026 (ADR-045) onto §9.3's corrected mapping. §9.4 states
  its bands in §8.4's WORDS, which is a coupling no type can see — the
  numbers below are §9.3's ruled column for the band each phrase names.

  WR wins by 20+:   Found soft spot, wide open -> 70  (§8.4: 70+)
  WR wins by 10-19: Window exists, open        -> 52  (§8.4: 50-69)
  WR wins by 1-9:   Tight window               -> 38  (§8.4: 30-49)
  WR loses:         Defender in passing lane   -> 20  HELD (no §8.4 word;
                                                      already inside covered)

ZONE DEFENDER READING QB:

Zone defenders can jump routes:

Roll: d100 + (Defender Zone Coverage ÷ 5) + (Defender Awareness ÷ 5)
vs. Target: 60 + (QB Disguise)

Success: Defender can break on ball at release
  Creates +20 to contest/interception
```

### 9.5 Option Routes

```
OPTION ROUTE:

WR reads coverage and adjusts:

Roll: d100 + (WR Awareness ÷ 5) + (WR Route Running ÷ 5)
vs. Target: 50

Success: WR finds soft spot in coverage
  +15 to openness
  
Failure: WR chooses wrong option
  -10 to openness
  
QB ANTICIPATION REQUIRED:
If QB and WR both succeed: Timing preserved
If only one succeeds: Timing off, -10 to accuracy
If both fail: Miscommunication, likely incompletion
```

---

## 10. THROW EXECUTION

### 10.1 Arm Strength Requirements

```
THROW REQUIREMENTS:

Certain throws require minimum arm strength:

| Throw Type | Min Arm | Failure Effect |
|------------|---------|----------------|
| Deep out (20+ yds) | 85 | Ball floats, easy INT |
| Deep post/corner (25+ yds) | 80 | Underthrow, DB closes |
| Comeback (18 yds) | 75 | Late arrival |
| Seam (between safeties) | 80 | Ball hangs |
| Across body to far side | 85 | Ball dies |
| Into 15+ mph wind | +10 to normal | Must have extra juice |

If QB attempts below threshold:
  - Automatic -20 accuracy
  - Ball velocity reduced (defenders close)
  - Underthrow risk (defender gets play on ball)
```

### 10.2 Throw Type Selection

```
THROW TYPE:

System or QB AI selects throw type:

BULLET PASS:
  - Full arm strength for velocity
  - Faster arrival
  - Harder for passing lane defenders
  - Harder to catch (receiver must be ready)
  - Modifier: +10 to passing lane, -5 to catch
  
TOUCH PASS:
  - Half velocity
  - Arc over defenders
  - Easier catch
  - More time for coverage to close
  - Modifier: -10 to passing lane, +10 to catch
  
BACK SHOULDER:
  - Specific placement away from defender
  - Requires chemistry (else -10)
  - Defender cannot contest
  - -10 to accuracy
  
THROW AWAY:
  - Intentionally uncatchable
  - Must be outside box or past LOS
  - Avoids sack/turnover
```

### 10.3 Passing Lane Check

```
PASSING LANE:

Before ball reaches target, check each zone it passes through:

For each defender in passing lane zones:

Roll: d100 + (Defender Reaction ÷ 5) + (Defender Ball Skills ÷ 5)
vs. Target: 60 + (Ball Velocity Modifier) + (Throw Angle Modifier)

Ball Velocity:
  AMENDED July 2026 (ADR-039 SA-13 / ADR-040) — was "Bullet: +15".
  Resolved toward §10.2, which specifies +10. See the note below.
  Bullet: +10 (harder to react)
  Normal: +0
  Touch: -10 (more time)
  
Throw Angle:
  KEYED ON GEOMETRY, NOT ON THROW TYPE (ADR-040). All three values
  remain reachable; the mapping is by contest position.
  Over defender: +20
  Past defender: +0
  Through defender zone: -10

Success for Defender:
  Gets hand on ball → TIPPED BALL SYSTEM triggered
  
D-LINE TIP SPECIAL CASE (see the amendment note after this block):
  D-lineman in "hands up" technique can attempt:
  Roll: d100 + Height + Awareness + Reaction
  vs. Target: 75 + QB Release Height + (Velocity ÷ 5)
```

> **AMENDMENT (July 2026, owner ruling on ADR-039 SA-13; implemented in ADR-040) — two independent
> inputs, and one of them was doing both jobs.**
>
> **Part 1 — the value.** This section said the bullet's modifier was **+15**; §10.2 says **+10**.
> **§10.2 wins** — the mechanic description is the source and this is the derived text. Now `+10`.
>
> **Part 2 — the worse half.** The engine's angle table was keyed on **throw type**, which made a
> **touch** pass *harder* to deflect than a bullet. §10.2 contradicts that **in words**, and the
> football is unambiguous: **a touch pass hangs — it gives the defender time. That is the entire
> trade against a bullet's accuracy risk.**
>
> The defect was structural rather than numeric: **Ball Velocity and Throw Angle are meant to be two
> INDEPENDENT inputs, and the throw type was feeding both**, so the ordering of the two throw types
> depended on the angle mapping rather than on velocity. The angle table is now keyed on **contest
> geometry** (`IN_FRONT → through zone`, `EVEN → past defender`, `TRAILING → over defender`), which
> restores the independence: **`bullet − touch = +20` at every geometry**, so the ordering **can no
> longer depend on the mapping at all**, and all three angle values above stay reachable.
>
> *Lesson worth keeping: when one quantity feeds two terms that the design treats as independent,
> the bug is not in either term's value.*

> **Note (ADR-089 M.29; only under `pocket.window`'s part 2):** in a window whose actual openness is
> below `contest.tightLine` (50), the defender's roll also takes -(QB Accuracy - 70)/2, -(QB Arm
> Strength - 70)/4 and -(QB Touch - 70)/4, each rounded on its own, and the check then lists those three
> ratings among the attributes it tests.

### 10.4 Accuracy Resolution

```
ACCURACY ROLL:

Roll: d100 + (QB Accuracy ÷ 5) + Modifiers

Modifiers:
  Clean pocket: +0
  Pressure: -10
  Collapsing pocket: -20
  Immediate pressure: -30
  
  On platform: +0
  Off platform (moving): -15
  Throwing across body: -10
  
  Short throw (<10 yards): +10
  Intermediate (10-25): +0
  Deep (25+): -10
  
  Chemistry with receiver: +5
  Against wind: -5 to -15

vs. Target: 60

Results:
  Beat by 40+: PERFECT - Ideal placement, in stride
  Beat by 25-39: EXCELLENT - Great ball, minimal adjustment
  Beat by 10-24: GOOD - Catchable, slight adjustment
  Beat by 0-9: ADEQUATE - Catchable, adjustment needed
  Miss by 1-14: POOR - Difficult catch, major adjustment
  Miss by 15-29: BAD - Barely catchable, off target
  Miss by 30+: MISS - Not catchable
```

### 10.5 Accuracy Impact on Catch

```
ACCURACY → CATCH MODIFIERS:

| Accuracy Result | Catch Mod | YAC Mod | Contest Mod |
|-----------------|-----------|---------|-------------|
| PERFECT | +20 | Full | Defender -15 |
| EXCELLENT | +15 | Full | Defender -10 |
| GOOD | +10 | Slight reduction | Defender -5 |
| ADEQUATE | +0 | Moderate reduction | Defender +0 |
| POOR | -15 | Minimal YAC | Defender +10 |
| BAD | -25 | No YAC | Defender +15 |
| MISS | No catch possible | N/A | N/A |
```

---

## 11. CATCH RESOLUTION

### 11.1 Catch Type Determination

```
CATCH TYPE:

Based on coverage and accuracy:

ROUTINE CATCH:
  - Receiver open, accurate throw
  - Standard catch roll
  
CONTESTED CATCH:
  - Defender within 1 yard
  - Both receiver and defender roll
  
DIFFICULT CATCH:
  - Diving, fully extended, or off-balance
  - -20 to catch roll
  - Spectacular Catch attribute applies
  
BACK SHOULDER CATCH:
  - Receiver turning back
  - -10 to catch roll
  - Defender cannot contest
```

### 11.2 Catch Roll

```
CATCH ROLL:

Roll: d100 + (WR Catching ÷ 5) + (WR Catch in Traffic ÷ 5 if contested)
     + Accuracy Modifier

vs. Target: 50 + Difficulty Modifier

Difficulty Modifiers:
  Routine: +0
  Adjustment needed: +10
  Diving: +20
  One-handed: +25
  Behind/high: +15
  
Results:
  Beat by 20+: Secured immediately, full YAC potential
  Beat by 10-19: Caught, slight bobble, YAC available
  Beat by 0-9: Caught after bobble, limited YAC
  Miss by 1-9: Dropped, tip possible
  Miss by 10-19: Dropped cleanly
  Miss by 20+: Nowhere near catching it
```

### 11.3 Contested Catch (50/50 Ball)

```
CONTESTED CATCH:

Both receiver and defender roll:

Receiver: d100 + (Catching ÷ 5) + (CIT ÷ 5) + (Jumping ÷ 5)
Defender: d100 + (Ball Skills ÷ 5) + (Jumping ÷ 5) + Contest Mod

Contest Mod = Based on position:
  Trailing: -10
  Even: +0
  In front: +15
  
Apply accuracy modifiers to both rolls

Outcomes:
  Receiver wins by 20+: Clean catch
  Receiver wins by 10-19: Catch, but defender may tip
  Receiver wins by 1-9: Catch, high tip risk
  Tie: TIP BALL triggered
  Defender wins by 1-9: PBU, tip ball
  Defender wins by 10-19: Clean PBU
  Defender wins by 20+: INTERCEPTION potential
```

> **Note (ADR-089 M.29; only under `pocket.window`'s part 2):** in a window whose actual openness is
> below `contest.tightLine` (50), the defender's roll also takes the thrower's window modifier with its
> sign reversed (as in §10.3), and the check names the quarterback as its third actor, after the
> receiver and the defender. A contested catch forced at 50 openness or more takes no term.

---

## 12. TIPPED BALL SYSTEM

### 12.1 Trigger Conditions

```
TIPPED BALL TRIGGERS:

| Event | Triggers System? |
|-------|------------------|
| Receiver drops catchable ball | YES |
| Defender causes drop via hit | YES |
| Defender deflects at catch point | YES |
| Defender swats in passing lane | YES |
| D-lineman tips at release | YES |
| QB overthrow (uncatchable) | NO |
| QB throw into dirt | NO |
| Intentional throwaway | NO |
```

### 12.2 Roll 1: Deflection Quality

```
DEFLECTION QUALITY ROLL:

Determines target number for recovery attempts.

BASE TARGET NUMBER (by throw height):

| Throw Height | Base TN | Description |
|--------------|---------|-------------|
| Ground level (screen) | 100 | Almost impossible |
| Low (knees or below) | 90 | Ball goes down fast |
| Medium-low (waist) | 80 | Limited float |
| Medium (chest) | 70 | Moderate chance |
| Medium-high (shoulders) | 60 | Good chance |
| High (head level) | 50 | Ball likely floats |
| High-point (above head) | 40 | Ball probably hangs |
| Jump ball | 30 | Maximum hang time |

MODIFIERS TO BASE TN:

Ball Velocity:
  Bullet pass: +15 (ricochets hard)
  Normal: +0
  Touch pass: -15 (more float)
  
Weather (See Section 16):
  Dome/Clear: +0
  Light rain: +5
  Heavy rain: +15
  Snow: +10
  Extreme cold: +10
  Wind 15+ mph: +5

ROLL RESOLUTION:

Roll: d100

vs. Modified Target Number

Results set FINAL TARGET NUMBER for recovery:
  Roll > TN + 40: GIFT (Final TN = 20)
  Roll > TN + 20: FLOATER (Final TN = 35)
  Roll > TN: LIVE BALL (Final TN = 55)
  Roll > TN - 20: CONTESTED (Final TN = 75)
  Roll > TN - 40: DIFFICULT (Final TN = 90)
  Roll ≤ TN - 40: DEAD BALL (no recovery possible)
```

### 12.3 Eligible Players

```
RECOVERY ELIGIBILITY:

Based on deflection result:

| Result | Same Zone | Adjacent | 2 Zones |
|--------|-----------|----------|---------|
| DEAD | None | None | None |
| DIFFICULT | Yes | No | No |
| CONTESTED | Yes | Speed check | No |
| LIVE BALL | Yes | Yes | No |
| FLOATER | Yes | Yes | Speed check |
| GIFT | Yes | Yes | Speed check |

Excluded players:
  AMENDED July 2026 (ADR-039 SA-17) — §12.4 wins: PRICED PARTICIPATION,
  not exclusion. This list now keeps only what is genuinely impossible.
  See the note below.

  - Engaged in blocks   -> NOT excluded; §12.4 prices it at -20
  - On ground           -> NOT excluded; §12.4 prices it at -25
  - Facing wrong direction (penalty, not excluded)
```

> **AMENDMENT (July 2026, owner ruling on ADR-039 SA-17) — §12.4's modifiers are what was meant.**
>
> §12.3 **excluded** blocked and grounded players; §12.4 **priced** them at −20 and −25. A straight
> contradiction, and **§12.4 wins.**
>
> **Two things in §12.3's own text settle it.** Its first bullet said *"unless disengage check"* —
> already conceding that engagement is **a cost, not a hard bar**. And its third bullet says
> *"(penalty, not excluded)"* — **proving the list was drawing that distinction deliberately**, which
> makes blocks and ground appearing on the excluded side an **error of placement, not of intent.**
>
> **And §12.4's model is the more robust football:** a lineman engaged with a blocker can absolutely
> bat at a ball beside him, and balls do fall to players on the ground.
>
> ### ⛔ DO NOT IMPLEMENT THIS STANDALONE — it is folded into `CALIBRATION-BACKLOG.md` entry 50
>
> **With the scale as it is, a −25 is decorative.** Entry 6 established that §12.4's recovery roll
> **never fails** (0 of 1,474), and entry 50 established that the tipped-ball subsystem has **no
> attribute surface at all** — `deflection_quality`'s `ratingSpan` is exactly 0.000 on a bare d100.
>
> **Fixing eligibility into a mechanism where modifiers decide nothing produces precisely the state
> entry 50's prohibition warns about: it LOOKS instrumented.** A reader would see a priced,
> plausible modifier table and never learn that nothing it contains changes an outcome — which is
> harder to diagnose than the honest contradiction it replaced.
>
> **Eligibility and both rolls are specified together, as one design.** See entry 50.

### 12.4 Roll 2: Recovery Attempts

```
RECOVERY ATTEMPT:

For each eligible player (in Reaction order):

Roll: d100 + Total Modifiers

Must meet or exceed Final Target Number from Roll 1

MODIFIERS:

Proximity:
  Same zone: +25
  Adjacent zone: +10
  Two zones away: -10
  
Attributes (each adds Rating ÷ 5):
  Catching/Ball Skills: + Rating ÷ 5
  Reaction: + Rating ÷ 5
  Speed: + Rating ÷ 5
  Acceleration: + Rating ÷ 5
  Agility: + Rating ÷ 5
  Awareness: + Rating ÷ 5
  
Traits:
  Ball Hawk: +15
  High Point: +10
  Reliable Hands: +10
  
Situational:
  Already tracking ball: +10
  Back was turned: -15
  Engaged in block: -20
  On ground: -25
  Gift zone bonus: +20

ORDER OF RESOLUTION:
1. Sort by Reaction (highest first)
2. First success = recovery
3. Offense wins ties (possession advantage)
4. If offensive recovery: play continues
5. If defensive recovery: INTERCEPTION
6. All fail: incomplete pass
```

---

## 13. YAC (YARDS AFTER CATCH)

### 13.1 Post-Catch Resolution

```
YAC RESOLUTION:

After successful catch, resolve YAC zone by zone:

ZONE 1 (0-5 yards): Immediate defender
ZONE 2 (5-15 yards): Second level
ZONE 3 (15-30 yards): Deep help
ZONE 4 (30+ yards): Pursuit only
```

### 13.2 Immediate YAC (Zone 1)

```
IMMEDIATE DEFENDER:

If defender within 5 yards of catch:

Roll: d100 + (WR YAC ÷ 5) + (WR Elusiveness ÷ 5)

vs.

Roll: d100 + (Defender Tackling ÷ 5) + (Defender Pursuit ÷ 5)

Modifiers:
  Catch in stride (good accuracy): +15 to WR
  Catching off-balance: -15 to WR
  Bullet pass caught: -5 to WR (harder to transition)
  Touch pass caught: +5 to WR (easier to transition)
  
Results:
  WR wins by 20+: Defender missed, advance to Zone 2
  WR wins by 10-19: Partial tackle, gain 3-5 yards in zone
  WR wins by 1-9: Contact made, gain 1-2 yards
  Tie: Wrapped up, gain 0-1 yard
  Defender wins: Tackled at catch point
```

### 13.3 Downfield Blocking (Zone 2-3)

```
DOWNFIELD BLOCKING:

For each zone receiver enters:

1. Count blockers vs. defenders in zone
   
2. For each unblocked defender:
   Tackle attempt (see above)
   
3. For each blocked defender:
   Roll: Blocker Run Block vs. Defender Block Shed
   
   Blocker wins: Defender occupied
   Defender wins: Defender free to pursue

Blocking Types:
  STALK BLOCK (WR vs. CB):
    WR Run Block vs. CB Block Shed + Tackling
    
  CRACK BLOCK (WR vs. Safety/LB):
    +10 to block (defender not expecting)
    -15 if illegal (blindside, low)
    
  LEAD BLOCK (FB/OL pulling):
    Full Run Block attributes apply
```

### 13.4 Breakaway Potential

```
BREAKAWAY CHECK:

If receiver clears Zone 2 with separation:

Roll: d100 + (WR Speed ÷ 5) + (WR Acceleration ÷ 5)

vs.

Best pursuing defender: d100 + (Speed ÷ 5) + (Pursuit ÷ 5)

If WR wins by 15+: Touchdown potential
If WR wins by 1-14: Gains significant yards, may be caught
If defender wins: Pursuit angle successful, tackle incoming
```

---

## 14. RUN GAME RESOLUTION

### 14.1 Gap Assignment Check

```
GAP ASSIGNMENTS:

For designed run play:

1. Identify target gap (A, B, C, or D)
2. Identify all gaps and their assigned matchups
3. Resolve each gap battle
```

### 14.2 Run Play Phases

```
PHASE 1: LINE BATTLE (Ticks 0.0-1.0)

For each gap:
  OL vs. DL engagement (see Section 6.3)
  
Results create:
  - Holes (OL wins)
  - Stalemates (ties)
  - Penetration (DL wins)

PHASE 2: SECOND LEVEL (Ticks 1.0-1.5)

If first level won:
  - OL climbs to LB (see Section 6.4)
  - FB lead blocks (if applicable)
  
If first level lost:
  - TFL opportunity
  - RB must read and adjust

PHASE 3: RB DECISION (Tick 1.0-2.0)

Based on blocking scheme:
  Zone: RB must find best hole
  Gap: RB hits designed hole
  
RB Vision Check (Zone plays):
  Roll: d100 + (RB Vision ÷ 5) + (RB Patience ÷ 5)
  vs. Target: 50
  
  Success: RB finds best lane
  Failure: RB may miss cutback or hit wrong hole
```

### 14.3 RB at Line of Scrimmage

```
RB AT POINT OF ATTACK:

Depends on blocking result:

HOLE OPEN (OL won by 10+):
  RB gains 3-5 yards before contact
  Proceed to second level
  
HOLE EXISTS (OL won by 1-9):
  RB gains 1-2 yards before contact
  Contact at LOS
  
STALEMATE (Tie):
  Contact at LOS
  Roll: RB Power vs. Tackler Tackling
  
PENETRATION (DL won):
  DL in backfield
  RB must evade:
  Roll: RB Elusiveness vs. DL Tackling
  
  Success: RB avoids, reduced gain
  Failure: TFL
```

### 14.4 Second Level and Beyond

```
SECOND LEVEL RESOLUTION:

For each unblocked LB/DB:

Pursuit Angle Check:
  Roll: d100 + (Defender Pursuit ÷ 5) + (Defender Instincts ÷ 5)
  vs. Target: 50 + (RB Speed - Defender Speed)

If defender makes pursuit:
  Tackle Attempt:
  RB: d100 + (RB Elusiveness ÷ 5) + (RB Power ÷ 5)
  vs. Defender: d100 + (Tackling ÷ 5) + (Strength ÷ 5)
  
  RB wins by 15+: Broken tackle, continue
  RB wins by 1-14: Partial tackle, gain 2-4 yards
  Defender wins: Tackled
```

### 14.5 Perimeter Blocking

```
PERIMETER BLOCKING:

On outside runs, screens, sweeps:

WR vs. CB Stalk Block:
  Roll: WR Run Block vs. CB Block Shed
  
  WR wins: CB occupied, lane exists
  CB wins: CB free, can make tackle

TE/FB Lead Block:
  Roll: TE/FB Run Block + Strength vs. Defender Tackling + Strength
  
  Blocker wins by 10+: Defender pancaked
  Blocker wins by 1-9: Defender sealed
  Defender wins: Defender sheds, in pursuit
```

---

## 15. SPECIAL SITUATIONS

### 15.1 Red Zone

```
RED ZONE MODIFIERS:

Compressed field affects:

Routes:
  - Deep routes less effective (no room)
  - Back-shoulder and fade become premium
  - Crossing routes in traffic

Coverage:
  - Zone defenders in tighter spaces
  - +10 to zone coverage effectiveness
  - -10 to deep routes

Running:
  - Fewer gaps to target
  - Power schemes preferred
  - +10 to goal-line blocking
```

### 15.2 Two-Minute Drill

```
TWO-MINUTE MODIFIERS:

Time pressure affects:

Play Calling:
  - No-huddle penalties for confusion
  - Audible success rate reduced -10

QB Processing:
  - Time pressure modifier based on game state
  - Clutch trait becomes active

Defense:
  - Prevent coverage tendencies
  - Less aggressive blitzing
```

### 15.3 Short Yardage

```
SHORT YARDAGE:

3rd/4th and 1-2 yards:

Power Running:
  - Blocking success +10 (everyone knows what's coming)
  - Defensive penetration +10 (stacking the box)
  - Becomes pure strength battle
  
QB Sneak:
  Roll: OL Push (sum of Strength) vs. DL Resistance (sum of Strength)
  QB Power contributes partially
  
Play Action:
  - Higher reward (defense biting on run)
  - Higher risk (if coverage recognizes)
```

---

## 16. ENVIRONMENTAL FACTORS (Weather, Stamina, Crowd Noise)

### 16.1 Weather System

```
WEATHER CONDITIONS:

Each game has weather settings that apply throughout:

TEMPERATURE:
  Hot (85°+ F):
    - Stamina drains faster (+50%)
    - No direct gameplay effects
    
  Normal (40-84° F):
    - No modifiers
    
  Cold (20-39° F):
    - Catching: -5
    - Fumble chance: +5%
    - Tipped ball TN: +10
    
  Extreme Cold (<20° F):
    - Catching: -10
    - Fumble chance: +10%
    - Tipped ball TN: +10
    - Deep accuracy: -5

PRECIPITATION:

  Clear/Dome:
    - No modifiers
    
  Light Rain:
    - Footing (Agility-based actions): -5
    - Catching: -5
    - Fumble chance: +5%
    - Tipped ball TN: +5
    
  Heavy Rain:
    - Footing: -15
    - Catching: -15
    - Fumble chance: +10%
    - Deep passing accuracy: -10
    - Tipped ball TN: +15
    
  Snow:
    - Speed: -5 (all players)
    - Footing: -10
    - Catching: -10
    - Tipped ball TN: +10
    
WIND:

  Calm (0-10 mph):
    - No modifiers
    
  Moderate (11-20 mph):
    - Deep passing: -5 accuracy (into wind)
    - Kicking: -5 (into wind)
    - No effect with wind
    
  Strong (21-30 mph):
    - Deep passing: -15 accuracy (into wind), -5 (crosswind)
    - All passing: -5 (crosswind)
    - Tipped ball TN: +5
    - Kicking: -15 (into wind)
    
  Severe (31+ mph):
    - Deep passing: -25 accuracy (into wind), -10 (crosswind)
    - All passing: -10
    - Tipped ball TN: +10
    - Kicking: -25 (into wind)

FIELD CONDITION:

  Good:
    - No modifiers
    
  Worn (late season):
    - Agility actions: -5
    - Slightly increased injury risk
    
  Poor (muddy):
    - Speed: -10
    - Agility: -15
    - Fumble chance: +5%
```

### 16.2 Stamina System

```
STAMINA MECHANICS:

Each player has a Stamina attribute (0-100).

STAMINA DRAIN:

Per play, players lose stamina based on effort:

| Action | Stamina Cost |
|--------|--------------|
| Regular play | 2-3 |
| Long run (20+ yards) | 5-8 |
| Long catch/pursuit | 5-8 |
| Blocking (sustained) | 3-4 |
| Pass rush (intense) | 4-5 |
| Sprint coverage (deep) | 4-6 |

Modifiers:
  Hot weather: +50% drain
  Consecutive plays (no rest): +25% drain
  Altitude (Denver): +25% drain

STAMINA RECOVERY:

When player not on field:
  Recovery = (Player Stamina Attribute ÷ 10) per play
  
  Example: Player with 80 Stamina recovers 8 points per play they rest.

STAMINA THRESHOLDS:

| Stamina | Effect |
|---------|--------|
| 100-70% | No effect |
| 69-50% | -5 to Speed, Acceleration |
| 49-30% | -10 to Speed, Acceleration, Agility |
| 29-15% | -15 to all physical attributes |
| 14-0% | -20 to all attributes, injury risk +10% |

FATIGUE INDICATORS:

System tracks cumulative fatigue per quarter:
  Q1: Fresh (no accumulated penalty)
  Q2: Slight fatigue (high-snap players -2)
  Q3: Moderate (high-snap players -5)
  Q4: Heavy (high-snap players -8)
  OT: Severe (all players -10)

Substitution Strategy:
  - Rotating players preserves stamina
  - Depth becomes strategic asset
```

### 16.3 Crowd Noise / Miscommunication

```
CROWD NOISE SYSTEM:

Crowd noise affects communication, primarily the offense.

NOISE LEVEL:

| Game State | Home Noise | Away Noise |
|------------|------------|------------|
| Offense has ball (home) | Low | High |
| Offense has ball (away) | High | Low |
| Big play (either team) | Spike for 2-3 plays | - |
| Close game (4th Q) | +1 level | - |

Noise Levels:
  Silent (dome, bad team): Base
  Normal: Base
  Loud: +10 to communication checks
  Deafening: +20 to communication checks
  12th Man (SEA, KC, etc.): +25 to communication checks

COMMUNICATION CHECKS:

Affected actions when noise is Loud or higher:

1. SNAP COUNT JUMP:
   Each play, small chance of false start or offsides.
   
   Roll: d100 + (Player Awareness ÷ 5)
   vs. Target: 40 + Noise Modifier
   
   Failure: False Start (offense) or Offsides (defense that bit)

2. AUDIBLE COMMUNICATION:
   When QB calls audible:
   
   Roll: d100 + (Player Awareness ÷ 5)
   vs. Target: 50 + Noise Modifier (for each player)
   
   Failure: That player doesn't hear audible
   - OL: May block wrong gap
   - WR: May run wrong route
   - RB: May block wrong defender or run wrong path

3. PROTECTION CALLS:
   Center identifying "Mike" and line calls:
   
   Roll: d100 + (Center Awareness ÷ 5) + (OL Awareness average ÷ 5)
   vs. Target: 45 + Noise Modifier
   
   Failure: -15 to stunt/blitz pickup

4. DEFENSIVE ADJUSTMENTS:
   DC/MLB making adjustment calls:
   
   Roll: d100 + (MLB Awareness ÷ 5)
   vs. Target: 40 + Noise Modifier
   
   Failure: One random defender doesn't get call
   - May be in wrong coverage
   - May have wrong gap assignment

SILENT COUNT MITIGATION:

When offense goes to silent count:
  - Eliminates snap count jump risk
  - But defense can time the snap better
  - -5 to OL first-step advantage
  
Hard Count (HOME):
  Offense can use hard count to draw offsides
  Roll: QB acting ability (awareness + football IQ) vs. Defender discipline
```

---

## 17. DEBUG OUTPUT SYSTEM

### 17.1 Full Play Printout

For testing and tuning, the system should output every mechanic that fires on each play.

```
=======================================================================
PLAY DEBUG OUTPUT
=======================================================================

PLAY CALL:
  Offense: Shotgun Trips Right, "Y Cross" (Pass)
  Defense: Cover 3 Sky, "Tampa 2 look"

PRE-SNAP PHASE:
  ├─ QB Coverage Read:
  │    Roll: 74 + 17 (Awareness) + 15 (IQ) = 106
  │    vs. Target: 50 + 15 (disguise) = 65
  │    Result: SUCCESS by 41 → PERFECT READ
  │    QB knows: Cover 3 Sky
  │
  ├─ Blitz Recognition:
  │    No blitz called
  │
  └─ Audible Check:
       No audible called

LINE BATTLE (Ticks 0.0-2.5):
  ├─ LT vs. LOLB:
  │    Tick 1.0: LT 78 vs. LOLB 82 → Contained (+3 LT)
  │    Tick 1.5: LT 71 vs. LOLB 77 → Contained (+6 LOLB, -5 LT)
  │    Tick 2.0: LT 65 vs. LOLB 89 → RUSHER WINNING (-24 LT)
  │    Tick 2.5: Pressure arriving
  │
  ├─ LG vs. DT:
  │    Tick 1.0: LG 84 vs. DT 79 → Contained (+5 LG)
  │    Tick 1.5: LG 76 vs. DT 81 → Stalemate
  │    Tick 2.0: LG 82 vs. DT 74 → Contained
  │    Tick 2.5: Contained
  │
  [... continues for each matchup ...]
  │
  └─ POCKET STATUS:
       Tick 1.0: CLEAN
       Tick 1.5: CLEAN
       Tick 2.0: PRESSURE (LOLB winning)
       Tick 2.5: COLLAPSING

ROUTE DEVELOPMENT:
  ├─ WR1 (X): Go Route
  │    Release vs. Press:
  │      Roll: 89 + 18 (Release) + 16 (Agility) = 123
  │      vs. Roll: 45 + 14 (Press) + 12 (Strength) = 71
  │      Result: WR wins by 52 → CLEAN RELEASE
  │    Route timing: ON TIME (Tick 2.5)
  │    Man Coverage battle:
  │      Roll: 76 + 17 (Route) + 15 (Agility) = 108
  │      vs. Roll: 82 + 16 (Man) + 14 (Agility) = 112
  │      Result: CB wins by 4 → CB IN PHASE
  │    Actual Openness: 32 (tight window)
  │
  ├─ WR2 (Z): Dig Route
  │    Release: No press (off coverage)
  │    Route timing: ON TIME (Tick 1.5)
  │    Zone Coverage:
  │      In zone: Hook/Curl defender
  │      Roll: 68 + 15 (Route) = 83
  │      vs. Target: 50 + 14 (Zone Cov) = 64
  │      Result: SUCCESS by 19 → Found soft spot
  │    Actual Openness: 71 (open)
  │
  [... continues for each receiver ...]

QB DECISION-MAKING:
  ├─ Read 1 (Tick 1.5): WR2 (Dig)
  │    Actual Openness: 71
  │    Awareness variance: Roll 14 - 10 + 5 = +9
  │    Perceived Openness: 80
  │    Effective Openness: 80 (no tight window adj needed)
  │
  ├─ Read 2 (Tick 2.0): TE (Seam)
  │    Actual Openness: 45
  │    Awareness variance: Roll 7 - 10 + 5 = +2
  │    Perceived Openness: 47
  │    Window modifier: +12 (QB arm talent)
  │    Effective Openness: 59
  │
  ├─ Decision Point (Tick 2.0):
  │    Pocket Status: PRESSURE
  │    Options: WR2 (80 perceived), TE (59 perceived)
  │    Decision Quality Roll: 78 + 17 = 95 vs. 50
  │    Result: OPTIMAL (+45)
  │    Target Selected: WR2
  │
  └─ Unseen Defender Check:
       Safety (rotating): 
         Roll: 65 + 17 (Awareness) = 82
         vs. Target: 50 + 20 (late rotation) = 70
         Result: SUCCESS → QB sees safety, accounts for throw

THROW EXECUTION:
  ├─ Throw Type: BULLET (system selected for timing route)
  │
  ├─ Passing Lane Check:
  │    Zone 1 (intermediate): Hook defender
  │      Roll: 43 + 14 (Reaction) + 13 (Ball Skills) = 70
  │      vs. Target: 60 + 15 (bullet) = 75
  │      Result: MISS → Ball passes cleanly
  │
  └─ Accuracy Roll:
       Roll: 71 + 18 (Accuracy) = 89
       Modifiers: -10 (pressure)
       Final: 79 vs. Target 60
       Result: EXCELLENT (+19)
       Placement: Slight adjustment needed, defender -10 to contest

CATCH RESOLUTION:
  ├─ Catch Type: ROUTINE (open, good throw)
  │
  ├─ Catch Roll:
  │    Roll: 68 + 16 (Catching) + 15 (Accuracy bonus) = 99
  │    vs. Target: 50
  │    Result: SUCCESS by 49 → Secured in stride
  │
  └─ No tip/contest (defender not in position)

YAC RESOLUTION:
  ├─ Zone 1 (0-5 yards from catch):
  │    Nearest defender: FS (5 yards)
  │    No immediate contact → advance
  │
  ├─ Zone 2 (5-15 yards):
  │    Defender: SS pursuing
  │    WR Roll: 77 + 15 (YAC) + 14 (Elusiveness) = 106
  │    SS Roll: 82 + 13 (Tackling) + 12 (Pursuit) = 107
  │    Result: Contact, +1 defender
  │    Yards in zone: 3
  │
  └─ Total YAC: 5 yards

PLAY RESULT:
  ├─ Completion: YES
  ├─ Receiver: WR2
  ├─ Air yards: 12
  ├─ YAC: 5
  ├─ Total gain: 17 yards
  ├─ Turnover: NO
  └─ First down: YES (new set of downs)

ENVIRONMENTAL FACTORS APPLIED:
  ├─ Weather: Clear, 65°F, Calm wind
  │    No modifiers
  │
  ├─ Stamina:
  │    WR2: 87% → no effect
  │    SS: 72% → no effect (barely)
  │
  └─ Crowd Noise: LOUD (away game)
       Pre-snap check: All players heard snap count (no penalties)

=======================================================================
```

> **Note (ADR-089 M.29; only under `pocket.window`):** a read's Effective line names the parts apart,
> for example "short of the sticks -14"; with the term off the read (part 1), no line mentions a window
> adjustment.

### 17.2 Summary Statistics

After each play, track cumulative stats for tuning:

```
CUMULATIVE GAME STATS (for tuning):

Pass Plays: 24
  Completions: 17 (70.8%)
  Interceptions: 1
  Sacks: 2
  Drops (receiver fault): 2
  Tipped balls: 3
    - Recovered by offense: 1
    - Recovered by defense: 1
    - Incomplete: 1
  Average time to throw: 2.3 ticks
  
Run Plays: 18
  Average gain: 4.2 yards
  TFL: 3
  Broken tackles: 4
  Fumbles: 0

Line Play:
  Pass rush wins: 8/96 matchup-ticks (8.3%)
  OL wins: 65/96 (67.7%)
  Stalemates: 23/96 (24.0%)

Coverage:
  Man coverage battles: 31
    WR wins: 18 (58%)
    CB wins: 13 (42%)
  Zone coverage attempts: 12
    Soft spots found: 8 (67%)

Weather impact:
  Cold catches affected: 0
  Wind-affected throws: 0

Stamina:
  Players below 70%: 4
  Players below 50%: 0

Crowd noise:
  Communication failures: 2
  False starts: 1
```

---

## APPENDIX A: ATTRIBUTE RANGES

Standard attribute scale: 0-99

> **Absolute, position-agnostic (ADR-079 Q3, 2026-10-22).** One scale for every position: the bands
> below describe how good a player is *at that rating* among everyone in the league, so a guard's
> speed and a corner's speed are compared directly. "Top 5 at position" in the table reads as
> "among the league's best at this rating" for a rating the position is built on; a rating a
> position rarely uses (a guard's catching) sits low on the same scale.

| Range | Description | NFL Equivalent |
|-------|-------------|----------------|
| 90-99 | Elite | Top 5 at position |
| 80-89 | Excellent | Pro Bowl caliber |
| 70-79 | Good | Solid starter |
| 60-69 | Average | Backup/spot starter |
| 50-59 | Below average | Depth player |
| 40-49 | Poor | Practice squad |
| 0-39 | Replacement | Street free agent |

---

## APPENDIX B: TRAIT LIST

| Trait | Effect | Position |
|-------|--------|----------|
| Ball Hawk | +15 to INT attempts | DB |
| Clutch | +10 in crunch time | Any |
| High Motor | +5 to pursuit | DL, LB |
| Pass Swatter | +20 to tip attempts | DL |
| Press Specialist | +15 to press | CB |
| Reliable Hands | +10 to catch | WR, TE |
| Route Technician | +10 to route running | WR |
| Shutdown | +10 to man coverage | CB |
| Power Runner | +10 to break tackles | RB |
| Home Run Hitter | +15 to breakaway | RB, WR |
| Run Stuffer | +10 vs. run | DL, LB |
| Quick Twitch | +10 to first step | DL |
| Pocket Awareness | +10 to sensing pressure | QB |
| Improviser | +15 to scramble plays | QB |
| Brick Wall | +10 to anchor | OL |
| Road Grader | +10 to pancakes | OL |

---

## APPENDIX C: COMMON TARGET NUMBERS

> **⚠ DERIVED, NOT AUTHORITATIVE (owner ruling, July 2026, ADR-039 SA-02).**
>
> **This is a SUMMARY TABLE. The mechanic sections are the source; where this appendix and a
> mechanic section disagree, THE MECHANIC SECTION WINS and this table is the thing to fix.**
>
> Until this ruling, Appendix C **had never been audited against anything.** The scale audit found
> it silently contradicting its source in the `Communication` row — **§7.3 specifies `Target: 60 +
> complexity`; this table said `40-50`** — and that row is corrected below. (The audit's other
> three contradictions, SA-08/SA-13/SA-17, are *section against section* and are resolved in their
> own sections, not here.)
>
> **A summary that can contradict its source is a restated constant** (Charter §4.1's derivation
> corollary): a second source of truth, and — because it is the convenient one to read — the one
> people trust.
>
> Corrected below to match the mechanic sections. **Do not resolve a future conflict in this
> table's favour**; resolve it against the section, then correct this table.

| Check | Base Target | Common Modifiers |
|-------|-------------|------------------|
| Coverage read | 50 | +10-25 (disguise) |
| Blitz recognition | 50 | +0-25 (disguise) |
| Catch (routine) | 50 | +/- accuracy |
| Catch (contested) | Opposed | - |
| Tackle | Opposed | - |
| Break tackle | Opposed | - |
| Block shed | Opposed | - |
| Deflection recovery | Variable | Based on Roll 1 |
| Communication | **60** + complexity (§7.3) | +10-25 (noise) |

---

## DOCUMENT VERSION

Version: 1.0
Last Updated: January 2026
Based on conversation development through multiple sessions

---

END OF DOCUMENT
