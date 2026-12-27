# ADR-089 the throwing-window step

Amendments fnv1a:d97a768e (AM-31); source fingerprint 68c8f583f3a9a2b3; commit 38efd8cf9f75dad56dd5e7f58c88a8f4a4fbe8dd. Arms Z0 (pocket-1.s9), Z1 (part 1), Z2 (part 2), Z3 (parts 1 and 2), Z4 (parts 1 to 3, graded). Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **s9w.p2sThirds** (graded). Filed: P2S of the weakest third of starters by the throwing term less the strongest, at most 6. A miss above +6 points (today +20.54, real +2.3 by completion over expected). **PASS**
  - gen set 1: Z4: -0.81 (SE 1.53)
  - gen set 1: Z0: 20.54 (SE 1.49)
  - gen set 2: Z4: 0.33 (SE 1.46)
  - gen set 2: Z0: 18.41 (SE 1.63)
- **s9w.p2sByTerm** (graded). Filed: the correlation of the throwing term with P2S across starters, at least -0.35. A miss below -0.35 (today -0.91, real -0.03). **PASS**
  - gen set 1: Z4: -0.083 (SE 0.093)
  - gen set 1: Z0: -0.915 (SE 0.023)
  - gen set 2: Z4: 0.149 (SE 0.097)
  - gen set 2: Z0: -0.883 (SE 0.034)
- **s9w.intByAccuracy** (graded). Filed: the correlation of accuracy with interceptions per aimed throw across starters, at most 0. A miss above 0 (today +0.39, real -0.44). **PASS**
  - gen set 1: Z4: -0.333 (SE 0.091)
  - gen set 1: Z0: 0.389 (SE 0.079)
  - gen set 2: Z4: -0.128 (SE 0.105)
  - gen set 2: Z0: 0.433 (SE 0.080)
- **s9w.intThirds** (graded). Filed: interceptions per 100 aimed throws, the strongest third less the weakest, at most 0.5. A miss above +0.5 (today +2.48, real -0.5). **PASS**
  - gen set 1: Z4: -0.72 (SE 0.46)
  - gen set 1: Z0: 2.48 (SE 0.43)
  - gen set 2: Z4: -0.53 (SE 0.42)
  - gen set 2: Z0: 2.36 (SE 0.48)
- **s9w.thirdDown** (graded). Filed: third-down P2S less early-down P2S, 7 to 10 to go, goal-to-go left out, at least 1.5. A miss below +1.5 points (today +0.82, real +6.9). **PASS**
  - flat set 1: Z4: 2.40 (SE 1.35)
  - flat set 1: Z0: -2.32 (SE 1.33)
  - gen set 1: Z4: 4.04 (SE 1.76)
  - gen set 1: Z0: 0.82 (SE 1.85)
  - flat set 2: Z4: 1.60 (SE 1.33)
  - flat set 2: Z0: -0.72 (SE 1.47)
  - gen set 2: Z4: 6.59 (SE 2.01)
  - gen set 2: Z0: 2.26 (SE 2.05)
  - Z4 less Z0, seed set 1: flat 4.72, gen 3.22
- **s9w.intLevel** (graded). Filed: the league's interceptions per 100 aimed throws, Z4 less Z0, at most 0.3. A miss if it rises more than 0.3 above Z0's (today 7.37, real about 2.5). **PASS**
  - flat set 1: Z4 less Z0: 0.46 (SE 0.10)
  - gen set 1: Z4 less Z0: -0.41 (SE 0.19)
  - flat set 2: Z4 less Z0: 0.76 (SE 0.09)
  - gen set 2: Z4 less Z0: -0.27 (SE 0.19)
  - Z4 less Z0, seed set 1: flat 0.46, gen -0.41
  - D6 note: flat moves against gen (sent to the owner; gen's verdict stands)

## Graded misses (to the owner by name)

None.

D6 notes:
- s9w.intLevel: flat moves 0.46 against gen's -0.41, each against Z0 (D6; sent to the owner, the verdict stands)

## Shown (never graded)

Pressure is the new count. Shares are followed by their binomial standard error. P2S's spread among starters reads beside the judgment check's band, 2.5 to 4.5, and the real 5.6; P2S beside the real 22.02, never graded as a level.

### flat, seed set 1

| measure | Z0 | Z1 | Z2 | Z3 | Z4 |
|---|---:|---:|---:|---:|---:|
| pressured % | 29.50 (0.22) | 24.49 (0.20) | 29.48 (0.22) | 24.59 (0.20) | 25.29 (0.20) |
| P2S % (real 22.02, never graded) | 40.69 (0.43) | 31.48 (0.44) | 40.88 (0.43) | 31.71 (0.44) | 32.82 (0.44) |
| sacks per 100 dropbacks | 12.00 (0.16) | 7.71 (0.13) | 12.05 (0.16) | 7.80 (0.13) | 8.30 (0.13) |
| hits per 100 dropbacks | 13.27 (0.16) | 11.07 (0.15) | 13.31 (0.16) | 10.95 (0.15) | 11.40 (0.15) |
| throwaways per 100 dropbacks | 4.30 (0.10) | 2.72 (0.08) | 4.30 (0.10) | 2.70 (0.08) | 2.90 (0.08) |
| time to throw, s | 2.196 | 2.155 | 2.198 | 2.155 | 2.173 |
| aimed throws | 35305 | 39715 | 35514 | 40041 | 39678 |
| completions per 100 aimed | 33.73 (0.25) | 32.20 (0.23) | 32.88 (0.25) | 31.24 (0.23) | 31.01 (0.23) |
| interceptions per 100 aimed | 2.97 (0.09) | 3.76 (0.10) | 2.70 (0.09) | 3.43 (0.09) | 3.43 (0.09) |
| aimed into windows under 50, % | 30.12 (0.24) | 37.00 (0.24) | 30.16 (0.24) | 36.95 (0.24) | 36.51 (0.24) |
| third less early P2S, 7 to 10 | -2.32 | -1.63 | -2.99 | -1.81 | 2.40 |

### gen, seed set 1

| measure | Z0 | Z1 | Z2 | Z3 | Z4 |
|---|---:|---:|---:|---:|---:|
| pressured % | 24.41 (0.27) | 24.31 (0.27) | 24.66 (0.27) | 24.39 (0.27) | 25.12 (0.28) |
| P2S % (real 22.02, never graded) | 33.52 (0.60) | 32.08 (0.60) | 33.56 (0.60) | 32.09 (0.60) | 33.08 (0.60) |
| sacks per 100 dropbacks | 8.18 (0.17) | 7.80 (0.17) | 8.27 (0.17) | 7.83 (0.17) | 8.31 (0.18) |
| hits per 100 dropbacks | 12.48 (0.21) | 12.63 (0.21) | 12.79 (0.21) | 12.74 (0.21) | 13.10 (0.21) |
| throwaways per 100 dropbacks | 2.89 (0.11) | 2.80 (0.10) | 2.80 (0.10) | 2.88 (0.11) | 2.96 (0.11) |
| time to throw, s | 2.175 | 2.180 | 2.179 | 2.187 | 2.198 |
| aimed throws | 21845 | 21986 | 21661 | 21957 | 21666 |
| completions per 100 aimed | 34.48 (0.32) | 34.81 (0.32) | 35.03 (0.32) | 34.85 (0.32) | 34.71 (0.32) |
| interceptions per 100 aimed | 7.37 (0.18) | 7.32 (0.18) | 6.92 (0.17) | 7.00 (0.17) | 6.96 (0.17) |
| aimed into windows under 50, % | 35.22 (0.32) | 35.35 (0.32) | 35.16 (0.32) | 35.46 (0.32) | 34.99 (0.32) |
| third less early P2S, 7 to 10 | 0.82 | -0.45 | 3.09 | 0.70 | 4.04 |
| starters | 32 | 32 | 32 | 32 | 32 |
| P2S spread among starters (sd) | 10.74 | 4.98 | 10.58 | 4.86 | 4.99 |
| P2S weakest less strongest third | 20.54 | -1.90 | 18.90 | -1.45 | -0.81 |
| corr(term, P2S) | -0.915 | 0.058 | -0.893 | -0.008 | -0.083 |
| corr(accuracy, INT per aimed) | 0.389 | -0.209 | 0.282 | -0.375 | -0.333 |
| INT strongest less weakest third | 2.48 | -0.26 | 1.46 | -0.98 | -0.72 |
| thirds, P2S % | 41.48 / 34.74 / 20.94 | 29.78 / 34.53 / 31.69 | 40.80 / 34.83 / 21.91 | 30.20 / 34.24 / 31.66 | 31.23 / 35.78 / 32.04 |
| thirds, INT per 100 aimed | 6.26 / 6.91 / 8.74 | 7.44 / 7.34 / 7.19 | 6.13 / 6.94 / 7.59 | 7.38 / 7.21 / 6.40 | 7.30 / 7.02 / 6.58 |

### flat, seed set 2

| measure | Z0 | Z1 | Z2 | Z3 | Z4 |
|---|---:|---:|---:|---:|---:|
| pressured % | 29.39 (0.22) | 24.87 (0.20) | 29.55 (0.22) | 24.67 (0.20) | 25.52 (0.20) |
| P2S % (real 22.02, never graded) | 41.34 (0.43) | 31.61 (0.44) | 41.37 (0.43) | 31.72 (0.44) | 33.14 (0.44) |
| sacks per 100 dropbacks | 12.15 (0.16) | 7.86 (0.13) | 12.22 (0.16) | 7.83 (0.13) | 8.46 (0.13) |
| hits per 100 dropbacks | 13.31 (0.16) | 11.09 (0.15) | 13.32 (0.16) | 10.99 (0.15) | 11.67 (0.15) |
| throwaways per 100 dropbacks | 4.28 (0.10) | 2.83 (0.08) | 4.28 (0.10) | 2.82 (0.08) | 3.03 (0.08) |
| time to throw, s | 2.192 | 2.146 | 2.189 | 2.144 | 2.159 |
| aimed throws | 35427 | 39624 | 35531 | 40023 | 39391 |
| completions per 100 aimed | 33.55 (0.25) | 31.97 (0.23) | 33.02 (0.25) | 30.77 (0.23) | 30.97 (0.23) |
| interceptions per 100 aimed | 2.78 (0.09) | 3.76 (0.10) | 2.62 (0.08) | 3.51 (0.09) | 3.54 (0.09) |
| aimed into windows under 50, % | 30.07 (0.24) | 36.74 (0.24) | 29.61 (0.24) | 36.60 (0.24) | 36.04 (0.24) |
| third less early P2S, 7 to 10 | -0.72 | 0.13 | -1.77 | -0.99 | 1.60 |

### gen, seed set 2

| measure | Z0 | Z1 | Z2 | Z3 | Z4 |
|---|---:|---:|---:|---:|---:|
| pressured % | 24.03 (0.27) | 24.47 (0.27) | 23.99 (0.27) | 24.53 (0.27) | 24.83 (0.27) |
| P2S % (real 22.02, never graded) | 31.53 (0.60) | 31.99 (0.60) | 31.61 (0.60) | 32.06 (0.60) | 33.07 (0.60) |
| sacks per 100 dropbacks | 7.58 (0.17) | 7.83 (0.17) | 7.58 (0.17) | 7.86 (0.17) | 8.21 (0.17) |
| hits per 100 dropbacks | 12.81 (0.21) | 12.88 (0.21) | 12.81 (0.21) | 12.94 (0.21) | 13.16 (0.21) |
| throwaways per 100 dropbacks | 2.73 (0.10) | 2.76 (0.10) | 2.76 (0.10) | 2.64 (0.10) | 2.59 (0.10) |
| time to throw, s | 2.189 | 2.201 | 2.184 | 2.199 | 2.207 |
| aimed throws | 22104 | 22044 | 22013 | 21913 | 21773 |
| completions per 100 aimed | 35.07 (0.32) | 34.88 (0.32) | 35.54 (0.32) | 35.19 (0.32) | 35.26 (0.32) |
| interceptions per 100 aimed | 7.47 (0.18) | 7.33 (0.18) | 7.53 (0.18) | 7.14 (0.17) | 7.20 (0.18) |
| aimed into windows under 50, % | 36.76 (0.32) | 36.17 (0.32) | 36.94 (0.33) | 36.04 (0.32) | 35.61 (0.32) |
| third less early P2S, 7 to 10 | 2.26 | 5.12 | 1.74 | 2.69 | 6.59 |
| starters | 32 | 32 | 32 | 32 | 32 |
| P2S spread among starters (sd) | 8.90 | 4.02 | 9.68 | 4.72 | 4.52 |
| P2S weakest less strongest third | 18.41 | 0.49 | 19.82 | 0.68 | 0.33 |
| corr(term, P2S) | -0.883 | 0.109 | -0.862 | 0.170 | 0.149 |
| corr(accuracy, INT per aimed) | 0.433 | -0.215 | 0.427 | -0.184 | -0.128 |
| INT strongest less weakest third | 2.36 | -0.61 | 2.57 | -0.91 | -0.53 |
| thirds, P2S % | 40.89 / 28.52 / 22.49 | 31.71 / 33.00 / 31.22 | 41.57 / 28.68 / 21.75 | 31.91 / 32.99 / 31.23 | 32.73 / 34.01 / 32.40 |
| thirds, INT per 100 aimed | 6.03 / 7.74 / 8.39 | 7.79 / 7.06 / 7.18 | 5.99 / 7.79 / 8.56 | 7.60 / 7.14 / 6.69 | 7.47 / 7.22 / 6.93 |

Each of Z1 to Z4 against Z0 on every league and seed set is in the measures file (`differences`).
