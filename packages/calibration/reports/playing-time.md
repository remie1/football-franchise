# Playing time by age (ADR-097 step 0)

Measured 2026-12-16. REAL = counted from nflverse snap counts, seasons 2013-2024 (285,080 man-game rows; 2025 is held out). OURS = our stand-in league played with growth and injuries on, through `runCapCheck`, counted by the same code.

A starter is a man with at least half his side's snaps in a season. Each starter is followed to the next season. Points are percentage points of his team's snaps on his side; games he missed count zero. Groups are only how the rows are cut; nothing in the count reads a position to decide anything.

## What was played

- Build ca046b4c4961813d; league file packages/attributes/leagues/standin-2026-10-23.json; arm both; aging rules default; 6 seasons a seed.
- Seeds read (4): d5b-t1, d5b-t2, d5b-t3, d5b-t4.
- Ages: REAL is whole years on 23 October of the season (`ageOn`, from nflverse birth dates). OURS is the man's `bio.age` at his first game that season. Followed men are counted across all seeds together.

Reproduce: `pnpm --filter @ff/calibration playing-time -- --league <file> --seed <seed>` for each seed, then `--report`.

## The table (as ADR-097 §2)

| Measure | REAL 25-27 | REAL 30-32 | OURS 25-27 | OURS 30-32 |
|---|---:|---:|---:|---:|
| Starters followed into the next season | 2,311 | 762 | 4,283 | 1,837 |
| Change in playing time (points of his team's snaps on his side) | -14.1 | -18.2 | -19.3 | -19.0 |
| ... from games missed | -9.2 | -10.5 | -15.4 | -15.9 |
| ... from fewer snaps in the games he plays | -4.8 | -7.7 | -3.9 | -3.2 |
| Snaps a starter plays in the games he plays | 83% | 85% | 95% | 97% |
| Games played (share of his team's games) | 92% | 91% | 84% | 84% |
| Healthy both years (75%+ of games), followed | 1,571 | 482 | 1,808 | 757 |
| ... benched (under half the snaps a game next season) | 9% | 10% | 8% | 5% |
| ... trimmed by 5 to 25 points | 24% | 30% | 7% | 4% |
| Backups followed | 3,192 | 590 | 4,011 | 1,030 |
| Change for backups (under half the snaps) | +6.7 | +3.1 | +21.3 | +24.7 |

REAL player seasons read: 22,537. OURS: 34,914.

## Starters' snaps in the games they play, by group (every age)

| Group | REAL | OURS | ADR figure | REAL starter seasons | OURS starter seasons |
|---|---:|---:|---:|---:|---:|
| QB | 96% | 100% | 96% | 359 | 732 |
| RB | 66% | 98% | 65% | 229 | 714 |
| WR | 77% | 87% | 78% | 895 | 2,020 |
| TE | 72% | 86% | 73% | 385 | 775 |
| OL | 94% | 100% | 94% | 1,889 | 3,777 |
| EDGE | 74% | 97% | 72% | 1,092 | 2,199 |
| IDL | 66% | 100% | 69% | 463 | 1,502 |
| LB | 86% | 100% | 82% | 476 | 745 |
| CB | 85% | 92% | 87% | 987 | 2,327 |
| S | 89% | 99% | 90% | 795 | 1,478 |

All groups, every age: REAL 83%, OURS 96%.

## By group, ages 25-27

| Group | REAL followed | REAL change | REAL games missed | REAL fewer snaps | REAL per game | REAL benched | REAL trimmed | REAL backups' change | OURS followed | OURS change | OURS games missed | OURS fewer snaps | OURS per game | OURS benched | OURS trimmed | OURS backups' change |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| QB | 68 | -15.8 | -10.7 | -5.1 | 96% | 0% | 7% | +9.6 | 123 | -22.0 | -22.1 | +0.0 | 100% | 0% | 0% | +23.5 |
| RB | 76 | -16.8 | -8.5 | -8.2 | 65% | 31% | 50% | -0.5 | 238 | -22.8 | -19.8 | -3.0 | 97% | 4% | 2% | +13.9 |
| WR | 282 | -13.9 | -8.1 | -5.7 | 77% | 12% | 29% | +4.2 | 671 | -17.3 | -10.2 | -7.1 | 87% | 16% | 10% | +17.4 |
| TE | 126 | -13.8 | -7.9 | -5.8 | 72% | 16% | 36% | +2.5 | 216 | -18.9 | -8.5 | -10.4 | 85% | 22% | 11% | +14.3 |
| OL | 566 | -15.2 | -11.2 | -4.0 | 94% | 2% | 11% | +16.6 | 901 | -16.4 | -16.5 | +0.0 | 100% | 0% | 0% | +27.5 |
| EDGE | 348 | -12.9 | -8.2 | -4.8 | 75% | 13% | 33% | +6.3 | 575 | -20.8 | -14.5 | -6.4 | 96% | 13% | 5% | +22.0 |
| IDL | 154 | -8.5 | -5.0 | -3.5 | 67% | 15% | 30% | +3.5 | 355 | -21.3 | -20.6 | -0.7 | 100% | 0% | 0% | +23.3 |
| LB | 168 | -15.8 | -10.1 | -5.7 | 85% | 10% | 25% | +7.9 | 160 | -25.7 | -22.1 | -3.6 | 100% | 0% | 0% | +23.2 |
| CB | 285 | -14.6 | -9.7 | -4.9 | 86% | 5% | 18% | +7.6 | 687 | -18.7 | -13.1 | -5.6 | 91% | 6% | 18% | +24.7 |
| S | 238 | -14.0 | -9.5 | -4.4 | 89% | 4% | 19% | +11.1 | 357 | -20.6 | -19.4 | -1.2 | 99% | 0% | 2% | +26.6 |

## By group, ages 30-32

| Group | REAL followed | REAL change | REAL games missed | REAL fewer snaps | REAL per game | REAL benched | REAL trimmed | REAL backups' change | OURS followed | OURS change | OURS games missed | OURS fewer snaps | OURS per game | OURS benched | OURS trimmed | OURS backups' change |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| QB | 49 | -10.2 | -7.6 | -2.8 | 96% | 0% | 7% | +2.1 | 127 | -14.8 | -15.0 | +0.0 | 100% | 0% | 0% | +25.3 |
| RB | 10 | -20.1 | -12.8 | -7.3 | 60% | 29% | 43% | -4.4 | 40 | -16.2 | -12.4 | -3.8 | 98% | 22% | 0% | +7.4 |
| WR | 70 | -18.3 | -9.5 | -8.6 | 78% | 9% | 29% | +0.0 | 123 | -19.1 | -11.1 | -8.0 | 89% | 18% | 2% | +20.9 |
| TE | 40 | -13.3 | -6.4 | -6.8 | 75% | 17% | 31% | +2.1 | 101 | -21.9 | -12.3 | -9.6 | 88% | 12% | 10% | +14.2 |
| OL | 224 | -19.4 | -13.1 | -6.4 | 94% | 2% | 22% | +14.3 | 492 | -20.5 | -20.5 | +0.0 | 100% | 0% | 0% | +34.2 |
| EDGE | 138 | -18.4 | -9.5 | -8.9 | 73% | 16% | 35% | +0.8 | 297 | -22.1 | -14.7 | -7.4 | 97% | 16% | 1% | +25.4 |
| IDL | 45 | -17.3 | -8.2 | -9.0 | 68% | 24% | 58% | +0.6 | 162 | -16.0 | -14.8 | -1.3 | 100% | 0% | 0% | +19.8 |
| LB | 39 | -18.4 | -9.0 | -9.4 | 89% | 14% | 31% | +15.8 | 70 | -14.8 | -13.9 | -0.7 | 100% | 0% | 0% | +24.2 |
| CB | 77 | -19.0 | -11.6 | -7.3 | 86% | 4% | 40% | -2.9 | 236 | -16.3 | -11.8 | -4.4 | 95% | 3% | 18% | +32.4 |
| S | 70 | -21.6 | -10.6 | -11.0 | 91% | 13% | 20% | +6.6 | 189 | -19.6 | -18.4 | -1.3 | 100% | 0% | 0% | +30.8 |

## Marks (ADR-097 §8; reported, never enforced)

Each mark is a tolerance around the REAL value counted by the same code, so a recount of the real side moves the target with it.

| Mark | REAL | OURS | Within | Result |
|---|---:|---:|---:|---:|
| starters' per-game share, every age | 83% | 96% | 2 points | miss |
| QB starters' per-game share | 96% | 100% | 6 points | pass |
| RB starters' per-game share | 66% | 98% | 6 points | miss |
| WR starters' per-game share | 77% | 87% | 6 points | miss |
| TE starters' per-game share | 72% | 86% | 6 points | miss |
| OL starters' per-game share | 94% | 100% | 6 points | pass |
| EDGE starters' per-game share | 74% | 97% | 6 points | miss |
| IDL starters' per-game share | 66% | 100% | 6 points | miss |
| LB starters' per-game share | 86% | 100% | 6 points | miss |
| CB starters' per-game share | 85% | 92% | 6 points | miss |
| S starters' per-game share | 89% | 99% | 6 points | miss |
| healthy starters trimmed 5-25 points, 25-27 | 24% | 7% | 5 points | miss |
| healthy starters benched, 25-27 | 9% | 8% | 4 points | pass |
| healthy starters trimmed 5-25 points, 30-32 | 30% | 4% | 5 points | miss |
| healthy starters benched, 30-32 | 10% | 5% | 4 points | miss |
| backups' change, 30-32 | +3.1 | +24.7 | 5 points | miss |

3 of 16 marks pass, 13 miss.

Mark tolerances: league per-game 2 points, each group 6, trimmed 5, benched 4, backups' change at 30-32 5.
