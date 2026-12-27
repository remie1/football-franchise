# ADR-089 the passer's timing step

Amendments fnv1a:b3e49079 (AM-32); source fingerprint 2ddeda583d2123bd; commit 59800c25555841afe32ba2667262fa51468e7d43. Arms X0 (pocket-1.s9w), X1 (part 1), X2 (part 2), X3 (both, graded). Route times (the fit's play 2): QUICK 1.534, SHORT 1.694, INTERMEDIATE 2.317, DEEP 2.73 s. Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **s9t.under2** (graded). Filed: the share of attempts released under 2.0 s, 18 to 34. A miss outside 18 to 34% (step 10's acc.under2, real 26.1%). **FAIL**
  - flat set 1: X3: 33.25 (SE 0.26)
  - flat set 1: X0: 39.72 (SE 0.25)
  - gen set 1: X3: 34.49 (SE 0.35)
  - gen set 1: X0: 39.28 (SE 0.35)
  - flat set 2: X3: 33.32 (SE 0.23)
  - flat set 2: X0: 40.39 (SE 0.25)
  - gen set 2: X3: 34.75 (SE 0.33)
  - gen set 2: X0: 39.06 (SE 0.32)
  - X3 less X0, seed set 1: flat -6.47, gen -4.79
- **s9t.over35** (graded). Filed: the share of attempts released at 3.5 s or later, 10 to 22. A miss outside 10 to 22% (step 10's acc.over35, real 16.1%). **FAIL**
  - flat set 1: X3: 5.97 (SE 0.12)
  - flat set 1: X0: 3.65 (SE 0.09)
  - gen set 1: X3: 5.17 (SE 0.15)
  - gen set 1: X0: 4.15 (SE 0.15)
  - flat set 2: X3: 5.92 (SE 0.12)
  - flat set 2: X0: 3.51 (SE 0.08)
  - gen set 2: X3: 5.22 (SE 0.15)
  - gen set 2: X0: 4.55 (SE 0.15)
  - X3 less X0, seed set 1: flat 2.32, gen 1.02
- **s9t.firstRead** (graded). Filed: the first-read time to throw at each air-yard bin, the largest distance from real (s), at most 0.15. A miss at any of the bins 0-5, 5-10, 10-15, 15-20 and 20 or more more than 0.15 s from R97's real time. **FAIL**
  - flat set 1: X3: 0.200 (SE 0.007); 0-5 2.014 (real 2.055), 5-10 1.990 (real 2.057), 10-15 2.395 (real 2.479), 15-20 2.532 (real 2.732), 20+ 2.893 (real 2.877)
  - flat set 1: X0: 0.427 (SE 0.008); 0-5 1.628 (real 2.055), 5-10 1.793 (real 2.057), 10-15 2.423 (real 2.479), 15-20 2.423 (real 2.732), 20+ 2.769 (real 2.877)
  - gen set 1: X3: 0.234 (SE 0.011); 0-5 1.988 (real 2.055), 5-10 1.967 (real 2.057), 10-15 2.386 (real 2.479), 15-20 2.498 (real 2.732), 20+ 2.903 (real 2.877)
  - gen set 1: X0: 0.441 (SE 0.011); 0-5 1.614 (real 2.055), 5-10 1.767 (real 2.057), 10-15 2.425 (real 2.479), 15-20 2.456 (real 2.732), 20+ 2.795 (real 2.877)
  - flat set 2: X3: 0.211 (SE 0.007); 0-5 2.013 (real 2.055), 5-10 1.997 (real 2.057), 10-15 2.396 (real 2.479), 15-20 2.521 (real 2.732), 20+ 2.920 (real 2.877)
  - flat set 2: X0: 0.436 (SE 0.009); 0-5 1.619 (real 2.055), 5-10 1.777 (real 2.057), 10-15 2.429 (real 2.479), 15-20 2.422 (real 2.732), 20+ 2.770 (real 2.877)
  - gen set 2: X3: 0.221 (SE 0.011); 0-5 1.975 (real 2.055), 5-10 1.963 (real 2.057), 10-15 2.367 (real 2.479), 15-20 2.511 (real 2.732), 20+ 2.884 (real 2.877)
  - gen set 2: X0: 0.415 (SE 0.011); 0-5 1.640 (real 2.055), 5-10 1.780 (real 2.057), 10-15 2.424 (real 2.479), 15-20 2.507 (real 2.732), 20+ 2.817 (real 2.877)
  - X3 less X0, seed set 1: flat 0.386 / 0.198 / -0.028 / 0.109 / 0.124, gen 0.375 / 0.200 / -0.039 / 0.042 / 0.108
- **s9t.noBlitzPressure** (graded). Filed: pressured per 100 dropbacks without a blitzer, 23 to 30. A miss outside 23 to 30 (real 26.7). **FAIL**
  - flat set 1: X3: 45.44 (SE 0.27)
  - flat set 1: X0: 19.76 (SE 0.21)
  - gen set 1: X3: 44.00 (SE 0.37)
  - gen set 1: X0: 19.48 (SE 0.32)
  - flat set 2: X3: 45.40 (SE 0.27)
  - flat set 2: X0: 20.05 (SE 0.22)
  - gen set 2: X3: 44.07 (SE 0.37)
  - gen set 2: X0: 19.17 (SE 0.31)
  - X3 less X0, seed set 1: flat 25.68, gen 24.52
- **s9.blitz.pressure** (graded). Filed: pressure with at least one blitzer minus without, on X3, 8 to 16. A miss outside 8 to 16 points (step 9's, read again; real +12.4). **PASS**
  - flat set 1: X3: 13.80 (SE 0.53)
  - flat set 1: X0: 21.07 (SE 0.48)
  - gen set 1: X3: 14.77 (SE 0.77)
  - gen set 1: X0: 21.08 (SE 0.64)
  - flat set 2: X3: 13.81 (SE 0.55)
  - flat set 2: X0: 20.38 (SE 0.53)
  - gen set 2: X3: 14.53 (SE 0.70)
  - gen set 2: X0: 21.40 (SE 0.63)
  - X3 less X0, seed set 1: flat -7.27, gen -6.31
- **s9.blitz.p2s** (graded). Filed: P2S with at least one blitzer minus without, on X3, -3 to 3. A miss outside -3 to +3 points (step 9's, read again). **FAIL**
  - flat set 1: X3: 10.59 (SE 0.65)
  - flat set 1: X0: -5.57 (SE 0.84)
  - gen set 1: X3: 12.05 (SE 0.90)
  - gen set 1: X0: -2.47 (SE 1.20)
  - flat set 2: X3: 9.63 (SE 0.61)
  - flat set 2: X0: -5.36 (SE 0.88)
  - gen set 2: X3: 10.09 (SE 0.88)
  - gen set 2: X0: -4.25 (SE 1.22)
  - X3 less X0, seed set 1: flat 16.16, gen 14.52
- **s9t.hitOrSack** (graded). Filed: hits on throws and sacks over the pressured, without a blitzer, 40 to 58. A miss outside 40 to 58% (real 49.0%). **FAIL**
  - flat set 1: X3: 31.91 (SE 0.42)
  - flat set 1: X0: 69.20 (SE 0.54)
  - gen set 1: X3: 32.68 (SE 0.54)
  - gen set 1: X0: 72.30 (SE 0.82)
  - flat set 2: X3: 32.60 (SE 0.40)
  - flat set 2: X0: 70.03 (SE 0.55)
  - gen set 2: X3: 32.49 (SE 0.57)
  - gen set 2: X0: 74.09 (SE 0.73)
  - X3 less X0, seed set 1: flat -37.29, gen -39.62
- **s9t.noBlitzSacks** (graded). Filed: sacks per 100 dropbacks without a blitzer, 5 to 7.5. A miss outside 5.0 to 7.5 (real 6.0). **FAIL**
  - flat set 1: X3: 8.82 (SE 0.16)
  - flat set 1: X0: 6.95 (SE 0.14)
  - gen set 1: X3: 8.44 (SE 0.22)
  - gen set 1: X0: 6.65 (SE 0.20)
  - flat set 2: X3: 9.04 (SE 0.17)
  - flat set 2: X0: 7.10 (SE 0.15)
  - gen set 2: X3: 8.45 (SE 0.22)
  - gen set 2: X0: 6.69 (SE 0.20)
  - X3 less X0, seed set 1: flat 1.87, gen 1.79

## Graded misses (to the owner by name)

- s9t.under2: gen set 1 34.49 against the share of attempts released under 2.0 s, 18 to 34
- s9t.over35: gen set 1 5.17 against the share of attempts released at 3.5 s or later, 10 to 22
- s9t.firstRead: gen set 1 0.234 against the first-read time to throw at each air-yard bin, the largest distance from real (s), at most 0.15
- s9t.noBlitzPressure: gen set 1 44.00 against pressured per 100 dropbacks without a blitzer, 23 to 30
- s9.blitz.p2s: gen set 1 12.05 against P2S with at least one blitzer minus without, on X3, -3 to 3
- s9t.hitOrSack: gen set 1 32.68 against hits on throws and sacks over the pressured, without a blitzer, 40 to 58
- s9t.noBlitzSacks: gen set 1 8.44 against sacks per 100 dropbacks without a blitzer, 5 to 7.5

## Shown (never graded)

Pressure is the new count. The real figures (R97, R103) are beside their rows; P2S is beside the real 22.02, never graded as a level (R49). The starters' spreads are the standard deviation across each team's passer with the most dropbacks, each throw against its air-yard bin's mean, sampling noise taken out by moments.

### flat, seed set 1

| measure | X0 | X1 | X2 | X3 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.173 | 2.478 | 2.056 | 2.298 |
| released under 2.0 s, % | 39.72 | 28.90 | 45.01 | 33.25 |
| released at 3.5 s or later, % | 3.65 | 7.10 | 3.25 | 5.97 |
| first read 0-5, s (real 2.055) | 1.628 | 2.124 | 1.545 | 2.014 |
| second read 0-5, s (real 2.721) | 2.106 | 2.975 | 1.997 | 2.846 |
| read gap 0-5, s (real 0.666) | 0.478 | 0.852 | 0.452 | 0.832 |
| first read 5-10, s (real 2.057) | 1.793 | 2.141 | 1.694 | 1.990 |
| second read 5-10, s (real 2.747) | 2.016 | 3.029 | 1.851 | 2.714 |
| read gap 5-10, s (real 0.690) | 0.223 | 0.888 | 0.157 | 0.723 |
| first read 10-15, s (real 2.479) | 2.423 | 2.559 | 2.342 | 2.395 |
| second read 10-15, s (real 3.072) | 2.570 | 3.158 | 2.383 | 2.924 |
| read gap 10-15, s (real 0.593) | 0.148 | 0.599 | 0.041 | 0.529 |
| first read 15-20, s (real 2.732) | 2.423 | 2.646 | 2.355 | 2.532 |
| second read 15-20, s (real 3.265) | 2.707 | 3.318 | 2.506 | 3.107 |
| read gap 15-20, s (real 0.533) | 0.284 | 0.672 | 0.150 | 0.574 |
| first read 20+, s (real 2.877) | 2.769 | 2.989 | 2.594 | 2.893 |
| second read 20+, s (real 3.268) | 3.340 | 3.713 | 3.062 | 3.414 |
| read gap 20+, s (real 0.391) | 0.571 | 0.724 | 0.468 | 0.521 |
| checkdowns per 100 aimed (real 15.3) | 13.65 | 21.36 | 20.82 | 33.83 |
| checkdown time, s (real 2.86) | 2.164 | 2.515 | 2.082 | 2.243 |
| blocked man in his lap, frames | 1829 | 1962 | 846 | 1085 |
| lap: ball out, % (real 45) | 15.80 | 17.28 | 31.80 | 35.02 |
| lap, of the rest: stay, % (real 42) | 71.43 | 66.97 | 69.67 | 67.23 |
| lap, of the rest: step up, % (real 29) | 5.71 | 4.81 | 17.16 | 17.87 |
| lap, of the rest: give ground, % (real 22) | 20.00 | 25.02 | 5.20 | 6.24 |
| lap, of the rest: slide, % (real 7) | 2.86 | 3.20 | 7.97 | 8.65 |
| sacks per 100 with a blitzer (real 8.3) | 12.09 | 16.61 | 11.70 | 17.77 |
| completions per 100 aimed, pressured (real 54.7) | 18.70 | 19.03 | 18.40 | 21.39 |
| completions per 100 aimed, clean (real 71.1) | 33.09 | 33.96 | 37.01 | 40.00 |
| interceptions per 100 aimed, pressured (real 3.56) | 4.95 | 4.23 | 5.61 | 4.71 |
| interceptions per 100 aimed, clean (real 2.01) | 3.17 | 2.18 | 2.51 | 1.51 |
| P2S % (real 22.02, never graded) | 32.82 | 36.41 | 24.97 | 22.76 |
| points a game | 107.02 | 100.22 | 105.93 | 100.34 |
| plays a game | 153.33 | 148.03 | 152.28 | 147.49 |
| pressured % | 25.29 | 31.56 | 30.26 | 49.05 |
| sacks per 100 dropbacks | 8.30 | 11.49 | 7.56 | 11.16 |
| hits per 100 dropbacks | 11.40 | 15.33 | 8.38 | 11.74 |
| throwaways per 100 dropbacks | 2.90 | 4.01 | 4.27 | 5.88 |

### gen, seed set 1

| measure | X0 | X1 | X2 | X3 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.198 | 2.487 | 2.042 | 2.272 |
| released under 2.0 s, % | 39.28 | 28.78 | 44.62 | 34.49 |
| released at 3.5 s or later, % | 4.15 | 9.05 | 2.62 | 5.17 |
| first read 0-5, s (real 2.055) | 1.614 | 2.069 | 1.545 | 1.988 |
| second read 0-5, s (real 2.721) | 2.092 | 2.856 | 1.953 | 2.723 |
| read gap 0-5, s (real 0.666) | 0.478 | 0.787 | 0.408 | 0.735 |
| first read 5-10, s (real 2.057) | 1.767 | 2.106 | 1.661 | 1.967 |
| second read 5-10, s (real 2.747) | 2.040 | 2.847 | 1.869 | 2.588 |
| read gap 5-10, s (real 0.690) | 0.273 | 0.741 | 0.208 | 0.621 |
| first read 10-15, s (real 2.479) | 2.425 | 2.550 | 2.321 | 2.386 |
| second read 10-15, s (real 3.072) | 2.490 | 3.061 | 2.332 | 2.903 |
| read gap 10-15, s (real 0.593) | 0.065 | 0.510 | 0.011 | 0.517 |
| first read 15-20, s (real 2.732) | 2.456 | 2.654 | 2.345 | 2.498 |
| second read 15-20, s (real 3.265) | 2.656 | 3.191 | 2.415 | 3.042 |
| read gap 15-20, s (real 0.533) | 0.200 | 0.537 | 0.070 | 0.543 |
| first read 20+, s (real 2.877) | 2.795 | 3.013 | 2.553 | 2.903 |
| second read 20+, s (real 3.268) | 3.322 | 3.707 | 3.118 | 3.555 |
| read gap 20+, s (real 0.391) | 0.527 | 0.694 | 0.566 | 0.652 |
| checkdowns per 100 aimed (real 15.3) | 10.84 | 17.82 | 20.73 | 32.91 |
| checkdown time, s (real 2.86) | 2.353 | 2.537 | 2.133 | 2.231 |
| blocked man in his lap, frames | 1103 | 1224 | 937 | 1192 |
| lap: ball out, % (real 45) | 19.40 | 22.30 | 31.70 | 31.04 |
| lap, of the rest: stay, % (real 42) | 80.99 | 79.92 | 82.97 | 80.17 |
| lap, of the rest: step up, % (real 29) | 4.61 | 2.31 | 5.63 | 8.52 |
| lap, of the rest: give ground, % (real 22) | 10.12 | 13.88 | 5.78 | 3.41 |
| lap, of the rest: slide, % (real 7) | 4.27 | 3.89 | 5.63 | 7.91 |
| sacks per 100 with a blitzer (real 8.3) | 12.85 | 16.76 | 12.52 | 18.36 |
| completions per 100 aimed, pressured (real 54.7) | 23.09 | 21.56 | 22.85 | 25.68 |
| completions per 100 aimed, clean (real 71.1) | 36.72 | 37.04 | 39.86 | 42.28 |
| interceptions per 100 aimed, pressured (real 3.56) | 7.82 | 7.58 | 10.37 | 9.04 |
| interceptions per 100 aimed, clean (real 2.01) | 6.82 | 5.51 | 5.61 | 3.82 |
| P2S % (real 22.02, never graded) | 33.08 | 35.94 | 25.19 | 23.07 |
| points a game | 135.63 | 128.72 | 133.43 | 125.15 |
| plays a game | 154.18 | 150.27 | 154.45 | 149.52 |
| pressured % | 25.12 | 30.79 | 29.83 | 47.88 |
| sacks per 100 dropbacks | 8.31 | 11.07 | 7.51 | 11.05 |
| hits per 100 dropbacks | 13.10 | 16.52 | 9.80 | 13.40 |
| throwaways per 100 dropbacks | 2.96 | 3.99 | 4.62 | 6.22 |
| starters | 32 | 32 | 32 | 32 |
| first-read time spread among starters, s (real 0.09) | 0.031 | 0.034 | 0.027 | 0.039 |
| read gap spread among starters, s (real 0.1) | 0.013 | 0.069 | 0.032 | 0.085 |

### flat, seed set 2

| measure | X0 | X1 | X2 | X3 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.159 | 2.479 | 2.060 | 2.293 |
| released under 2.0 s, % | 40.39 | 28.79 | 44.79 | 33.32 |
| released at 3.5 s or later, % | 3.51 | 7.33 | 3.19 | 5.92 |
| first read 0-5, s (real 2.055) | 1.619 | 2.118 | 1.557 | 2.013 |
| second read 0-5, s (real 2.721) | 2.083 | 2.934 | 1.991 | 2.859 |
| read gap 0-5, s (real 0.666) | 0.464 | 0.816 | 0.434 | 0.846 |
| first read 5-10, s (real 2.057) | 1.777 | 2.142 | 1.692 | 1.997 |
| second read 5-10, s (real 2.747) | 2.037 | 3.034 | 1.854 | 2.707 |
| read gap 5-10, s (real 0.690) | 0.260 | 0.892 | 0.162 | 0.710 |
| first read 10-15, s (real 2.479) | 2.429 | 2.561 | 2.345 | 2.396 |
| second read 10-15, s (real 3.072) | 2.566 | 3.185 | 2.413 | 2.912 |
| read gap 10-15, s (real 0.593) | 0.137 | 0.623 | 0.069 | 0.516 |
| first read 15-20, s (real 2.732) | 2.422 | 2.654 | 2.363 | 2.521 |
| second read 15-20, s (real 3.265) | 2.673 | 3.330 | 2.525 | 3.120 |
| read gap 15-20, s (real 0.533) | 0.252 | 0.676 | 0.162 | 0.598 |
| first read 20+, s (real 2.877) | 2.770 | 3.013 | 2.600 | 2.920 |
| second read 20+, s (real 3.268) | 3.324 | 3.727 | 3.009 | 3.348 |
| read gap 20+, s (real 0.391) | 0.554 | 0.714 | 0.409 | 0.427 |
| checkdowns per 100 aimed (real 15.3) | 13.40 | 21.48 | 20.59 | 34.07 |
| checkdown time, s (real 2.86) | 2.160 | 2.507 | 2.076 | 2.237 |
| blocked man in his lap, frames | 1791 | 1983 | 798 | 932 |
| lap: ball out, % (real 45) | 16.02 | 18.31 | 34.21 | 35.52 |
| lap, of the rest: stay, % (real 42) | 71.28 | 65.49 | 66.48 | 65.89 |
| lap, of the rest: step up, % (real 29) | 5.92 | 5.56 | 18.86 | 18.97 |
| lap, of the rest: give ground, % (real 22) | 19.41 | 26.17 | 6.67 | 8.49 |
| lap, of the rest: slide, % (real 7) | 3.39 | 2.78 | 8.00 | 6.66 |
| sacks per 100 with a blitzer (real 8.3) | 12.16 | 17.18 | 12.04 | 17.49 |
| completions per 100 aimed, pressured (real 54.7) | 19.58 | 19.34 | 18.46 | 21.70 |
| completions per 100 aimed, clean (real 71.1) | 32.90 | 33.86 | 36.22 | 40.04 |
| interceptions per 100 aimed, pressured (real 3.56) | 4.83 | 3.90 | 6.30 | 4.77 |
| interceptions per 100 aimed, clean (real 2.01) | 3.32 | 2.18 | 2.50 | 1.50 |
| P2S % (real 22.02, never graded) | 33.14 | 36.05 | 25.14 | 23.02 |
| points a game | 105.66 | 100.02 | 104.32 | 98.87 |
| plays a game | 153.02 | 147.77 | 152.90 | 147.16 |
| pressured % | 25.52 | 32.01 | 30.51 | 49.11 |
| sacks per 100 dropbacks | 8.46 | 11.54 | 7.67 | 11.31 |
| hits per 100 dropbacks | 11.67 | 15.54 | 8.76 | 11.96 |
| throwaways per 100 dropbacks | 3.03 | 4.00 | 4.47 | 6.08 |

### gen, seed set 2

| measure | X0 | X1 | X2 | X3 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.207 | 2.498 | 2.042 | 2.273 |
| released under 2.0 s, % | 39.06 | 29.11 | 45.16 | 34.75 |
| released at 3.5 s or later, % | 4.55 | 10.05 | 2.71 | 5.22 |
| first read 0-5, s (real 2.055) | 1.640 | 2.069 | 1.539 | 1.975 |
| second read 0-5, s (real 2.721) | 2.091 | 2.836 | 1.971 | 2.757 |
| read gap 0-5, s (real 0.666) | 0.451 | 0.767 | 0.432 | 0.782 |
| first read 5-10, s (real 2.057) | 1.780 | 2.105 | 1.671 | 1.963 |
| second read 5-10, s (real 2.747) | 2.039 | 2.821 | 1.818 | 2.540 |
| read gap 5-10, s (real 0.690) | 0.259 | 0.716 | 0.148 | 0.577 |
| first read 10-15, s (real 2.479) | 2.424 | 2.551 | 2.311 | 2.367 |
| second read 10-15, s (real 3.072) | 2.490 | 3.065 | 2.326 | 2.886 |
| read gap 10-15, s (real 0.593) | 0.066 | 0.514 | 0.015 | 0.518 |
| first read 15-20, s (real 2.732) | 2.507 | 2.692 | 2.356 | 2.511 |
| second read 15-20, s (real 3.265) | 2.662 | 3.213 | 2.437 | 3.062 |
| read gap 15-20, s (real 0.533) | 0.155 | 0.521 | 0.081 | 0.552 |
| first read 20+, s (real 2.877) | 2.817 | 3.011 | 2.562 | 2.884 |
| second read 20+, s (real 3.268) | 3.317 | 3.801 | 3.144 | 3.568 |
| read gap 20+, s (real 0.391) | 0.500 | 0.790 | 0.582 | 0.684 |
| checkdowns per 100 aimed (real 15.3) | 9.85 | 16.41 | 20.37 | 33.13 |
| checkdown time, s (real 2.86) | 2.415 | 2.587 | 2.141 | 2.227 |
| blocked man in his lap, frames | 1096 | 1224 | 940 | 1262 |
| lap: ball out, % (real 45) | 19.34 | 23.53 | 30.11 | 31.70 |
| lap, of the rest: stay, % (real 42) | 79.52 | 76.39 | 81.89 | 83.64 |
| lap, of the rest: step up, % (real 29) | 4.52 | 1.92 | 7.61 | 7.42 |
| lap, of the rest: give ground, % (real 22) | 12.90 | 18.59 | 4.26 | 3.60 |
| lap, of the rest: slide, % (real 7) | 3.05 | 3.10 | 6.24 | 5.34 |
| sacks per 100 with a blitzer (real 8.3) | 12.44 | 16.77 | 13.10 | 17.15 |
| completions per 100 aimed, pressured (real 54.7) | 23.18 | 22.81 | 23.34 | 26.56 |
| completions per 100 aimed, clean (real 71.1) | 37.35 | 37.15 | 40.95 | 43.36 |
| interceptions per 100 aimed, pressured (real 3.56) | 8.57 | 7.47 | 10.57 | 9.43 |
| interceptions per 100 aimed, clean (real 2.01) | 6.97 | 5.27 | 5.60 | 3.97 |
| P2S % (real 22.02, never graded) | 33.07 | 36.23 | 26.54 | 22.45 |
| points a game | 135.00 | 127.18 | 132.85 | 123.33 |
| plays a game | 153.68 | 149.66 | 152.40 | 148.59 |
| pressured % | 24.83 | 30.39 | 29.63 | 47.93 |
| sacks per 100 dropbacks | 8.21 | 11.01 | 7.86 | 10.76 |
| hits per 100 dropbacks | 13.16 | 16.54 | 10.04 | 13.19 |
| throwaways per 100 dropbacks | 2.59 | 3.66 | 3.95 | 5.96 |
| starters | 32 | 32 | 32 | 32 |
| first-read time spread among starters, s (real 0.09) | 0.021 | 0.040 | 0.024 | 0.031 |
| read gap spread among starters, s (real 0.1) | 0.000 | 0.092 | 0.032 | 0.062 |

Each of X1 to X3 against X0 on every league and seed set is in the measures file (`differences`).
