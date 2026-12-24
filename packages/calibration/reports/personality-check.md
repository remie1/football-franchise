# The players' personality over many seasons (ADR-102 §11, `personality-check`)

League: packages/attributes/leagues/standin-2026-10-23.json. Build 0480004129117b8a (ability-curve-spot-choice+trades-classesahead). 20 seasons a seed asked; seeds and seasons read: switch off pc-a (15); mood alone pc-a (15); draft alone pc-a (13); president alone pc-a (15); all together pc-a (15).

Each part of the players' personality alone, then all together, against the switch off (ADR-102's Conjoined mechanisms): `mood` is the sheets and the weekly step (weekly mood, the locker room, acceptance, the sheets' readers); `draft` the teams' character reads and the GMs' tolerances on draft day; `president` each president's patience and players' voice (alone, he reads no locker room); `all` the switch as the season command plays it. The marks were set before any arm was played (`MARKS` in `personalityGrade.ts`); none is a stiff rule.

## The marks

| Mark | Arm | Value | |
|---|---|---|---|
| Men below -50 more often on losing teams than winning ones | mood alone | 21.6% against 2.2% | pass |
| No team's room stays at an end (6+ readings in a row at ±90) | mood alone | longest run 0; 0 team-seasons | pass |
| Lost rooms a few a season (mean 2 to 5) | mood alone | 2.40 (±0.38) | pass |
| Two thirds or more of lost rooms on losing teams with a soured leader | mood alone | 36 of 36 (100.0%) | pass |
| Never more than a quarter of losing teams lose their room | mood alone | worst season 31.6%; 2 seasons past | **miss** |
| Flags leak a few times a draft (1 to 5) | draft alone | 1.77 | pass |
| Head coaches hired after the season a season in the staff check's band (5 to 9) | president alone | 7.13 (±0.69) | pass |
| Head coaches fired in the season a season in the staff check's band (1 to 4) | president alone | 1.67 (±0.35) | pass |
| GMs hired after the season a season in the staff check's band (2 to 7) | president alone | 3.40 (±0.81) | pass |
| GMs fired in the season a season in the staff check's band (0.4 to 2) | president alone | 1.20 (±0.37) | pass |
| Head coaches hired after the season held against the switch off (within 1 a season) | president alone | +0.27 (±0.90) | pass |
| GMs hired after the season held against the switch off (within 1 a season) | president alone | +1.20 (±0.95) | **miss** |
| Men below -50 more often on losing teams than winning ones | all together | 20.8% against 2.8% | pass |
| No team's room stays at an end (6+ readings in a row at ±90) | all together | longest run 0; 0 team-seasons | pass |
| Lost rooms a few a season (mean 2 to 5) | all together | 1.60 (±0.32) | **miss** |
| Two thirds or more of lost rooms on losing teams with a soured leader | all together | 23 of 24 (95.8%) | pass |
| Never more than a quarter of losing teams lose their room | all together | worst season 25.0%; 0 seasons past | pass |
| Head coaches hired after the season a season in the staff check's band (5 to 9) | all together | 6.93 (±0.49) | pass |
| Head coaches fired in the season a season in the staff check's band (1 to 4) | all together | 1.47 (±0.22) | pass |
| GMs hired after the season a season in the staff check's band (2 to 7) | all together | 3.00 (±1.00) | pass |
| GMs fired in the season a season in the staff check's band (0.4 to 2) | all together | 1.20 (±0.37) | pass |
| Head coaches hired after the season held against the switch off (within 1 a season) | all together | +0.07 (±0.76) | pass |
| GMs hired after the season held against the switch off (within 1 a season) | all together | +0.80 (±1.11) | pass |
| Flags leak a few times a draft (1 to 5) | all together | 1.53 | pass |

A grievance whose cause is gone loses three quarters of itself within six weeks: franchise's `personality.steps.test.ts` holds it (the weekly pull, unchanged here).

## Coaches and GMs, a season

| Changes | switch off | mood alone | draft alone | president alone | all together |
|---|---|---|---|---|---|
| Head coaches hired after the season | 6.87 (±0.58) | 6.73 (±0.37) | 7.00 (±0.79) | 7.13 (±0.69) | 6.93 (±0.49) |
| Head coaches fired in the season | 1.73 (±0.25) | 1.53 (±0.34) | 1.69 (±0.24) | 1.67 (±0.35) | 1.47 (±0.22) |
| Head coaches fired after the season | 3.27 (±0.37) | 3.47 (±0.43) | 3.15 (±0.49) | 3.40 (±0.31) | 3.47 (±0.40) |
| GMs hired after the season | 2.20 (±0.49) | 3.00 (±0.95) | 1.67 (±0.33) | 3.40 (±0.81) | 3.00 (±1.00) |
| GMs fired in the season | 0.60 (±0.24) | 0.80 (±0.58) | 0.33 (±0.33) | 1.20 (±0.37) | 1.20 (±0.37) |
| GMs fired after the season | 0.40 (±0.24) | 0.60 (±0.60) | 0.33 (±0.33) | 1.20 (±0.20) | 0.60 (±0.24) |

GMs are counted from each seed's season 11 on, as the staff check counts them: the walk seats every GM new on its first day, in his honeymoon. Head coaches are counted from the first season.

NFL: head coach changes about 7 a year (68 in 2004-2013; 6.6 offseason changes a year in 2002-2025, counted); head coaches fired in the season 2.4 a year (19 in 2018-2025); GM changes about 4 a year (36 in 2018-2026, from 2 to 7); GMs fired in the season about 1 a year (10 in 2018-2026).

## Moods at the regular season's end

| Men on 53s | mood alone | all together |
|---|---|---|
| Below -50 on losing teams | 21.6% | 20.8% |
| Below -50 on winning teams | 2.2% | 2.8% |
| Below -50 on .500 teams | — | — |
| Percentile 1 (bin middle) | -95 | -95 |
| Percentile 5 (bin middle) | -65 | -65 |
| Percentile 50 (bin middle) | 5 | -5 |
| Percentile 95 (bin middle) | 75 | 65 |
| Percentile 99 (bin middle) | 95 | 95 |
| At -100 or 100 | 1.8% | 1.5% |

## Locker rooms

| Rooms | mood alone | all together |
|---|---|---|
| Lost (at -50 or below) a season | 2.40 (±0.38) | 1.60 (±0.32) |
| Uneasy (at -25 or below) a season | 13.2 | 13.1 |
| Lost on a team losing then | 100.0% | 95.8% |
| Lost with a soured leader | 100.0% | 100.0% |
| Lost with no leader at all | 0.0% | 0.0% |
| Readings at the lost line, per lost room | 5.2 | 5.8 |
| Worst season's share of losing teams lost | 31.6% | 25.0% |
| Lowest and highest reading | -73.6 to 75.3 | -67.1 to 72.4 |

## The draft (ADR-086 D7)

No seed finished its seasons, so the walk's draft rows are not here: they are written when a seed ends.
