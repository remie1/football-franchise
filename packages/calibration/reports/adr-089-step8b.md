# ADR-089 step 8b: the situation term

Amendments fnv1a:44d28316 (AM-29); source fingerprint 4e90b416ae9ae2b6; commit d81ad9ce4bfcde7758296aa5657caaa0f015a68b. Arms V0 (pocket-1.s8a), V1 (sticks at the throwaway places), V2 (sticks in the count), V3 (end of a half and behind late), V4 (sticks at every place), V5 (the whole rule). Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **s8b.centring** (structural). Filed: V0, gen set 1: shares round to 0.2180, 0.1445 and 0.0740, and s averages 0 within 0.0000525. **PASS**
  - 24865 dropbacks: third or fourth down 28.83%, sticks factor 0.217997, half's end 0.144460, behind in it 0.074000
  - s with V5's weights averages 0.0000122 s (spread 0.2510)
- **s8b.patience** (structural). Filed: the term never reads patience; the patience probe runs at fixed situations. **PASS**
  - by construction: the engine's situationSeconds takes the snap's down, distance, period, clock and scores and no player, and s here is recomputed from the stream with none
  - 8b plays no patience probe; step 10's probes compare arms at the same down, distance, window and score, so s is equal on both sides
- **s8b.thirdDown** (graded). Filed: third-down P2S less first-and-second-down P2S at least 3 points (7 to 10 to go, goal-to-go left out). **FAIL (split)**
  - flat set 1: V5 third less early: 36.32 less 39.11 = -2.80 points (SE 1.29)
  - flat set 1: V0 third less early: 38.11 less 39.01 = -0.90 points (SE 1.37)
  - gen set 1: V5 third less early: 31.76 less 29.53 = 2.22 points (SE 1.78)
  - gen set 1: V0 third less early: 30.57 less 29.90 = 0.67 points (SE 1.72)
  - flat set 2: V5 third less early: 35.82 less 37.91 = -2.09 points (SE 1.35)
  - flat set 2: V0 third less early: 37.96 less 38.65 = -0.69 points (SE 1.36)
  - gen set 2: V5 third less early: 30.97 less 27.69 = 3.28 points (SE 1.79)
  - gen set 2: V0 third less early: 29.96 less 28.26 = 1.70 points (SE 1.97)
  - V5 less V0, seed set 1, third less early: flat -1.90, gen 1.55
  - D6 note: flat moves against gen (sent to the owner; gen's verdict stands)
- **s8b.pressuredThrowawayByDown** (graded). Filed: third-down pressured throwaways less first-and-second-down below 0. **PASS**
  - flat set 1: V5 third less early: 11.68 less 11.74 = -0.06 points (SE 0.87)
  - flat set 1: V0 third less early: 12.54 less 11.49 = 1.05 points (SE 0.86)
  - gen set 1: V5 third less early: 7.72 less 9.49 = -1.77 points (SE 1.14)
  - gen set 1: V0 third less early: 9.59 less 8.53 = 1.05 points (SE 1.06)
  - flat set 2: V5 third less early: 11.70 less 12.00 = -0.30 points (SE 0.85)
  - flat set 2: V0 third less early: 12.07 less 11.57 = 0.50 points (SE 0.89)
  - gen set 2: V5 third less early: 7.21 less 8.98 = -1.77 points (SE 0.97)
  - gen set 2: V0 third less early: 7.52 less 8.17 = -0.65 points (SE 1.02)
  - V5 less V0, seed set 1, third less early: flat -1.11, gen -2.82
- **s8b.p2sBySituation** (graded). Filed: each half-end window's P2S less the rest's within -3 to 3 points. **FAIL (split)**
  - flat set 1: V5 half's end trailing less the rest: 38.95 less 38.84 = 0.10 points (SE 1.51)
  - flat set 1: V5 half's end level or ahead less the rest: 38.94 less 38.84 = 0.10 points (SE 1.60)
  - flat set 1: V0 half's end trailing less the rest: 39.94 less 39.67 = 0.27 points (SE 1.51)
  - flat set 1: V0 half's end level or ahead less the rest: 37.93 less 39.67 = -1.74 points (SE 1.65)
  - gen set 1: V5 half's end trailing less the rest: 32.12 less 30.50 = 1.61 points (SE 2.00)
  - gen set 1: V5 half's end level or ahead less the rest: 27.29 less 30.50 = -3.21 points (SE 2.37)
  - gen set 1: V0 half's end trailing less the rest: 30.10 less 30.55 = -0.45 points (SE 1.97)
  - gen set 1: V0 half's end level or ahead less the rest: 29.36 less 30.55 = -1.18 points (SE 2.34)
  - flat set 2: V5 half's end trailing less the rest: 36.40 less 38.17 = -1.77 points (SE 1.49)
  - flat set 2: V5 half's end level or ahead less the rest: 38.31 less 38.17 = 0.14 points (SE 1.58)
  - flat set 2: V0 half's end trailing less the rest: 39.19 less 39.37 = -0.18 points (SE 1.56)
  - flat set 2: V0 half's end level or ahead less the rest: 38.65 less 39.37 = -0.72 points (SE 1.69)
  - gen set 2: V5 half's end trailing less the rest: 31.10 less 29.56 = 1.54 points (SE 2.22)
  - gen set 2: V5 half's end level or ahead less the rest: 29.24 less 29.56 = -0.32 points (SE 2.38)
  - gen set 2: V0 half's end trailing less the rest: 29.37 less 29.62 = -0.25 points (SE 2.13)
  - gen set 2: V0 half's end level or ahead less the rest: 29.84 less 29.62 = 0.22 points (SE 2.54)
  - V5 less V0, seed set 1, half's end trailing less the rest: flat -0.16, gen 2.06
  - V5 less V0, seed set 1, half's end level or ahead less the rest: flat 1.84, gen -2.02
  - D6 note: flat moves against gen (sent to the owner; gen's verdict stands)
- **s8b.tttTrailing** (graded). Filed: time to throw at a half's end, trailing less the rest, above level or ahead less the rest (the difference above 0). **PASS**
  - flat set 1: V5 trailing less level or ahead: 2.162 less 2.148 = 0.014 s (SE 0.021)
  - flat set 1: V0 trailing less level or ahead: 2.135 less 2.170 = -0.035 s (SE 0.022)
  - gen set 1: V5 trailing less level or ahead: 2.141 less 2.124 = 0.017 s (SE 0.027)
  - gen set 1: V0 trailing less level or ahead: 2.167 less 2.196 = -0.030 s (SE 0.028)
  - flat set 2: V5 trailing less level or ahead: 2.167 less 2.170 = -0.003 s (SE 0.021)
  - flat set 2: V0 trailing less level or ahead: 2.137 less 2.180 = -0.043 s (SE 0.022)
  - gen set 2: V5 trailing less level or ahead: 2.142 less 2.126 = 0.016 s (SE 0.026)
  - gen set 2: V0 trailing less level or ahead: 2.170 less 2.165 = 0.005 s (SE 0.028)
  - V5 less V0, seed set 1, trailing less level or ahead: flat 0.049, gen 0.047
- **s8b.halfEnd.clean** (reported). Filed: clean throwaways at the end of a half above the rest (real about 2.5 times). **REPORTED**
  - flat set 1: V5 both half ends: 1.00 against the rest's 0.82, above by 0.19 points (SE 0.16)
  - flat set 1: V5 trailing: 1.08 against the rest's 0.82, above by 0.26 points (SE 0.23)
  - flat set 1: V5 level or ahead: 0.93 against the rest's 0.82, above by 0.11 points (SE 0.24)
  - flat set 1: V0 both half ends: 0.93 against the rest's 0.82, above by 0.12 points (SE 0.17)
  - flat set 1: V0 trailing: 1.03 against the rest's 0.82, above by 0.21 points (SE 0.22)
  - flat set 1: V0 level or ahead: 0.84 against the rest's 0.82, above by 0.02 points (SE 0.21)
  - gen set 1: V5 both half ends: 0.71 against the rest's 0.48, above by 0.23 points (SE 0.17)
  - gen set 1: V5 trailing: 0.66 against the rest's 0.48, above by 0.17 points (SE 0.23)
  - gen set 1: V5 level or ahead: 0.78 against the rest's 0.48, above by 0.29 points (SE 0.25)
  - gen set 1: V0 both half ends: 0.46 against the rest's 0.45, above by 0.01 points (SE 0.14)
  - gen set 1: V0 trailing: 0.45 against the rest's 0.45, below by 0.00 points (SE 0.19)
  - gen set 1: V0 level or ahead: 0.47 against the rest's 0.45, above by 0.02 points (SE 0.18)
  - flat set 2: V5 both half ends: 0.95 against the rest's 0.80, above by 0.14 points (SE 0.17)
  - flat set 2: V5 trailing: 0.93 against the rest's 0.80, above by 0.12 points (SE 0.23)
  - flat set 2: V5 level or ahead: 0.97 against the rest's 0.80, above by 0.17 points (SE 0.25)
  - flat set 2: V0 both half ends: 0.74 against the rest's 0.85, below by 0.11 points (SE 0.14)
  - flat set 2: V0 trailing: 0.68 against the rest's 0.85, below by 0.17 points (SE 0.20)
  - flat set 2: V0 level or ahead: 0.81 against the rest's 0.85, below by 0.05 points (SE 0.20)
  - gen set 2: V5 both half ends: 0.29 against the rest's 0.39, below by 0.10 points (SE 0.12)
  - gen set 2: V5 trailing: 0.28 against the rest's 0.39, below by 0.11 points (SE 0.15)
  - gen set 2: V5 level or ahead: 0.30 against the rest's 0.39, below by 0.09 points (SE 0.16)
  - gen set 2: V0 both half ends: 0.19 against the rest's 0.40, below by 0.21 points (SE 0.10)
  - gen set 2: V0 trailing: 0.07 against the rest's 0.40, below by 0.33 points (SE 0.09)
  - gen set 2: V0 level or ahead: 0.32 against the rest's 0.40, below by 0.08 points (SE 0.17)
- **s8b.halfEnd.pressured** (reported). Filed: pressured throwaways at the end of a half higher than the rest (real 1.6 to 2.9 points). **REPORTED**
  - flat set 1: V5 both half ends: 12.96 against the rest's 11.78, above by 1.19 points (SE 0.78)
  - flat set 1: V5 trailing: 13.88 against the rest's 11.78, above by 2.10 points (SE 1.09)
  - flat set 1: V5 level or ahead: 11.96 against the rest's 11.78, above by 0.18 points (SE 1.00)
  - flat set 1: V0 both half ends: 11.86 against the rest's 11.83, above by 0.03 points (SE 0.81)
  - flat set 1: V0 trailing: 11.21 against the rest's 11.83, below by 0.62 points (SE 1.06)
  - flat set 1: V0 level or ahead: 12.54 against the rest's 11.83, above by 0.71 points (SE 1.07)
  - gen set 1: V5 both half ends: 10.26 against the rest's 9.32, above by 0.94 points (SE 1.09)
  - gen set 1: V5 trailing: 9.04 against the rest's 9.32, below by 0.28 points (SE 1.31)
  - gen set 1: V5 level or ahead: 11.76 against the rest's 9.32, above by 2.44 points (SE 1.61)
  - gen set 1: V0 both half ends: 7.96 against the rest's 9.22, below by 1.26 points (SE 1.01)
  - gen set 1: V0 trailing: 8.32 against the rest's 9.22, below by 0.91 points (SE 1.23)
  - gen set 1: V0 level or ahead: 7.60 against the rest's 9.22, below by 1.63 points (SE 1.23)
  - flat set 2: V5 both half ends: 13.55 against the rest's 12.22, above by 1.33 points (SE 0.85)
  - flat set 2: V5 trailing: 14.11 against the rest's 12.22, above by 1.89 points (SE 1.12)
  - flat set 2: V5 level or ahead: 12.91 against the rest's 12.22, above by 0.69 points (SE 1.13)
  - flat set 2: V0 both half ends: 12.14 against the rest's 12.39, below by 0.25 points (SE 0.81)
  - flat set 2: V0 trailing: 12.28 against the rest's 12.39, below by 0.11 points (SE 1.09)
  - flat set 2: V0 level or ahead: 11.99 against the rest's 12.39, below by 0.40 points (SE 1.05)
  - gen set 2: V5 both half ends: 11.26 against the rest's 8.32, above by 2.93 points (SE 1.20)
  - gen set 2: V5 trailing: 12.20 against the rest's 8.32, above by 3.88 points (SE 1.70)
  - gen set 2: V5 level or ahead: 10.07 against the rest's 8.32, above by 1.75 points (SE 1.76)
  - gen set 2: V0 both half ends: 8.48 against the rest's 8.38, above by 0.10 points (SE 0.91)
  - gen set 2: V0 trailing: 9.11 against the rest's 8.38, above by 0.73 points (SE 1.21)
  - gen set 2: V0 level or ahead: 7.59 against the rest's 8.38, below by 0.79 points (SE 1.45)

## Graded misses (to the owner by name)

- s8b.thirdDown: gen set 1 third less early 2.22 against third-down P2S less first-and-second-down P2S at least 3 points (7 to 10 to go, goal-to-go left out) (set 2 passes)
- s8b.p2sBySituation: gen set 1 half's end trailing less the rest 1.61, half's end level or ahead less the rest -3.21 against each half-end window's P2S less the rest's within -3 to 3 points (set 2 passes)

D6 notes:
- s8b.thirdDown (third less early): flat moves -1.90 against gen's 1.55, each against V0 (D6; sent to the owner, the verdict stands)
- s8b.p2sBySituation (half's end trailing less the rest): flat moves -0.16 against gen's 2.06, each against V0 (D6; sent to the owner, the verdict stands)
- s8b.p2sBySituation (half's end level or ahead less the rest): flat moves 1.84 against gen's -2.02, each against V0 (D6; sent to the owner, the verdict stands)

## Shown (never graded)

Pressure is the new count; the registry's count is in brackets after the slash. Shares are followed by their binomial standard error, without game clustering.

### flat, seed set 1

| measure | V0 | V1 | V2 | V3 | V4 | V5 |
|---|---:|---:|---:|---:|---:|---:|
| term s: average over dropbacks, s | 0.0158 | 0.0144 | 0.0144 | 0.0013 | 0.0144 | 0.0154 |
| term s: spread (SD), s | 0.2587 | 0.2334 | 0.2336 | 0.1052 | 0.2336 | 0.2585 |
| throwaways: mustAct | 390 | 392 | 373 | 395 | 374 | 406 |
| throwaways: contact | 317 | 317 | 324 | 302 | 324 | 308 |
| throwaways: deadline | 1182 | 1182 | 1201 | 1239 | 1201 | 1215 |
| throwaways: alarm | 7 | 7 | 8 | 9 | 8 | 8 |
| throwaways: hemmed | 3 | 3 | 4 | 3 | 4 | 3 |
| throwaways: clock | 0 | 0 | 0 | 0 | 0 | 0 |
| throwaways: other | 0 | 0 | 0 | 0 | 0 | 0 |
| league P2S % (real 22.02, never graded) | 39.53 (0.42) | 39.52 (0.42) | 39.30 (0.41) | 37.58 (0.40) | 39.28 (0.41) | 38.88 (0.41) |
| ALL dropbacks / pressured | 43893 / 13786 [29049] | 43895 / 13783 [29051] | 44038 / 14035 [29250] | 44028 / 14337 [29245] | 44046 / 14036 [29256] | 44064 / 14049 [29298] |
| ALL pressured % | 31.41 (0.22) / [66.18] | 31.40 (0.22) / [66.18] | 31.87 (0.22) / [66.42] | 32.56 (0.22) / [66.42] | 31.87 (0.22) / [66.42] | 31.88 (0.22) / [66.49] |
| ALL P2S % | 39.53 (0.42) / [13.19] | 39.52 (0.42) / [13.18] | 39.30 (0.41) / [13.24] | 37.58 (0.40) / [12.96] | 39.28 (0.41) / [13.23] | 38.88 (0.41) / [13.13] |
| ALL pressured throwaways % | 11.93 (0.28) / [4.18] | 11.93 (0.28) / [4.19] | 11.79 (0.27) / [4.14] | 11.75 (0.27) / [4.31] | 11.79 (0.27) / [4.14] | 11.98 (0.27) / [4.20] |
| ALL clean throwaways % | 0.85 (0.05) / [4.61] | 0.85 (0.05) / [4.61] | 0.85 (0.05) / [4.73] | 0.89 (0.05) / [4.65] | 0.85 (0.05) / [4.73] | 0.86 (0.05) / [4.80] |
| ALL sacks per 100 dropbacks | 12.41 (0.16) | 12.41 (0.16) | 12.53 (0.16) | 12.24 (0.16) | 12.52 (0.16) | 12.40 (0.16) |
| ALL time to throw, clean / pressured, s | 2.014 / 2.736 [1.407 / 2.528] | 2.014 / 2.737 [1.407 / 2.528] | 2.028 / 2.740 [1.417 / 2.541] | 2.042 / 2.764 [1.405 / 2.582] | 2.028 / 2.740 [1.417 / 2.541] | 2.028 / 2.743 [1.415 / 2.542] |
| EARLY dropbacks / pressured | 21919 / 6911 [14846] | 21922 / 6910 [14850] | 22092 / 6987 [14952] | 22134 / 7290 [15033] | 22100 / 6989 [14957] | 22172 / 6995 [15016] |
| EARLY pressured % | 31.53 (0.31) / [67.73] | 31.52 (0.31) / [67.74] | 31.63 (0.31) / [67.68] | 32.94 (0.32) / [67.92] | 31.62 (0.31) / [67.68] | 31.55 (0.31) / [67.73] |
| EARLY P2S % | 39.01 (0.59) / [12.99] | 39.02 (0.59) / [12.99] | 39.50 (0.58) / [13.07] | 37.46 (0.57) / [12.95] | 39.50 (0.58) / [13.06] | 39.11 (0.58) / [13.05] |
| EARLY pressured throwaways % | 11.49 (0.38) / [4.12] | 11.49 (0.38) / [4.11] | 11.36 (0.38) / [4.05] | 11.60 (0.38) / [4.41] | 11.36 (0.38) / [4.05] | 11.74 (0.38) / [4.19] |
| EARLY clean throwaways % | 0.84 (0.07) / [4.37] | 0.84 (0.07) / [4.37] | 0.88 (0.08) / [4.50] | 0.86 (0.08) / [4.37] | 0.88 (0.08) / [4.49] | 0.82 (0.07) / [4.42] |
| EARLY sacks per 100 dropbacks | 12.30 (0.22) | 12.30 (0.22) | 12.49 (0.22) | 12.34 (0.22) | 12.49 (0.22) | 12.34 (0.22) |
| EARLY time to throw, clean / pressured, s | 2.027 / 2.777 [1.347 / 2.561] | 2.027 / 2.777 [1.347 / 2.561] | 2.029 / 2.772 [1.350 / 2.559] | 2.055 / 2.809 [1.344 / 2.618] | 2.029 / 2.772 [1.350 / 2.559] | 2.023 / 2.768 [1.346 / 2.554] |
| THIRD dropbacks / pressured | 4818 / 1611 [3285] | 4818 / 1611 [3284] | 4890 / 1712 [3435] | 4880 / 1626 [3370] | 4892 / 1714 [3436] | 4899 / 1721 [3424] |
| THIRD pressured % | 33.44 (0.68) / [68.18] | 33.44 (0.68) / [68.16] | 35.01 (0.68) / [70.25] | 33.32 (0.67) / [69.06] | 35.04 (0.68) / [70.24] | 35.13 (0.68) / [69.89] |
| THIRD P2S % | 38.11 (1.21) / [12.97] | 38.11 (1.21) / [12.97] | 36.51 (1.16) / [12.84] | 34.50 (1.18) / [11.75] | 36.46 (1.16) / [12.83] | 36.32 (1.16) / [12.85] |
| THIRD pressured throwaways % | 12.54 (0.83) / [4.32] | 12.60 (0.83) / [4.35] | 11.68 (0.78) / [3.93] | 12.55 (0.82) / [4.24] | 11.67 (0.78) / [3.93] | 11.68 (0.77) / [3.86] |
| THIRD clean throwaways % | 0.87 (0.16) / [5.74] | 0.87 (0.16) / [5.74] | 0.72 (0.15) / [6.05] | 0.92 (0.17) / [6.03] | 0.72 (0.15) / [6.04] | 0.69 (0.15) / [6.17] |
| THIRD sacks per 100 dropbacks | 12.74 (0.48) | 12.74 (0.48) | 12.78 (0.48) | 11.50 (0.46) | 12.78 (0.48) | 12.76 (0.48) |
| THIRD time to throw, clean / pressured, s | 2.067 / 2.764 [1.461 / 2.556] | 2.067 / 2.763 [1.461 / 2.556] | 2.142 / 2.772 [1.525 / 2.591] | 2.115 / 2.756 [1.463 / 2.603] | 2.142 / 2.773 [1.525 / 2.592] | 2.153 / 2.784 [1.519 / 2.619] |
| FOURTH dropbacks / pressured | 184 / 63 [121] | 184 / 63 [121] | 180 / 66 [131] | 176 / 58 [116] | 180 / 66 [131] | 185 / 65 [130] |
| FOURTH pressured % | 34.24 (3.50) / [65.76] | 34.24 (3.50) / [65.76] | 36.67 (3.59) / [72.78] | 32.95 (3.54) / [65.91] | 36.67 (3.59) / [72.78] | 35.14 (3.51) / [70.27] |
| FOURTH P2S % | 30.16 (5.78) / [9.92] | 30.16 (5.78) / [9.92] | 27.27 (5.48) / [10.69] | 31.03 (6.07) / [8.62] | 27.27 (5.48) / [10.69] | 29.23 (5.64) / [10.77] |
| FOURTH pressured throwaways % | 7.94 (3.41) / [4.13] | 7.94 (3.41) / [4.13] | 9.09 (3.54) / [1.53] | 10.34 (4.00) / [1.72] | 9.09 (3.54) / [1.53] | 9.23 (3.59) / [1.54] |
| FOURTH clean throwaways % | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [8.16] | 0.85 (0.84) / [8.33] | 0.00 (0.00) / [8.16] | 0.00 (0.00) / [7.27] |
| FOURTH sacks per 100 dropbacks | 10.33 (2.24) | 10.33 (2.24) | 10.00 (2.24) | 10.23 (2.28) | 10.00 (2.24) | 10.27 (2.23) |
| FOURTH time to throw, clean / pressured, s | 1.945 / 2.688 [1.407 / 2.476] | 1.945 / 2.688 [1.407 / 2.476] | 2.114 / 2.739 [1.566 / 2.536] | 2.026 / 2.635 [1.518 / 2.445] | 2.114 / 2.739 [1.566 / 2.536] | 2.054 / 2.766 [1.546 / 2.517] |
| THIRD_1_2 dropbacks / pressured | 445 / 117 [201] | 446 / 118 [202] | 437 / 112 [186] | 423 / 114 [178] | 437 / 112 [186] | 453 / 122 [202] |
| THIRD_1_2 pressured % | 26.29 (2.09) / [45.17] | 26.46 (2.09) / [45.29] | 25.63 (2.09) / [42.56] | 26.95 (2.16) / [42.08] | 25.63 (2.09) / [42.56] | 26.93 (2.08) / [44.59] |
| THIRD_1_2 P2S % | 52.14 (4.62) / [20.40] | 51.69 (4.60) / [20.30] | 47.32 (4.72) / [19.35] | 51.75 (4.68) / [23.03] | 47.32 (4.72) / [19.35] | 50.00 (4.53) / [21.29] |
| THIRD_1_2 pressured throwaways % | 11.97 (3.00) / [6.47] | 11.86 (2.98) / [6.44] | 15.18 (3.39) / [7.53] | 14.04 (3.25) / [5.62] | 15.18 (3.39) / [7.53] | 13.11 (3.06) / [7.43] |
| THIRD_1_2 clean throwaways % | 1.83 (0.74) / [2.87] | 1.83 (0.74) / [2.87] | 1.85 (0.75) / [3.59] | 1.62 (0.72) / [4.49] | 1.85 (0.75) / [3.59] | 2.42 (0.84) / [3.59] |
| THIRD_1_2 sacks per 100 dropbacks | 13.71 (1.63) | 13.68 (1.63) | 12.13 (1.56) | 13.95 (1.68) | 12.13 (1.56) | 13.47 (1.60) |
| THIRD_1_2 time to throw, clean / pressured, s | 1.738 / 2.197 [1.518 / 2.202] | 1.738 / 2.218 [1.518 / 2.209] | 1.714 / 2.208 [1.512 / 2.213] | 1.702 / 2.119 [1.516 / 2.165] | 1.714 / 2.208 [1.512 / 2.213] | 1.721 / 2.181 [1.517 / 2.179] |
| THIRD_3_4 dropbacks / pressured | 941 / 251 [443] | 942 / 251 [444] | 937 / 263 [464] | 940 / 261 [476] | 937 / 263 [464] | 954 / 270 [475] |
| THIRD_3_4 pressured % | 26.67 (1.44) / [47.08] | 26.65 (1.44) / [47.13] | 28.07 (1.47) / [49.52] | 27.77 (1.46) / [50.64] | 28.07 (1.47) / [49.52] | 28.30 (1.46) / [49.79] |
| THIRD_3_4 P2S % | 55.38 (3.14) / [19.86] | 55.38 (3.14) / [19.82] | 52.47 (3.08) / [19.18] | 53.26 (3.09) / [20.17] | 52.47 (3.08) / [19.18] | 53.70 (3.03) / [19.79] |
| THIRD_3_4 pressured throwaways % | 13.94 (2.19) / [5.64] | 13.94 (2.19) / [5.63] | 15.21 (2.21) / [6.90] | 13.03 (2.08) / [5.67] | 15.21 (2.21) / [6.90] | 14.81 (2.16) / [5.89] |
| THIRD_3_4 clean throwaways % | 1.59 (0.48) / [4.22] | 1.59 (0.48) / [4.22] | 1.48 (0.47) / [3.81] | 1.33 (0.44) / [3.45] | 1.48 (0.47) / [3.81] | 1.46 (0.46) / [4.59] |
| THIRD_3_4 sacks per 100 dropbacks | 14.77 (1.16) | 14.76 (1.16) | 14.73 (1.16) | 14.79 (1.16) | 14.73 (1.16) | 15.20 (1.16) |
| THIRD_3_4 time to throw, clean / pressured, s | 1.786 / 2.316 [1.543 / 2.216] | 1.788 / 2.316 [1.543 / 2.218] | 1.799 / 2.456 [1.530 / 2.269] | 1.798 / 2.337 [1.546 / 2.217] | 1.799 / 2.456 [1.530 / 2.269] | 1.800 / 2.336 [1.532 / 2.239] |
| THIRD_5_6 dropbacks / pressured | 2565 / 748 [1515] | 2563 / 748 [1513] | 2536 / 734 [1487] | 2581 / 765 [1534] | 2535 / 735 [1486] | 2537 / 734 [1536] |
| THIRD_5_6 pressured % | 29.16 (0.90) / [59.06] | 29.18 (0.90) / [59.03] | 28.94 (0.90) / [58.64] | 29.64 (0.90) / [59.43] | 28.99 (0.90) / [58.62] | 28.93 (0.90) / [60.54] |
| THIRD_5_6 P2S % | 41.98 (1.80) / [14.39] | 41.98 (1.80) / [14.41] | 41.69 (1.82) / [14.19] | 41.57 (1.78) / [14.73] | 41.63 (1.82) / [14.20] | 40.87 (1.81) / [14.00] |
| THIRD_5_6 pressured throwaways % | 12.03 (1.19) / [4.22] | 12.03 (1.19) / [4.23] | 12.40 (1.22) / [4.17] | 12.42 (1.19) / [4.17] | 12.38 (1.21) / [4.17] | 12.94 (1.24) / [4.43] |
| THIRD_5_6 clean throwaways % | 0.88 (0.22) / [4.00] | 0.88 (0.22) / [4.00] | 1.00 (0.23) / [4.48] | 0.77 (0.21) / [4.30] | 1.00 (0.23) / [4.48] | 0.94 (0.23) / [4.40] |
| THIRD_5_6 sacks per 100 dropbacks | 12.24 (0.65) | 12.25 (0.65) | 12.07 (0.65) | 12.32 (0.65) | 12.07 (0.65) | 11.82 (0.64) |
| THIRD_5_6 time to throw, clean / pressured, s | 1.901 / 2.589 [1.488 / 2.389] | 1.901 / 2.589 [1.488 / 2.390] | 1.924 / 2.632 [1.492 / 2.441] | 1.924 / 2.632 [1.495 / 2.441] | 1.923 / 2.629 [1.492 / 2.440] | 1.936 / 2.629 [1.493 / 2.431] |
| THIRD_7_10 dropbacks / pressured | 4818 / 1611 [3285] | 4818 / 1611 [3284] | 4890 / 1712 [3435] | 4880 / 1626 [3370] | 4892 / 1714 [3436] | 4899 / 1721 [3424] |
| THIRD_7_10 pressured % | 33.44 (0.68) / [68.18] | 33.44 (0.68) / [68.16] | 35.01 (0.68) / [70.25] | 33.32 (0.67) / [69.06] | 35.04 (0.68) / [70.24] | 35.13 (0.68) / [69.89] |
| THIRD_7_10 P2S % | 38.11 (1.21) / [12.97] | 38.11 (1.21) / [12.97] | 36.51 (1.16) / [12.84] | 34.50 (1.18) / [11.75] | 36.46 (1.16) / [12.83] | 36.32 (1.16) / [12.85] |
| THIRD_7_10 pressured throwaways % | 12.54 (0.83) / [4.32] | 12.60 (0.83) / [4.35] | 11.68 (0.78) / [3.93] | 12.55 (0.82) / [4.24] | 11.67 (0.78) / [3.93] | 11.68 (0.77) / [3.86] |
| THIRD_7_10 clean throwaways % | 0.87 (0.16) / [5.74] | 0.87 (0.16) / [5.74] | 0.72 (0.15) / [6.05] | 0.92 (0.17) / [6.03] | 0.72 (0.15) / [6.04] | 0.69 (0.15) / [6.17] |
| THIRD_7_10 sacks per 100 dropbacks | 12.74 (0.48) | 12.74 (0.48) | 12.78 (0.48) | 11.50 (0.46) | 12.78 (0.48) | 12.76 (0.48) |
| THIRD_7_10 time to throw, clean / pressured, s | 2.067 / 2.764 [1.461 / 2.556] | 2.067 / 2.763 [1.461 / 2.556] | 2.142 / 2.772 [1.525 / 2.591] | 2.115 / 2.756 [1.463 / 2.603] | 2.142 / 2.773 [1.525 / 2.592] | 2.153 / 2.784 [1.519 / 2.619] |
| THIRD_11_UP dropbacks / pressured | 3727 / 1320 [2750] | 3726 / 1318 [2749] | 3731 / 1395 [2775] | 3706 / 1360 [2732] | 3731 / 1393 [2775] | 3686 / 1395 [2737] |
| THIRD_11_UP pressured % | 35.42 (0.78) / [73.79] | 35.37 (0.78) / [73.78] | 37.39 (0.79) / [74.38] | 36.70 (0.79) / [73.72] | 37.34 (0.79) / [74.38] | 37.85 (0.80) / [74.25] |
| THIRD_11_UP P2S % | 34.92 (1.31) / [12.00] | 34.83 (1.31) / [11.93] | 34.84 (1.28) / [12.40] | 32.87 (1.27) / [12.15] | 34.75 (1.28) / [12.32] | 32.62 (1.26) / [11.80] |
| THIRD_11_UP pressured throwaways % | 13.33 (0.94) / [3.85] | 13.35 (0.94) / [3.89] | 12.33 (0.88) / [3.93] | 11.32 (0.86) / [3.66] | 12.35 (0.88) / [3.96] | 11.83 (0.86) / [3.54] |
| THIRD_11_UP clean throwaways % | 0.37 (0.12) / [8.09] | 0.42 (0.13) / [8.09] | 0.17 (0.09) / [7.01] | 0.68 (0.17) / [7.19] | 0.21 (0.10) / [7.01] | 0.26 (0.11) / [7.80] |
| THIRD_11_UP sacks per 100 dropbacks | 12.37 (0.54) | 12.32 (0.54) | 13.03 (0.55) | 12.06 (0.53) | 12.97 (0.55) | 12.34 (0.54) |
| THIRD_11_UP time to throw, clean / pressured, s | 2.149 / 2.807 [1.468 / 2.565] | 2.150 / 2.807 [1.468 / 2.565] | 2.205 / 2.832 [1.506 / 2.617] | 2.189 / 2.820 [1.467 / 2.625] | 2.205 / 2.832 [1.506 / 2.617] | 2.221 / 2.865 [1.517 / 2.651] |
| HALF_END_TRAILING dropbacks / pressured | 3141 / 999 [2062] | 3134 / 997 [2057] | 3210 / 1048 [2141] | 3229 / 1036 [2185] | 3212 / 1049 [2144] | 3182 / 1045 [2164] |
| HALF_END_TRAILING pressured % | 31.81 (0.83) / [65.65] | 31.81 (0.83) / [65.63] | 32.65 (0.83) / [66.70] | 32.08 (0.82) / [67.67] | 32.66 (0.83) / [66.75] | 32.84 (0.83) / [68.01] |
| HALF_END_TRAILING P2S % | 39.94 (1.55) / [12.90] | 40.02 (1.55) / [12.93] | 39.60 (1.51) / [12.56] | 39.48 (1.52) / [13.36] | 39.56 (1.51) / [12.55] | 38.95 (1.51) / [12.38] |
| HALF_END_TRAILING pressured throwaways % | 11.21 (1.00) / [4.12] | 11.23 (1.00) / [4.13] | 11.26 (0.98) / [3.97] | 11.10 (0.98) / [4.12] | 11.25 (0.98) / [3.96] | 13.88 (1.07) / [5.18] |
| HALF_END_TRAILING clean throwaways % | 1.03 (0.22) / [4.54] | 1.03 (0.22) / [4.55] | 0.97 (0.21) / [5.05] | 0.91 (0.20) / [4.31] | 0.97 (0.21) / [5.06] | 1.08 (0.22) / [5.50] |
| HALF_END_TRAILING sacks per 100 dropbacks | 12.70 (0.59) | 12.73 (0.60) | 12.93 (0.59) | 12.67 (0.59) | 12.92 (0.59) | 12.79 (0.59) |
| HALF_END_TRAILING time to throw, clean / pressured, s | 1.993 / 2.729 [1.392 / 2.512] | 1.993 / 2.730 [1.393 / 2.512] | 2.024 / 2.693 [1.400 / 2.514] | 2.021 / 2.725 [1.393 / 2.521] | 2.025 / 2.694 [1.400 / 2.514] | 2.030 / 2.671 [1.395 / 2.500] |
| HALF_END_LEVEL_OR_LEADING dropbacks / pressured | 2980 / 949 [2001] | 2984 / 950 [2003] | 2929 / 952 [1964] | 2957 / 951 [2016] | 2927 / 952 [1961] | 2991 / 945 [2029] |
| HALF_END_LEVEL_OR_LEADING pressured % | 31.85 (0.85) / [67.15] | 31.84 (0.85) / [67.12] | 32.50 (0.87) / [67.05] | 32.16 (0.86) / [68.18] | 32.52 (0.87) / [67.00] | 31.59 (0.85) / [67.84] |
| HALF_END_LEVEL_OR_LEADING P2S % | 37.93 (1.58) / [12.69] | 38.00 (1.57) / [12.68] | 38.13 (1.57) / [13.49] | 37.75 (1.57) / [11.95] | 38.13 (1.57) / [13.51] | 38.94 (1.59) / [12.62] |
| HALF_END_LEVEL_OR_LEADING pressured throwaways % | 12.54 (1.08) / [4.40] | 12.53 (1.07) / [4.39] | 11.87 (1.05) / [4.23] | 13.56 (1.11) / [4.76] | 11.87 (1.05) / [4.23] | 11.96 (1.06) / [4.24] |
| HALF_END_LEVEL_OR_LEADING clean throwaways % | 0.84 (0.20) / [4.90] | 0.84 (0.20) / [4.89] | 0.76 (0.20) / [4.66] | 0.85 (0.20) / [5.31] | 0.76 (0.20) / [4.66] | 0.93 (0.21) / [4.78] |
| HALF_END_LEVEL_OR_LEADING sacks per 100 dropbacks | 12.08 (0.60) | 12.10 (0.60) | 12.39 (0.61) | 12.14 (0.60) | 12.40 (0.61) | 12.30 (0.60) |
| HALF_END_LEVEL_OR_LEADING time to throw, clean / pressured, s | 2.028 / 2.724 [1.417 / 2.534] | 2.028 / 2.726 [1.416 / 2.534] | 2.007 / 2.724 [1.398 / 2.533] | 2.013 / 2.732 [1.400 / 2.495] | 2.008 / 2.725 [1.398 / 2.534] | 2.004 / 2.730 [1.381 / 2.502] |
| Q1Q3_END dropbacks / pressured | 2687 / 828 [1784] | 2686 / 828 [1784] | 2673 / 838 [1770] | 2672 / 844 [1765] | 2672 / 838 [1770] | 2709 / 846 [1783] |
| Q1Q3_END pressured % | 30.82 (0.89) / [66.39] | 30.83 (0.89) / [66.42] | 31.35 (0.90) / [66.22] | 31.59 (0.90) / [66.06] | 31.36 (0.90) / [66.24] | 31.23 (0.89) / [65.82] |
| Q1Q3_END P2S % | 39.01 (1.70) / [13.23] | 39.01 (1.70) / [13.23] | 39.02 (1.69) / [13.22] | 36.02 (1.65) / [12.12] | 39.02 (1.69) / [13.22] | 39.01 (1.68) / [13.12] |
| Q1Q3_END pressured throwaways % | 13.04 (1.17) / [4.76] | 13.04 (1.17) / [4.76] | 11.81 (1.11) / [4.41] | 11.37 (1.09) / [4.31] | 11.81 (1.11) / [4.41] | 12.41 (1.13) / [4.71] |
| Q1Q3_END clean throwaways % | 0.97 (0.23) / [4.54] | 0.97 (0.23) / [4.55] | 0.98 (0.23) / [4.32] | 0.98 (0.23) / [4.19] | 0.98 (0.23) / [4.32] | 1.02 (0.23) / [4.32] |
| Q1Q3_END sacks per 100 dropbacks | 12.02 (0.63) | 12.03 (0.63) | 12.23 (0.63) | 11.38 (0.61) | 12.24 (0.63) | 12.18 (0.63) |
| Q1Q3_END time to throw, clean / pressured, s | 2.016 / 2.726 [1.417 / 2.522] | 2.017 / 2.726 [1.418 / 2.522] | 2.029 / 2.746 [1.445 / 2.533] | 2.028 / 2.766 [1.409 / 2.566] | 2.029 / 2.745 [1.446 / 2.532] | 2.028 / 2.752 [1.444 / 2.539] |
| REST dropbacks / pressured | 35032 / 10992 [23165] | 35033 / 10989 [23167] | 35191 / 11184 [23350] | 35153 / 11503 [23268] | 35200 / 11184 [23356] | 35142 / 11201 [23296] |
| REST pressured % | 31.38 (0.25) / [66.13] | 31.37 (0.25) / [66.13] | 31.78 (0.25) / [66.35] | 32.72 (0.25) / [66.19] | 31.77 (0.25) / [66.35] | 31.87 (0.25) / [66.29] |
| REST P2S % | 39.67 (0.47) / [13.26] | 39.66 (0.47) / [13.25] | 39.37 (0.46) / [13.27] | 37.50 (0.45) / [13.07] | 39.35 (0.46) / [13.26] | 38.84 (0.46) / [13.24] |
| REST pressured throwaways % | 11.83 (0.31) / [4.11] | 11.84 (0.31) / [4.11] | 11.84 (0.31) / [4.12] | 11.68 (0.30) / [4.29] | 11.84 (0.31) / [4.13] | 11.78 (0.30) / [4.07] |
| REST clean throwaways % | 0.82 (0.06) / [4.59] | 0.82 (0.06) / [4.59] | 0.84 (0.06) / [4.75] | 0.88 (0.06) / [4.67] | 0.84 (0.06) / [4.75] | 0.82 (0.06) / [4.79] |
| REST sacks per 100 dropbacks | 12.45 (0.18) | 12.44 (0.18) | 12.51 (0.18) | 12.27 (0.18) | 12.50 (0.18) | 12.38 (0.18) |
| REST time to throw, clean / pressured, s | 2.014 / 2.738 [1.407 / 2.529] | 2.014 / 2.738 [1.407 / 2.529] | 2.030 / 2.745 [1.418 / 2.544] | 2.047 / 2.770 [1.407 / 2.596] | 2.030 / 2.745 [1.418 / 2.544] | 2.029 / 2.750 [1.417 / 2.550] |
| OVERTIME dropbacks / pressured | 53 / 18 [37] | 58 / 19 [40] | 35 / 13 [25] | 17 / 3 [11] | 35 / 13 [25] | 40 / 12 [26] |
| OVERTIME pressured % | 33.96 (6.51) / [69.81] | 32.76 (6.16) / [68.97] | 37.14 (8.17) / [71.43] | 17.65 (9.25) / [64.71] | 37.14 (8.17) / [71.43] | 30.00 (7.25) / [65.00] |
| OVERTIME P2S % | 33.33 (11.11) / [8.11] | 31.58 (10.66) / [7.50] | 61.54 (13.49) / [20.00] | 66.67 (27.22) / [18.18] | 61.54 (13.49) / [20.00] | 50.00 (14.43) / [15.38] |
| OVERTIME pressured throwaways % | 27.78 (10.56) / [13.51] | 26.32 (10.10) / [12.50] | 7.69 (7.39) / [4.00] | 0.00 (0.00) / [0.00] | 7.69 (7.39) / [4.00] | 8.33 (7.98) / [3.85] |
| OVERTIME clean throwaways % | 5.71 (3.92) / [12.50] | 5.13 (3.53) / [11.11] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] |
| OVERTIME sacks per 100 dropbacks | 11.32 (4.35) | 10.34 (4.00) | 22.86 (7.10) | 11.76 (7.81) | 22.86 (7.10) | 15.00 (5.65) |
| OVERTIME time to throw, clean / pressured, s | 2.178 / 3.375 [1.584 / 2.681] | 2.206 / 3.375 [1.604 / 2.679] | 2.087 / 3.162 [1.160 / 2.534] | 1.968 / n/a [1.325 / 2.450] | 2.087 / 3.162 [1.160 / 2.534] | 2.158 / 3.108 [1.409 / 2.560] |

### gen, seed set 1

| measure | V0 | V1 | V2 | V3 | V4 | V5 |
|---|---:|---:|---:|---:|---:|---:|
| term s: average over dropbacks, s | 0.0000 | -0.0002 | -0.0007 | 0.0002 | -0.0004 | -0.0004 |
| term s: spread (SD), s | 0.2510 | 0.2241 | 0.2234 | 0.1066 | 0.2238 | 0.2509 |
| throwaways: mustAct | 167 | 166 | 166 | 160 | 165 | 160 |
| throwaways: contact | 95 | 98 | 100 | 94 | 101 | 96 |
| throwaways: deadline | 432 | 504 | 418 | 438 | 475 | 473 |
| throwaways: alarm | 5 | 7 | 5 | 4 | 5 | 7 |
| throwaways: hemmed | 0 | 0 | 0 | 0 | 0 | 0 |
| throwaways: clock | 0 | 0 | 0 | 0 | 0 | 0 |
| throwaways: other | 0 | 0 | 0 | 0 | 0 | 0 |
| league P2S % (real 22.02, never graded) | 30.54 (0.56) | 30.02 (0.56) | 30.72 (0.56) | 30.57 (0.56) | 30.46 (0.56) | 30.64 (0.56) |
| ALL dropbacks / pressured | 24865 / 6722 [16367] | 24930 / 6748 [16371] | 24894 / 6780 [16438] | 24904 / 6673 [16437] | 24886 / 6760 [16391] | 24971 / 6723 [16487] |
| ALL pressured % | 27.03 (0.28) / [65.82] | 27.07 (0.28) / [65.67] | 27.24 (0.28) / [66.03] | 26.79 (0.28) / [66.00] | 27.16 (0.28) / [65.86] | 26.92 (0.28) / [66.02] |
| ALL P2S % | 30.54 (0.56) / [8.30] | 30.02 (0.56) / [8.29] | 30.72 (0.56) / [8.44] | 30.57 (0.56) / [8.28] | 30.46 (0.56) / [8.28] | 30.64 (0.56) / [8.33] |
| ALL pressured throwaways % | 9.13 (0.35) / [2.66] | 10.20 (0.37) / [2.83] | 8.97 (0.35) / [2.67] | 9.19 (0.35) / [2.60] | 9.73 (0.36) / [2.75] | 9.53 (0.36) / [2.69] |
| ALL clean throwaways % | 0.47 (0.05) / [3.09] | 0.48 (0.05) / [3.65] | 0.45 (0.05) / [2.96] | 0.46 (0.05) / [3.17] | 0.49 (0.05) / [3.47] | 0.52 (0.05) / [3.44] |
| ALL sacks per 100 dropbacks | 8.26 (0.17) | 8.13 (0.17) | 8.37 (0.18) | 8.19 (0.17) | 8.27 (0.17) | 8.25 (0.17) |
| ALL time to throw, clean / pressured, s | 2.041 / 2.625 [1.427 / 2.523] | 2.038 / 2.624 [1.432 / 2.524] | 2.045 / 2.624 [1.421 / 2.527] | 2.043 / 2.623 [1.430 / 2.519] | 2.042 / 2.622 [1.425 / 2.524] | 2.043 / 2.623 [1.426 / 2.522] |
| EARLY dropbacks / pressured | 13196 / 3669 [8973] | 13295 / 3710 [9020] | 13302 / 3699 [9008] | 13264 / 3658 [9040] | 13301 / 3675 [8983] | 13384 / 3677 [9050] |
| EARLY pressured % | 27.80 (0.39) / [68.00] | 27.91 (0.39) / [67.85] | 27.81 (0.39) / [67.72] | 27.58 (0.39) / [68.15] | 27.63 (0.39) / [67.54] | 27.47 (0.39) / [67.62] |
| EARLY P2S % | 29.90 (0.76) / [8.43] | 28.68 (0.74) / [8.13] | 30.33 (0.76) / [8.51] | 29.99 (0.76) / [8.38] | 29.66 (0.75) / [8.15] | 29.53 (0.75) / [8.21] |
| EARLY pressured throwaways % | 8.53 (0.46) / [2.60] | 10.27 (0.50) / [2.97] | 8.62 (0.46) / [2.68] | 8.39 (0.46) / [2.47] | 9.85 (0.49) / [2.84] | 9.49 (0.48) / [2.81] |
| EARLY clean throwaways % | 0.42 (0.07) / [2.84] | 0.46 (0.07) / [3.67] | 0.45 (0.07) / [2.82] | 0.46 (0.07) / [3.03] | 0.50 (0.07) / [3.59] | 0.60 (0.08) / [3.53] |
| EARLY sacks per 100 dropbacks | 8.31 (0.24) | 8.00 (0.24) | 8.43 (0.24) | 8.27 (0.24) | 8.19 (0.24) | 8.11 (0.24) |
| EARLY time to throw, clean / pressured, s | 2.061 / 2.654 [1.374 / 2.553] | 2.058 / 2.655 [1.385 / 2.554] | 2.058 / 2.644 [1.373 / 2.550] | 2.065 / 2.646 [1.379 / 2.549] | 2.057 / 2.638 [1.380 / 2.547] | 2.054 / 2.642 [1.381 / 2.544] |
| THIRD dropbacks / pressured | 2600 / 772 [1756] | 2611 / 789 [1782] | 2608 / 810 [1804] | 2613 / 779 [1797] | 2602 / 818 [1808] | 2632 / 803 [1815] |
| THIRD pressured % | 29.69 (0.90) / [67.54] | 30.22 (0.90) / [68.25] | 31.06 (0.91) / [69.17] | 29.81 (0.89) / [68.77] | 31.44 (0.91) / [69.49] | 30.51 (0.90) / [68.96] |
| THIRD P2S % | 30.57 (1.66) / [8.88] | 32.95 (1.67) / [9.99] | 30.74 (1.62) / [9.42] | 30.81 (1.65) / [9.13] | 31.54 (1.62) / [9.85] | 31.76 (1.64) / [9.81] |
| THIRD pressured throwaways % | 9.59 (1.06) / [2.90] | 8.11 (0.97) / [2.30] | 8.52 (0.98) / [2.94] | 9.37 (1.04) / [2.84] | 7.33 (0.91) / [2.27] | 7.72 (0.94) / [2.26] |
| THIRD clean throwaways % | 0.44 (0.15) / [3.67] | 0.27 (0.12) / [3.38] | 0.22 (0.11) / [2.49] | 0.33 (0.13) / [3.43] | 0.06 (0.06) / [2.52] | 0.11 (0.08) / [2.82] |
| THIRD sacks per 100 dropbacks | 9.08 (0.56) | 9.96 (0.59) | 9.55 (0.58) | 9.18 (0.56) | 9.92 (0.59) | 9.69 (0.58) |
| THIRD time to throw, clean / pressured, s | 2.109 / 2.670 [1.483 / 2.571] | 2.108 / 2.685 [1.487 / 2.563] | 2.140 / 2.689 [1.466 / 2.600] | 2.120 / 2.677 [1.481 / 2.565] | 2.129 / 2.702 [1.474 / 2.585] | 2.129 / 2.688 [1.484 / 2.583] |
| FOURTH dropbacks / pressured | 123 / 38 [89] | 118 / 32 [85] | 92 / 32 [67] | 113 / 35 [85] | 101 / 34 [76] | 99 / 29 [75] |
| FOURTH pressured % | 30.89 (4.17) / [72.36] | 27.12 (4.09) / [72.03] | 34.78 (4.97) / [72.83] | 30.97 (4.35) / [75.22] | 33.66 (4.70) / [75.25] | 29.29 (4.57) / [75.76] |
| FOURTH P2S % | 28.95 (7.36) / [10.11] | 31.25 (8.19) / [9.41] | 37.50 (8.56) / [13.43] | 22.86 (7.10) / [8.24] | 32.35 (8.02) / [11.84] | 27.59 (8.30) / [9.33] |
| FOURTH pressured throwaways % | 5.26 (3.62) / [0.00] | 3.13 (3.08) / [0.00] | 6.25 (4.28) / [1.49] | 11.43 (5.38) / [2.35] | 8.82 (4.86) / [3.95] | 6.90 (4.71) / [2.67] |
| FOURTH clean throwaways % | 1.18 (1.17) / [8.82] | 1.16 (1.16) / [6.06] | 1.67 (1.65) / [8.00] | 0.00 (0.00) / [7.14] | 2.99 (2.08) / [8.00] | 2.86 (1.99) / [8.33] |
| FOURTH sacks per 100 dropbacks | 8.94 (2.57) | 8.47 (2.56) | 13.04 (3.51) | 7.08 (2.41) | 10.89 (3.10) | 8.08 (2.74) |
| FOURTH time to throw, clean / pressured, s | 2.159 / 2.818 [1.632 / 2.571] | 2.195 / 2.818 [1.671 / 2.559] | 2.378 / 3.039 [1.682 / 2.815] | 2.143 / 3.041 [1.625 / 2.622] | 2.342 / 3.021 [1.686 / 2.752] | 2.261 / 2.947 [1.579 / 2.679] |
| THIRD_1_2 dropbacks / pressured | 234 / 50 [104] | 222 / 45 [99] | 213 / 48 [103] | 232 / 47 [107] | 209 / 48 [103] | 198 / 47 [98] |
| THIRD_1_2 pressured % | 21.37 (2.68) / [44.44] | 20.27 (2.70) / [44.59] | 22.54 (2.86) / [48.36] | 20.26 (2.64) / [46.12] | 22.97 (2.91) / [49.28] | 23.74 (3.02) / [49.49] |
| THIRD_1_2 P2S % | 54.00 (7.05) / [14.42] | 55.56 (7.41) / [15.15] | 52.08 (7.21) / [13.59] | 57.45 (7.21) / [15.89] | 54.17 (7.19) / [14.56] | 57.45 (7.21) / [16.33] |
| THIRD_1_2 pressured throwaways % | 8.00 (3.84) / [3.85] | 11.11 (4.68) / [4.04] | 6.25 (3.49) / [1.94] | 8.51 (4.07) / [3.74] | 10.42 (4.41) / [2.91] | 12.77 (4.87) / [4.08] |
| THIRD_1_2 clean throwaways % | 2.17 (1.08) / [3.08] | 1.69 (0.97) / [3.25] | 1.21 (0.85) / [2.73] | 1.08 (0.76) / [1.60] | 1.24 (0.87) / [3.77] | 1.32 (0.93) / [4.00] |
| THIRD_1_2 sacks per 100 dropbacks | 11.54 (2.09) | 11.26 (2.12) | 11.74 (2.21) | 11.64 (2.11) | 12.44 (2.28) | 13.64 (2.44) |
| THIRD_1_2 time to throw, clean / pressured, s | 1.746 / 2.312 [1.563 / 2.105] | 1.736 / 2.367 [1.543 / 2.111] | 1.754 / 2.205 [1.561 / 2.060] | 1.711 / 2.297 [1.514 / 2.074] | 1.762 / 2.222 [1.553 / 2.076] | 1.757 / 2.149 [1.542 / 2.071] |
| THIRD_3_4 dropbacks / pressured | 512 / 93 [224] | 509 / 93 [225] | 519 / 102 [224] | 512 / 92 [219] | 518 / 91 [224] | 527 / 100 [238] |
| THIRD_3_4 pressured % | 18.16 (1.70) / [43.75] | 18.27 (1.71) / [44.20] | 19.65 (1.74) / [43.16] | 17.97 (1.70) / [42.77] | 17.57 (1.67) / [43.24] | 18.98 (1.71) / [45.16] |
| THIRD_3_4 P2S % | 36.56 (4.99) / [8.48] | 40.86 (5.10) / [8.89] | 41.18 (4.87) / [10.27] | 33.70 (4.93) / [7.76] | 41.76 (5.17) / [9.82] | 38.00 (4.85) / [8.40] |
| THIRD_3_4 pressured throwaways % | 9.68 (3.07) / [2.23] | 10.75 (3.21) / [2.67] | 8.82 (2.81) / [2.23] | 13.04 (3.51) / [3.20] | 10.99 (3.28) / [2.68] | 11.00 (3.13) / [2.52] |
| THIRD_3_4 clean throwaways % | 0.24 (0.24) / [1.74] | 0.24 (0.24) / [1.76] | 0.24 (0.24) / [1.69] | 0.48 (0.34) / [2.39] | 0.47 (0.33) / [2.04] | 0.23 (0.23) / [2.08] |
| THIRD_3_4 sacks per 100 dropbacks | 6.64 (1.10) | 7.47 (1.16) | 8.09 (1.20) | 6.05 (1.05) | 7.34 (1.15) | 7.21 (1.13) |
| THIRD_3_4 time to throw, clean / pressured, s | 1.777 / 2.254 [1.527 / 2.232] | 1.798 / 2.258 [1.524 / 2.259] | 1.789 / 2.239 [1.532 / 2.248] | 1.788 / 2.224 [1.546 / 2.234] | 1.785 / 2.171 [1.525 / 2.215] | 1.810 / 2.293 [1.530 / 2.259] |
| THIRD_5_6 dropbacks / pressured | 1406 / 339 [792] | 1401 / 327 [783] | 1403 / 331 [815] | 1386 / 303 [791] | 1408 / 333 [807] | 1402 / 326 [803] |
| THIRD_5_6 pressured % | 24.11 (1.14) / [56.33] | 23.34 (1.13) / [55.89] | 23.59 (1.13) / [58.09] | 21.86 (1.11) / [57.07] | 23.65 (1.13) / [57.32] | 23.25 (1.13) / [57.28] |
| THIRD_5_6 P2S % | 28.02 (2.44) / [6.06] | 29.05 (2.51) / [6.51] | 27.79 (2.46) / [6.38] | 28.71 (2.60) / [5.69] | 30.33 (2.52) / [7.31] | 30.37 (2.55) / [6.72] |
| THIRD_5_6 pressured throwaways % | 10.03 (1.63) / [3.66] | 10.09 (1.67) / [3.19] | 11.18 (1.73) / [3.80] | 10.56 (1.77) / [3.29] | 9.31 (1.59) / [2.97] | 9.82 (1.65) / [3.11] |
| THIRD_5_6 clean throwaways % | 0.94 (0.29) / [2.44] | 0.74 (0.26) / [2.59] | 0.75 (0.26) / [2.38] | 0.74 (0.26) / [2.35] | 0.74 (0.26) / [2.50] | 0.74 (0.26) / [2.50] |
| THIRD_5_6 sacks per 100 dropbacks | 6.76 (0.67) | 6.78 (0.67) | 6.56 (0.66) | 6.28 (0.65) | 7.17 (0.69) | 7.06 (0.68) |
| THIRD_5_6 time to throw, clean / pressured, s | 1.920 / 2.412 [1.512 / 2.371] | 1.930 / 2.382 [1.514 / 2.378] | 1.944 / 2.464 [1.522 / 2.383] | 1.932 / 2.408 [1.514 / 2.357] | 1.945 / 2.449 [1.525 / 2.389] | 1.945 / 2.376 [1.516 / 2.371] |
| THIRD_7_10 dropbacks / pressured | 2600 / 772 [1756] | 2611 / 789 [1782] | 2608 / 810 [1804] | 2613 / 779 [1797] | 2602 / 818 [1808] | 2632 / 803 [1815] |
| THIRD_7_10 pressured % | 29.69 (0.90) / [67.54] | 30.22 (0.90) / [68.25] | 31.06 (0.91) / [69.17] | 29.81 (0.89) / [68.77] | 31.44 (0.91) / [69.49] | 30.51 (0.90) / [68.96] |
| THIRD_7_10 P2S % | 30.57 (1.66) / [8.88] | 32.95 (1.67) / [9.99] | 30.74 (1.62) / [9.42] | 30.81 (1.65) / [9.13] | 31.54 (1.62) / [9.85] | 31.76 (1.64) / [9.81] |
| THIRD_7_10 pressured throwaways % | 9.59 (1.06) / [2.90] | 8.11 (0.97) / [2.30] | 8.52 (0.98) / [2.94] | 9.37 (1.04) / [2.84] | 7.33 (0.91) / [2.27] | 7.72 (0.94) / [2.26] |
| THIRD_7_10 clean throwaways % | 0.44 (0.15) / [3.67] | 0.27 (0.12) / [3.38] | 0.22 (0.11) / [2.49] | 0.33 (0.13) / [3.43] | 0.06 (0.06) / [2.52] | 0.11 (0.08) / [2.82] |
| THIRD_7_10 sacks per 100 dropbacks | 9.08 (0.56) | 9.96 (0.59) | 9.55 (0.58) | 9.18 (0.56) | 9.92 (0.59) | 9.69 (0.58) |
| THIRD_7_10 time to throw, clean / pressured, s | 2.109 / 2.670 [1.483 / 2.571] | 2.108 / 2.685 [1.487 / 2.563] | 2.140 / 2.689 [1.466 / 2.600] | 2.120 / 2.677 [1.481 / 2.565] | 2.129 / 2.702 [1.474 / 2.585] | 2.129 / 2.688 [1.484 / 2.583] |
| THIRD_11_UP dropbacks / pressured | 1620 / 491 [1201] | 1608 / 477 [1192] | 1596 / 487 [1200] | 1621 / 494 [1201] | 1602 / 489 [1214] | 1603 / 485 [1215] |
| THIRD_11_UP pressured % | 30.31 (1.14) / [74.14] | 29.66 (1.14) / [74.13] | 30.51 (1.15) / [75.19] | 30.48 (1.14) / [74.09] | 30.52 (1.15) / [75.78] | 30.26 (1.15) / [75.80] |
| THIRD_11_UP P2S % | 31.57 (2.10) / [8.66] | 31.87 (2.13) / [8.72] | 30.39 (2.08) / [8.58] | 32.19 (2.10) / [8.83] | 31.29 (2.10) / [8.73] | 32.58 (2.13) / [9.05] |
| THIRD_11_UP pressured throwaways % | 10.39 (1.38) / [2.75] | 10.27 (1.39) / [2.68] | 10.06 (1.36) / [2.67] | 10.53 (1.38) / [2.83] | 9.82 (1.35) / [2.64] | 9.07 (1.30) / [2.47] |
| THIRD_11_UP clean throwaways % | 0.18 (0.13) / [4.77] | 0.35 (0.18) / [5.05] | 0.36 (0.18) / [5.30] | 0.35 (0.18) / [5.24] | 0.45 (0.20) / [5.41] | 0.45 (0.20) / [4.90] |
| THIRD_11_UP sacks per 100 dropbacks | 9.57 (0.73) | 9.45 (0.73) | 9.27 (0.73) | 9.81 (0.74) | 9.55 (0.73) | 9.86 (0.74) |
| THIRD_11_UP time to throw, clean / pressured, s | 2.190 / 2.738 [1.479 / 2.582] | 2.185 / 2.768 [1.472 / 2.585] | 2.223 / 2.779 [1.466 / 2.627] | 2.189 / 2.742 [1.478 / 2.581] | 2.228 / 2.823 [1.468 / 2.627] | 2.237 / 2.774 [1.469 / 2.617] |
| HALF_END_TRAILING dropbacks / pressured | 1840 / 505 [1227] | 1858 / 497 [1227] | 1875 / 535 [1251] | 1838 / 505 [1213] | 1883 / 508 [1246] | 1890 / 520 [1258] |
| HALF_END_TRAILING pressured % | 27.45 (1.04) / [66.68] | 26.75 (1.03) / [66.04] | 28.53 (1.04) / [66.72] | 27.48 (1.04) / [66.00] | 26.98 (1.02) / [66.17] | 27.51 (1.03) / [66.56] |
| HALF_END_TRAILING P2S % | 30.10 (2.04) / [8.88] | 30.78 (2.07) / [8.80] | 31.78 (2.01) / [9.11] | 31.49 (2.07) / [9.15] | 31.69 (2.06) / [8.59] | 32.12 (2.05) / [9.14] |
| HALF_END_TRAILING pressured throwaways % | 8.32 (1.23) / [2.53] | 8.05 (1.22) / [2.44] | 8.04 (1.18) / [2.88] | 9.90 (1.33) / [3.63] | 7.28 (1.15) / [2.41] | 9.04 (1.26) / [2.86] |
| HALF_END_TRAILING clean throwaways % | 0.45 (0.18) / [2.77] | 0.51 (0.19) / [2.69] | 0.60 (0.21) / [2.40] | 0.90 (0.26) / [2.88] | 0.73 (0.23) / [2.67] | 0.66 (0.22) / [3.16] |
| HALF_END_TRAILING sacks per 100 dropbacks | 8.26 (0.64) | 8.23 (0.64) | 9.07 (0.66) | 8.65 (0.66) | 8.55 (0.64) | 8.84 (0.65) |
| HALF_END_TRAILING time to throw, clean / pressured, s | 2.046 / 2.666 [1.417 / 2.540] | 2.045 / 2.666 [1.413 / 2.546] | 2.066 / 2.630 [1.404 / 2.560] | 2.037 / 2.616 [1.420 / 2.522] | 2.058 / 2.560 [1.392 / 2.536] | 2.031 / 2.606 [1.405 / 2.507] |
| HALF_END_LEVEL_OR_LEADING dropbacks / pressured | 1752 / 487 [1188] | 1771 / 488 [1191] | 1732 / 474 [1178] | 1748 / 471 [1157] | 1717 / 467 [1159] | 1713 / 425 [1126] |
| HALF_END_LEVEL_OR_LEADING pressured % | 27.80 (1.07) / [67.81] | 27.56 (1.06) / [67.25] | 27.37 (1.07) / [68.01] | 26.95 (1.06) / [66.19] | 27.20 (1.07) / [67.50] | 24.81 (1.04) / [65.73] |
| HALF_END_LEVEL_OR_LEADING P2S % | 29.36 (2.06) / [7.24] | 27.25 (2.02) / [7.30] | 29.11 (2.09) / [7.39] | 24.84 (1.99) / [6.31] | 28.91 (2.10) / [7.33] | 27.29 (2.16) / [6.48] |
| HALF_END_LEVEL_OR_LEADING pressured throwaways % | 7.60 (1.20) / [1.85] | 10.45 (1.38) / [2.10] | 9.28 (1.33) / [2.21] | 11.25 (1.46) / [2.33] | 10.71 (1.43) / [2.24] | 11.76 (1.56) / [2.84] |
| HALF_END_LEVEL_OR_LEADING clean throwaways % | 0.47 (0.19) / [3.72] | 0.39 (0.17) / [5.34] | 0.40 (0.18) / [4.15] | 0.55 (0.21) / [5.58] | 0.32 (0.16) / [5.02] | 0.78 (0.24) / [4.77] |
| HALF_END_LEVEL_OR_LEADING sacks per 100 dropbacks | 8.16 (0.65) | 7.51 (0.63) | 7.97 (0.65) | 6.69 (0.60) | 7.86 (0.65) | 6.77 (0.61) |
| HALF_END_LEVEL_OR_LEADING time to throw, clean / pressured, s | 2.104 / 2.566 [1.446 / 2.534] | 2.092 / 2.539 [1.476 / 2.517] | 2.090 / 2.571 [1.428 / 2.522] | 2.043 / 2.535 [1.442 / 2.491] | 2.081 / 2.593 [1.447 / 2.518] | 2.026 / 2.563 [1.442 / 2.470] |
| Q1Q3_END dropbacks / pressured | 1510 / 416 [959] | 1496 / 414 [964] | 1479 / 414 [950] | 1530 / 416 [993] | 1506 / 428 [970] | 1532 / 424 [1005] |
| Q1Q3_END pressured % | 27.55 (1.15) / [63.51] | 27.67 (1.16) / [64.44] | 27.99 (1.17) / [64.23] | 27.19 (1.14) / [64.90] | 28.42 (1.16) / [64.41] | 27.68 (1.14) / [65.60] |
| Q1Q3_END P2S % | 32.45 (2.30) / [8.97] | 32.13 (2.29) / [8.61] | 32.37 (2.30) / [9.16] | 31.73 (2.28) / [8.66] | 32.71 (2.27) / [8.87] | 33.96 (2.30) / [9.15] |
| Q1Q3_END pressured throwaways % | 10.58 (1.51) / [3.44] | 11.35 (1.56) / [3.42] | 10.14 (1.48) / [3.16] | 11.30 (1.55) / [3.63] | 10.05 (1.45) / [3.09] | 10.61 (1.50) / [3.08] |
| Q1Q3_END clean throwaways % | 0.73 (0.26) / [3.45] | 0.74 (0.26) / [4.14] | 0.75 (0.26) / [3.78] | 0.72 (0.25) / [3.54] | 0.74 (0.26) / [3.92] | 0.54 (0.22) / [3.80] |
| Q1Q3_END sacks per 100 dropbacks | 8.94 (0.73) | 8.89 (0.74) | 9.06 (0.75) | 8.63 (0.72) | 9.30 (0.75) | 9.40 (0.75) |
| Q1Q3_END time to throw, clean / pressured, s | 2.043 / 2.606 [1.435 / 2.545] | 2.045 / 2.599 [1.441 / 2.532] | 2.032 / 2.642 [1.442 / 2.537] | 2.059 / 2.647 [1.457 / 2.543] | 2.034 / 2.628 [1.453 / 2.529] | 2.043 / 2.629 [1.447 / 2.512] |
| REST dropbacks / pressured | 19761 / 5313 [12992] | 19803 / 5348 [12988] | 19807 / 5357 [13059] | 19786 / 5280 [13073] | 19779 / 5357 [13016] | 19836 / 5354 [13098] |
| REST pressured % | 26.89 (0.32) / [65.75] | 27.01 (0.32) / [65.59] | 27.05 (0.32) / [65.93] | 26.69 (0.31) / [66.07] | 27.08 (0.32) / [65.81] | 26.99 (0.32) / [66.03] |
| REST P2S % | 30.55 (0.63) / [8.29] | 30.05 (0.63) / [8.31] | 30.63 (0.63) / [8.42] | 30.91 (0.64) / [8.35] | 30.30 (0.63) / [8.29] | 30.50 (0.63) / [8.34] |
| REST pressured throwaways % | 9.22 (0.40) / [2.69] | 10.27 (0.42) / [2.88] | 8.94 (0.39) / [2.66] | 8.75 (0.39) / [2.45] | 9.86 (0.41) / [2.80] | 9.32 (0.40) / [2.63] |
| REST clean throwaways % | 0.45 (0.06) / [3.04] | 0.46 (0.06) / [3.55] | 0.42 (0.05) / [2.85] | 0.39 (0.05) / [2.95] | 0.46 (0.06) / [3.39] | 0.48 (0.06) / [3.32] |
| REST sacks per 100 dropbacks | 8.21 (0.20) | 8.11 (0.19) | 8.28 (0.20) | 8.25 (0.20) | 8.21 (0.20) | 8.23 (0.20) |
| REST time to throw, clean / pressured, s | 2.035 / 2.628 [1.426 / 2.519] | 2.033 / 2.630 [1.429 / 2.522] | 2.040 / 2.626 [1.421 / 2.524] | 2.043 / 2.631 [1.428 / 2.520] | 2.038 / 2.629 [1.424 / 2.523] | 2.046 / 2.629 [1.425 / 2.529] |
| OVERTIME dropbacks / pressured | 2 / 1 [1] | 2 / 1 [1] | 1 / 0 [0] | 2 / 1 [1] | 1 / 0 [0] | 0 / 0 [0] |
| OVERTIME pressured % | 50.00 (35.36) / [50.00] | 50.00 (35.36) / [50.00] | 0.00 (0.00) / [0.00] | 50.00 (35.36) / [50.00] | 0.00 (0.00) / [0.00] | n/a (n/a) / [n/a] |
| OVERTIME P2S % | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | n/a (n/a) / [n/a] | 0.00 (0.00) / [0.00] | n/a (n/a) / [n/a] | n/a (n/a) / [n/a] |
| OVERTIME pressured throwaways % | 100.00 (0.00) / [100.00] | 100.00 (0.00) / [100.00] | n/a (n/a) / [n/a] | 100.00 (0.00) / [100.00] | n/a (n/a) / [n/a] | n/a (n/a) / [n/a] |
| OVERTIME clean throwaways % | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | n/a (n/a) / [n/a] |
| OVERTIME sacks per 100 dropbacks | 0.00 (0.00) | 0.00 (0.00) | 0.00 (0.00) | 0.00 (0.00) | 0.00 (0.00) | n/a (n/a) |
| OVERTIME time to throw, clean / pressured, s | 1.768 / 2.000 [1.768 / 2.000] | 1.768 / 2.000 [1.768 / 2.000] | 1.768 / n/a [1.768 / n/a] | 0.765 / 2.000 [0.765 / 2.000] | 1.768 / n/a [1.768 / n/a] | n/a / n/a [n/a / n/a] |

### flat, seed set 2

| measure | V0 | V1 | V2 | V3 | V4 | V5 |
|---|---:|---:|---:|---:|---:|---:|
| term s: average over dropbacks, s | 0.0168 | 0.0152 | 0.0151 | 0.0008 | 0.0151 | 0.0163 |
| term s: spread (SD), s | 0.2588 | 0.2336 | 0.2335 | 0.1057 | 0.2335 | 0.2592 |
| throwaways: mustAct | 364 | 364 | 370 | 366 | 369 | 408 |
| throwaways: contact | 316 | 316 | 316 | 318 | 316 | 308 |
| throwaways: deadline | 1248 | 1248 | 1243 | 1266 | 1244 | 1234 |
| throwaways: alarm | 10 | 10 | 14 | 14 | 14 | 13 |
| throwaways: hemmed | 4 | 4 | 1 | 1 | 1 | 4 |
| throwaways: clock | 0 | 0 | 0 | 0 | 0 | 0 |
| throwaways: other | 0 | 0 | 0 | 0 | 0 | 0 |
| league P2S % (real 22.02, never graded) | 39.34 (0.42) | 39.34 (0.42) | 38.45 (0.41) | 37.73 (0.40) | 38.45 (0.41) | 38.09 (0.41) |
| ALL dropbacks / pressured | 43896 / 13804 [29183] | 43896 / 13804 [29183] | 44029 / 14062 [29436] | 44025 / 14444 [29370] | 44031 / 14063 [29436] | 44099 / 14068 [29512] |
| ALL pressured % | 31.45 (0.22) / [66.48] | 31.45 (0.22) / [66.48] | 31.94 (0.22) / [66.86] | 32.81 (0.22) / [66.71] | 31.94 (0.22) / [66.85] | 31.90 (0.22) / [66.92] |
| ALL P2S % | 39.34 (0.42) / [13.36] | 39.34 (0.42) / [13.36] | 38.45 (0.41) / [13.26] | 37.73 (0.40) / [13.20] | 38.45 (0.41) / [13.26] | 38.09 (0.41) / [13.03] |
| ALL pressured throwaways % | 12.24 (0.28) / [4.11] | 12.24 (0.28) / [4.11] | 12.08 (0.27) / [4.19] | 11.82 (0.27) / [4.19] | 12.09 (0.27) / [4.18] | 12.23 (0.28) / [4.21] |
| ALL clean throwaways % | 0.84 (0.05) / [5.06] | 0.84 (0.05) / [5.06] | 0.82 (0.05) / [4.88] | 0.87 (0.05) / [5.02] | 0.81 (0.05) / [4.89] | 0.82 (0.05) / [4.98] |
| ALL sacks per 100 dropbacks | 12.37 (0.16) | 12.37 (0.16) | 12.28 (0.16) | 12.38 (0.16) | 12.28 (0.16) | 12.15 (0.16) |
| ALL time to throw, clean / pressured, s | 2.019 / 2.735 [1.412 / 2.533] | 2.019 / 2.735 [1.412 / 2.533] | 2.027 / 2.751 [1.415 / 2.546] | 2.041 / 2.763 [1.410 / 2.579] | 2.027 / 2.751 [1.415 / 2.546] | 2.028 / 2.755 [1.415 / 2.546] |
| EARLY dropbacks / pressured | 21810 / 6898 [14801] | 21810 / 6898 [14801] | 21974 / 6980 [14928] | 21950 / 7292 [14947] | 21974 / 6980 [14928] | 22028 / 6985 [15024] |
| EARLY pressured % | 31.63 (0.31) / [67.86] | 31.63 (0.31) / [67.86] | 31.76 (0.31) / [67.93] | 33.22 (0.32) / [68.10] | 31.76 (0.31) / [67.93] | 31.71 (0.31) / [68.20] |
| EARLY P2S % | 38.65 (0.59) / [13.28] | 38.65 (0.59) / [13.28] | 37.78 (0.58) / [13.02] | 36.74 (0.56) / [13.20] | 37.78 (0.58) / [13.02] | 37.91 (0.58) / [12.89] |
| EARLY pressured throwaways % | 11.57 (0.39) / [3.93] | 11.57 (0.39) / [3.93] | 11.79 (0.39) / [4.04] | 11.41 (0.37) / [4.01] | 11.79 (0.39) / [4.04] | 12.00 (0.39) / [4.16] |
| EARLY clean throwaways % | 0.83 (0.07) / [4.87] | 0.83 (0.07) / [4.87] | 0.79 (0.07) / [4.80] | 0.83 (0.08) / [5.07] | 0.79 (0.07) / [4.80] | 0.85 (0.07) / [4.87] |
| EARLY sacks per 100 dropbacks | 12.22 (0.22) | 12.22 (0.22) | 12.00 (0.22) | 12.21 (0.22) | 12.00 (0.22) | 12.02 (0.22) |
| EARLY time to throw, clean / pressured, s | 2.030 / 2.768 [1.354 / 2.568] | 2.030 / 2.768 [1.354 / 2.568] | 2.019 / 2.785 [1.345 / 2.565] | 2.053 / 2.793 [1.355 / 2.614] | 2.019 / 2.785 [1.345 / 2.565] | 2.021 / 2.776 [1.345 / 2.556] |
| THIRD dropbacks / pressured | 4930 / 1591 [3413] | 4930 / 1591 [3413] | 4988 / 1695 [3568] | 4965 / 1654 [3448] | 4988 / 1696 [3568] | 4984 / 1675 [3540] |
| THIRD pressured % | 32.27 (0.67) / [69.23] | 32.27 (0.67) / [69.23] | 33.98 (0.67) / [71.53] | 33.31 (0.67) / [69.45] | 34.00 (0.67) / [71.53] | 33.61 (0.67) / [71.03] |
| THIRD P2S % | 37.96 (1.22) / [12.36] | 37.96 (1.22) / [12.36] | 36.52 (1.17) / [12.61] | 37.18 (1.19) / [12.65] | 36.56 (1.17) / [12.64] | 35.82 (1.17) / [12.40] |
| THIRD pressured throwaways % | 12.07 (0.82) / [3.90] | 12.07 (0.82) / [3.90] | 11.56 (0.78) / [4.01] | 11.97 (0.80) / [3.94] | 11.56 (0.78) / [3.98] | 11.70 (0.79) / [3.81] |
| THIRD clean throwaways % | 0.84 (0.16) / [5.74] | 0.84 (0.16) / [5.74] | 0.58 (0.13) / [5.07] | 0.85 (0.16) / [5.93] | 0.55 (0.13) / [5.07] | 0.48 (0.12) / [5.33] |
| THIRD sacks per 100 dropbacks | 12.25 (0.47) | 12.25 (0.47) | 12.41 (0.47) | 12.39 (0.47) | 12.43 (0.47) | 12.04 (0.46) |
| THIRD time to throw, clean / pressured, s | 2.079 / 2.772 [1.452 / 2.544] | 2.079 / 2.772 [1.452 / 2.544] | 2.144 / 2.818 [1.527 / 2.584] | 2.105 / 2.782 [1.456 / 2.589] | 2.143 / 2.818 [1.527 / 2.584] | 2.153 / 2.827 [1.524 / 2.607] |
| FOURTH dropbacks / pressured | 172 / 45 [117] | 172 / 45 [117] | 200 / 77 [134] | 182 / 53 [124] | 200 / 77 [134] | 187 / 66 [129] |
| FOURTH pressured % | 26.16 (3.35) / [68.02] | 26.16 (3.35) / [68.02] | 38.50 (3.44) / [67.00] | 29.12 (3.37) / [68.13] | 38.50 (3.44) / [67.00] | 35.29 (3.49) / [68.98] |
| FOURTH P2S % | 37.78 (7.23) / [10.26] | 37.78 (7.23) / [10.26] | 36.36 (5.48) / [17.16] | 32.08 (6.41) / [12.10] | 36.36 (5.48) / [17.16] | 27.27 (5.48) / [11.63] |
| FOURTH pressured throwaways % | 4.44 (3.07) / [0.85] | 4.44 (3.07) / [0.85] | 12.99 (3.83) / [2.99] | 13.21 (4.65) / [4.03] | 12.99 (3.83) / [2.99] | 15.15 (4.41) / [4.65] |
| FOURTH clean throwaways % | 0.00 (0.00) / [1.82] | 0.00 (0.00) / [1.82] | 0.00 (0.00) / [9.09] | 0.78 (0.77) / [5.17] | 0.00 (0.00) / [9.09] | 0.00 (0.00) / [6.90] |
| FOURTH sacks per 100 dropbacks | 9.88 (2.28) | 9.88 (2.28) | 14.00 (2.45) | 9.34 (2.16) | 14.00 (2.45) | 9.63 (2.16) |
| FOURTH time to throw, clean / pressured, s | 2.138 / 2.879 [1.458 / 2.577] | 2.138 / 2.879 [1.458 / 2.577] | 2.077 / 2.873 [1.555 / 2.652] | 2.051 / 3.031 [1.456 / 2.596] | 2.077 / 2.873 [1.555 / 2.652] | 2.114 / 3.020 [1.559 / 2.696] |
| THIRD_1_2 dropbacks / pressured | 406 / 122 [201] | 406 / 122 [201] | 416 / 127 [207] | 397 / 115 [196] | 416 / 127 [207] | 402 / 123 [198] |
| THIRD_1_2 pressured % | 30.05 (2.28) / [49.51] | 30.05 (2.28) / [49.51] | 30.53 (2.26) / [49.76] | 28.97 (2.28) / [49.37] | 30.53 (2.26) / [49.76] | 30.60 (2.30) / [49.25] |
| THIRD_1_2 P2S % | 50.00 (4.53) / [20.40] | 50.00 (4.53) / [20.40] | 50.39 (4.44) / [23.19] | 50.43 (4.66) / [20.41] | 50.39 (4.44) / [23.19] | 48.78 (4.51) / [22.22] |
| THIRD_1_2 pressured throwaways % | 14.75 (3.21) / [5.97] | 14.75 (3.21) / [5.97] | 14.96 (3.17) / [7.25] | 13.04 (3.14) / [6.63] | 14.96 (3.17) / [7.25] | 15.45 (3.26) / [7.07] |
| THIRD_1_2 clean throwaways % | 0.70 (0.50) / [3.90] | 0.70 (0.50) / [3.90] | 1.73 (0.77) / [4.31] | 1.06 (0.61) / [2.49] | 1.73 (0.77) / [4.31] | 1.08 (0.62) / [3.92] |
| THIRD_1_2 sacks per 100 dropbacks | 15.02 (1.77) | 15.02 (1.77) | 15.38 (1.77) | 14.61 (1.77) | 15.38 (1.77) | 14.93 (1.78) |
| THIRD_1_2 time to throw, clean / pressured, s | 1.753 / 2.373 [1.509 / 2.233] | 1.753 / 2.373 [1.509 / 2.233] | 1.765 / 2.307 [1.501 / 2.274] | 1.723 / 2.378 [1.495 / 2.198] | 1.765 / 2.307 [1.501 / 2.274] | 1.736 / 2.313 [1.508 / 2.218] |
| THIRD_3_4 dropbacks / pressured | 936 / 236 [444] | 936 / 236 [444] | 931 / 235 [453] | 943 / 228 [455] | 931 / 235 [453] | 937 / 235 [458] |
| THIRD_3_4 pressured % | 25.21 (1.42) / [47.44] | 25.21 (1.42) / [47.44] | 25.24 (1.42) / [48.66] | 24.18 (1.39) / [48.25] | 25.24 (1.42) / [48.66] | 25.08 (1.42) / [48.88] |
| THIRD_3_4 P2S % | 47.03 (3.25) / [15.32] | 47.03 (3.25) / [15.32] | 47.23 (3.26) / [15.23] | 51.32 (3.31) / [15.60] | 47.23 (3.26) / [15.23] | 47.23 (3.26) / [15.07] |
| THIRD_3_4 pressured throwaways % | 16.95 (2.44) / [7.66] | 16.95 (2.44) / [7.66] | 16.17 (2.40) / [7.51] | 13.60 (2.27) / [6.15] | 16.17 (2.40) / [7.51] | 14.89 (2.32) / [6.55] |
| THIRD_3_4 clean throwaways % | 1.43 (0.45) / [3.25] | 1.43 (0.45) / [3.25] | 1.58 (0.47) / [3.14] | 1.82 (0.50) / [3.28] | 1.58 (0.47) / [3.14] | 1.42 (0.45) / [3.13] |
| THIRD_3_4 sacks per 100 dropbacks | 11.86 (1.06) | 11.86 (1.06) | 11.92 (1.06) | 12.41 (1.07) | 11.92 (1.06) | 11.85 (1.06) |
| THIRD_3_4 time to throw, clean / pressured, s | 1.778 / 2.629 [1.525 / 2.310] | 1.778 / 2.629 [1.525 / 2.310] | 1.786 / 2.587 [1.529 / 2.299] | 1.776 / 2.453 [1.531 / 2.214] | 1.786 / 2.587 [1.529 / 2.299] | 1.787 / 2.554 [1.525 / 2.290] |
| THIRD_5_6 dropbacks / pressured | 2564 / 746 [1532] | 2564 / 746 [1532] | 2584 / 767 [1526] | 2584 / 786 [1544] | 2584 / 767 [1525] | 2566 / 758 [1517] |
| THIRD_5_6 pressured % | 29.10 (0.90) / [59.75] | 29.10 (0.90) / [59.75] | 29.68 (0.90) / [59.06] | 30.42 (0.91) / [59.75] | 29.68 (0.90) / [59.02] | 29.54 (0.90) / [59.12] |
| THIRD_5_6 P2S % | 43.30 (1.81) / [14.23] | 43.30 (1.81) / [14.23] | 41.98 (1.78) / [14.42] | 41.86 (1.76) / [14.83] | 41.85 (1.78) / [14.36] | 41.42 (1.79) / [14.63] |
| THIRD_5_6 pressured throwaways % | 14.34 (1.28) / [4.90] | 14.34 (1.28) / [4.90] | 12.91 (1.21) / [4.98] | 11.83 (1.15) / [4.79] | 13.04 (1.22) / [4.98] | 13.19 (1.23) / [4.61] |
| THIRD_5_6 clean throwaways % | 1.05 (0.24) / [4.94] | 1.05 (0.24) / [4.94] | 1.38 (0.27) / [4.54] | 1.11 (0.25) / [3.75] | 1.38 (0.27) / [4.63] | 1.11 (0.25) / [4.77] |
| THIRD_5_6 sacks per 100 dropbacks | 12.60 (0.66) | 12.60 (0.66) | 12.46 (0.65) | 12.73 (0.66) | 12.42 (0.65) | 12.24 (0.65) |
| THIRD_5_6 time to throw, clean / pressured, s | 1.932 / 2.580 [1.507 / 2.413] | 1.932 / 2.580 [1.507 / 2.413] | 1.941 / 2.577 [1.500 / 2.449] | 1.928 / 2.627 [1.490 / 2.453] | 1.941 / 2.576 [1.501 / 2.449] | 1.929 / 2.609 [1.504 / 2.444] |
| THIRD_7_10 dropbacks / pressured | 4930 / 1591 [3413] | 4930 / 1591 [3413] | 4988 / 1695 [3568] | 4965 / 1654 [3448] | 4988 / 1696 [3568] | 4984 / 1675 [3540] |
| THIRD_7_10 pressured % | 32.27 (0.67) / [69.23] | 32.27 (0.67) / [69.23] | 33.98 (0.67) / [71.53] | 33.31 (0.67) / [69.45] | 34.00 (0.67) / [71.53] | 33.61 (0.67) / [71.03] |
| THIRD_7_10 P2S % | 37.96 (1.22) / [12.36] | 37.96 (1.22) / [12.36] | 36.52 (1.17) / [12.61] | 37.18 (1.19) / [12.65] | 36.56 (1.17) / [12.64] | 35.82 (1.17) / [12.40] |
| THIRD_7_10 pressured throwaways % | 12.07 (0.82) / [3.90] | 12.07 (0.82) / [3.90] | 11.56 (0.78) / [4.01] | 11.97 (0.80) / [3.94] | 11.56 (0.78) / [3.98] | 11.70 (0.79) / [3.81] |
| THIRD_7_10 clean throwaways % | 0.84 (0.16) / [5.74] | 0.84 (0.16) / [5.74] | 0.58 (0.13) / [5.07] | 0.85 (0.16) / [5.93] | 0.55 (0.13) / [5.07] | 0.48 (0.12) / [5.33] |
| THIRD_7_10 sacks per 100 dropbacks | 12.25 (0.47) | 12.25 (0.47) | 12.41 (0.47) | 12.39 (0.47) | 12.43 (0.47) | 12.04 (0.46) |
| THIRD_7_10 time to throw, clean / pressured, s | 2.079 / 2.772 [1.452 / 2.544] | 2.079 / 2.772 [1.452 / 2.544] | 2.144 / 2.818 [1.527 / 2.584] | 2.105 / 2.782 [1.456 / 2.589] | 2.143 / 2.818 [1.527 / 2.584] | 2.153 / 2.827 [1.524 / 2.607] |
| THIRD_11_UP dropbacks / pressured | 3707 / 1289 [2726] | 3707 / 1289 [2726] | 3624 / 1322 [2684] | 3712 / 1351 [2758] | 3625 / 1322 [2685] | 3685 / 1370 [2719] |
| THIRD_11_UP pressured % | 34.77 (0.78) / [73.54] | 34.77 (0.78) / [73.54] | 36.48 (0.80) / [74.06] | 36.40 (0.79) / [74.30] | 36.47 (0.80) / [74.07] | 37.18 (0.80) / [73.79] |
| THIRD_11_UP P2S % | 37.86 (1.35) / [13.32] | 37.86 (1.35) / [13.32] | 33.96 (1.30) / [12.48] | 34.64 (1.29) / [12.29] | 33.96 (1.30) / [12.48] | 33.94 (1.28) / [12.84] |
| THIRD_11_UP pressured throwaways % | 11.17 (0.88) / [3.52] | 11.17 (0.88) / [3.52] | 10.74 (0.85) / [3.65] | 10.81 (0.84) / [3.77] | 10.74 (0.85) / [3.65] | 10.00 (0.81) / [3.42] |
| THIRD_11_UP clean throwaways % | 0.41 (0.13) / [5.91] | 0.41 (0.13) / [5.91] | 0.39 (0.13) / [5.64] | 0.55 (0.15) / [5.77] | 0.39 (0.13) / [5.64] | 0.39 (0.13) / [5.49] |
| THIRD_11_UP sacks per 100 dropbacks | 13.16 (0.56) | 13.16 (0.56) | 12.39 (0.55) | 12.61 (0.54) | 12.39 (0.55) | 12.62 (0.55) |
| THIRD_11_UP time to throw, clean / pressured, s | 2.132 / 2.777 [1.447 / 2.551] | 2.132 / 2.777 [1.447 / 2.551] | 2.186 / 2.810 [1.498 / 2.616] | 2.189 / 2.810 [1.449 / 2.626] | 2.187 / 2.810 [1.498 / 2.616] | 2.198 / 2.834 [1.486 / 2.648] |
| HALF_END_TRAILING dropbacks / pressured | 3193 / 985 [2137] | 3193 / 985 [2137] | 3284 / 1038 [2176] | 3279 / 977 [2188] | 3285 / 1037 [2175] | 3340 / 1077 [2268] |
| HALF_END_TRAILING pressured % | 30.85 (0.82) / [66.93] | 30.85 (0.82) / [66.93] | 31.61 (0.81) / [66.26] | 29.80 (0.80) / [66.73] | 31.57 (0.81) / [66.21] | 32.25 (0.81) / [67.90] |
| HALF_END_TRAILING P2S % | 39.19 (1.56) / [13.57] | 39.19 (1.56) / [13.57] | 37.67 (1.50) / [13.14] | 37.87 (1.55) / [12.25] | 37.61 (1.50) / [13.10] | 36.40 (1.47) / [12.35] |
| HALF_END_TRAILING pressured throwaways % | 12.28 (1.05) / [3.37] | 12.28 (1.05) / [3.37] | 12.52 (1.03) / [3.95] | 11.87 (1.03) / [3.11] | 12.54 (1.03) / [3.95] | 14.11 (1.06) / [4.81] |
| HALF_END_TRAILING clean throwaways % | 0.68 (0.17) / [6.06] | 0.68 (0.17) / [6.06] | 0.58 (0.16) / [5.14] | 0.61 (0.16) / [5.68] | 0.58 (0.16) / [5.14] | 0.93 (0.20) / [5.97] |
| HALF_END_TRAILING sacks per 100 dropbacks | 12.09 (0.58) | 12.09 (0.58) | 11.91 (0.57) | 11.28 (0.55) | 11.87 (0.56) | 11.74 (0.56) |
| HALF_END_TRAILING time to throw, clean / pressured, s | 2.012 / 2.656 [1.404 / 2.505] | 2.012 / 2.656 [1.404 / 2.505] | 2.025 / 2.709 [1.402 / 2.549] | 2.025 / 2.706 [1.409 / 2.515] | 2.025 / 2.709 [1.402 / 2.550] | 2.030 / 2.685 [1.409 / 2.516] |
| HALF_END_LEVEL_OR_LEADING dropbacks / pressured | 2921 / 934 [1979] | 2921 / 934 [1979] | 2912 / 965 [1993] | 2984 / 976 [2057] | 2914 / 966 [1994] | 2899 / 945 [2003] |
| HALF_END_LEVEL_OR_LEADING pressured % | 31.98 (0.86) / [67.75] | 31.98 (0.86) / [67.75] | 33.14 (0.87) / [68.44] | 32.71 (0.86) / [68.93] | 33.15 (0.87) / [68.43] | 32.60 (0.87) / [69.09] |
| HALF_END_LEVEL_OR_LEADING P2S % | 38.65 (1.59) / [13.04] | 38.65 (1.59) / [13.04] | 38.86 (1.57) / [14.30] | 36.89 (1.54) / [12.35] | 38.82 (1.57) / [14.29] | 38.31 (1.58) / [13.18] |
| HALF_END_LEVEL_OR_LEADING pressured throwaways % | 11.99 (1.06) / [4.24] | 11.99 (1.06) / [4.24] | 11.09 (1.01) / [3.91] | 12.91 (1.07) / [4.96] | 11.18 (1.01) / [3.91] | 12.91 (1.09) / [4.74] |
| HALF_END_LEVEL_OR_LEADING clean throwaways % | 0.81 (0.20) / [4.67] | 0.81 (0.20) / [4.67] | 0.82 (0.20) / [4.90] | 1.00 (0.22) / [4.75] | 0.82 (0.20) / [5.00] | 0.97 (0.22) / [5.13] |
| HALF_END_LEVEL_OR_LEADING sacks per 100 dropbacks | 12.36 (0.61) | 12.36 (0.61) | 12.88 (0.62) | 12.06 (0.60) | 12.87 (0.62) | 12.49 (0.61) |
| HALF_END_LEVEL_OR_LEADING time to throw, clean / pressured, s | 2.031 / 2.764 [1.409 / 2.537] | 2.031 / 2.764 [1.409 / 2.537] | 2.035 / 2.696 [1.395 / 2.535] | 2.017 / 2.719 [1.394 / 2.502] | 2.034 / 2.695 [1.395 / 2.534] | 2.023 / 2.729 [1.391 / 2.508] |
| Q1Q3_END dropbacks / pressured | 2655 / 830 [1773] | 2655 / 830 [1773] | 2685 / 880 [1785] | 2632 / 875 [1761] | 2685 / 880 [1785] | 2656 / 878 [1780] |
| Q1Q3_END pressured % | 31.26 (0.90) / [66.78] | 31.26 (0.90) / [66.78] | 32.77 (0.91) / [66.48] | 33.24 (0.92) / [66.91] | 32.77 (0.91) / [66.48] | 33.06 (0.91) / [67.02] |
| Q1Q3_END P2S % | 39.64 (1.70) / [13.65] | 39.64 (1.70) / [13.65] | 39.55 (1.65) / [14.34] | 37.26 (1.63) / [13.06] | 39.55 (1.65) / [14.34] | 38.95 (1.65) / [14.38] |
| Q1Q3_END pressured throwaways % | 10.48 (1.06) / [3.67] | 10.48 (1.06) / [3.67] | 9.77 (1.00) / [3.59] | 11.54 (1.08) / [4.26] | 9.77 (1.00) / [3.59] | 9.23 (0.98) / [3.20] |
| Q1Q3_END clean throwaways % | 0.88 (0.22) / [4.31] | 0.88 (0.22) / [4.31] | 0.89 (0.22) / [4.22] | 0.85 (0.22) / [4.71] | 0.89 (0.22) / [4.22] | 0.79 (0.21) / [4.34] |
| Q1Q3_END sacks per 100 dropbacks | 12.39 (0.64) | 12.39 (0.64) | 12.96 (0.65) | 12.39 (0.64) | 12.96 (0.65) | 12.88 (0.65) |
| Q1Q3_END time to throw, clean / pressured, s | 2.033 / 2.773 [1.414 / 2.543] | 2.033 / 2.773 [1.414 / 2.543] | 2.020 / 2.766 [1.410 / 2.548] | 2.049 / 2.832 [1.414 / 2.598] | 2.020 / 2.766 [1.410 / 2.548] | 2.021 / 2.777 [1.422 / 2.547] |
| REST dropbacks / pressured | 35062 / 11039 [23250] | 35062 / 11039 [23250] | 35130 / 11174 [23468] | 35090 / 11601 [23338] | 35129 / 11175 [23468] | 35150 / 11154 [23427] |
| REST pressured % | 31.48 (0.25) / [66.31] | 31.48 (0.25) / [66.31] | 31.81 (0.25) / [66.80] | 33.06 (0.25) / [66.51] | 31.81 (0.25) / [66.81] | 31.73 (0.25) / [66.65] |
| REST P2S % | 39.37 (0.47) / [13.33] | 39.37 (0.47) / [13.33] | 38.40 (0.46) / [13.10] | 37.85 (0.45) / [13.38] | 38.41 (0.46) / [13.11] | 38.17 (0.46) / [12.98] |
| REST pressured throwaways % | 12.39 (0.31) / [4.20] | 12.39 (0.31) / [4.20] | 12.31 (0.31) / [4.28] | 11.75 (0.30) / [4.22] | 12.30 (0.31) / [4.27] | 12.22 (0.31) / [4.18] |
| REST clean throwaways % | 0.85 (0.06) / [5.05] | 0.85 (0.06) / [5.05] | 0.83 (0.06) / [4.90] | 0.89 (0.06) / [4.99] | 0.83 (0.06) / [4.90] | 0.80 (0.06) / [4.92] |
| REST sacks per 100 dropbacks | 12.40 (0.18) | 12.40 (0.18) | 12.21 (0.17) | 12.51 (0.18) | 12.22 (0.17) | 12.11 (0.17) |
| REST time to throw, clean / pressured, s | 2.017 / 2.738 [1.412 / 2.534] | 2.017 / 2.738 [1.412 / 2.534] | 2.026 / 2.759 [1.418 / 2.546] | 2.044 / 2.767 [1.411 / 2.590] | 2.026 / 2.759 [1.418 / 2.546] | 2.028 / 2.763 [1.417 / 2.552] |
| OVERTIME dropbacks / pressured | 65 / 16 [44] | 65 / 16 [44] | 18 / 5 [14] | 40 / 15 [26] | 18 / 5 [14] | 54 / 14 [34] |
| OVERTIME pressured % | 24.62 (5.34) / [67.69] | 24.62 (5.34) / [67.69] | 27.78 (10.56) / [77.78] | 37.50 (7.65) / [65.00] | 27.78 (10.56) / [77.78] | 25.93 (5.96) / [62.96] |
| OVERTIME P2S % | 56.25 (12.40) / [18.18] | 56.25 (12.40) / [18.18] | 40.00 (21.91) / [7.14] | 20.00 (10.33) / [11.54] | 40.00 (21.91) / [7.14] | 42.86 (13.23) / [14.71] |
| OVERTIME pressured throwaways % | 12.50 (8.27) / [2.27] | 12.50 (8.27) / [2.27] | 20.00 (17.89) / [0.00] | 13.33 (8.78) / [3.85] | 20.00 (17.89) / [0.00] | 14.29 (9.35) / [2.94] |
| OVERTIME clean throwaways % | 0.00 (0.00) / [4.76] | 0.00 (0.00) / [4.76] | 0.00 (0.00) / [25.00] | 0.00 (0.00) / [7.14] | 0.00 (0.00) / [25.00] | 0.00 (0.00) / [5.00] |
| OVERTIME sacks per 100 dropbacks | 13.85 (4.28) | 13.85 (4.28) | 11.11 (7.41) | 7.50 (4.16) | 11.11 (7.41) | 11.11 (4.28) |
| OVERTIME time to throw, clean / pressured, s | 2.049 / 2.595 [1.413 / 2.473] | 2.049 / 2.595 [1.413 / 2.473] | 2.287 / 2.442 [1.550 / 2.492] | 1.905 / 2.677 [1.377 / 2.568] | 2.287 / 2.442 [1.550 / 2.492] | 2.025 / 2.829 [1.446 / 2.578] |

### gen, seed set 2

| measure | V0 | V1 | V2 | V3 | V4 | V5 |
|---|---:|---:|---:|---:|---:|---:|
| term s: average over dropbacks, s | 0.0000 | -0.0001 | -0.0010 | 0.0004 | -0.0005 | -0.0008 |
| term s: spread (SD), s | 0.2505 | 0.2244 | 0.2238 | 0.1059 | 0.2243 | 0.2512 |
| throwaways: mustAct | 120 | 129 | 107 | 112 | 122 | 120 |
| throwaways: contact | 97 | 97 | 88 | 97 | 90 | 91 |
| throwaways: deadline | 414 | 488 | 414 | 424 | 478 | 449 |
| throwaways: alarm | 1 | 1 | 1 | 1 | 1 | 2 |
| throwaways: hemmed | 0 | 0 | 0 | 0 | 0 | 0 |
| throwaways: clock | 0 | 0 | 0 | 0 | 0 | 0 |
| throwaways: other | 0 | 0 | 0 | 0 | 0 | 0 |
| league P2S % (real 22.02, never graded) | 29.69 (0.56) | 29.24 (0.56) | 29.60 (0.56) | 29.46 (0.56) | 29.14 (0.56) | 29.67 (0.56) |
| ALL dropbacks / pressured | 24944 / 6673 [16564] | 25013 / 6682 [16560] | 24916 / 6673 [16548] | 24888 / 6671 [16469] | 25034 / 6675 [16573] | 25081 / 6710 [16629] |
| ALL pressured % | 26.75 (0.28) / [66.40] | 26.71 (0.28) / [66.21] | 26.78 (0.28) / [66.42] | 26.80 (0.28) / [66.17] | 26.66 (0.28) / [66.20] | 26.75 (0.28) / [66.30] |
| ALL P2S % | 29.69 (0.56) / [8.01] | 29.24 (0.56) / [7.92] | 29.60 (0.56) / [7.83] | 29.46 (0.56) / [8.02] | 29.14 (0.56) / [7.72] | 29.67 (0.56) / [7.98] |
| ALL pressured throwaways % | 8.44 (0.34) / [2.09] | 9.55 (0.36) / [2.30] | 8.15 (0.33) / [1.95] | 8.53 (0.34) / [2.14] | 9.18 (0.35) / [2.17] | 8.82 (0.35) / [2.12] |
| ALL clean throwaways % | 0.38 (0.05) / [3.40] | 0.42 (0.05) / [3.95] | 0.36 (0.04) / [3.44] | 0.36 (0.04) / [3.35] | 0.42 (0.05) / [3.91] | 0.38 (0.05) / [3.67] |
| ALL sacks per 100 dropbacks | 7.94 (0.17) | 7.81 (0.17) | 7.93 (0.17) | 7.90 (0.17) | 7.77 (0.17) | 7.94 (0.17) |
| ALL time to throw, clean / pressured, s | 2.051 / 2.600 [1.435 / 2.514] | 2.052 / 2.599 [1.438 / 2.519] | 2.054 / 2.599 [1.434 / 2.516] | 2.049 / 2.600 [1.433 / 2.518] | 2.054 / 2.602 [1.436 / 2.521] | 2.053 / 2.606 [1.434 / 2.521] |
| EARLY dropbacks / pressured | 13310 / 3634 [9176] | 13368 / 3666 [9226] | 13244 / 3590 [9105] | 13263 / 3600 [9113] | 13327 / 3613 [9158] | 13356 / 3662 [9180] |
| EARLY pressured % | 27.30 (0.39) / [68.94] | 27.42 (0.39) / [69.02] | 27.11 (0.39) / [68.75] | 27.14 (0.39) / [68.71] | 27.11 (0.39) / [68.72] | 27.42 (0.39) / [68.73] |
| EARLY P2S % | 28.26 (0.75) / [7.76] | 27.36 (0.74) / [7.73] | 28.22 (0.75) / [7.63] | 27.69 (0.75) / [7.58] | 27.15 (0.74) / [7.48] | 27.69 (0.74) / [7.73] |
| EARLY pressured throwaways % | 8.17 (0.45) / [1.98] | 10.07 (0.50) / [2.40] | 7.80 (0.45) / [1.77] | 8.39 (0.46) / [2.05] | 9.74 (0.49) / [2.26] | 8.98 (0.47) / [2.15] |
| EARLY clean throwaways % | 0.29 (0.05) / [3.46] | 0.38 (0.06) / [4.47] | 0.28 (0.05) / [3.53] | 0.30 (0.06) / [3.47] | 0.41 (0.06) / [4.44] | 0.34 (0.06) / [3.95] |
| EARLY sacks per 100 dropbacks | 7.72 (0.23) | 7.50 (0.23) | 7.65 (0.23) | 7.52 (0.23) | 7.36 (0.23) | 7.59 (0.23) |
| EARLY time to throw, clean / pressured, s | 2.079 / 2.625 [1.382 / 2.546] | 2.080 / 2.623 [1.388 / 2.550] | 2.071 / 2.625 [1.380 / 2.538] | 2.079 / 2.626 [1.383 / 2.550] | 2.071 / 2.633 [1.384 / 2.544] | 2.073 / 2.632 [1.384 / 2.548] |
| THIRD dropbacks / pressured | 2648 / 771 [1831] | 2704 / 775 [1857] | 2615 / 733 [1807] | 2638 / 768 [1832] | 2695 / 756 [1859] | 2686 / 749 [1854] |
| THIRD pressured % | 29.12 (0.88) / [69.15] | 28.66 (0.87) / [68.68] | 28.03 (0.88) / [69.10] | 29.11 (0.88) / [69.45] | 28.05 (0.87) / [68.98] | 27.89 (0.87) / [69.02] |
| THIRD P2S % | 29.96 (1.65) / [8.79] | 31.23 (1.66) / [8.89] | 30.01 (1.69) / [7.86] | 29.82 (1.65) / [8.57] | 31.88 (1.69) / [8.28] | 30.97 (1.69) / [8.09] |
| THIRD pressured throwaways % | 7.52 (0.95) / [1.97] | 7.35 (0.94) / [1.99] | 8.32 (1.02) / [2.05] | 7.55 (0.95) / [2.07] | 7.41 (0.95) / [1.94] | 7.21 (0.95) / [1.94] |
| THIRD clean throwaways % | 0.64 (0.18) / [4.16] | 0.52 (0.16) / [3.54] | 0.58 (0.18) / [4.33] | 0.53 (0.17) / [3.72] | 0.46 (0.15) / [3.47] | 0.41 (0.15) / [3.13] |
| THIRD sacks per 100 dropbacks | 8.72 (0.55) | 8.95 (0.55) | 8.41 (0.54) | 8.68 (0.55) | 8.94 (0.55) | 8.64 (0.54) |
| THIRD time to throw, clean / pressured, s | 2.093 / 2.645 [1.479 / 2.524] | 2.096 / 2.646 [1.467 / 2.534] | 2.131 / 2.650 [1.480 / 2.557] | 2.103 / 2.661 [1.472 / 2.535] | 2.133 / 2.640 [1.471 / 2.558] | 2.123 / 2.653 [1.465 / 2.555] |
| FOURTH dropbacks / pressured | 96 / 27 [68] | 105 / 26 [72] | 106 / 24 [75] | 93 / 26 [61] | 123 / 26 [86] | 117 / 24 [83] |
| FOURTH pressured % | 28.13 (4.59) / [70.83] | 24.76 (4.21) / [68.57] | 22.64 (4.06) / [70.75] | 27.96 (4.65) / [65.59] | 21.14 (3.68) / [69.92] | 20.51 (3.73) / [70.94] |
| FOURTH P2S % | 25.93 (8.43) / [8.82] | 38.46 (9.54) / [9.72] | 41.67 (10.06) / [10.67] | 34.62 (9.33) / [11.48] | 50.00 (9.81) / [11.63] | 50.00 (10.21) / [10.84] |
| FOURTH pressured throwaways % | 7.41 (5.04) / [2.94] | 11.54 (6.27) / [4.17] | 12.50 (6.75) / [2.67] | 7.69 (5.23) / [3.28] | 19.23 (7.73) / [4.65] | 4.17 (4.08) / [1.20] |
| FOURTH clean throwaways % | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [3.23] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [2.70] | 0.00 (0.00) / [0.00] |
| FOURTH sacks per 100 dropbacks | 7.29 (2.65) | 9.52 (2.86) | 9.43 (2.84) | 9.68 (3.07) | 10.57 (2.77) | 10.26 (2.80) |
| FOURTH time to throw, clean / pressured, s | 2.077 / 2.523 [1.494 / 2.474] | 2.117 / 2.585 [1.488 / 2.522] | 2.295 / 2.546 [1.568 / 2.663] | 2.049 / 2.616 [1.533 / 2.514] | 2.243 / 2.738 [1.490 / 2.665] | 2.220 / 2.797 [1.515 / 2.609] |
| THIRD_1_2 dropbacks / pressured | 214 / 36 [90] | 213 / 37 [89] | 224 / 41 [103] | 221 / 36 [88] | 222 / 42 [100] | 221 / 43 [102] |
| THIRD_1_2 pressured % | 16.82 (2.56) / [42.06] | 17.37 (2.60) / [41.78] | 18.30 (2.58) / [45.98] | 16.29 (2.48) / [39.82] | 18.92 (2.63) / [45.05] | 19.46 (2.66) / [46.15] |
| THIRD_1_2 P2S % | 30.56 (7.68) / [6.67] | 29.73 (7.51) / [4.49] | 31.71 (7.27) / [5.83] | 30.56 (7.68) / [7.95] | 35.71 (7.39) / [6.00] | 34.88 (7.27) / [9.80] |
| THIRD_1_2 pressured throwaways % | 13.89 (5.76) / [3.33] | 13.51 (5.62) / [3.37] | 12.20 (5.11) / [2.91] | 16.67 (6.21) / [2.27] | 11.90 (5.00) / [3.00] | 18.60 (5.93) / [3.92] |
| THIRD_1_2 clean throwaways % | 0.56 (0.56) / [2.42] | 0.57 (0.57) / [2.42] | 0.55 (0.54) / [2.48] | 0.54 (0.54) / [3.76] | 0.56 (0.55) / [2.46] | 0.56 (0.56) / [4.20] |
| THIRD_1_2 sacks per 100 dropbacks | 5.14 (1.51) | 5.16 (1.52) | 5.80 (1.56) | 4.98 (1.46) | 6.76 (1.68) | 6.79 (1.69) |
| THIRD_1_2 time to throw, clean / pressured, s | 1.748 / 2.183 [1.574 / 2.107] | 1.756 / 2.186 [1.570 / 2.127] | 1.774 / 2.193 [1.547 / 2.146] | 1.732 / 2.036 [1.545 / 2.110] | 1.782 / 2.197 [1.557 / 2.157] | 1.782 / 2.225 [1.576 / 2.155] |
| THIRD_3_4 dropbacks / pressured | 558 / 101 [257] | 556 / 103 [254] | 545 / 104 [260] | 555 / 105 [267] | 549 / 104 [267] | 555 / 105 [270] |
| THIRD_3_4 pressured % | 18.10 (1.63) / [46.06] | 18.53 (1.65) / [45.68] | 19.08 (1.68) / [47.71] | 18.92 (1.66) / [48.11] | 18.94 (1.67) / [48.63] | 18.92 (1.66) / [48.65] |
| THIRD_3_4 P2S % | 36.63 (4.79) / [8.56] | 37.86 (4.78) / [8.66] | 38.46 (4.77) / [8.46] | 37.14 (4.72) / [9.36] | 39.42 (4.79) / [8.99] | 39.05 (4.76) / [9.63] |
| THIRD_3_4 pressured throwaways % | 11.88 (3.22) / [2.33] | 12.62 (3.27) / [2.36] | 8.65 (2.76) / [1.92] | 10.48 (2.99) / [2.25] | 9.62 (2.89) / [1.50] | 9.52 (2.86) / [1.11] |
| THIRD_3_4 clean throwaways % | 0.88 (0.44) / [3.32] | 1.10 (0.49) / [3.97] | 0.91 (0.45) / [2.81] | 0.67 (0.38) / [2.78] | 0.67 (0.39) / [3.19] | 0.67 (0.38) / [3.51] |
| THIRD_3_4 sacks per 100 dropbacks | 6.63 (1.05) | 7.01 (1.08) | 7.34 (1.12) | 7.03 (1.08) | 7.47 (1.12) | 7.39 (1.11) |
| THIRD_3_4 time to throw, clean / pressured, s | 1.808 / 2.132 [1.541 / 2.196] | 1.811 / 2.082 [1.549 / 2.185] | 1.839 / 2.078 [1.544 / 2.215] | 1.833 / 2.085 [1.553 / 2.201] | 1.844 / 2.099 [1.549 / 2.213] | 1.826 / 2.088 [1.531 / 2.206] |
| THIRD_5_6 dropbacks / pressured | 1378 / 335 [790] | 1379 / 330 [787] | 1382 / 341 [789] | 1391 / 329 [796] | 1361 / 331 [767] | 1370 / 330 [780] |
| THIRD_5_6 pressured % | 24.31 (1.16) / [57.33] | 23.93 (1.15) / [57.07] | 24.67 (1.16) / [57.09] | 23.65 (1.14) / [57.23] | 24.32 (1.16) / [56.36] | 24.09 (1.16) / [56.93] |
| THIRD_5_6 P2S % | 34.63 (2.60) / [8.48] | 34.85 (2.62) / [8.77] | 34.31 (2.57) / [8.75] | 34.95 (2.63) / [8.54] | 34.74 (2.62) / [8.60] | 35.15 (2.63) / [8.72] |
| THIRD_5_6 pressured throwaways % | 9.25 (1.58) / [2.41] | 8.48 (1.53) / [2.29] | 8.21 (1.49) / [2.15] | 8.51 (1.54) / [2.51] | 7.85 (1.48) / [2.22] | 8.48 (1.53) / [2.18] |
| THIRD_5_6 clean throwaways % | 0.58 (0.23) / [3.06] | 0.57 (0.23) / [2.70] | 0.38 (0.19) / [2.53] | 0.66 (0.25) / [2.52] | 0.49 (0.22) / [2.36] | 0.58 (0.23) / [2.88] |
| THIRD_5_6 sacks per 100 dropbacks | 8.42 (0.75) | 8.34 (0.74) | 8.47 (0.75) | 8.27 (0.74) | 8.45 (0.75) | 8.47 (0.75) |
| THIRD_5_6 time to throw, clean / pressured, s | 1.933 / 2.446 [1.500 / 2.395] | 1.933 / 2.438 [1.495 / 2.400] | 1.938 / 2.467 [1.499 / 2.412] | 1.925 / 2.424 [1.490 / 2.384] | 1.944 / 2.452 [1.497 / 2.424] | 1.941 / 2.464 [1.505 / 2.413] |
| THIRD_7_10 dropbacks / pressured | 2648 / 771 [1831] | 2704 / 775 [1857] | 2615 / 733 [1807] | 2638 / 768 [1832] | 2695 / 756 [1859] | 2686 / 749 [1854] |
| THIRD_7_10 pressured % | 29.12 (0.88) / [69.15] | 28.66 (0.87) / [68.68] | 28.03 (0.88) / [69.10] | 29.11 (0.88) / [69.45] | 28.05 (0.87) / [68.98] | 27.89 (0.87) / [69.02] |
| THIRD_7_10 P2S % | 29.96 (1.65) / [8.79] | 31.23 (1.66) / [8.89] | 30.01 (1.69) / [7.86] | 29.82 (1.65) / [8.57] | 31.88 (1.69) / [8.28] | 30.97 (1.69) / [8.09] |
| THIRD_7_10 pressured throwaways % | 7.52 (0.95) / [1.97] | 7.35 (0.94) / [1.99] | 8.32 (1.02) / [2.05] | 7.55 (0.95) / [2.07] | 7.41 (0.95) / [1.94] | 7.21 (0.95) / [1.94] |
| THIRD_7_10 clean throwaways % | 0.64 (0.18) / [4.16] | 0.52 (0.16) / [3.54] | 0.58 (0.18) / [4.33] | 0.53 (0.17) / [3.72] | 0.46 (0.15) / [3.47] | 0.41 (0.15) / [3.13] |
| THIRD_7_10 sacks per 100 dropbacks | 8.72 (0.55) | 8.95 (0.55) | 8.41 (0.54) | 8.68 (0.55) | 8.94 (0.55) | 8.64 (0.54) |
| THIRD_7_10 time to throw, clean / pressured, s | 2.093 / 2.645 [1.479 / 2.524] | 2.096 / 2.646 [1.467 / 2.534] | 2.131 / 2.650 [1.480 / 2.557] | 2.103 / 2.661 [1.472 / 2.535] | 2.133 / 2.640 [1.471 / 2.558] | 2.123 / 2.653 [1.465 / 2.555] |
| THIRD_11_UP dropbacks / pressured | 1565 / 478 [1175] | 1546 / 467 [1148] | 1570 / 517 [1194] | 1543 / 479 [1162] | 1548 / 502 [1161] | 1551 / 483 [1163] |
| THIRD_11_UP pressured % | 30.54 (1.16) / [75.08] | 30.21 (1.17) / [74.26] | 32.93 (1.19) / [76.05] | 31.04 (1.18) / [75.31] | 32.43 (1.19) / [75.00] | 31.14 (1.18) / [74.98] |
| THIRD_11_UP P2S % | 30.13 (2.10) / [8.94] | 30.41 (2.13) / [8.97] | 27.85 (1.97) / [8.71] | 29.85 (2.09) / [9.21] | 28.69 (2.02) / [8.96] | 31.06 (2.11) / [9.11] |
| THIRD_11_UP pressured throwaways % | 8.16 (1.25) / [1.96] | 7.92 (1.25) / [1.74] | 7.74 (1.18) / [2.01] | 8.14 (1.25) / [2.07] | 6.57 (1.11) / [1.55] | 6.21 (1.10) / [1.55] |
| THIRD_11_UP clean throwaways % | 0.28 (0.16) / [4.87] | 0.09 (0.09) / [4.52] | 0.19 (0.13) / [4.79] | 0.28 (0.16) / [4.72] | 0.10 (0.10) / [4.13] | 0.09 (0.09) / [3.35] |
| THIRD_11_UP sacks per 100 dropbacks | 9.20 (0.73) | 9.18 (0.73) | 9.17 (0.73) | 9.27 (0.74) | 9.30 (0.74) | 9.67 (0.75) |
| THIRD_11_UP time to throw, clean / pressured, s | 2.203 / 2.666 [1.497 / 2.563] | 2.201 / 2.679 [1.496 / 2.573] | 2.249 / 2.692 [1.511 / 2.611] | 2.201 / 2.700 [1.487 / 2.574] | 2.234 / 2.698 [1.505 / 2.610] | 2.234 / 2.703 [1.492 / 2.600] |
| HALF_END_TRAILING dropbacks / pressured | 1944 / 538 [1358] | 1958 / 533 [1334] | 1922 / 521 [1302] | 1935 / 519 [1312] | 1917 / 519 [1280] | 1926 / 508 [1279] |
| HALF_END_TRAILING pressured % | 27.67 (1.01) / [69.86] | 27.22 (1.01) / [68.13] | 27.11 (1.01) / [67.74] | 26.82 (1.01) / [67.80] | 27.07 (1.01) / [66.77] | 26.38 (1.00) / [66.41] |
| HALF_END_TRAILING P2S % | 29.37 (1.96) / [8.76] | 31.14 (2.01) / [8.85] | 31.29 (2.03) / [8.37] | 30.06 (2.01) / [8.92] | 32.76 (2.06) / [9.06] | 31.10 (2.05) / [8.84] |
| HALF_END_TRAILING pressured throwaways % | 9.11 (1.24) / [2.36] | 10.69 (1.34) / [2.77] | 6.91 (1.11) / [1.69] | 9.06 (1.26) / [2.36] | 8.09 (1.20) / [2.11] | 12.20 (1.45) / [2.74] |
| HALF_END_TRAILING clean throwaways % | 0.07 (0.07) / [3.07] | 0.14 (0.10) / [3.53] | 0.14 (0.10) / [2.58] | 0.21 (0.12) / [3.05] | 0.43 (0.17) / [3.30] | 0.28 (0.14) / [4.79] |
| HALF_END_TRAILING sacks per 100 dropbacks | 8.13 (0.62) | 8.48 (0.63) | 8.48 (0.64) | 8.06 (0.62) | 8.87 (0.65) | 8.20 (0.63) |
| HALF_END_TRAILING time to throw, clean / pressured, s | 2.052 / 2.633 [1.421 / 2.496] | 2.045 / 2.622 [1.407 / 2.509] | 2.053 / 2.649 [1.413 / 2.514] | 2.026 / 2.647 [1.407 / 2.505] | 2.049 / 2.600 [1.408 / 2.512] | 2.026 / 2.635 [1.422 / 2.504] |
| HALF_END_LEVEL_OR_LEADING dropbacks / pressured | 1648 / 382 [1111] | 1644 / 377 [1107] | 1664 / 402 [1138] | 1662 / 384 [1113] | 1681 / 402 [1135] | 1737 / 407 [1168] |
| HALF_END_LEVEL_OR_LEADING pressured % | 23.18 (1.04) / [67.42] | 22.93 (1.04) / [67.34] | 24.16 (1.05) / [68.39] | 23.10 (1.03) / [66.97] | 23.91 (1.04) / [67.52] | 23.43 (1.02) / [67.24] |
| HALF_END_LEVEL_OR_LEADING P2S % | 29.84 (2.34) / [6.48] | 29.18 (2.34) / [6.32] | 30.10 (2.29) / [6.59] | 29.69 (2.33) / [6.56] | 28.36 (2.25) / [6.52] | 29.24 (2.25) / [6.93] |
| HALF_END_LEVEL_OR_LEADING pressured throwaways % | 7.59 (1.36) / [1.35] | 9.02 (1.48) / [1.63] | 6.47 (1.23) / [1.05] | 9.11 (1.47) / [2.07] | 7.46 (1.31) / [1.32] | 10.07 (1.49) / [1.63] |
| HALF_END_LEVEL_OR_LEADING clean throwaways % | 0.32 (0.16) / [3.35] | 0.32 (0.16) / [3.72] | 0.24 (0.14) / [3.23] | 0.47 (0.19) / [3.28] | 0.16 (0.11) / [3.11] | 0.30 (0.15) / [4.57] |
| HALF_END_LEVEL_OR_LEADING sacks per 100 dropbacks | 6.92 (0.63) | 6.69 (0.62) | 7.27 (0.64) | 6.86 (0.62) | 6.78 (0.61) | 6.85 (0.61) |
| HALF_END_LEVEL_OR_LEADING time to throw, clean / pressured, s | 2.082 / 2.588 [1.417 / 2.520] | 2.083 / 2.579 [1.420 / 2.519] | 2.090 / 2.598 [1.422 / 2.516] | 2.053 / 2.579 [1.415 / 2.492] | 2.079 / 2.635 [1.422 / 2.534] | 2.044 / 2.519 [1.412 / 2.476] |
| Q1Q3_END dropbacks / pressured | 1528 / 424 [1032] | 1514 / 418 [1012] | 1567 / 431 [1077] | 1540 / 434 [1036] | 1587 / 426 [1074] | 1555 / 429 [1048] |
| Q1Q3_END pressured % | 27.75 (1.15) / [67.54] | 27.61 (1.15) / [66.84] | 27.50 (1.13) / [68.73] | 28.18 (1.15) / [67.27] | 26.84 (1.11) / [67.67] | 27.59 (1.13) / [67.40] |
| Q1Q3_END P2S % | 30.90 (2.24) / [8.82] | 30.86 (2.26) / [8.70] | 29.93 (2.21) / [8.54] | 30.65 (2.21) / [9.27] | 29.11 (2.20) / [8.01] | 29.84 (2.21) / [8.40] |
| Q1Q3_END pressured throwaways % | 8.96 (1.39) / [2.42] | 10.53 (1.50) / [2.67] | 9.28 (1.40) / [2.41] | 9.45 (1.40) / [2.51] | 10.80 (1.50) / [2.89] | 9.79 (1.43) / [2.48] |
| Q1Q3_END clean throwaways % | 0.54 (0.22) / [3.83] | 0.55 (0.22) / [4.58] | 0.35 (0.18) / [3.67] | 0.63 (0.24) / [4.37] | 0.60 (0.23) / [4.29] | 0.44 (0.20) / [4.14] |
| Q1Q3_END sacks per 100 dropbacks | 8.57 (0.72) | 8.52 (0.72) | 8.23 (0.69) | 8.64 (0.72) | 7.81 (0.67) | 8.23 (0.70) |
| Q1Q3_END time to throw, clean / pressured, s | 2.054 / 2.624 [1.448 / 2.507] | 2.048 / 2.626 [1.448 / 2.510] | 2.064 / 2.623 [1.433 / 2.508] | 2.051 / 2.643 [1.455 / 2.519] | 2.052 / 2.637 [1.424 / 2.514] | 2.053 / 2.661 [1.433 / 2.525] |
| REST dropbacks / pressured | 19814 / 5324 [13056] | 19887 / 5349 [13100] | 19759 / 5318 [13028] | 19744 / 5330 [13003] | 19845 / 5327 [13081] | 19845 / 5359 [13125] |
| REST pressured % | 26.87 (0.31) / [65.89] | 26.90 (0.31) / [65.87] | 26.91 (0.32) / [65.93] | 27.00 (0.32) / [65.86] | 26.84 (0.31) / [65.92] | 27.00 (0.32) / [66.14] |
| REST P2S % | 29.62 (0.63) / [7.99] | 28.94 (0.62) / [7.89] | 29.37 (0.62) / [7.83] | 29.29 (0.62) / [7.94] | 28.85 (0.62) / [7.67] | 29.56 (0.62) / [7.95] |
| REST pressured throwaways % | 8.38 (0.38) / [2.10] | 9.38 (0.40) / [2.27] | 8.31 (0.38) / [2.01] | 8.35 (0.38) / [2.08] | 9.29 (0.40) / [2.19] | 8.32 (0.38) / [2.06] |
| REST clean throwaways % | 0.40 (0.05) / [3.40] | 0.45 (0.06) / [3.96] | 0.39 (0.05) / [3.52] | 0.34 (0.05) / [3.31] | 0.43 (0.05) / [4.01] | 0.39 (0.05) / [3.45] |
| REST sacks per 100 dropbacks | 7.96 (0.19) | 7.78 (0.19) | 7.91 (0.19) | 7.91 (0.19) | 7.75 (0.19) | 7.98 (0.19) |
| REST time to throw, clean / pressured, s | 2.048 / 2.595 [1.436 / 2.516] | 2.050 / 2.596 [1.442 / 2.521] | 2.050 / 2.592 [1.437 / 2.517] | 2.051 / 2.593 [1.436 / 2.521] | 2.052 / 2.596 [1.441 / 2.521] | 2.056 / 2.606 [1.438 / 2.526] |
| OVERTIME dropbacks / pressured | 10 / 5 [7] | 10 / 5 [7] | 4 / 1 [3] | 7 / 4 [5] | 4 / 1 [3] | 18 / 7 [9] |
| OVERTIME pressured % | 50.00 (15.81) / [70.00] | 50.00 (15.81) / [70.00] | 25.00 (21.65) / [75.00] | 57.14 (18.70) / [71.43] | 25.00 (21.65) / [75.00] | 38.89 (11.49) / [50.00] |
| OVERTIME P2S % | 20.00 (17.89) / [14.29] | 20.00 (17.89) / [14.29] | 0.00 (0.00) / [0.00] | 25.00 (21.65) / [20.00] | 0.00 (0.00) / [0.00] | 28.57 (17.07) / [22.22] |
| OVERTIME pressured throwaways % | 20.00 (17.89) / [14.29] | 20.00 (17.89) / [14.29] | 0.00 (0.00) / [0.00] | 25.00 (21.65) / [20.00] | 0.00 (0.00) / [0.00] | 14.29 (13.23) / [11.11] |
| OVERTIME clean throwaways % | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] | 0.00 (0.00) / [0.00] |
| OVERTIME sacks per 100 dropbacks | 10.00 (9.49) | 10.00 (9.49) | 0.00 (0.00) | 14.29 (13.23) | 0.00 (0.00) | 11.11 (7.41) |
| OVERTIME time to throw, clean / pressured, s | 1.674 / 2.707 [1.441 / 2.480] | 1.674 / 2.707 [1.441 / 2.480] | 2.280 / 3.290 [1.280 / 2.950] | 1.611 / 2.853 [1.277 / 2.709] | 2.280 / 3.290 [1.280 / 2.950] | 1.681 / 2.709 [1.337 / 2.663] |

## The judgment's pocket rows, V5 against V0 (difference, SE)

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 11.98 against 11.93: 0.05 (0.39) | 12.23 against 12.24: -0.02 (0.39) | 9.53 against 9.13: 0.40 (0.50) | 8.82 against 8.44: 0.39 (0.49) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 38.88 against 39.53: -0.65 (0.59) | 38.09 against 39.34: -1.25 (0.58) | 30.64 against 30.54: 0.10 (0.79) | 29.67 against 29.69: -0.01 (0.79) |
| sacks of sacks plus throwaways, pressured % (real 71) | 76.45 against 76.82: -0.38 (0.71) | 75.70 against 76.27: -0.56 (0.72) | 76.27 against 76.98: -0.71 (1.16) | 77.08 against 77.87: -0.79 (1.17) |
| pressured % of dropbacks (real about 31) | 31.88 against 31.41: 0.47 (0.31) | 31.90 against 31.45: 0.45 (0.31) | 26.92 against 27.03: -0.11 (0.40) | 26.75 against 26.75: 0.00 (0.40) |
| scrambled when pressured % (real 7.89) | 8.71 against 8.71: 0.00 (0.34) | 8.27 against 8.33: -0.06 (0.33) | 5.19 against 5.24: -0.05 (0.38) | 4.65 against 5.07: -0.42 (0.37) |
| sacks per 100 dropbacks | 12.40 against 12.41: -0.02 (0.22) | 12.15 against 12.37: -0.22 (0.22) | 8.25 against 8.26: -0.01 (0.25) | 7.94 against 7.94: -0.00 (0.24) |
| horizon sacks per 100 | 1.02 against 1.08: -0.06 (0.07) | 1.02 against 1.02: -0.00 (0.07) | 0.57 against 0.50: 0.07 (0.07) | 0.54 against 0.55: -0.01 (0.07) |
| throwaways per 100 | 4.40 against 4.33: 0.08 (0.14) | 4.46 against 4.42: 0.04 (0.14) | 2.95 against 2.81: 0.14 (0.15) | 2.64 against 2.53: 0.11 (0.14) |
| throwaways per 100 clean | 0.86 against 0.85: 0.01 (0.07) | 0.82 against 0.84: -0.01 (0.07) | 0.52 against 0.47: 0.05 (0.07) | 0.38 against 0.38: 0.00 (0.06) |
| completions % of attempts | 31.37 against 31.72: -0.35 (0.34) | 31.38 against 31.75: -0.37 (0.34) | 33.07 against 33.25: -0.19 (0.44) | 33.61 against 33.77: -0.15 (0.44) |
| interceptions % of attempts | 2.65 against 2.68: -0.03 (0.12) | 2.57 against 2.57: -0.00 (0.12) | 7.05 against 7.07: -0.02 (0.24) | 7.36 against 7.19: 0.17 (0.24) |
| QB spread, sacked (points) | 0.00 against 0.00: 0.00 | 0.29 against 0.45: -0.16 | 9.91 against 9.15: 0.76 | 8.40 against 8.66: -0.26 |
| QB spread, thrown away (points) | 0.61 against 0.68: -0.07 | 0.00 against 0.00: 0.00 | 3.67 against 3.33: 0.34 | 3.18 against 2.78: 0.40 |

Each of V1 to V5 against V0 on every league and seed set is in the measures file (`differences`).
