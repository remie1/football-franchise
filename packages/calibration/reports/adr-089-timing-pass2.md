# ADR-089 the passer's timing step, second pass: the narrowed hurry

Amendments fnv1a:d0024087 (AM-33); source fingerprint 4698fd5b17bcbcef; commit 7073d71623d59a093d25ca258276dfb358687614. Arms X0 (pocket-1.s9w), X1 (part 1), X4 (the narrowed hurry), X5 (part 1 and the narrowed hurry, graded). Route times (the fit's play 2): QUICK 1.534, SHORT 1.694, INTERMEDIATE 2.317, DEEP 2.73 s. Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **s9t.under2** (graded). Filed: the share of attempts released under 2.0 s, 18 to 34. A miss outside 18 to 34% (step 10's acc.under2, real 26.1%). **PASS**
  - flat set 1: X5: 29.26 (SE 0.23)
  - flat set 1: X0: 39.72 (SE 0.25)
  - gen set 1: X5: 29.21 (SE 0.34)
  - gen set 1: X0: 39.28 (SE 0.35)
  - flat set 2: X5: 29.05 (SE 0.26)
  - flat set 2: X0: 40.39 (SE 0.25)
  - gen set 2: X5: 29.48 (SE 0.32)
  - gen set 2: X0: 39.06 (SE 0.32)
  - X5 less X0, seed set 1: flat -10.46, gen -10.07
- **s9t.over35** (graded). Filed: the share of attempts released at 3.5 s or later, 10 to 22. A miss outside 10 to 22% (step 10's acc.over35, real 16.1%). **FAIL**
  - flat set 1: X5: 7.37 (SE 0.13)
  - flat set 1: X0: 3.65 (SE 0.09)
  - gen set 1: X5: 9.48 (SE 0.24)
  - gen set 1: X0: 4.15 (SE 0.15)
  - flat set 2: X5: 7.50 (SE 0.14)
  - flat set 2: X0: 3.51 (SE 0.08)
  - gen set 2: X5: 9.86 (SE 0.23)
  - gen set 2: X0: 4.55 (SE 0.15)
  - X5 less X0, seed set 1: flat 3.73, gen 5.32
- **s9t.firstRead** (graded). Filed: the first-read time to throw at each air-yard bin, the largest distance from real (s), at most 0.15. A miss at any of the bins 0-5, 5-10, 10-15, 15-20 and 20 or more more than 0.15 s from R97's real time. **PASS**
  - flat set 1: X5: 0.123 (SE 0.007); 0-5 2.107 (real 2.055), 5-10 2.128 (real 2.057), 10-15 2.547 (real 2.479), 15-20 2.641 (real 2.732), 20+ 3.000 (real 2.877)
  - flat set 1: X0: 0.427 (SE 0.008); 0-5 1.628 (real 2.055), 5-10 1.793 (real 2.057), 10-15 2.423 (real 2.479), 15-20 2.423 (real 2.732), 20+ 2.769 (real 2.877)
  - gen set 1: X5: 0.135 (SE 0.011); 0-5 2.076 (real 2.055), 5-10 2.094 (real 2.057), 10-15 2.540 (real 2.479), 15-20 2.657 (real 2.732), 20+ 3.012 (real 2.877)
  - gen set 1: X0: 0.441 (SE 0.011); 0-5 1.614 (real 2.055), 5-10 1.767 (real 2.057), 10-15 2.425 (real 2.479), 15-20 2.456 (real 2.732), 20+ 2.795 (real 2.877)
  - flat set 2: X5: 0.136 (SE 0.008); 0-5 2.107 (real 2.055), 5-10 2.130 (real 2.057), 10-15 2.546 (real 2.479), 15-20 2.639 (real 2.732), 20+ 3.013 (real 2.877)
  - flat set 2: X0: 0.436 (SE 0.009); 0-5 1.619 (real 2.055), 5-10 1.777 (real 2.057), 10-15 2.429 (real 2.479), 15-20 2.422 (real 2.732), 20+ 2.770 (real 2.877)
  - gen set 2: X5: 0.141 (SE 0.011); 0-5 2.061 (real 2.055), 5-10 2.091 (real 2.057), 10-15 2.535 (real 2.479), 15-20 2.689 (real 2.732), 20+ 3.018 (real 2.877)
  - gen set 2: X0: 0.415 (SE 0.011); 0-5 1.640 (real 2.055), 5-10 1.780 (real 2.057), 10-15 2.424 (real 2.479), 15-20 2.507 (real 2.732), 20+ 2.817 (real 2.877)
  - X5 less X0, seed set 1: flat 0.479 / 0.336 / 0.124 / 0.218 / 0.231, gen 0.463 / 0.326 / 0.115 / 0.200 / 0.217
- **s9t.noBlitzPressure** (graded). Filed: pressured per 100 dropbacks without a blitzer, 23 to 30. A miss outside 23 to 30 (real 26.7). **PASS (split)**
  - flat set 1: X5: 24.55 (SE 0.23)
  - flat set 1: X0: 19.76 (SE 0.21)
  - gen set 1: X5: 23.47 (SE 0.33)
  - gen set 1: X0: 19.48 (SE 0.32)
  - flat set 2: X5: 24.76 (SE 0.23)
  - flat set 2: X0: 20.05 (SE 0.22)
  - gen set 2: X5: 22.19 (SE 0.34)
  - gen set 2: X0: 19.17 (SE 0.31)
  - X5 less X0, seed set 1: flat 4.79, gen 3.99
- **s9.blitz.pressure** (graded). Filed: pressure with at least one blitzer minus without, on X3, 8 to 16. A miss outside 8 to 16 points (step 9's, read again; real +12.4). **FAIL**
  - flat set 1: X5: 21.72 (SE 0.52)
  - flat set 1: X0: 21.07 (SE 0.48)
  - gen set 1: X5: 22.85 (SE 0.74)
  - gen set 1: X0: 21.08 (SE 0.64)
  - flat set 2: X5: 23.02 (SE 0.53)
  - flat set 2: X0: 20.38 (SE 0.53)
  - gen set 2: X5: 24.23 (SE 0.63)
  - gen set 2: X0: 21.40 (SE 0.63)
  - X5 less X0, seed set 1: flat 0.65, gen 1.76
- **s9.blitz.p2s** (graded). Filed: P2S with at least one blitzer minus without, on X3, -3 to 3. A miss outside -3 to +3 points (step 9's, read again). **PASS (split)**
  - flat set 1: X5: -3.12 (SE 0.89)
  - flat set 1: X0: -5.57 (SE 0.84)
  - gen set 1: X5: -1.90 (SE 1.10)
  - gen set 1: X0: -2.47 (SE 1.20)
  - flat set 2: X5: -3.55 (SE 0.86)
  - flat set 2: X0: -5.36 (SE 0.88)
  - gen set 2: X5: -3.90 (SE 1.18)
  - gen set 2: X0: -4.25 (SE 1.22)
  - X5 less X0, seed set 1: flat 2.45, gen 0.58
- **s9t.hitOrSack** (graded). Filed: hits on throws and sacks over the pressured, without a blitzer, 40 to 58. A miss outside 40 to 58% (real 49.0%). **FAIL**
  - flat set 1: X5: 67.88 (SE 0.51)
  - flat set 1: X0: 69.20 (SE 0.54)
  - gen set 1: X5: 66.61 (SE 0.71)
  - gen set 1: X0: 72.30 (SE 0.82)
  - flat set 2: X5: 67.41 (SE 0.53)
  - flat set 2: X0: 70.03 (SE 0.55)
  - gen set 2: X5: 67.31 (SE 0.79)
  - gen set 2: X0: 74.09 (SE 0.73)
  - X5 less X0, seed set 1: flat -1.33, gen -5.69
- **s9t.noBlitzSacks** (graded). Filed: sacks per 100 dropbacks without a blitzer, 5 to 7.5. A miss outside 5.0 to 7.5 (real 6.0). **FAIL**
  - flat set 1: X5: 9.98 (SE 0.16)
  - flat set 1: X0: 6.95 (SE 0.14)
  - gen set 1: X5: 9.23 (SE 0.22)
  - gen set 1: X0: 6.65 (SE 0.20)
  - flat set 2: X5: 9.88 (SE 0.16)
  - flat set 2: X0: 7.10 (SE 0.15)
  - gen set 2: X5: 9.22 (SE 0.25)
  - gen set 2: X0: 6.69 (SE 0.20)
  - X5 less X0, seed set 1: flat 3.03, gen 2.58

## Graded misses (to the owner by name)

- s9t.over35: gen set 1 9.48 against the share of attempts released at 3.5 s or later, 10 to 22
- s9.blitz.pressure: gen set 1 22.85 against pressure with at least one blitzer minus without, on X3, 8 to 16
- s9t.hitOrSack: gen set 1 66.61 against hits on throws and sacks over the pressured, without a blitzer, 40 to 58
- s9t.noBlitzSacks: gen set 1 9.23 against sacks per 100 dropbacks without a blitzer, 5 to 7.5

Splits:
- s9t.noBlitzPressure: gen set 2 reads the other way (22.19)
- s9.blitz.p2s: gen set 2 reads the other way (-3.90)

## Shown (never graded)

Pressure is the new count. The real figures (R97, R103) are beside their rows; P2S is beside the real 22.02, never graded as a level (R49). The starters' spreads are the standard deviation across each team's passer with the most dropbacks, each throw against its air-yard bin's mean, sampling noise taken out by moments.

### flat, seed set 1

| measure | X0 | X1 | X4 | X5 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.173 | 2.478 | 2.154 | 2.469 |
| released under 2.0 s, % | 39.72 | 28.90 | 40.66 | 29.26 |
| released at 3.5 s or later, % | 3.65 | 7.10 | 3.62 | 7.37 |
| first read 0-5, s (real 2.055) | 1.628 | 2.124 | 1.603 | 2.107 |
| second read 0-5, s (real 2.721) | 2.106 | 2.975 | 2.100 | 2.971 |
| read gap 0-5, s (real 0.666) | 0.478 | 0.852 | 0.498 | 0.864 |
| first read 5-10, s (real 2.057) | 1.793 | 2.141 | 1.774 | 2.128 |
| second read 5-10, s (real 2.747) | 2.016 | 3.029 | 1.990 | 3.035 |
| read gap 5-10, s (real 0.690) | 0.223 | 0.888 | 0.216 | 0.907 |
| first read 10-15, s (real 2.479) | 2.423 | 2.559 | 2.416 | 2.547 |
| second read 10-15, s (real 3.072) | 2.570 | 3.158 | 2.547 | 3.173 |
| read gap 10-15, s (real 0.593) | 0.148 | 0.599 | 0.131 | 0.626 |
| first read 15-20, s (real 2.732) | 2.423 | 2.646 | 2.417 | 2.641 |
| second read 15-20, s (real 3.265) | 2.707 | 3.318 | 2.686 | 3.333 |
| read gap 15-20, s (real 0.533) | 0.284 | 0.672 | 0.269 | 0.692 |
| first read 20+, s (real 2.877) | 2.769 | 2.989 | 2.772 | 3.000 |
| second read 20+, s (real 3.268) | 3.340 | 3.713 | 3.375 | 3.670 |
| read gap 20+, s (real 0.391) | 0.571 | 0.724 | 0.603 | 0.670 |
| checkdowns per 100 aimed (real 15.3) | 13.65 | 21.36 | 14.36 | 22.80 |
| checkdown time, s (real 2.86) | 2.164 | 2.515 | 2.146 | 2.468 |
| blocked man in his lap, frames | 1829 | 1962 | 1663 | 1927 |
| lap: ball out, % (real 45) | 15.80 | 17.28 | 15.69 | 18.11 |
| lap, of the rest: stay, % (real 42) | 71.43 | 66.97 | 70.83 | 67.43 |
| lap, of the rest: step up, % (real 29) | 5.71 | 4.81 | 6.63 | 4.37 |
| lap, of the rest: give ground, % (real 22) | 20.00 | 25.02 | 19.69 | 25.29 |
| lap, of the rest: slide, % (real 7) | 2.86 | 3.20 | 2.85 | 2.92 |
| sacks per 100 with a blitzer (real 8.3) | 12.09 | 16.61 | 12.38 | 17.36 |
| completions per 100 aimed, pressured (real 54.7) | 18.70 | 19.03 | 20.16 | 19.18 |
| completions per 100 aimed, clean (real 71.1) | 33.09 | 33.96 | 33.37 | 33.87 |
| interceptions per 100 aimed, pressured (real 3.56) | 4.95 | 4.23 | 5.43 | 4.83 |
| interceptions per 100 aimed, clean (real 2.01) | 3.17 | 2.18 | 3.23 | 2.08 |
| P2S % (real 22.02, never graded) | 32.82 | 36.41 | 35.07 | 39.40 |
| hurried throws per 100 dropbacks without a blitzer (real about 13.6) | 0.00 | 0.00 | 1.22 | 2.18 |
| hurried picks that throw it away, per 100 dropbacks without a blitzer | 0.00 | 0.00 | 0.03 | 0.03 |
| points a game | 107.02 | 100.22 | 107.12 | 100.50 |
| plays a game | 153.33 | 148.03 | 152.71 | 147.28 |
| pressured % | 25.29 | 31.56 | 24.03 | 30.23 |
| sacks per 100 dropbacks | 8.30 | 11.49 | 8.43 | 11.91 |
| hits per 100 dropbacks | 11.40 | 15.33 | 9.55 | 12.85 |
| throwaways per 100 dropbacks | 2.90 | 4.01 | 2.95 | 4.05 |

### gen, seed set 1

| measure | X0 | X1 | X4 | X5 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.198 | 2.487 | 2.177 | 2.474 |
| released under 2.0 s, % | 39.28 | 28.78 | 40.37 | 29.21 |
| released at 3.5 s or later, % | 4.15 | 9.05 | 4.05 | 9.48 |
| first read 0-5, s (real 2.055) | 1.614 | 2.069 | 1.589 | 2.076 |
| second read 0-5, s (real 2.721) | 2.092 | 2.856 | 2.068 | 2.865 |
| read gap 0-5, s (real 0.666) | 0.478 | 0.787 | 0.478 | 0.789 |
| first read 5-10, s (real 2.057) | 1.767 | 2.106 | 1.740 | 2.094 |
| second read 5-10, s (real 2.747) | 2.040 | 2.847 | 2.037 | 2.850 |
| read gap 5-10, s (real 0.690) | 0.273 | 0.741 | 0.297 | 0.756 |
| first read 10-15, s (real 2.479) | 2.425 | 2.550 | 2.411 | 2.540 |
| second read 10-15, s (real 3.072) | 2.490 | 3.061 | 2.486 | 3.092 |
| read gap 10-15, s (real 0.593) | 0.065 | 0.510 | 0.075 | 0.552 |
| first read 15-20, s (real 2.732) | 2.456 | 2.654 | 2.448 | 2.657 |
| second read 15-20, s (real 3.265) | 2.656 | 3.191 | 2.677 | 3.213 |
| read gap 15-20, s (real 0.533) | 0.200 | 0.537 | 0.229 | 0.556 |
| first read 20+, s (real 2.877) | 2.795 | 3.013 | 2.795 | 3.012 |
| second read 20+, s (real 3.268) | 3.322 | 3.707 | 3.375 | 3.772 |
| read gap 20+, s (real 0.391) | 0.527 | 0.694 | 0.580 | 0.761 |
| checkdowns per 100 aimed (real 15.3) | 10.84 | 17.82 | 11.64 | 19.71 |
| checkdown time, s (real 2.86) | 2.353 | 2.537 | 2.300 | 2.468 |
| blocked man in his lap, frames | 1103 | 1224 | 1108 | 1268 |
| lap: ball out, % (real 45) | 19.40 | 22.30 | 18.32 | 20.98 |
| lap, of the rest: stay, % (real 42) | 80.99 | 79.92 | 80.88 | 80.64 |
| lap, of the rest: step up, % (real 29) | 4.61 | 2.31 | 4.75 | 2.40 |
| lap, of the rest: give ground, % (real 22) | 10.12 | 13.88 | 10.39 | 13.27 |
| lap, of the rest: slide, % (real 7) | 4.27 | 3.89 | 3.98 | 3.69 |
| sacks per 100 with a blitzer (real 8.3) | 12.85 | 16.76 | 12.92 | 17.34 |
| completions per 100 aimed, pressured (real 54.7) | 23.09 | 21.56 | 23.75 | 22.68 |
| completions per 100 aimed, clean (real 71.1) | 36.72 | 37.04 | 36.63 | 37.35 |
| interceptions per 100 aimed, pressured (real 3.56) | 7.82 | 7.58 | 8.56 | 8.60 |
| interceptions per 100 aimed, clean (real 2.01) | 6.82 | 5.51 | 6.59 | 5.16 |
| P2S % (real 22.02, never graded) | 33.08 | 35.94 | 35.09 | 38.56 |
| hurried throws per 100 dropbacks without a blitzer (real about 13.6) | 0.00 | 0.00 | 1.81 | 2.79 |
| hurried picks that throw it away, per 100 dropbacks without a blitzer | 0.00 | 0.00 | 0.05 | 0.08 |
| points a game | 135.63 | 128.72 | 133.96 | 129.30 |
| plays a game | 154.18 | 150.27 | 153.89 | 149.53 |
| pressured % | 25.12 | 30.79 | 23.21 | 29.47 |
| sacks per 100 dropbacks | 8.31 | 11.07 | 8.14 | 11.36 |
| hits per 100 dropbacks | 13.10 | 16.52 | 10.46 | 13.52 |
| throwaways per 100 dropbacks | 2.96 | 3.99 | 3.16 | 4.43 |
| starters | 32 | 32 | 32 | 32 |
| first-read time spread among starters, s (real 0.09) | 0.031 | 0.034 | 0.036 | 0.037 |
| read gap spread among starters, s (real 0.1) | 0.013 | 0.069 | 0.046 | 0.092 |

### flat, seed set 2

| measure | X0 | X1 | X4 | X5 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.159 | 2.479 | 2.151 | 2.467 |
| released under 2.0 s, % | 40.39 | 28.79 | 40.70 | 29.05 |
| released at 3.5 s or later, % | 3.51 | 7.33 | 3.53 | 7.50 |
| first read 0-5, s (real 2.055) | 1.619 | 2.118 | 1.599 | 2.107 |
| second read 0-5, s (real 2.721) | 2.083 | 2.934 | 2.087 | 2.966 |
| read gap 0-5, s (real 0.666) | 0.464 | 0.816 | 0.488 | 0.859 |
| first read 5-10, s (real 2.057) | 1.777 | 2.142 | 1.773 | 2.130 |
| second read 5-10, s (real 2.747) | 2.037 | 3.034 | 2.025 | 3.021 |
| read gap 5-10, s (real 0.690) | 0.260 | 0.892 | 0.252 | 0.891 |
| first read 10-15, s (real 2.479) | 2.429 | 2.561 | 2.424 | 2.546 |
| second read 10-15, s (real 3.072) | 2.566 | 3.185 | 2.558 | 3.177 |
| read gap 10-15, s (real 0.593) | 0.137 | 0.623 | 0.134 | 0.631 |
| first read 15-20, s (real 2.732) | 2.422 | 2.654 | 2.423 | 2.639 |
| second read 15-20, s (real 3.265) | 2.673 | 3.330 | 2.696 | 3.315 |
| read gap 15-20, s (real 0.533) | 0.252 | 0.676 | 0.273 | 0.676 |
| first read 20+, s (real 2.877) | 2.770 | 3.013 | 2.767 | 3.013 |
| second read 20+, s (real 3.268) | 3.324 | 3.727 | 3.344 | 3.764 |
| read gap 20+, s (real 0.391) | 0.554 | 0.714 | 0.577 | 0.751 |
| checkdowns per 100 aimed (real 15.3) | 13.40 | 21.48 | 14.20 | 22.68 |
| checkdown time, s (real 2.86) | 2.160 | 2.507 | 2.142 | 2.469 |
| blocked man in his lap, frames | 1791 | 1983 | 1860 | 1949 |
| lap: ball out, % (real 45) | 16.02 | 18.31 | 15.65 | 18.52 |
| lap, of the rest: stay, % (real 42) | 71.28 | 65.49 | 71.13 | 66.81 |
| lap, of the rest: step up, % (real 29) | 5.92 | 5.56 | 5.99 | 5.35 |
| lap, of the rest: give ground, % (real 22) | 19.41 | 26.17 | 19.95 | 25.19 |
| lap, of the rest: slide, % (real 7) | 3.39 | 2.78 | 2.93 | 2.64 |
| sacks per 100 with a blitzer (real 8.3) | 12.16 | 17.18 | 12.27 | 17.37 |
| completions per 100 aimed, pressured (real 54.7) | 19.58 | 19.34 | 20.71 | 19.59 |
| completions per 100 aimed, clean (real 71.1) | 32.90 | 33.86 | 32.83 | 33.94 |
| interceptions per 100 aimed, pressured (real 3.56) | 4.83 | 3.90 | 4.80 | 4.34 |
| interceptions per 100 aimed, clean (real 2.01) | 3.32 | 2.18 | 3.27 | 2.18 |
| P2S % (real 22.02, never graded) | 33.14 | 36.05 | 35.08 | 38.45 |
| hurried throws per 100 dropbacks without a blitzer (real about 13.6) | 0.00 | 0.00 | 1.20 | 2.31 |
| hurried picks that throw it away, per 100 dropbacks without a blitzer | 0.00 | 0.00 | 0.05 | 0.02 |
| points a game | 105.66 | 100.02 | 105.14 | 99.53 |
| plays a game | 153.02 | 147.77 | 152.81 | 146.76 |
| pressured % | 25.52 | 32.01 | 24.04 | 30.91 |
| sacks per 100 dropbacks | 8.46 | 11.54 | 8.43 | 11.88 |
| hits per 100 dropbacks | 11.67 | 15.54 | 9.70 | 12.97 |
| throwaways per 100 dropbacks | 3.03 | 4.00 | 2.98 | 4.26 |

### gen, seed set 2

| measure | X0 | X1 | X4 | X5 |
|---|---:|---:|---:|---:|
| mean time to throw, s | 2.207 | 2.498 | 2.193 | 2.479 |
| released under 2.0 s, % | 39.06 | 29.11 | 39.71 | 29.48 |
| released at 3.5 s or later, % | 4.55 | 10.05 | 4.70 | 9.86 |
| first read 0-5, s (real 2.055) | 1.640 | 2.069 | 1.616 | 2.061 |
| second read 0-5, s (real 2.721) | 2.091 | 2.836 | 2.068 | 2.879 |
| read gap 0-5, s (real 0.666) | 0.451 | 0.767 | 0.452 | 0.818 |
| first read 5-10, s (real 2.057) | 1.780 | 2.105 | 1.761 | 2.091 |
| second read 5-10, s (real 2.747) | 2.039 | 2.821 | 2.034 | 2.829 |
| read gap 5-10, s (real 0.690) | 0.259 | 0.716 | 0.273 | 0.738 |
| first read 10-15, s (real 2.479) | 2.424 | 2.551 | 2.407 | 2.535 |
| second read 10-15, s (real 3.072) | 2.490 | 3.065 | 2.506 | 3.075 |
| read gap 10-15, s (real 0.593) | 0.066 | 0.514 | 0.100 | 0.540 |
| first read 15-20, s (real 2.732) | 2.507 | 2.692 | 2.496 | 2.689 |
| second read 15-20, s (real 3.265) | 2.662 | 3.213 | 2.657 | 3.207 |
| read gap 15-20, s (real 0.533) | 0.155 | 0.521 | 0.162 | 0.518 |
| first read 20+, s (real 2.877) | 2.817 | 3.011 | 2.822 | 3.018 |
| second read 20+, s (real 3.268) | 3.317 | 3.801 | 3.354 | 3.754 |
| read gap 20+, s (real 0.391) | 0.500 | 0.790 | 0.532 | 0.737 |
| checkdowns per 100 aimed (real 15.3) | 9.85 | 16.41 | 10.97 | 18.31 |
| checkdown time, s (real 2.86) | 2.415 | 2.587 | 2.332 | 2.492 |
| blocked man in his lap, frames | 1096 | 1224 | 1109 | 1174 |
| lap: ball out, % (real 45) | 19.34 | 23.53 | 19.39 | 21.98 |
| lap, of the rest: stay, % (real 42) | 79.52 | 76.39 | 79.19 | 78.93 |
| lap, of the rest: step up, % (real 29) | 4.52 | 1.92 | 3.91 | 1.53 |
| lap, of the rest: give ground, % (real 22) | 12.90 | 18.59 | 12.86 | 16.48 |
| lap, of the rest: slide, % (real 7) | 3.05 | 3.10 | 4.03 | 3.06 |
| sacks per 100 with a blitzer (real 8.3) | 12.44 | 16.77 | 12.38 | 17.47 |
| completions per 100 aimed, pressured (real 54.7) | 23.18 | 22.81 | 25.52 | 24.45 |
| completions per 100 aimed, clean (real 71.1) | 37.35 | 37.15 | 37.08 | 37.65 |
| interceptions per 100 aimed, pressured (real 3.56) | 8.57 | 7.47 | 9.45 | 8.19 |
| interceptions per 100 aimed, clean (real 2.01) | 6.97 | 5.27 | 7.03 | 5.37 |
| P2S % (real 22.02, never graded) | 33.07 | 36.23 | 35.79 | 39.84 |
| hurried throws per 100 dropbacks without a blitzer (real about 13.6) | 0.00 | 0.00 | 2.12 | 3.39 |
| hurried picks that throw it away, per 100 dropbacks without a blitzer | 0.00 | 0.00 | 0.02 | 0.06 |
| points a game | 135.00 | 127.18 | 134.47 | 128.08 |
| plays a game | 153.68 | 149.66 | 153.56 | 148.54 |
| pressured % | 24.83 | 30.39 | 22.88 | 28.67 |
| sacks per 100 dropbacks | 8.21 | 11.01 | 8.19 | 11.42 |
| hits per 100 dropbacks | 13.16 | 16.54 | 10.75 | 12.88 |
| throwaways per 100 dropbacks | 2.59 | 3.66 | 2.87 | 3.94 |
| starters | 32 | 32 | 32 | 32 |
| first-read time spread among starters, s (real 0.09) | 0.021 | 0.040 | 0.027 | 0.034 |
| read gap spread among starters, s (real 0.1) | 0.000 | 0.092 | 0.008 | 0.091 |

Each of X1, X4, X5 against X0 on every league and seed set is in the measures file (`differences`).
