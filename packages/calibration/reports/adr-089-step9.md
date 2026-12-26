# ADR-089 step 9: scheme, the spare blocker's help

Amendments fnv1a:2d04b529 (AM-30); source fingerprint 1254639219b04e4f; commit 1b768b442cbb9eff004e6a9df048697eb0c13e1d. Arms Y0 (pocket-1.s8b), Y1 (help on max protection plays), Y2 (help from every spare). Named arm Y2 (pocket-1.s9). Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **s9.maxProtect** (structural). Filed: every helper a spare and every helped rusher blocked at the snap by a named blocker (part 1); seven in protection never leave more rushers free at the snap than five or six on the same defense and dice (part 2). **PASS**
  - part 1, flat set 1: Y1: 44079 dropbacks, 4652 help pairs, 0 violation(s)
  - part 1, gen set 1: Y1: 24986 dropbacks, 2682 help pairs, 0 violation(s)
  - part 1, flat set 2: Y1: 44098 dropbacks, 4430 help pairs, 0 violation(s)
  - part 1, gen set 2: Y1: 25033 dropbacks, 2605 help pairs, 0 violation(s)
  - part 2, Y1: 233 seven-man plays (233 against six, 225 against five), helped on 233; more free with seven 0, free men moved by the help 0; left out: 92 windfall, 0 no tick, 27 nothing to drop
  - part 1, flat set 1: Y2: 43831 dropbacks, 59552 help pairs, 0 violation(s)
  - part 1, gen set 1: Y2: 24991 dropbacks, 33856 help pairs, 0 violation(s)
  - part 1, flat set 2: Y2: 43974 dropbacks, 59344 help pairs, 0 violation(s)
  - part 1, gen set 2: Y2: 24988 dropbacks, 33769 help pairs, 0 violation(s)
  - part 2, Y2: 233 seven-man plays (233 against six, 225 against five), helped on 233; more free with seven 0, free men moved by the help 0; left out: 92 windfall, 0 no tick, 27 nothing to drop
- **s9.blitz.pressure** (graded). Filed: pressured share with at least one blitzer less with none, 8 to 16 points. **FAIL**
  - flat set 1: Y2 blitz less none: 20.36 points (SE 0.52)
  - flat set 1: Y2 five or more rushers less fewer (shown): 21.19 points (SE 0.53)
  - flat set 1: Y0 blitz less none: 17.24 points (SE 0.50)
  - flat set 1: Y0 five or more rushers less fewer (shown): 17.81 points (SE 0.53)
  - gen set 1: Y2 blitz less none: 20.41 points (SE 0.65)
  - gen set 1: Y2 five or more rushers less fewer (shown): 20.96 points (SE 0.71)
  - gen set 1: Y0 blitz less none: 17.56 points (SE 0.69)
  - gen set 1: Y0 five or more rushers less fewer (shown): 17.78 points (SE 0.70)
  - flat set 2: Y2 blitz less none: 19.57 points (SE 0.54)
  - flat set 2: Y2 five or more rushers less fewer (shown): 19.97 points (SE 0.55)
  - flat set 2: Y0 blitz less none: 17.08 points (SE 0.55)
  - flat set 2: Y0 five or more rushers less fewer (shown): 17.41 points (SE 0.55)
  - gen set 2: Y2 blitz less none: 20.87 points (SE 0.65)
  - gen set 2: Y2 five or more rushers less fewer (shown): 21.34 points (SE 0.67)
  - gen set 2: Y0 blitz less none: 18.57 points (SE 0.68)
  - gen set 2: Y0 five or more rushers less fewer (shown): 18.72 points (SE 0.71)
  - Y2 less Y0, seed set 1: flat 3.11, gen 2.85
- **s9.blitz.p2s** (graded). Filed: P2S with at least one blitzer less with none, -3 to 3 points. **FAIL (split)**
  - flat set 1: Y2 blitz less none: -8.66 points (SE 0.85)
  - flat set 1: Y2 five or more rushers less fewer (shown): -9.59 points (SE 0.87)
  - flat set 1: Y0 blitz less none: -6.29 points (SE 0.85)
  - flat set 1: Y0 five or more rushers less fewer (shown): -7.28 points (SE 0.81)
  - gen set 1: Y2 blitz less none: -3.17 points (SE 1.20)
  - gen set 1: Y2 five or more rushers less fewer (shown): -3.31 points (SE 1.18)
  - gen set 1: Y0 blitz less none: -0.70 points (SE 1.19)
  - gen set 1: Y0 five or more rushers less fewer (shown): -1.29 points (SE 1.21)
  - flat set 2: Y2 blitz less none: -8.93 points (SE 0.87)
  - flat set 2: Y2 five or more rushers less fewer (shown): -9.73 points (SE 0.94)
  - flat set 2: Y0 blitz less none: -5.25 points (SE 0.84)
  - flat set 2: Y0 five or more rushers less fewer (shown): -6.16 points (SE 0.88)
  - gen set 2: Y2 blitz less none: -2.54 points (SE 1.26)
  - gen set 2: Y2 five or more rushers less fewer (shown): -3.11 points (SE 1.24)
  - gen set 2: Y0 blitz less none: 0.89 points (SE 1.11)
  - gen set 2: Y0 five or more rushers less fewer (shown): 0.08 points (SE 1.17)
  - Y2 less Y0, seed set 1: flat -2.37, gen -2.47
- **s9.deep** (graded). Filed: P2S with three or more deep routes over P2S with none, at most 2. **PASS**
  - flat set 1: Y2 three or more over none: 0.890 ratio (SE 0.037)
  - flat set 1: Y0 three or more over none: 0.921 ratio (SE 0.037)
  - gen set 1: Y2 three or more over none: 0.904 ratio (SE 0.058)
  - gen set 1: Y0 three or more over none: 0.879 ratio (SE 0.056)
  - flat set 2: Y2 three or more over none: 0.920 ratio (SE 0.035)
  - flat set 2: Y0 three or more over none: 0.873 ratio (SE 0.033)
  - gen set 2: Y2 three or more over none: 1.022 ratio (SE 0.064)
  - gen set 2: Y0 three or more over none: 1.064 ratio (SE 0.068)
  - Y2 less Y0, seed set 1: flat -0.031, gen 0.025
  - D6 note: flat moves against gen (sent to the owner; gen's verdict stands)
- **s9.doubleTeam** (reported). Filed: a helped rusher's winning-tick share below an unhelped one's in his lane. **REPORTED**
  - flat set 1: Y2 EDGE helped: winning ticks 1.08% of 93508, beaten 2.65% of 20976 matchups, beat at 3.28 s; not helped: winning ticks 4.86% of 219423, beaten 9.21% of 59884 matchups, beat at 2.07 s; helped below. Y0 EDGE: winning ticks 4.89% of 307730, beaten 9.67% of 81244 matchups, beat at 2.05 s
  - flat set 1: Y2 INTERIOR helped: winning ticks 1.44% of 153099, beaten 3.49% of 38576 matchups, beat at 2.82 s; not helped: winning ticks 6.83% of 206517, beaten 13.30% of 56873 matchups, beat at 1.95 s; helped below. Y0 INTERIOR: winning ticks 6.92% of 354641, beaten 13.89% of 95977 matchups, beat at 1.91 s
  - gen set 1: Y2 EDGE helped: winning ticks 0.94% of 52261, beaten 2.34% of 11895 matchups, beat at 3.09 s; not helped: winning ticks 3.96% of 123022, beaten 7.78% of 34397 matchups, beat at 2.02 s; helped below. Y0 EDGE: winning ticks 4.18% of 172219, beaten 8.60% of 46251 matchups, beat at 2.01 s
  - gen set 1: Y2 INTERIOR helped: winning ticks 1.51% of 85334, beaten 3.92% of 21961 matchups, beat at 2.60 s; not helped: winning ticks 7.28% of 116119, beaten 14.36% of 32543 matchups, beat at 1.86 s; helped below. Y0 INTERIOR: winning ticks 7.54% of 197854, beaten 15.17% of 54454 matchups, beat at 1.84 s
  - flat set 2: Y2 EDGE helped: winning ticks 1.20% of 92777, beaten 2.76% of 20799 matchups, beat at 3.28 s; not helped: winning ticks 4.76% of 222053, beaten 9.02% of 60390 matchups, beat at 2.08 s; helped below. Y0 EDGE: winning ticks 4.94% of 309269, beaten 9.81% of 81424 matchups, beat at 2.06 s
  - flat set 2: Y2 INTERIOR helped: winning ticks 1.43% of 153302, beaten 3.55% of 38545 matchups, beat at 2.83 s; not helped: winning ticks 6.78% of 208064, beaten 13.35% of 57306 matchups, beat at 1.96 s; helped below. Y0 INTERIOR: winning ticks 6.96% of 355318, beaten 14.06% of 96068 matchups, beat at 1.92 s
  - gen set 2: Y2 EDGE helped: winning ticks 1.08% of 52504, beaten 2.75% of 11827 matchups, beat at 3.04 s; not helped: winning ticks 4.30% of 124356, beaten 8.52% of 34376 matchups, beat at 2.00 s; helped below. Y0 EDGE: winning ticks 4.51% of 173543, beaten 9.22% of 46342 matchups, beat at 1.99 s
  - gen set 2: Y2 INTERIOR helped: winning ticks 1.50% of 85857, beaten 3.87% of 21942 matchups, beat at 2.68 s; not helped: winning ticks 6.81% of 117497, beaten 13.63% of 32509 matchups, beat at 1.89 s; helped below. Y0 INTERIOR: winning ticks 7.14% of 200119, beaten 14.39% of 54641 matchups, beat at 1.85 s
- **s9.chip** (reported). Filed: a chip delays the edge beat. **REPORTED**
  - not built (R76): no card, tag or route has a chip
- **s9.drop** (reported). Filed: a deeper drop raises pressure (the pressured share by the card's drop depth). **REPORTED**
  - flat set 1: Y2: 5 yd 28.65% of 34262, 7 yd 32.52% of 9569
  -   deepest less shallowest: 3.87 points (SE 0.54)
  - flat set 1: Y0: 5 yd 30.62% of 34383, 7 yd 36.37% of 9681
  -   deepest less shallowest: 5.75 points (SE 0.51)
  - gen set 1: Y2: 5 yd 23.50% of 19475, 7 yd 27.61% of 5516
  -   deepest less shallowest: 4.11 points (SE 0.67)
  - gen set 1: Y0: 5 yd 25.48% of 19428, 7 yd 31.97% of 5543
  -   deepest less shallowest: 6.48 points (SE 0.69)
  - flat set 2: Y2: 5 yd 28.48% of 34525, 7 yd 32.69% of 9449
  -   deepest less shallowest: 4.21 points (SE 0.58)
  - flat set 2: Y0: 5 yd 30.34% of 34487, 7 yd 37.49% of 9612
  -   deepest less shallowest: 7.15 points (SE 0.57)
  - gen set 2: Y2: 5 yd 23.29% of 19484, 7 yd 26.65% of 5504
  -   deepest less shallowest: 3.37 points (SE 0.66)
  - gen set 2: Y0: 5 yd 25.43% of 19627, 7 yd 31.50% of 5454
  -   deepest less shallowest: 6.07 points (SE 0.74)

## Graded misses (to the owner by name)

- s9.blitz.pressure: gen set 1 20.41 against pressured share with at least one blitzer less with none, 8 to 16 points
- s9.blitz.p2s: gen set 1 -3.17 against P2S with at least one blitzer less with none, -3 to 3 points (set 2 passes)

D6 notes:
- s9.deep: flat moves -0.031 against gen's 0.025, each against Y0 (D6; sent to the owner, the verdict stands)

## Shown (never graded)

Pressure is the new count; the registry's count is in brackets. Shares are followed by their binomial standard error, without game clustering.

### flat, seed set 1

| measure | Y0 | Y1 | Y2 |
|---|---:|---:|---:|
| help pairs per dropback | 0.0000 | 0.1055 | 1.3587 |
| helpers: linemen / others | 0 / 0 | 1999 / 2653 | 38422 / 21130 |
| helped rushers: edge / interior | 0 / 0 | 2539 / 2113 | 20976 / 38576 |
| league P2S % (real 22.02, never graded) | 38.88 (0.41) | 39.35 (0.42) | 40.69 (0.43) |
| ALL dropbacks / pressured | 44064 / 14049 | 44079 / 13849 | 43831 / 12928 |
| ALL pressured % | 31.88 (0.22) [66.49] | 31.42 (0.22) [66.44] | 29.50 (0.22) [65.43] |
| ALL P2S % | 38.88 (0.41) [13.13] | 39.35 (0.42) [13.09] | 40.69 (0.43) [12.71] |
| ALL sacks / hits / throwaways per 100 | 12.40 / 15.28 / 4.40 | 12.36 / 14.95 / 4.38 | 12.00 / 13.27 / 4.30 |
| ALL time to throw, s | 2.169 | 2.170 | 2.196 |
| NO_BLITZ dropbacks / pressured | 32479 / 8883 | 32511 / 8721 | 32353 / 7818 |
| NO_BLITZ pressured % | 27.35 (0.25) [69.90] | 26.82 (0.25) [69.84] | 24.16 (0.24) [68.69] |
| NO_BLITZ P2S % | 41.19 (0.52) [12.50] | 41.96 (0.53) [12.45] | 44.12 (0.56) [11.88] |
| NO_BLITZ sacks / hits / throwaways per 100 | 11.27 / 15.07 / 3.54 | 11.25 / 14.71 / 3.53 | 10.66 / 12.51 / 3.48 |
| NO_BLITZ time to throw, s | 2.229 | 2.230 | 2.259 |
| BLITZ dropbacks / pressured | 11585 / 5166 | 11568 / 5128 | 11478 / 5110 |
| BLITZ pressured % | 44.59 (0.46) [56.92] | 44.33 (0.46) [56.89] | 44.52 (0.46) [56.23] |
| BLITZ P2S % | 34.90 (0.66) [15.29] | 34.93 (0.67) [15.32] | 35.46 (0.67) [15.57] |
| BLITZ sacks / hits / throwaways per 100 | 15.56 / 15.86 / 6.82 | 15.48 / 15.62 / 6.74 | 15.79 / 15.41 / 6.60 |
| BLITZ time to throw, s | 1.982 | 1.984 | 1.994 |
| FIVE_UP dropbacks / pressured | 10595 / 4811 | 10586 / 4781 | 10515 / 4795 |
| FIVE_UP pressured % | 45.41 (0.48) [56.14] | 45.16 (0.48) [56.15] | 45.60 (0.49) [55.53] |
| FIVE_UP P2S % | 34.09 (0.68) [14.64] | 34.22 (0.69) [14.77] | 34.66 (0.69) [15.12] |
| FIVE_UP sacks / hits / throwaways per 100 | 15.48 / 15.85 / 6.98 | 15.45 / 15.61 / 6.89 | 15.81 / 15.55 / 6.70 |
| FIVE_UP time to throw, s | 1.976 | 1.977 | 1.984 |
| RUSH_3_DOWN dropbacks / pressured | 27 / 5 | 26 / 3 | 26 / 2 |
| RUSH_3_DOWN pressured % | 18.52 (7.48) [85.19] | 11.54 (6.27) [80.77] | 7.69 (5.23) [80.77] |
| RUSH_3_DOWN P2S % | 20.00 (17.89) [4.35] | 33.33 (27.22) [4.76] | 50.00 (35.36) [4.76] |
| RUSH_3_DOWN sacks / hits / throwaways per 100 | 3.70 / 14.81 / 3.70 | 3.85 / 7.69 / 3.85 | 3.85 / 7.69 / 0.00 |
| RUSH_3_DOWN time to throw, s | 2.447 | 2.432 | 2.645 |
| RUSH_4 dropbacks / pressured | 33442 / 9233 | 33467 / 9065 | 33290 / 8131 |
| RUSH_4 pressured % | 27.61 (0.24) [69.75] | 27.09 (0.24) [69.69] | 24.42 (0.24) [68.54] |
| RUSH_4 P2S % | 41.38 (0.51) [12.75] | 42.06 (0.52) [12.67] | 44.25 (0.55) [12.10] |
| RUSH_4 sacks / hits / throwaways per 100 | 11.43 / 15.10 / 3.59 | 11.39 / 14.75 / 3.58 | 10.81 / 12.55 / 3.54 |
| RUSH_4 time to throw, s | 2.224 | 2.225 | 2.255 |
| RUSH_5 dropbacks / pressured | 7081 / 2608 | 7063 / 2578 | 7017 / 2591 |
| RUSH_5 pressured % | 36.83 (0.57) [54.19] | 36.50 (0.57) [54.04] | 36.92 (0.58) [53.48] |
| RUSH_5 P2S % | 36.92 (0.95) [14.05] | 37.35 (0.95) [14.38] | 37.24 (0.95) [14.73] |
| RUSH_5 sacks / hits / throwaways per 100 | 13.60 / 15.17 / 5.44 | 13.63 / 14.94 / 5.34 | 13.75 / 15.06 / 5.20 |
| RUSH_5 time to throw, s | 1.964 | 1.964 | 1.972 |
| RUSH_6_UP dropbacks / pressured | 3514 / 2203 | 3523 / 2203 | 3498 / 2204 |
| RUSH_6_UP pressured % | 62.69 (0.82) [60.07] | 62.53 (0.82) [60.37] | 63.01 (0.82) [59.63] |
| RUSH_6_UP P2S % | 30.73 (0.98) [15.73] | 30.55 (0.98) [15.47] | 31.62 (0.99) [15.82] |
| RUSH_6_UP sacks / hits / throwaways per 100 | 19.27 / 17.22 / 10.10 | 19.10 / 16.97 / 9.99 | 19.93 / 16.52 / 9.72 |
| RUSH_6_UP time to throw, s | 2.007 | 2.009 | 2.014 |
| PROT_5_DOWN dropbacks / pressured | 17332 / 4365 | 17370 / 4352 | 17295 / 4202 |
| PROT_5_DOWN pressured % | 25.18 (0.33) [52.14] | 25.05 (0.33) [52.11] | 24.30 (0.33) [50.96] |
| PROT_5_DOWN P2S % | 40.07 (0.74) [11.65] | 40.30 (0.74) [11.63] | 41.05 (0.76) [11.73] |
| PROT_5_DOWN sacks / hits / throwaways per 100 | 10.09 / 10.29 / 3.78 | 10.10 / 10.23 / 3.71 | 9.97 / 9.74 / 3.82 |
| PROT_5_DOWN time to throw, s | 1.896 | 1.895 | 1.917 |
| PROT_6 dropbacks / pressured | 24973 / 8812 | 24964 / 8784 | 24816 / 8035 |
| PROT_6 pressured % | 35.29 (0.30) [74.48] | 35.19 (0.30) [74.47] | 32.38 (0.30) [73.50] |
| PROT_6 P2S % | 38.99 (0.52) [13.82] | 39.17 (0.52) [13.88] | 40.73 (0.55) [13.16] |
| PROT_6 sacks / hits / throwaways per 100 | 13.76 / 17.78 / 4.80 | 13.78 / 17.77 / 4.80 | 13.19 / 15.22 / 4.59 |
| PROT_6 time to throw, s | 2.322 | 2.321 | 2.351 |
| PROT_7_UP dropbacks / pressured | 1759 / 872 | 1745 / 713 | 1720 / 691 |
| PROT_7_UP pressured % | 49.57 (1.19) [94.37] | 40.86 (1.18) [94.33] | 40.17 (1.18) [94.30] |
| PROT_7_UP P2S % | 31.77 (1.58) [13.49] | 35.76 (1.80) [12.27] | 38.06 (1.85) [12.95] |
| PROT_7_UP sacks / hits / throwaways per 100 | 15.75 / 28.94 / 4.89 | 14.61 / 21.55 / 4.87 | 15.29 / 20.64 / 4.83 |
| PROT_7_UP time to throw, s | 2.833 | 2.888 | 2.889 |
| DEEP_0 dropbacks / pressured | 13616 / 3513 | 13623 / 3514 | 13633 / 3422 |
| DEEP_0 pressured % | 25.80 (0.37) [55.68] | 25.79 (0.37) [55.64] | 25.10 (0.37) [55.21] |
| DEEP_0 P2S % | 40.19 (0.83) [12.48] | 40.55 (0.83) [12.63] | 42.52 (0.85) [13.07] |
| DEEP_0 sacks / hits / throwaways per 100 | 10.37 / 11.22 / 3.66 | 10.46 / 11.26 / 3.68 | 10.67 / 10.39 / 3.83 |
| DEEP_0 time to throw, s | 1.922 | 1.919 | 1.934 |
| DEEP_1 dropbacks / pressured | 23476 / 7531 | 23512 / 7423 | 23249 / 6831 |
| DEEP_1 pressured % | 32.08 (0.30) [69.92] | 31.57 (0.30) [69.80] | 29.38 (0.30) [68.24] |
| DEEP_1 P2S % | 38.30 (0.56) [12.06] | 38.80 (0.57) [12.05] | 40.27 (0.59) [11.69] |
| DEEP_1 sacks / hits / throwaways per 100 | 12.28 / 15.16 / 4.49 | 12.25 / 14.75 / 4.48 | 11.83 / 12.80 / 4.31 |
| DEEP_1 time to throw, s | 2.224 | 2.226 | 2.249 |
| DEEP_2 dropbacks / pressured | 4316 / 1508 | 4294 / 1496 | 4365 / 1420 |
| DEEP_2 pressured % | 34.94 (0.73) [65.76] | 34.84 (0.73) [66.16] | 32.53 (0.71) [66.12] |
| DEEP_2 P2S % | 40.58 (1.26) [15.47] | 40.57 (1.27) [15.31] | 40.85 (1.30) [13.96] |
| DEEP_2 sacks / hits / throwaways per 100 | 14.18 / 18.72 / 5.00 | 14.14 / 18.61 / 4.73 | 13.29 / 17.16 / 4.81 |
| DEEP_2 time to throw, s | 2.178 | 2.182 | 2.222 |
| DEEP_3_UP dropbacks / pressured | 2656 / 1497 | 2650 / 1416 | 2584 / 1255 |
| DEEP_3_UP pressured % | 56.36 (0.96) [92.77] | 53.43 (0.97) [92.64] | 48.57 (0.98) [92.88] |
| DEEP_3_UP P2S % | 37.01 (1.25) [19.56] | 37.99 (1.29) [18.98] | 37.85 (1.37) [16.79] |
| DEEP_3_UP sacks / hits / throwaways per 100 | 20.86 / 31.59 / 6.44 | 20.30 / 29.74 / 6.42 | 18.38 / 26.04 / 5.73 |
| DEEP_3_UP time to throw, s | 3.080 | 3.089 | 3.158 |
| DROP_5 dropbacks / pressured | 34383 / 10528 | 34407 / 10477 | 34262 / 9816 |
| DROP_5 pressured % | 30.62 (0.25) [61.52] | 30.45 (0.25) [61.45] | 28.65 (0.24) [60.30] |
| DROP_5 P2S % | 40.35 (0.48) [13.58] | 40.56 (0.48) [13.59] | 41.43 (0.50) [12.99] |
| DROP_5 sacks / hits / throwaways per 100 | 12.35 / 14.08 / 4.46 | 12.35 / 14.03 / 4.43 | 11.87 / 12.58 / 4.37 |
| DROP_5 time to throw, s | 2.104 | 2.103 | 2.133 |
| DROP_7 dropbacks / pressured | 9681 / 3521 | 9672 / 3372 | 9569 / 3112 |
| DROP_7 pressured % | 36.37 (0.49) [84.15] | 34.86 (0.48) [84.21] | 32.52 (0.48) [83.79] |
| DROP_7 P2S % | 34.48 (0.80) [11.96] | 35.62 (0.82) [11.80] | 38.37 (0.87) [11.99] |
| DROP_7 sacks / hits / throwaways per 100 | 12.54 / 19.54 / 4.20 | 12.42 / 18.21 / 4.18 | 12.48 / 15.74 / 4.02 |
| DROP_7 time to throw, s | 2.400 | 2.410 | 2.422 |
| lane EDGE_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 1.26% of 13451, beaten 3.62% of 2539 matchups, beat at 3.24 s | winning ticks 1.08% of 93508, beaten 2.65% of 20976 matchups, beat at 3.28 s |
| lane EDGE_UNHELPED | winning ticks 4.89% of 307730, beaten 9.67% of 81244 matchups, beat at 2.05 s | winning ticks 4.79% of 295021, beaten 9.43% of 78762 matchups, beat at 2.05 s | winning ticks 4.86% of 219423, beaten 9.21% of 59884 matchups, beat at 2.07 s |
| lane INTERIOR_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 2.01% of 10324, beaten 6.06% of 2113 matchups, beat at 2.83 s | winning ticks 1.44% of 153099, beaten 3.49% of 38576 matchups, beat at 2.82 s |
| lane INTERIOR_UNHELPED | winning ticks 6.92% of 354641, beaten 13.89% of 95977 matchups, beat at 1.91 s | winning ticks 6.90% of 345170, beaten 13.75% of 93901 matchups, beat at 1.91 s | winning ticks 6.83% of 206517, beaten 13.30% of 56873 matchups, beat at 1.95 s |

### gen, seed set 1

| measure | Y0 | Y1 | Y2 |
|---|---:|---:|---:|
| help pairs per dropback | 0.0000 | 0.1073 | 1.3547 |
| helpers: linemen / others | 0 / 0 | 1157 / 1525 | 21883 / 11973 |
| helped rushers: edge / interior | 0 / 0 | 1460 / 1222 | 11895 / 21961 |
| league P2S % (real 22.02, never graded) | 30.64 (0.56) | 30.71 (0.57) | 33.52 (0.60) |
| ALL dropbacks / pressured | 24971 / 6723 | 24986 / 6642 | 24991 / 6100 |
| ALL pressured % | 26.92 (0.28) [66.02] | 26.58 (0.28) [65.90] | 24.41 (0.27) [64.27] |
| ALL P2S % | 30.64 (0.56) [8.33] | 30.71 (0.57) [8.23] | 33.52 (0.60) [8.38] |
| ALL sacks / hits / throwaways per 100 | 8.25 / 14.74 / 2.95 | 8.16 / 14.38 / 2.93 | 8.18 / 12.48 / 2.89 |
| ALL time to throw, s | 2.154 | 2.154 | 2.175 |
| NO_BLITZ dropbacks / pressured | 18367 / 4092 | 18354 / 4026 | 18339 / 3480 |
| NO_BLITZ pressured % | 22.28 (0.31) [68.80] | 21.94 (0.31) [68.61] | 18.98 (0.29) [66.65] |
| NO_BLITZ P2S % | 30.91 (0.72) [7.51] | 31.10 (0.73) [7.43] | 34.89 (0.81) [7.33] |
| NO_BLITZ sacks / hits / throwaways per 100 | 6.89 / 14.02 / 2.31 | 6.82 / 13.69 / 2.27 | 6.62 / 11.04 / 2.18 |
| NO_BLITZ time to throw, s | 2.215 | 2.216 | 2.238 |
| BLITZ dropbacks / pressured | 6604 / 2631 | 6632 / 2616 | 6652 / 2620 |
| BLITZ pressured % | 39.84 (0.60) [58.31] | 39.45 (0.60) [58.43] | 39.39 (0.60) [57.70] |
| BLITZ P2S % | 30.22 (0.90) [11.01] | 30.12 (0.90) [10.84] | 31.72 (0.91) [11.72] |
| BLITZ sacks / hits / throwaways per 100 | 12.04 / 16.73 / 4.71 | 11.88 / 16.30 / 4.76 | 12.49 / 16.43 / 4.84 |
| BLITZ time to throw, s | 1.968 | 1.965 | 1.984 |
| FIVE_UP dropbacks / pressured | 5970 / 2415 | 5992 / 2404 | 6016 / 2426 |
| FIVE_UP pressured % | 40.45 (0.64) [57.65] | 40.12 (0.63) [57.68] | 40.33 (0.63) [57.20] |
| FIVE_UP P2S % | 29.81 (0.93) [10.40] | 29.78 (0.93) [10.33] | 31.53 (0.94) [11.36] |
| FIVE_UP sacks / hits / throwaways per 100 | 12.06 / 16.88 / 4.86 | 11.95 / 16.46 / 4.94 | 12.72 / 16.77 / 4.99 |
| FIVE_UP time to throw, s | 1.968 | 1.966 | 1.980 |
| RUSH_3_DOWN dropbacks / pressured | 11 / 2 | 8 / 1 | 6 / 0 |
| RUSH_3_DOWN pressured % | 18.18 (11.63) [81.82] | 12.50 (11.69) [87.50] | 0.00 (0.00) [83.33] |
| RUSH_3_DOWN P2S % | 0.00 (0.00) [0.00] | 0.00 (0.00) [0.00] | n/a (n/a) [0.00] |
| RUSH_3_DOWN sacks / hits / throwaways per 100 | 0.00 / 9.09 / 0.00 | 0.00 / 12.50 / 0.00 | 0.00 / 0.00 / 0.00 |
| RUSH_3_DOWN time to throw, s | 2.471 | 2.570 | 2.138 |
| RUSH_4 dropbacks / pressured | 18990 / 4306 | 18986 / 4237 | 18969 / 3674 |
| RUSH_4 pressured % | 22.68 (0.30) [68.65] | 22.32 (0.30) [68.49] | 19.37 (0.29) [66.50] |
| RUSH_4 P2S % | 31.12 (0.71) [7.79] | 31.25 (0.71) [7.68] | 34.84 (0.79) [7.57] |
| RUSH_4 sacks / hits / throwaways per 100 | 7.06 / 14.07 / 2.35 | 6.97 / 13.73 / 2.30 | 6.75 / 11.12 / 2.22 |
| RUSH_4 time to throw, s | 2.208 | 2.207 | 2.231 |
| RUSH_5 dropbacks / pressured | 3966 / 1225 | 3980 / 1205 | 4010 / 1236 |
| RUSH_5 pressured % | 30.89 (0.73) [55.09] | 30.28 (0.73) [55.38] | 30.82 (0.73) [54.09] |
| RUSH_5 P2S % | 30.12 (1.31) [8.97] | 30.12 (1.32) [8.76] | 32.04 (1.33) [10.14] |
| RUSH_5 sacks / hits / throwaways per 100 | 9.30 / 14.55 / 3.15 | 9.12 / 13.99 / 3.12 | 9.88 / 14.34 / 3.67 |
| RUSH_5 time to throw, s | 1.954 | 1.954 | 1.967 |
| RUSH_6_UP dropbacks / pressured | 2004 / 1190 | 2012 / 1199 | 2006 / 1190 |
| RUSH_6_UP pressured % | 59.38 (1.10) [62.72] | 59.59 (1.09) [62.23] | 59.32 (1.10) [63.41] |
| RUSH_6_UP P2S % | 29.50 (1.32) [12.89] | 29.44 (1.32) [13.10] | 31.01 (1.34) [13.44] |
| RUSH_6_UP sacks / hits / throwaways per 100 | 17.51 / 21.51 / 8.23 | 17.54 / 21.32 / 8.55 | 18.39 / 21.64 / 7.63 |
| RUSH_6_UP time to throw, s | 2.000 | 1.994 | 2.010 |
| PROT_5_DOWN dropbacks / pressured | 9897 / 2016 | 9894 / 2016 | 9909 / 1922 |
| PROT_5_DOWN pressured % | 20.37 (0.40) [50.65] | 20.38 (0.40) [50.65] | 19.40 (0.40) [48.31] |
| PROT_5_DOWN P2S % | 34.52 (1.06) [7.68] | 33.83 (1.05) [7.48] | 36.73 (1.10) [8.08] |
| PROT_5_DOWN sacks / hits / throwaways per 100 | 7.03 / 9.81 / 2.51 | 6.89 / 9.84 / 2.53 | 7.12 / 8.73 / 2.62 |
| PROT_5_DOWN time to throw, s | 1.876 | 1.874 | 1.882 |
| PROT_6 dropbacks / pressured | 14073 / 4287 | 14085 / 4285 | 14100 / 3857 |
| PROT_6 pressured % | 30.46 (0.39) [74.70] | 30.42 (0.39) [74.48] | 27.35 (0.38) [73.28] |
| PROT_6 P2S % | 29.58 (0.70) [8.62] | 29.31 (0.70) [8.52] | 32.20 (0.75) [8.46] |
| PROT_6 sacks / hits / throwaways per 100 | 9.01 / 17.27 / 3.27 | 8.92 / 17.13 / 3.25 | 8.81 / 14.59 / 3.10 |
| PROT_6 time to throw, s | 2.308 | 2.304 | 2.336 |
| PROT_7_UP dropbacks / pressured | 1001 / 420 | 1007 / 341 | 982 / 321 |
| PROT_7_UP pressured % | 41.96 (1.56) [96.10] | 33.86 (1.49) [95.93] | 32.69 (1.50) [95.93] |
| PROT_7_UP P2S % | 22.86 (2.05) [8.52] | 29.91 (2.48) [9.01] | 30.22 (2.56) [9.02] |
| PROT_7_UP sacks / hits / throwaways per 100 | 9.59 / 27.87 / 2.80 | 10.13 / 20.56 / 2.38 | 9.88 / 19.96 / 2.55 |
| PROT_7_UP time to throw, s | 2.828 | 2.873 | 2.879 |
| DEEP_0 dropbacks / pressured | 7868 / 1757 | 7874 / 1760 | 7905 / 1631 |
| DEEP_0 pressured % | 22.33 (0.47) [56.39] | 22.35 (0.47) [56.29] | 20.63 (0.46) [54.69] |
| DEEP_0 P2S % | 32.56 (1.12) [8.20] | 32.27 (1.11) [8.01] | 35.07 (1.18) [8.40] |
| DEEP_0 sacks / hits / throwaways per 100 | 7.27 / 11.29 / 2.50 | 7.21 / 11.16 / 2.44 | 7.24 / 9.70 / 2.58 |
| DEEP_0 time to throw, s | 1.923 | 1.921 | 1.927 |
| DEEP_1 dropbacks / pressured | 13243 / 3486 | 13265 / 3462 | 13259 / 3224 |
| DEEP_1 pressured % | 26.32 (0.38) [69.10] | 26.10 (0.38) [68.97] | 24.32 (0.37) [66.88] |
| DEEP_1 P2S % | 29.80 (0.77) [7.19] | 30.04 (0.78) [7.20] | 33.10 (0.83) [7.58] |
| DEEP_1 sacks / hits / throwaways per 100 | 7.85 / 14.05 / 2.90 | 7.84 / 13.76 / 2.91 | 8.05 / 12.01 / 2.93 |
| DEEP_1 time to throw, s | 2.206 | 2.205 | 2.229 |
| DEEP_2 dropbacks / pressured | 2433 / 743 | 2422 / 733 | 2395 / 652 |
| DEEP_2 pressured % | 30.54 (0.93) [64.04] | 30.26 (0.93) [64.00] | 27.22 (0.91) [63.72] |
| DEEP_2 P2S % | 32.03 (1.71) [10.85] | 30.15 (1.70) [10.32] | 33.44 (1.85) [9.96] |
| DEEP_2 sacks / hits / throwaways per 100 | 9.78 / 19.19 / 3.62 | 9.12 / 19.24 / 3.84 | 9.10 / 16.66 / 3.22 |
| DEEP_2 time to throw, s | 2.145 | 2.142 | 2.179 |
| DEEP_3_UP dropbacks / pressured | 1427 / 737 | 1425 / 687 | 1432 / 593 |
| DEEP_3_UP pressured % | 51.65 (1.32) [93.97] | 48.21 (1.32) [93.75] | 41.41 (1.30) [93.85] |
| DEEP_3_UP P2S % | 28.63 (1.67) [13.57] | 30.71 (1.76) [13.62] | 31.70 (1.91) [11.83] |
| DEEP_3_UP sacks / hits / throwaways per 100 | 14.79 / 32.59 / 4.70 | 14.81 / 29.75 / 4.28 | 13.13 / 25.07 / 3.63 |
| DEEP_3_UP time to throw, s | 3.050 | 3.074 | 3.106 |
| DROP_5 dropbacks / pressured | 19428 / 4951 | 19450 / 4950 | 19475 / 4577 |
| DROP_5 pressured % | 25.48 (0.31) [60.79] | 25.45 (0.31) [60.77] | 23.50 (0.30) [58.77] |
| DROP_5 P2S % | 32.09 (0.66) [8.33] | 31.66 (0.66) [8.18] | 34.67 (0.70) [8.52] |
| DROP_5 sacks / hits / throwaways per 100 | 8.18 / 13.42 / 3.09 | 8.06 / 13.41 / 3.10 | 8.15 / 11.73 / 2.98 |
| DROP_5 time to throw, s | 2.086 | 2.085 | 2.105 |
| DROP_7 dropbacks / pressured | 5543 / 1772 | 5536 / 1692 | 5516 / 1523 |
| DROP_7 pressured % | 31.97 (0.63) [84.38] | 30.56 (0.62) [83.94] | 27.61 (0.60) [83.68] |
| DROP_7 P2S % | 26.58 (1.05) [8.32] | 27.96 (1.09) [8.37] | 30.07 (1.18) [8.04] |
| DROP_7 sacks / hits / throwaways per 100 | 8.50 / 19.36 / 2.44 | 8.54 / 17.81 / 2.33 | 8.30 / 15.10 / 2.56 |
| DROP_7 time to throw, s | 2.395 | 2.397 | 2.422 |
| lane EDGE_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 0.86% of 7696, beaten 2.60% of 1460 matchups, beat at 3.01 s | winning ticks 0.94% of 52261, beaten 2.34% of 11895 matchups, beat at 3.09 s |
| lane EDGE_UNHELPED | winning ticks 4.18% of 172219, beaten 8.60% of 46251 matchups, beat at 2.01 s | winning ticks 4.16% of 164564, beaten 8.45% of 44819 matchups, beat at 2.01 s | winning ticks 3.96% of 123022, beaten 7.78% of 34397 matchups, beat at 2.02 s |
| lane INTERIOR_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 1.97% of 6097, beaten 6.46% of 1222 matchups, beat at 2.61 s | winning ticks 1.51% of 85334, beaten 3.92% of 21961 matchups, beat at 2.60 s |
| lane INTERIOR_UNHELPED | winning ticks 7.54% of 197854, beaten 15.17% of 54454 matchups, beat at 1.84 s | winning ticks 7.52% of 191886, beaten 15.03% of 53266 matchups, beat at 1.83 s | winning ticks 7.28% of 116119, beaten 14.36% of 32543 matchups, beat at 1.86 s |

### flat, seed set 2

| measure | Y0 | Y1 | Y2 |
|---|---:|---:|---:|
| help pairs per dropback | 0.0000 | 0.1005 | 1.3495 |
| helpers: linemen / others | 0 / 0 | 1875 / 2555 | 38408 / 20936 |
| helped rushers: edge / interior | 0 / 0 | 2454 / 1976 | 20799 / 38545 |
| league P2S % (real 22.02, never graded) | 38.09 (0.41) | 38.45 (0.41) | 41.34 (0.43) |
| ALL dropbacks / pressured | 44099 / 14068 | 44098 / 13900 | 43974 / 12922 |
| ALL pressured % | 31.90 (0.22) [66.92] | 31.52 (0.22) [67.03] | 29.39 (0.22) [65.58] |
| ALL P2S % | 38.09 (0.41) [13.03] | 38.45 (0.41) [12.92] | 41.34 (0.43) [13.02] |
| ALL sacks / hits / throwaways per 100 | 12.15 / 15.39 / 4.46 | 12.12 / 15.07 / 4.47 | 12.15 / 13.31 / 4.28 |
| ALL time to throw, s | 2.174 | 2.179 | 2.192 |
| NO_BLITZ dropbacks / pressured | 32318 / 8835 | 32342 / 8689 | 32196 / 7773 |
| NO_BLITZ pressured % | 27.34 (0.25) [70.31] | 26.87 (0.25) [70.44] | 24.14 (0.24) [68.87] |
| NO_BLITZ P2S % | 40.05 (0.52) [12.22] | 40.32 (0.53) [12.06] | 44.90 (0.56) [12.14] |
| NO_BLITZ sacks / hits / throwaways per 100 | 10.95 / 15.32 / 3.70 | 10.83 / 14.96 / 3.71 | 10.84 / 12.67 / 3.43 |
| NO_BLITZ time to throw, s | 2.239 | 2.243 | 2.260 |
| BLITZ dropbacks / pressured | 11781 / 5233 | 11756 / 5211 | 11778 / 5149 |
| BLITZ pressured % | 44.42 (0.46) [57.62] | 44.33 (0.46) [57.66] | 43.72 (0.46) [56.59] |
| BLITZ P2S % | 34.80 (0.66) [15.73] | 35.35 (0.66) [15.80] | 35.97 (0.67) [15.96] |
| BLITZ sacks / hits / throwaways per 100 | 15.46 / 15.59 / 6.54 | 15.67 / 15.38 / 6.56 | 15.72 / 15.06 / 6.61 |
| BLITZ time to throw, s | 1.977 | 1.985 | 1.987 |
| FIVE_UP dropbacks / pressured | 10739 / 4840 | 10720 / 4826 | 10741 / 4777 |
| FIVE_UP pressured % | 45.07 (0.48) [56.67] | 45.02 (0.48) [56.68] | 44.47 (0.48) [55.92] |
| FIVE_UP P2S % | 34.05 (0.68) [15.05] | 34.65 (0.68) [15.14] | 35.21 (0.69) [15.27] |
| FIVE_UP sacks / hits / throwaways per 100 | 15.35 / 15.56 / 6.70 | 15.60 / 15.36 / 6.71 | 15.66 / 15.25 / 6.80 |
| FIVE_UP time to throw, s | 1.971 | 1.979 | 1.978 |
| RUSH_3_DOWN dropbacks / pressured | 28 / 4 | 29 / 3 | 33 / 3 |
| RUSH_3_DOWN pressured % | 14.29 (6.61) [75.00] | 10.34 (5.66) [75.86] | 9.09 (5.00) [75.76] |
| RUSH_3_DOWN P2S % | 0.00 (0.00) [0.00] | 0.00 (0.00) [0.00] | 33.33 (27.22) [4.00] |
| RUSH_3_DOWN sacks / hits / throwaways per 100 | 0.00 / 14.29 / 0.00 | 0.00 / 10.34 / 0.00 | 3.03 / 6.06 / 0.00 |
| RUSH_3_DOWN time to throw, s | 2.254 | 2.273 | 2.388 |
| RUSH_4 dropbacks / pressured | 33332 / 9224 | 33349 / 9071 | 33200 / 8142 |
| RUSH_4 pressured % | 27.67 (0.25) [70.22] | 27.20 (0.24) [70.36] | 24.52 (0.24) [68.69] |
| RUSH_4 P2S % | 40.23 (0.51) [12.52] | 40.49 (0.52) [12.35] | 44.94 (0.55) [12.44] |
| RUSH_4 sacks / hits / throwaways per 100 | 11.13 / 15.34 / 3.74 | 11.01 / 14.98 / 3.75 | 11.02 / 12.69 / 3.48 |
| RUSH_4 time to throw, s | 2.233 | 2.237 | 2.254 |
| RUSH_5 dropbacks / pressured | 7232 / 2669 | 7229 / 2664 | 7201 / 2595 |
| RUSH_5 pressured % | 36.91 (0.57) [55.20] | 36.85 (0.57) [55.28] | 36.04 (0.57) [54.41] |
| RUSH_5 P2S % | 36.34 (0.93) [14.20] | 37.27 (0.94) [14.61] | 38.03 (0.95) [14.75] |
| RUSH_5 sacks / hits / throwaways per 100 | 13.41 / 14.77 / 5.19 | 13.74 / 14.70 / 5.16 | 13.71 / 14.60 / 5.28 |
| RUSH_5 time to throw, s | 1.970 | 1.976 | 1.977 |
| RUSH_6_UP dropbacks / pressured | 3507 / 2171 | 3491 / 2162 | 3540 / 2182 |
| RUSH_6_UP pressured % | 61.90 (0.82) [59.71] | 61.93 (0.82) [59.58] | 61.64 (0.82) [58.98] |
| RUSH_6_UP P2S % | 31.23 (0.99) [16.67] | 31.41 (1.00) [16.15] | 31.85 (1.00) [16.24] |
| RUSH_6_UP sacks / hits / throwaways per 100 | 19.33 / 17.19 / 9.84 | 19.45 / 16.73 / 9.91 | 19.63 / 16.58 / 9.89 |
| RUSH_6_UP time to throw, s | 1.975 | 1.985 | 1.980 |
| PROT_5_DOWN dropbacks / pressured | 17400 / 4355 | 17348 / 4316 | 17399 / 4182 |
| PROT_5_DOWN pressured % | 25.03 (0.33) [52.72] | 24.88 (0.33) [52.82] | 24.04 (0.32) [51.05] |
| PROT_5_DOWN P2S % | 39.54 (0.74) [11.37] | 39.48 (0.74) [11.22] | 42.37 (0.76) [11.94] |
| PROT_5_DOWN sacks / hits / throwaways per 100 | 9.90 / 10.67 / 4.05 | 9.82 / 10.71 / 4.08 | 10.18 / 9.85 / 3.90 |
| PROT_5_DOWN time to throw, s | 1.911 | 1.915 | 1.920 |
| PROT_6 dropbacks / pressured | 25048 / 8879 | 25099 / 8900 | 24977 / 8064 |
| PROT_6 pressured % | 35.45 (0.30) [74.89] | 35.46 (0.30) [74.96] | 32.29 (0.30) [73.81] |
| PROT_6 P2S % | 38.09 (0.52) [13.77] | 38.13 (0.51) [13.71] | 41.20 (0.55) [13.50] |
| PROT_6 sacks / hits / throwaways per 100 | 13.50 / 17.69 / 4.75 | 13.52 / 17.62 / 4.77 | 13.30 / 15.21 / 4.56 |
| PROT_6 time to throw, s | 2.322 | 2.323 | 2.346 |
| PROT_7_UP dropbacks / pressured | 1651 / 834 | 1651 / 684 | 1598 / 676 |
| PROT_7_UP pressured % | 50.51 (1.23) [95.76] | 41.43 (1.21) [95.88] | 42.30 (1.24) [95.06] |
| PROT_7_UP P2S % | 30.58 (1.60) [13.92] | 36.11 (1.84) [13.33] | 36.69 (1.85) [13.63] |
| PROT_7_UP sacks / hits / throwaways per 100 | 15.45 / 30.35 / 4.42 | 14.96 / 22.05 / 4.06 | 15.52 / 21.34 / 4.07 |
| PROT_7_UP time to throw, s | 2.856 | 2.915 | 2.915 |
| DEEP_0 dropbacks / pressured | 13680 / 3651 | 13670 / 3654 | 13790 / 3438 |
| DEEP_0 pressured % | 26.69 (0.38) [56.60] | 26.73 (0.38) [56.73] | 24.93 (0.37) [55.82] |
| DEEP_0 P2S % | 40.04 (0.81) [12.79] | 40.15 (0.81) [12.74] | 43.05 (0.84) [12.71] |
| DEEP_0 sacks / hits / throwaways per 100 | 10.69 / 11.97 / 4.06 | 10.73 / 12.11 / 4.07 | 10.73 / 10.30 / 4.16 |
| DEEP_0 time to throw, s | 1.938 | 1.943 | 1.948 |
| DEEP_1 dropbacks / pressured | 23465 / 7376 | 23479 / 7315 | 23271 / 6781 |
| DEEP_1 pressured % | 31.43 (0.30) [70.12] | 31.16 (0.30) [70.20] | 29.14 (0.30) [68.07] |
| DEEP_1 P2S % | 37.38 (0.56) [11.73] | 37.69 (0.57) [11.65] | 40.48 (0.60) [11.91] |
| DEEP_1 sacks / hits / throwaways per 100 | 11.75 / 14.56 / 4.43 | 11.74 / 14.17 / 4.42 | 11.80 / 12.78 / 4.19 |
| DEEP_1 time to throw, s | 2.226 | 2.228 | 2.237 |
| DEEP_2 dropbacks / pressured | 4322 / 1500 | 4296 / 1478 | 4292 / 1413 |
| DEEP_2 pressured % | 34.71 (0.72) [66.15] | 34.40 (0.72) [66.13] | 32.92 (0.72) [66.61] |
| DEEP_2 P2S % | 40.07 (1.27) [16.02] | 40.19 (1.28) [15.91] | 42.89 (1.32) [15.84] |
| DEEP_2 sacks / hits / throwaways per 100 | 13.91 / 19.11 / 5.00 | 13.83 / 18.97 / 5.14 | 14.12 / 17.71 / 4.78 |
| DEEP_2 time to throw, s | 2.173 | 2.174 | 2.226 |
| DEEP_3_UP dropbacks / pressured | 2632 / 1541 | 2653 / 1453 | 2621 / 1290 |
| DEEP_3_UP pressured % | 58.55 (0.96) [93.35] | 54.77 (0.97) [93.59] | 49.22 (0.98) [93.13] |
| DEEP_3_UP P2S % | 34.98 (1.21) [19.05] | 36.27 (1.26) [18.45] | 39.61 (1.36) [17.94] |
| DEEP_3_UP sacks / hits / throwaways per 100 | 20.48 / 34.46 / 5.89 | 19.86 / 31.96 / 5.84 | 19.50 / 26.71 / 4.92 |
| DEEP_3_UP time to throw, s | 3.080 | 3.097 | 3.146 |
| DROP_5 dropbacks / pressured | 34487 / 10464 | 34465 / 10423 | 34525 / 9833 |
| DROP_5 pressured % | 30.34 (0.25) [61.99] | 30.24 (0.25) [62.07] | 28.48 (0.24) [60.45] |
| DROP_5 P2S % | 39.49 (0.48) [13.17] | 39.36 (0.48) [12.99] | 42.34 (0.50) [13.34] |
| DROP_5 sacks / hits / throwaways per 100 | 11.98 / 14.12 / 4.57 | 11.90 / 14.07 / 4.59 | 12.06 / 12.76 / 4.23 |
| DROP_5 time to throw, s | 2.111 | 2.113 | 2.127 |
| DROP_7 dropbacks / pressured | 9612 / 3604 | 9633 / 3477 | 9449 / 3089 |
| DROP_7 pressured % | 37.49 (0.49) [84.61] | 36.09 (0.49) [84.79] | 32.69 (0.48) [84.29] |
| DROP_7 P2S % | 34.05 (0.79) [12.68] | 35.72 (0.81) [12.71] | 38.17 (0.87) [12.20] |
| DROP_7 sacks / hits / throwaways per 100 | 12.77 / 19.98 / 4.08 | 12.89 / 18.64 / 4.05 | 12.48 / 15.35 / 4.48 |
| DROP_7 time to throw, s | 2.405 | 2.418 | 2.433 |
| lane EDGE_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 1.47% of 13226, beaten 4.73% of 2454 matchups, beat at 3.16 s | winning ticks 1.20% of 92777, beaten 2.76% of 20799 matchups, beat at 3.28 s |
| lane EDGE_UNHELPED | winning ticks 4.94% of 309269, beaten 9.81% of 81424 matchups, beat at 2.06 s | winning ticks 4.85% of 296528, beaten 9.59% of 78949 matchups, beat at 2.06 s | winning ticks 4.76% of 222053, beaten 9.02% of 60390 matchups, beat at 2.08 s |
| lane INTERIOR_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 2.00% of 9977, beaten 6.53% of 1976 matchups, beat at 3.00 s | winning ticks 1.43% of 153302, beaten 3.55% of 38545 matchups, beat at 2.83 s |
| lane INTERIOR_UNHELPED | winning ticks 6.96% of 355318, beaten 14.06% of 96068 matchups, beat at 1.92 s | winning ticks 6.94% of 346107, beaten 13.98% of 94068 matchups, beat at 1.92 s | winning ticks 6.78% of 208064, beaten 13.35% of 57306 matchups, beat at 1.96 s |

### gen, seed set 2

| measure | Y0 | Y1 | Y2 |
|---|---:|---:|---:|
| help pairs per dropback | 0.0000 | 0.1041 | 1.3514 |
| helpers: linemen / others | 0 / 0 | 1091 / 1514 | 21853 / 11916 |
| helped rushers: edge / interior | 0 / 0 | 1442 / 1163 | 11827 / 21942 |
| league P2S % (real 22.02, never graded) | 29.67 (0.56) | 29.94 (0.57) | 31.53 (0.60) |
| ALL dropbacks / pressured | 25081 / 6710 | 25033 / 6550 | 24988 / 6004 |
| ALL pressured % | 26.75 (0.28) [66.30] | 26.17 (0.28) [66.29] | 24.03 (0.27) [65.05] |
| ALL P2S % | 29.67 (0.56) [7.98] | 29.94 (0.57) [7.87] | 31.53 (0.60) [7.68] |
| ALL sacks / hits / throwaways per 100 | 7.94 / 14.96 / 2.64 | 7.83 / 14.51 / 2.63 | 7.58 / 12.81 / 2.73 |
| ALL time to throw, s | 2.160 | 2.162 | 2.189 |
| NO_BLITZ dropbacks / pressured | 18435 / 4025 | 18414 / 3922 | 18294 / 3373 |
| NO_BLITZ pressured % | 21.83 (0.30) [68.59] | 21.30 (0.30) [68.52] | 18.44 (0.29) [66.89] |
| NO_BLITZ P2S % | 29.32 (0.72) [6.99] | 29.93 (0.73) [6.97] | 32.64 (0.81) [6.67] |
| NO_BLITZ sacks / hits / throwaways per 100 | 6.40 / 14.09 / 1.97 | 6.38 / 13.59 / 2.00 | 6.02 / 11.29 / 2.15 |
| NO_BLITZ time to throw, s | 2.219 | 2.221 | 2.255 |
| BLITZ dropbacks / pressured | 6646 / 2685 | 6619 / 2628 | 6694 / 2631 |
| BLITZ pressured % | 40.40 (0.60) [59.95] | 39.70 (0.60) [60.07] | 39.30 (0.60) [60.02] |
| BLITZ P2S % | 30.20 (0.89) [11.12] | 29.95 (0.89) [10.74] | 30.10 (0.89) [10.75] |
| BLITZ sacks / hits / throwaways per 100 | 12.20 / 17.39 / 4.48 | 11.89 / 17.07 / 4.40 | 11.83 / 16.96 / 4.32 |
| BLITZ time to throw, s | 1.980 | 1.982 | 1.990 |
| FIVE_UP dropbacks / pressured | 6045 / 2476 | 6031 / 2426 | 6098 / 2449 |
| FIVE_UP pressured % | 40.96 (0.63) [59.07] | 40.23 (0.63) [59.29] | 40.16 (0.63) [59.49] |
| FIVE_UP P2S % | 29.73 (0.92) [10.73] | 29.43 (0.93) [10.32] | 29.69 (0.92) [10.45] |
| FIVE_UP sacks / hits / throwaways per 100 | 12.18 / 17.45 / 4.80 | 11.84 / 17.11 / 4.71 | 11.92 / 17.25 / 4.64 |
| FIVE_UP time to throw, s | 1.976 | 1.978 | 1.986 |
| RUSH_3_DOWN dropbacks / pressured | 9 / 2 | 11 / 2 | 10 / 0 |
| RUSH_3_DOWN pressured % | 22.22 (13.86) [77.78] | 18.18 (11.63) [72.73] | 0.00 (0.00) [60.00] |
| RUSH_3_DOWN P2S % | 0.00 (0.00) [0.00] | 0.00 (0.00) [0.00] | n/a (n/a) [0.00] |
| RUSH_3_DOWN sacks / hits / throwaways per 100 | 0.00 / 22.22 / 0.00 | 0.00 / 18.18 / 0.00 | 0.00 / 0.00 / 0.00 |
| RUSH_3_DOWN time to throw, s | 2.359 | 2.345 | 2.145 |
| RUSH_4 dropbacks / pressured | 19027 / 4232 | 18991 / 4122 | 18880 / 3555 |
| RUSH_4 pressured % | 22.24 (0.30) [68.59] | 21.71 (0.30) [68.51] | 18.83 (0.28) [66.85] |
| RUSH_4 P2S % | 29.66 (0.70) [7.23] | 30.25 (0.72) [7.20] | 32.80 (0.79) [6.89] |
| RUSH_4 sacks / hits / throwaways per 100 | 6.60 / 14.17 / 1.96 | 6.57 / 13.68 / 1.97 | 6.18 / 11.38 / 2.11 |
| RUSH_4 time to throw, s | 2.213 | 2.215 | 2.248 |
| RUSH_5 dropbacks / pressured | 4004 / 1274 | 3998 / 1247 | 4080 / 1254 |
| RUSH_5 pressured % | 31.82 (0.74) [56.99] | 31.19 (0.73) [56.90] | 30.74 (0.72) [57.35] |
| RUSH_5 P2S % | 29.04 (1.27) [8.85] | 28.79 (1.28) [8.48] | 29.19 (1.28) [8.85] |
| RUSH_5 sacks / hits / throwaways per 100 | 9.24 / 15.83 / 3.30 | 8.98 / 15.43 / 3.18 | 8.97 / 15.42 / 3.41 |
| RUSH_5 time to throw, s | 1.965 | 1.968 | 1.984 |
| RUSH_6_UP dropbacks / pressured | 2041 / 1202 | 2033 / 1179 | 2018 / 1195 |
| RUSH_6_UP pressured % | 58.89 (1.09) [63.16] | 57.99 (1.09) [63.99] | 59.22 (1.09) [63.83] |
| RUSH_6_UP P2S % | 30.45 (1.33) [14.04] | 30.11 (1.34) [13.53] | 30.21 (1.33) [13.35] |
| RUSH_6_UP sacks / hits / throwaways per 100 | 17.93 / 20.63 / 7.74 | 17.46 / 20.41 / 7.72 | 17.89 / 20.96 / 7.14 |
| RUSH_6_UP time to throw, s | 2.001 | 2.002 | 1.990 |
| PROT_5_DOWN dropbacks / pressured | 9994 / 2013 | 9969 / 1991 | 9991 / 1901 |
| PROT_5_DOWN pressured % | 20.14 (0.40) [51.25] | 19.97 (0.40) [51.16] | 19.03 (0.39) [49.07] |
| PROT_5_DOWN P2S % | 31.50 (1.04) [6.38] | 31.39 (1.04) [6.35] | 33.88 (1.09) [6.81] |
| PROT_5_DOWN sacks / hits / throwaways per 100 | 6.34 / 9.60 / 2.51 | 6.27 / 9.57 / 2.48 | 6.45 / 8.94 / 2.46 |
| PROT_5_DOWN time to throw, s | 1.889 | 1.886 | 1.893 |
| PROT_6 dropbacks / pressured | 14110 / 4251 | 14093 / 4211 | 14014 / 3745 |
| PROT_6 pressured % | 30.13 (0.39) [74.90] | 29.88 (0.39) [74.94] | 26.72 (0.37) [74.28] |
| PROT_6 P2S % | 29.17 (0.70) [8.51] | 29.35 (0.70) [8.48] | 30.52 (0.75) [7.93] |
| PROT_6 sacks / hits / throwaways per 100 | 8.79 / 17.68 / 2.76 | 8.77 / 17.48 / 2.73 | 8.16 / 14.88 / 2.88 |
| PROT_6 time to throw, s | 2.314 | 2.315 | 2.357 |
| PROT_7_UP dropbacks / pressured | 977 / 446 | 971 / 348 | 983 / 358 |
| PROT_7_UP pressured % | 45.65 (1.59) [96.11] | 35.84 (1.54) [96.09] | 36.42 (1.53) [95.93] |
| PROT_7_UP P2S % | 26.23 (2.08) [10.76] | 28.74 (2.43) [9.22] | 29.61 (2.41) [9.44] |
| PROT_7_UP sacks / hits / throwaways per 100 | 11.98 / 30.60 / 2.25 | 10.30 / 22.14 / 2.78 | 10.78 / 22.69 / 3.36 |
| PROT_7_UP time to throw, s | 2.806 | 2.865 | 2.868 |
| DEEP_0 dropbacks / pressured | 7877 / 1664 | 7893 / 1635 | 7973 / 1586 |
| DEEP_0 pressured % | 21.12 (0.46) [56.76] | 20.71 (0.46) [56.46] | 19.89 (0.45) [55.79] |
| DEEP_0 P2S % | 29.93 (1.12) [7.11] | 29.97 (1.13) [6.98] | 32.03 (1.17) [7.10] |
| DEEP_0 sacks / hits / throwaways per 100 | 6.32 / 10.73 / 2.45 | 6.21 / 10.52 / 2.38 | 6.37 / 9.34 / 2.50 |
| DEEP_0 time to throw, s | 1.916 | 1.912 | 1.932 |
| DEEP_1 dropbacks / pressured | 13278 / 3554 | 13223 / 3472 | 13099 / 3130 |
| DEEP_1 pressured % | 26.77 (0.38) [69.17] | 26.26 (0.38) [69.27] | 23.89 (0.37) [67.65] |
| DEEP_1 P2S % | 28.28 (0.76) [6.88] | 28.74 (0.77) [6.91] | 30.58 (0.82) [6.97] |
| DEEP_1 sacks / hits / throwaways per 100 | 7.57 / 14.77 / 2.54 | 7.55 / 14.41 / 2.57 | 7.31 / 12.58 / 2.60 |
| DEEP_1 time to throw, s | 2.214 | 2.217 | 2.247 |
| DEEP_2 dropbacks / pressured | 2363 / 694 | 2352 / 693 | 2356 / 607 |
| DEEP_2 pressured % | 29.37 (0.94) [63.90] | 29.46 (0.94) [64.16] | 25.76 (0.90) [62.73] |
| DEEP_2 P2S % | 33.72 (1.79) [10.60] | 32.90 (1.78) [10.14] | 33.77 (1.92) [8.53] |
| DEEP_2 sacks / hits / throwaways per 100 | 9.90 / 18.15 / 3.09 | 9.69 / 18.07 / 2.98 | 8.70 / 15.92 / 3.01 |
| DEEP_2 time to throw, s | 2.159 | 2.165 | 2.180 |
| DEEP_3_UP dropbacks / pressured | 1563 / 798 | 1565 / 750 | 1560 / 681 |
| DEEP_3_UP pressured % | 51.06 (1.26) [93.60] | 47.92 (1.26) [93.87] | 43.65 (1.26) [94.04] |
| DEEP_3_UP P2S % | 31.83 (1.65) [14.83] | 32.67 (1.71) [14.23] | 32.75 (1.80) [12.82] |
| DEEP_3_UP sacks / hits / throwaways per 100 | 16.25 / 33.14 / 3.77 | 15.65 / 30.16 / 3.90 | 14.29 / 27.76 / 4.55 |
| DEEP_3_UP time to throw, s | 3.031 | 3.055 | 3.111 |
| DROP_5 dropbacks / pressured | 19627 / 4992 | 19583 / 4949 | 19484 / 4537 |
| DROP_5 pressured % | 25.43 (0.31) [61.21] | 25.27 (0.31) [61.19] | 23.29 (0.30) [59.60] |
| DROP_5 P2S % | 31.39 (0.66) [8.19] | 31.54 (0.66) [8.21] | 32.80 (0.70) [7.92] |
| DROP_5 sacks / hits / throwaways per 100 | 7.98 / 13.74 / 2.69 | 7.97 / 13.65 / 2.66 | 7.64 / 12.21 / 2.77 |
| DROP_5 time to throw, s | 2.101 | 2.101 | 2.127 |
| DROP_7 dropbacks / pressured | 5454 / 1718 | 5450 / 1601 | 5504 / 1467 |
| DROP_7 pressured % | 31.50 (0.63) [84.62] | 29.38 (0.62) [84.62] | 26.65 (0.60) [84.34] |
| DROP_7 P2S % | 24.68 (1.04) [7.43] | 24.98 (1.08) [6.98] | 27.61 (1.17) [7.07] |
| DROP_7 sacks / hits / throwaways per 100 | 7.77 / 19.38 / 2.48 | 7.34 / 17.60 / 2.53 | 7.36 / 14.93 / 2.58 |
| DROP_7 time to throw, s | 2.369 | 2.380 | 2.406 |
| lane EDGE_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 1.04% of 7476, beaten 3.40% of 1442 matchups, beat at 2.88 s | winning ticks 1.08% of 52504, beaten 2.75% of 11827 matchups, beat at 3.04 s |
| lane EDGE_UNHELPED | winning ticks 4.51% of 173543, beaten 9.22% of 46342 matchups, beat at 1.99 s | winning ticks 4.42% of 166242, beaten 8.99% of 44874 matchups, beat at 1.98 s | winning ticks 4.30% of 124356, beaten 8.52% of 34376 matchups, beat at 2.00 s |
| lane INTERIOR_HELPED | winning ticks n/a% of 0, beaten n/a% of 0 matchups, beat at n/a s | winning ticks 1.84% of 5609, beaten 6.10% of 1163 matchups, beat at 2.72 s | winning ticks 1.50% of 85857, beaten 3.87% of 21942 matchups, beat at 2.68 s |
| lane INTERIOR_UNHELPED | winning ticks 7.14% of 200119, beaten 14.39% of 54641 matchups, beat at 1.85 s | winning ticks 7.09% of 194396, beaten 14.23% of 53342 matchups, beat at 1.85 s | winning ticks 6.81% of 117497, beaten 13.63% of 32509 matchups, beat at 1.89 s |

Each of Y1 and Y2 against Y0 on every league and seed set is in the measures file (`differences`).
