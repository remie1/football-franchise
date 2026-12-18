# Playing time by age (ADR-097 step 0)

Measured 2026-12-18. REAL = counted from nflverse snap counts, seasons 2013-2024 (285,080 man-game rows; 2025 is held out). OURS = our stand-in league played with growth and injuries on, through `runCapCheck`, counted by the same code.

A starter is a man with at least half his side's snaps in a season. Each starter is followed to the next season. Points are percentage points of his team's snaps on his side; games he missed count zero. Groups are only how the rows are cut; nothing in the count reads a position to decide anything.

## What was played

- Build 9cccd9b4e2a052cd; league file packages/attributes/leagues/standin-2026-10-23.json; arm both; aging rules default; 6 seasons a seed.
- Seeds read (4): d5b-t1, d5b-t2, d5b-t3, d5b-t4.
- Ages: REAL is whole years on 23 October of the season (`ageOn`, from nflverse birth dates). OURS is the man's `bio.age` at his first game that season. Followed men are counted across all seeds together.

Reproduce: `pnpm --filter @ff/calibration playing-time -- --league <file> --seed <seed>` for each seed, then `--report`.

## The table (as ADR-097 §2)

| Measure | REAL 25-27 | REAL 30-32 | OURS 25-27 | OURS 30-32 |
|---|---:|---:|---:|---:|
| Starters followed into the next season | 2,311 | 762 | 4,253 | 1,874 |
| Change in playing time (points of his team's snaps on his side) | -14.1 | -18.2 | -19.8 | -18.7 |
| ... from games missed | -9.2 | -10.5 | -16.1 | -15.4 |
| ... from fewer snaps in the games he plays | -4.8 | -7.7 | -3.7 | -3.2 |
| Snaps a starter plays in the games he plays | 83% | 85% | 95% | 97% |
| Games played (share of his team's games) | 92% | 91% | 84% | 83% |
| Healthy both years (75%+ of games), followed | 1,571 | 482 | 1,791 | 748 |
| ... benched (under half the snaps a game next season) | 9% | 10% | 8% | 6% |
| ... trimmed by 5 to 25 points | 24% | 30% | 6% | 4% |
| Backups followed | 3,192 | 590 | 4,071 | 1,033 |
| Change for backups (under half the snaps) | +6.7 | +3.1 | +20.4 | +22.9 |

REAL player seasons read: 22,537. OURS: 35,080.

## Starters' snaps in the games they play, by group (every age)

| Group | REAL | OURS | ADR figure | REAL starter seasons | OURS starter seasons |
|---|---:|---:|---:|---:|---:|
| QB | 96% | 100% | 96% | 359 | 720 |
| RB | 66% | 98% | 65% | 229 | 714 |
| WR | 77% | 86% | 78% | 895 | 2,043 |
| TE | 72% | 85% | 73% | 385 | 772 |
| OL | 94% | 100% | 94% | 1,889 | 3,776 |
| EDGE | 74% | 97% | 72% | 1,092 | 2,199 |
| IDL | 66% | 100% | 69% | 463 | 1,515 |
| LB | 86% | 100% | 82% | 476 | 743 |
| CB | 85% | 92% | 87% | 987 | 2,317 |
| S | 89% | 99% | 90% | 795 | 1,473 |

All groups, every age: REAL 83%, OURS 96%.

## By group, ages 25-27

| Group | REAL followed | REAL change | REAL games missed | REAL fewer snaps | REAL per game | REAL benched | REAL trimmed | REAL backups' change | OURS followed | OURS change | OURS games missed | OURS fewer snaps | OURS per game | OURS benched | OURS trimmed | OURS backups' change |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| QB | 68 | -15.8 | -10.7 | -5.1 | 96% | 0% | 7% | +9.6 | 123 | -20.9 | -20.8 | +0.0 | 100% | 0% | 0% | +23.4 |
| RB | 76 | -16.8 | -8.5 | -8.2 | 65% | 31% | 50% | -0.5 | 227 | -26.0 | -21.8 | -4.2 | 98% | 7% | 2% | +12.6 |
| WR | 282 | -13.9 | -8.1 | -5.7 | 77% | 12% | 29% | +4.2 | 684 | -17.1 | -10.9 | -6.2 | 86% | 13% | 13% | +17.3 |
| TE | 126 | -13.8 | -7.9 | -5.8 | 72% | 16% | 36% | +2.5 | 209 | -19.2 | -9.3 | -9.9 | 84% | 20% | 9% | +14.3 |
| OL | 566 | -15.2 | -11.2 | -4.0 | 94% | 2% | 11% | +16.6 | 865 | -17.5 | -17.5 | +0.0 | 100% | 0% | 0% | +27.9 |
| EDGE | 348 | -12.9 | -8.2 | -4.8 | 75% | 13% | 33% | +6.3 | 536 | -23.4 | -17.2 | -6.3 | 97% | 13% | 4% | +20.9 |
| IDL | 154 | -8.5 | -5.0 | -3.5 | 67% | 15% | 30% | +3.5 | 376 | -19.5 | -19.2 | -0.4 | 100% | 0% | 0% | +20.5 |
| LB | 168 | -15.8 | -10.1 | -5.7 | 85% | 10% | 25% | +7.9 | 170 | -24.8 | -22.3 | -2.5 | 99% | 0% | 0% | +20.0 |
| CB | 285 | -14.6 | -9.7 | -4.9 | 86% | 5% | 18% | +7.6 | 690 | -19.0 | -12.9 | -6.1 | 91% | 9% | 13% | +22.3 |
| S | 238 | -14.0 | -9.5 | -4.4 | 89% | 4% | 19% | +11.1 | 373 | -20.5 | -19.3 | -1.2 | 100% | 0% | 1% | +26.1 |

## By group, ages 30-32

| Group | REAL followed | REAL change | REAL games missed | REAL fewer snaps | REAL per game | REAL benched | REAL trimmed | REAL backups' change | OURS followed | OURS change | OURS games missed | OURS fewer snaps | OURS per game | OURS benched | OURS trimmed | OURS backups' change |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| QB | 49 | -10.2 | -7.6 | -2.8 | 96% | 0% | 7% | +2.1 | 136 | -20.9 | -21.0 | +0.0 | 100% | 0% | 0% | +25.8 |
| RB | 10 | -20.1 | -12.8 | -7.3 | 60% | 29% | 43% | -4.4 | 38 | -25.9 | -24.1 | -2.1 | 98% | 33% | 0% | +6.8 |
| WR | 70 | -18.3 | -9.5 | -8.6 | 78% | 9% | 29% | +0.0 | 114 | -16.4 | -11.3 | -5.2 | 88% | 9% | 7% | +25.3 |
| TE | 40 | -13.3 | -6.4 | -6.8 | 75% | 17% | 31% | +2.1 | 102 | -21.1 | -10.7 | -10.4 | 86% | 26% | 17% | +14.7 |
| OL | 224 | -19.4 | -13.1 | -6.4 | 94% | 2% | 22% | +14.3 | 503 | -15.6 | -15.6 | +0.0 | 100% | 0% | 0% | +29.9 |
| EDGE | 138 | -18.4 | -9.5 | -8.9 | 73% | 16% | 35% | +0.8 | 333 | -22.0 | -12.7 | -9.4 | 97% | 15% | 1% | +23.6 |
| IDL | 45 | -17.3 | -8.2 | -9.0 | 68% | 24% | 58% | +0.6 | 164 | -18.9 | -18.0 | -0.9 | 100% | 0% | 0% | +16.6 |
| LB | 39 | -18.4 | -9.0 | -9.4 | 89% | 14% | 31% | +15.8 | 63 | -18.2 | -15.1 | -3.2 | 100% | 0% | 0% | +22.0 |
| CB | 77 | -19.0 | -11.6 | -7.3 | 86% | 4% | 40% | -2.9 | 224 | -15.3 | -11.9 | -3.3 | 96% | 2% | 17% | +28.0 |
| S | 70 | -21.6 | -10.6 | -11.0 | 91% | 13% | 20% | +6.6 | 197 | -21.4 | -20.9 | -0.4 | 100% | 0% | 0% | +27.7 |

## Marks (ADR-097 §8; reported, never enforced)

Each mark is a tolerance around the REAL value counted by the same code, so a recount of the real side moves the target with it.

| Mark | REAL | OURS | Within | Result |
|---|---:|---:|---:|---:|
| starters' per-game share, every age | 83% | 96% | 2 points | miss |
| QB starters' per-game share | 96% | 100% | 6 points | pass |
| RB starters' per-game share | 66% | 98% | 6 points | miss |
| WR starters' per-game share | 77% | 86% | 6 points | miss |
| TE starters' per-game share | 72% | 85% | 6 points | miss |
| OL starters' per-game share | 94% | 100% | 6 points | pass |
| EDGE starters' per-game share | 74% | 97% | 6 points | miss |
| IDL starters' per-game share | 66% | 100% | 6 points | miss |
| LB starters' per-game share | 86% | 100% | 6 points | miss |
| CB starters' per-game share | 85% | 92% | 6 points | miss |
| S starters' per-game share | 89% | 99% | 6 points | miss |
| healthy starters trimmed 5-25 points, 25-27 | 24% | 6% | 5 points | miss |
| healthy starters benched, 25-27 | 9% | 8% | 4 points | pass |
| healthy starters trimmed 5-25 points, 30-32 | 30% | 4% | 5 points | miss |
| healthy starters benched, 30-32 | 10% | 6% | 4 points | miss |
| backups' change, 30-32 | +3.1 | +22.9 | 5 points | miss |

3 of 16 marks pass, 13 miss.

## The weekly snap plan (ADR-097 step 1; no game uses it yet)

The coaches' plan for each team, kept by the players' steps with `snapSharing` on, is each man's weekly snap count: the share of the snaps he would otherwise play that the coaches plan for him to keep (1 = never rested). Every man on the chart has one, and shares at a spot do not sum to anything; nobody's share is raised by another man's rest. The games above were played without it. A man's planned share of a game is the one in the plan in force that day (last week's), found at the spot of his listed position, else the first spot he appears in. Starters are as above (at least half his side's snaps in a season). A team's first game of a season has no plan yet and is left out.

Team-weeks watched: 13,056.

### (a), (b) Planned share and the rough preview

The preview is a rough one, not a result: "if the games followed the plan" multiplies each game's snaps by his planned share (his own snaps on his side in that game times his share, summed, over the sum of that game's busiest man's snaps on that side). A man in no entry counts share 1 (the plan does not rest him). It is rough because the engine (step 3) will also add in-game tiredness and bring in relief. Real per game is step 0's real side.

| Slice | Starters | Mean planned share | If the games followed the plan (preview) | Ours today (same men) | Ours today (all starters) | Real per game | Games in no entry |
|---|---:|---:|---:|---:|---:|---:|---:|
| All groups, all ages | 16,272 | 92% | 89% | 96% | 96% | 83% | 0% |
| All groups, 25-27 | 5,704 | 92% | 88% | 95% | 95% | 83% | 0% |
| All groups, 30-32 | 2,993 | 93% | 90% | 97% | 97% | 85% | 0% |
| QB, all ages | 720 | 99% | 99% | 100% | 100% | 96% | 0% |
| QB, 25-27 | 168 | 99% | 99% | 100% | 100% | 96% | 0% |
| QB, 30-32 | 195 | 99% | 99% | 100% | 100% | 96% | 0% |
| RB, all ages | 714 | 91% | 89% | 98% | 98% | 66% | 0% |
| RB, 25-27 | 310 | 91% | 89% | 98% | 98% | 65% | 0% |
| RB, 30-32 | 88 | 91% | 89% | 98% | 98% | 60% | 0% |
| WR, all ages | 2,043 | 89% | 76% | 86% | 86% | 77% | 0% |
| WR, 25-27 | 850 | 88% | 75% | 86% | 86% | 77% | 0% |
| WR, 30-32 | 247 | 88% | 77% | 88% | 88% | 78% | 0% |
| TE, all ages | 772 | 98% | 83% | 85% | 85% | 72% | 0% |
| TE, 25-27 | 254 | 98% | 82% | 84% | 84% | 72% | 0% |
| TE, 30-32 | 183 | 98% | 84% | 86% | 86% | 75% | 0% |
| OL, all ages | 3,776 | 99% | 99% | 100% | 100% | 94% | 0% |
| OL, 25-27 | 1,218 | 99% | 99% | 100% | 100% | 94% | 0% |
| OL, 30-32 | 743 | 99% | 99% | 100% | 100% | 94% | 0% |
| EDGE, all ages | 2,199 | 88% | 85% | 97% | 97% | 74% | 0% |
| EDGE, 25-27 | 719 | 88% | 85% | 97% | 97% | 75% | 0% |
| EDGE, 30-32 | 490 | 87% | 85% | 97% | 97% | 73% | 0% |
| IDL, all ages | 1,515 | 89% | 88% | 100% | 100% | 66% | 0% |
| IDL, 25-27 | 523 | 88% | 88% | 100% | 100% | 67% | 0% |
| IDL, 30-32 | 233 | 89% | 89% | 100% | 100% | 68% | 0% |
| LB, all ages | 743 | 89% | 88% | 100% | 100% | 86% | 0% |
| LB, 25-27 | 281 | 88% | 88% | 99% | 99% | 85% | 0% |
| LB, 30-32 | 104 | 91% | 91% | 100% | 100% | 89% | 0% |
| CB, all ages | 2,317 | 89% | 81% | 92% | 92% | 85% | 0% |
| CB, 25-27 | 868 | 88% | 81% | 91% | 91% | 86% | 0% |
| CB, 30-32 | 389 | 88% | 84% | 96% | 96% | 86% | 0% |
| S, all ages | 1,473 | 95% | 94% | 99% | 99% | 89% | 0% |
| S, 25-27 | 513 | 95% | 95% | 100% | 100% | 89% | 0% |
| S, 30-32 | 321 | 94% | 94% | 100% | 100% | 91% | 0% |

### (c) Planned trims

Healthy starters (games of at least 75% of his team's) whose mean planned share is 75-95%. Planned trims, not like for like with the real season-to-season trims (those are one man's change from one season to the next; these are a plan's rest within a season). The real trimmed share is step 0's, for sight only.

| Band | Healthy starters | Planned trims (share) | Real trimmed 5-25 (step 0) | Ours trimmed 5-25 (step 0) |
|---|---:|---:|---:|---:|
| 25-27 | 4,210 | 46% | 24% | 6% |
| 30-32 | 2,174 | 35% | 30% | 4% |
| QB, 25-27 | 112 | 0% | 7% | 0% |
| QB, 30-32 | 142 | 1% | 7% | 0% |
| RB, 25-27 | 196 | 48% | 50% | 2% |
| RB, 30-32 | 44 | 55% | 43% | 0% |
| WR, 25-27 | 703 | 71% | 29% | 13% |
| WR, 30-32 | 195 | 61% | 29% | 7% |
| TE, 25-27 | 222 | 4% | 36% | 9% |
| TE, 30-32 | 148 | 9% | 31% | 17% |
| OL, 25-27 | 834 | 4% | 11% | 0% |
| OL, 30-32 | 530 | 8% | 22% | 0% |
| EDGE, 25-27 | 540 | 59% | 33% | 4% |
| EDGE, 30-32 | 364 | 48% | 35% | 1% |
| IDL, 25-27 | 346 | 70% | 30% | 0% |
| IDL, 30-32 | 168 | 56% | 58% | 0% |
| LB, 25-27 | 211 | 51% | 25% | 0% |
| LB, 30-32 | 80 | 40% | 31% | 0% |
| CB, 25-27 | 707 | 70% | 18% | 13% |
| CB, 30-32 | 284 | 67% | 40% | 17% |
| S, 25-27 | 339 | 35% | 19% | 1% |
| S, 30-32 | 219 | 37% | 20% | 0% |

### (d) Situational men named per team-week

Men named for passing downs or short yardage in a team's plan, counted once each by his group, per team-week.

| Group | Named per team-week |
|---|---:|
| QB | 0.00 |
| RB | 0.20 |
| WR | 0.12 |
| TE | 0.11 |
| OL | 0.41 |
| EDGE | 0.06 |
| IDL | 0.22 |
| LB | 0.61 |
| CB | 0.00 |
| S | 0.11 |
| All | 1.84 |

### (e) Starters' season-end contact tally

Contests counted by the plan's contact tally at each season's end, over starters' seasons (the plan's guess, set from a one-season smoke run at about the 90th percentile of all starters' season-end tally).

| Group | Starter seasons | Median | 90th percentile |
|---|---:|---:|---:|
| QB | 720 | 33.0 | 128.1 |
| RB | 714 | 708.5 | 935.0 |
| WR | 2,043 | 157.0 | 221.0 |
| TE | 772 | 621.0 | 802.0 |
| OL | 3,776 | 1202.5 | 1589.0 |
| EDGE | 2,199 | 874.0 | 1216.2 |
| IDL | 1,515 | 1108.0 | 1359.6 |
| LB | 743 | 686.0 | 879.0 |
| CB | 2,317 | 225.0 | 402.4 |
| S | 1,473 | 186.0 | 343.0 |
| All | 16,272 | 647.5 | 1339.0 |

Mark tolerances: league per-game 2 points, each group 6, trimmed 5, benched 4, backups' change at 30-32 5.
