# ADR-089 the relocated step 5b: the second pass at T6

Amendments at 5b fnv1a:d717bedb; fingerprint 44ebed2669d78190; commits 8c1cb0f7df58f3db39b89deff71642869aa86a9f; node v22.23.5. Clock: T6: shape L at R = 6 with the distance build (AM-25, ADR-089 M.12).

## Summary

- Faults that stop the grade: none
- Guard (AM-19, five pairs): F0 against F5, flat: league-wide: stops the work before step 8a; to the owner with both seed sets; J0W against H0W, gen: league-wide: stops the work before step 8a; to the owner with both seed sets; JFW against H0W, flat: ON_THE_RUN: stops the work before step 8a; to the owner with both seed sets; JFW against H0W, gen: league-wide: stops the work before step 8a; to the owner with both seed sets
- F0's misses: s5b.sack: gen set 1 1.72 against 3.9 to 5.9; s5b.release: gen set 1 2.10 against 2.45 to 2.85; s5b.clockExpired: gen set 1 4.46 against at most 1.5; s5b.pressure: gen set 1 74.31 against 25 to 42.263321313735545; mr.bin20.raw: gen set 1 90.12 against at most 36.2; mr.unblockedPressures: gen set 1 15.30 against at most 14
- New misses of steps 6 and 7 (new miss: to the owner before step 8a): step 7 s7.strengthProbe: PASS to FAIL; step 7 s7.ratingProbes: PASS to FAIL; step 7 guard.mix: PASS to FAIL; step 7 guard.byClass: PASS to FAIL
- Structural faults of steps 6 and 7 at T6 (told): none
- FAIL to PASS and splits (told): s6.falsifier.pressuredThrowaway: FAIL to PASS (FAIL to PASS); s6.rescoring: a split comes (FAIL to FAIL (split)); s6.failedScrambles: FAIL to PASS (FAIL to PASS); s7.awarenessProbe.p2s: FAIL to PASS (FAIL to PASS); s7.probe J26/J25 throwaway: a split goes (PASS (split) to PASS)
- Step 6's and step 7's own guard rows at T6: J0 against H0, gen: league-wide; JF against H0, flat: ON_THE_RUN; JF against H0, gen: league-wide

## The faults' checks (any one stops the grade)

- JFW's streams against T6's, set 1: equal
- JFW's overlay digest against T6's, set 1: equal
- JFW's streams against T6's, set 2: equal
- JFW's overlay digest against T6's, set 2: equal
- F0's overlay digest is POCKET_1_S5B_DIGEST, set 1: equal
- F0's overlay digest is POCKET_1_S5B_DIGEST, set 2: equal
- D1 set 1 flat against step 4's record, on its own keys: equal
- D1 set 1 gen against step 4's record, on its own keys: equal
- D1 set 2 flat against step 4's record, on its own keys: equal
- D1 set 2 gen against step 4's record: re-played (ADR-089 Appendix I, I.13: dated history on trees with AB-L: re-played, its move from step 4's record printed beside, never a fault; the pair F5 against D1 reads the re-played D1 on that set); it moved in affected, measures, report, s1, s2, s3, s4; sack rate 1.44 against the record's 1.42
- F5 set 1 flat against step 6's record, on its own keys: equal
- F5 set 1 gen against step 6's record, on its own keys: equal
- F5 set 2 flat against step 6's record, on its own keys: equal
- F5 set 2 gen against step 6's record, on its own keys: equal
- H0 set 1 flat against step 6's record, on its own keys: equal
- H0 set 1 gen against step 6's record, on its own keys: equal
- H0 set 2 flat against step 6's record, on its own keys: equal
- H0 set 2 gen against step 6's record, on its own keys: equal
- J0 set 1 flat against step 7's record, on its own keys: equal
- J0 set 1 gen against step 7's record, on its own keys: equal
- J0 set 2 flat against step 7's record, on its own keys: equal
- J0 set 2 gen against step 7's record, on its own keys: equal
- JF set 1 flat against step 7's record, on its own keys: equal
- JF set 1 gen against step 7's record, on its own keys: equal
- JF set 2 flat against step 7's record, on its own keys: equal
- JF set 2 gen against step 7's record, on its own keys: equal
- the twin's T3 against the tune round's record: equal
- the twin's T4 against the tune round's record: equal
- the twin's T5 against the tune round's record: equal
- the twin's T6 against the tune round's record: equal
- the twin's T7 against the tune round's record: equal
- the twin's T8 against the tune round's record: equal
- the twin's T9 against the tune round's record: equal
- the twin's T10 against the tune round's record: equal
- AM-23's rule on the twin picks T6: equal
- every twin loss against the tune round's, to 1e-12: equal
- F0 set 1's two fresh plays (stream digests): equal
- F0 set 2's two fresh plays (stream digests): equal
- H0W set 1's two fresh plays (stream digests): equal
- H0W set 2's two fresh plays (stream digests): equal
- no CLOCK_EXPIRED throwaway on F0 set 1 comes from a CLEAN dropback: none
- no CLOCK_EXPIRED throwaway on F0 set 2 comes from a CLEAN dropback: none
- no CLOCK_EXPIRED throwaway on F5 set 1 comes from a CLEAN dropback: none
- no CLOCK_EXPIRED throwaway on F5 set 2 comes from a CLEAN dropback: none

## R-9's twin, T3 to T10

- AM-23's rule picks T6; losses (gen set 1, new count): T6 0.0089, T8 0.0110, T7 0.0138, T5 0.0174, T9 0.0218, T4 0.0501, T3 0.0773, T10 0.3087

## The guard (AM-19)

- F5 against D1, flat: PASS (Z -9.29)
  - league-wide: Z -9.29, minimum breaching mean excess 0.159, mean excess -0.736; set 1 rise -0.454 allowed 0.313 SE 0.112, set 2 rise -0.396 allowed 0.310 SE 0.112
  - PROGRESSION: Z -6.51, minimum breaching mean excess 0.117, mean excess -0.254; set 1 rise -0.051 allowed 0.204 SE 0.054, set 2 rise -0.052 allowed 0.199 SE 0.057
  - RANK_PUSHED: Z -4.56, minimum breaching mean excess 1.162, mean excess -1.768; set 1 rise -1.578 allowed 0.218 SE 0.549, set 2 rise -1.542 allowed 0.198 SE 0.546
  - CHECKDOWN: Z -11.54, minimum breaching mean excess 0.141, mean excess -0.537; set 1 rise 0.039 allowed 0.520 SE 0.072, set 2 rise -0.062 allowed 0.532 SE 0.061
  - CLEAN_EXPIRY: Z -10.53, minimum breaching mean excess 1.247, mean excess -4.378; set 1 rise -3.964 allowed 0.411 SE 0.600, set 2 rise -3.970 allowed 0.410 SE 0.577
  - DESPERATION: Z -2.29, minimum breaching mean excess 2.047, mean excess -1.559; set 1 rise -0.921 allowed 0.286 SE 0.981, set 2 rise -1.570 allowed 0.341 SE 0.950
  - ON_THE_RUN: Z 0.14, minimum breaching mean excess 3.667, mean excess 0.036; set 1 rise -2.102 allowed 0.219 SE 1.830, set 2 rise 2.627 allowed 0.234 SE 1.637
- F5 against D1, gen: PASS (Z -4.34)
  - league-wide: Z -4.34, minimum breaching mean excess 0.330, mean excess -0.717; set 1 rise -0.657 allowed 0.172 SE 0.232, set 2 rise -0.438 allowed 0.166 SE 0.235
  - PROGRESSION: Z -1.26, minimum breaching mean excess 0.391, mean excess -0.166; set 1 rise 0.058 allowed 0.143 SE 0.181, set 2 rise -0.118 allowed 0.129 SE 0.188
  - RANK_PUSHED: Z -2.56, minimum breaching mean excess 1.855, mean excess -1.582; set 1 rise -1.438 allowed 0.113 SE 0.874, set 2 rise -1.526 allowed 0.088 SE 0.875
  - CHECKDOWN: Z -2.21, minimum breaching mean excess 0.969, mean excess -0.719; set 1 rise -0.239 allowed 0.385 SE 0.436, set 2 rise -0.468 allowed 0.346 SE 0.479
  - CLEAN_EXPIRY: Z -3.21, minimum breaching mean excess 2.885, mean excess -3.082; set 1 rise -3.710 allowed 0.116 SE 1.356, set 2 rise -2.142 allowed 0.195 SE 1.364
  - DESPERATION: Z -2.40, minimum breaching mean excess 3.083, mean excess -2.463; set 1 rise -3.584 allowed 0.111 SE 1.450, set 2 rise -1.086 allowed 0.144 SE 1.456
  - ON_THE_RUN: Z -1.42, minimum breaching mean excess 8.269, mean excess -4.112; set 1 rise -2.036 allowed 0.084 SE 3.553, set 2 rise -5.906 allowed 0.200 SE 4.317
- F0 against F5, flat: BREACH (Z 3.47)
  - league-wide: Z 3.47, minimum breaching mean excess 0.154, mean excess 0.268; set 1 rise 0.196 allowed -0.077 SE 0.109, set 2 rise 0.187 allowed -0.076 SE 0.109
  - PROGRESSION: Z 0.65, minimum breaching mean excess 0.108, mean excess 0.023; set 1 rise -0.015 allowed -0.037 SE 0.049, set 2 rise -0.005 allowed -0.030 SE 0.053
  - RANK_PUSHED: Z 0.36, minimum breaching mean excess 1.099, mean excess 0.131; set 1 rise 0.048 allowed -0.014 SE 0.518, set 2 rise 0.195 allowed -0.005 SE 0.518
  - CHECKDOWN: Z 1.22, minimum breaching mean excess 0.144, mean excess 0.055; set 1 rise -0.094 allowed -0.081 SE 0.072, set 2 rise 0.031 allowed -0.092 SE 0.065
  - CLEAN_EXPIRY: Z -0.50, minimum breaching mean excess 1.037, mean excess -0.173; set 1 rise -0.817 allowed -0.546 SE 0.490, set 2 rise -0.582 allowed -0.508 SE 0.487
  - DESPERATION: Z 0.84, minimum breaching mean excess 1.792, mean excess 0.495; set 1 rise 0.174 allowed 0.002 SE 0.857, set 2 rise 0.741 allowed -0.078 SE 0.833
  - ON_THE_RUN: Z -1.44, minimum breaching mean excess 2.498, mean excess -1.234; set 1 rise -0.951 allowed -0.188 SE 1.091, set 2 rise -1.937 allowed -0.231 SE 1.278
- F0 against F5, gen: PASS (Z -0.30)
  - league-wide: Z -0.30, minimum breaching mean excess 0.322, mean excess -0.049; set 1 rise 0.116 allowed -0.016 SE 0.226, set 2 rise -0.263 allowed -0.033 SE 0.229
  - PROGRESSION: Z -2.83, minimum breaching mean excess 0.374, mean excess -0.352; set 1 rise -0.398 allowed -0.034 SE 0.173, set 2 rise -0.372 allowed -0.033 SE 0.180
  - RANK_PUSHED: Z -0.62, minimum breaching mean excess 1.780, mean excess -0.365; set 1 rise 0.026 allowed -0.012 SE 0.844, set 2 rise -0.822 allowed -0.055 SE 0.834
  - CHECKDOWN: Z -0.06, minimum breaching mean excess 0.957, mean excess -0.013; set 1 rise -0.085 allowed 0.072 SE 0.434, set 2 rise 0.200 allowed 0.069 SE 0.470
  - CLEAN_EXPIRY: Z 0.40, minimum breaching mean excess 4.270, mean excess 0.595; set 1 rise 0.853 allowed -0.578 SE 2.058, set 2 rise -0.841 allowed -0.599 SE 1.969
  - DESPERATION: Z 1.26, minimum breaching mean excess 2.771, mean excess 1.143; set 1 rise 2.637 allowed 0.153 SE 1.290, set 2 rise -0.099 allowed 0.098 SE 1.323
  - ON_THE_RUN: Z 0.30, minimum breaching mean excess 6.658, mean excess 0.702; set 1 rise -0.455 allowed -0.040 SE 3.020, set 2 rise 1.810 allowed -0.010 SE 3.267
- H0W against F0, flat: PASS (Z -0.75)
  - league-wide: Z -0.75, minimum breaching mean excess 0.152, mean excess -0.057; set 1 rise -0.069 allowed 0.024 SE 0.107, set 2 rise 0.003 allowed 0.024 SE 0.108
  - PROGRESSION: Z -0.37, minimum breaching mean excess 0.103, mean excess -0.013; set 1 rise 0.040 allowed 0.010 SE 0.049, set 2 rise -0.050 allowed 0.006 SE 0.049
  - RANK_PUSHED: Z 0.03, minimum breaching mean excess 1.048, mean excess 0.012; set 1 rise -0.171 allowed 0.022 SE 0.491, set 2 rise 0.233 allowed 0.017 SE 0.497
  - CHECKDOWN: Z -0.79, minimum breaching mean excess 0.143, mean excess -0.037; set 1 rise 0.032 allowed 0.072 SE 0.063, set 2 rise 0.047 allowed 0.082 SE 0.072
  - CLEAN_EXPIRY: Z -0.06, minimum breaching mean excess 1.150, mean excess 0.028; set 1 rise -0.361 allowed 0.061 SE 0.487, set 2 rise 0.444 allowed -0.033 SE 0.612
  - DESPERATION: Z 0.72, minimum breaching mean excess 1.315, mean excess 0.322; set 1 rise 0.120 allowed 0.031 SE 0.601, set 2 rise 0.605 allowed 0.050 SE 0.640
  - ON_THE_RUN: Z 0.08, minimum breaching mean excess 2.885, mean excess 0.051; set 1 rise 0.729 allowed 0.027 SE 1.313, set 2 rise -0.541 allowed 0.059 SE 1.410
- H0W against F0, gen: PASS (Z -0.24)
  - league-wide: Z -0.24, minimum breaching mean excess 0.313, mean excess -0.037; set 1 rise -0.186 allowed 0.006 SE 0.220, set 2 rise 0.132 allowed 0.013 SE 0.223
  - PROGRESSION: Z 0.79, minimum breaching mean excess 0.354, mean excess 0.097; set 1 rise -0.014 allowed 0.005 SE 0.161, set 2 rise 0.221 allowed 0.008 SE 0.173
  - RANK_PUSHED: Z -0.13, minimum breaching mean excess 1.723, mean excess -0.077; set 1 rise -0.362 allowed -0.001 SE 0.815, set 2 rise 0.224 allowed 0.016 SE 0.810
  - CHECKDOWN: Z 0.66, minimum breaching mean excess 0.945, mean excess 0.208; set 1 rise 0.217 allowed 0.030 SE 0.425, set 2 rise 0.256 allowed 0.028 SE 0.469
  - CLEAN_EXPIRY: Z 0.25, minimum breaching mean excess 5.386, mean excess 0.441; set 1 rise -0.323 allowed 0.001 SE 2.573, set 2 rise 1.227 allowed 0.021 SE 2.506
  - DESPERATION: Z -1.29, minimum breaching mean excess 2.123, mean excess -0.911; set 1 rise -0.871 allowed -0.005 SE 1.001, set 2 rise -0.931 allowed 0.025 SE 1.001
  - ON_THE_RUN: Z 0.95, minimum breaching mean excess 8.363, mean excess 2.952; set 1 rise -0.158 allowed 0.063 SE 3.591, set 2 rise 6.199 allowed 0.075 SE 4.369
- J0W against H0W, flat: PASS (Z -0.05)
  - league-wide: Z -0.05, minimum breaching mean excess 0.152, mean excess -0.004; set 1 rise 0.103 allowed 0.017 SE 0.108, set 2 rise -0.075 allowed 0.018 SE 0.108
  - PROGRESSION: Z -1.48, minimum breaching mean excess 0.099, mean excess -0.050; set 1 rise -0.060 allowed 0.010 SE 0.048, set 2 rise -0.019 allowed 0.011 SE 0.046
  - RANK_PUSHED: Z -0.50, minimum breaching mean excess 1.066, mean excess -0.178; set 1 rise 0.176 allowed 0.036 SE 0.502, set 2 rise -0.454 allowed 0.041 SE 0.503
  - CHECKDOWN: Z 0.72, minimum breaching mean excess 0.161, mean excess 0.039; set 1 rise 0.042 allowed 0.003 SE 0.071, set 2 rise 0.045 allowed 0.007 SE 0.081
  - CLEAN_EXPIRY: Z 0.83, minimum breaching mean excess 1.022, mean excess 0.271; set 1 rise -0.147 allowed -0.472 SE 0.391, set 2 rise -0.221 allowed -0.438 SE 0.629
  - DESPERATION: Z -0.04, minimum breaching mean excess 1.372, mean excess -0.011; set 1 rise 1.003 allowed 0.206 SE 0.652, set 2 rise -0.637 allowed 0.182 SE 0.642
  - ON_THE_RUN: Z 2.59, minimum breaching mean excess 2.598, mean excess 2.252; set 1 rise 2.424 allowed -0.596 SE 1.246, set 2 rise 0.873 allowed -0.611 SE 1.204
- J0W against H0W, gen: BREACH (Z 2.11)
  - league-wide: Z 2.11, minimum breaching mean excess 0.320, mean excess 0.338; set 1 rise 0.431 allowed 0.029 SE 0.225, set 2 rise 0.301 allowed 0.028 SE 0.229
  - PROGRESSION: Z 1.31, minimum breaching mean excess 0.371, mean excess 0.158; set 1 rise 0.296 allowed 0.008 SE 0.170, set 2 rise 0.038 allowed 0.011 SE 0.180
  - RANK_PUSHED: Z 0.05, minimum breaching mean excess 1.767, mean excess 0.030; set 1 rise 0.111 allowed 0.032 SE 0.834, set 2 rise 0.003 allowed 0.022 SE 0.831
  - CHECKDOWN: Z -0.07, minimum breaching mean excess 0.988, mean excess -0.023; set 1 rise 0.022 allowed 0.026 SE 0.440, set 2 rise -0.000 allowed 0.040 SE 0.495
  - CLEAN_EXPIRY: Z 0.81, minimum breaching mean excess 5.294, mean excess 1.429; set 1 rise 1.264 allowed -0.499 SE 2.470, set 2 rise 0.451 allowed -0.644 SE 2.522
  - DESPERATION: Z 0.92, minimum breaching mean excess 2.170, mean excess 0.668; set 1 rise 1.021 allowed 0.216 SE 1.027, set 2 rise 0.749 allowed 0.220 SE 1.019
  - ON_THE_RUN: Z -0.21, minimum breaching mean excess 6.670, mean excess -0.729; set 1 rise 0.826 allowed -0.736 SE 2.829, set 2 rise -3.893 allowed -0.872 SE 3.539
- JFW against H0W, flat: BREACH (Z -0.29)
  - league-wide: Z -0.29, minimum breaching mean excess 0.152, mean excess -0.022; set 1 rise 0.124 allowed 0.016 SE 0.108, set 2 rise -0.137 allowed 0.014 SE 0.107
  - PROGRESSION: Z -2.04, minimum breaching mean excess 0.098, mean excess -0.066; set 1 rise -0.103 allowed 0.007 SE 0.046, set 2 rise -0.017 allowed 0.006 SE 0.046
  - RANK_PUSHED: Z -0.93, minimum breaching mean excess 1.062, mean excess -0.324; set 1 rise 0.336 allowed 0.039 SE 0.504, set 2 rise -0.901 allowed 0.043 SE 0.497
  - CHECKDOWN: Z 1.16, minimum breaching mean excess 0.168, mean excess 0.065; set 1 rise 0.077 allowed 0.009 SE 0.075, set 2 rise 0.074 allowed 0.012 SE 0.084
  - CLEAN_EXPIRY: Z 0.27, minimum breaching mean excess 0.961, mean excess 0.053; set 1 rise -0.284 allowed -0.472 SE 0.367, set 2 rise -0.520 allowed -0.438 SE 0.593
  - DESPERATION: Z -0.20, minimum breaching mean excess 1.372, mean excess -0.091; set 1 rise 0.842 allowed 0.195 SE 0.649, set 2 rise -0.671 allowed 0.157 SE 0.645
  - ON_THE_RUN: Z 3.34, minimum breaching mean excess 2.648, mean excess 2.958; set 1 rise 3.129 allowed -0.621 SE 1.264, set 2 rise 1.537 allowed -0.629 SE 1.233
- JFW against H0W, gen: BREACH (Z 2.33)
  - league-wide: Z 2.33, minimum breaching mean excess 0.321, mean excess 0.373; set 1 rise 0.525 allowed 0.018 SE 0.225, set 2 rise 0.261 allowed 0.020 SE 0.229
  - PROGRESSION: Z 1.25, minimum breaching mean excess 0.371, mean excess 0.150; set 1 rise 0.325 allowed 0.005 SE 0.170, set 2 rise -0.014 allowed 0.006 SE 0.179
  - RANK_PUSHED: Z 0.87, minimum breaching mean excess 1.772, mean excess 0.515; set 1 rise 0.889 allowed 0.025 SE 0.837, set 2 rise 0.187 allowed 0.019 SE 0.834
  - CHECKDOWN: Z -0.42, minimum breaching mean excess 0.981, mean excess -0.144; set 1 rise -0.024 allowed 0.003 SE 0.439, set 2 rise -0.230 allowed 0.031 SE 0.488
  - CLEAN_EXPIRY: Z 1.53, minimum breaching mean excess 5.318, mean excess 2.716; set 1 rise 1.767 allowed -0.499 SE 2.465, set 2 rise 2.522 allowed -0.644 SE 2.550
  - DESPERATION: Z 0.52, minimum breaching mean excess 2.179, mean excess 0.380; set 1 rise 0.430 allowed 0.182 SE 1.027, set 2 rise 0.715 allowed 0.203 SE 1.027
  - ON_THE_RUN: Z -0.73, minimum breaching mean excess 6.649, mean excess -1.918; set 1 rise 0.220 allowed -0.704 SE 2.831, set 2 rise -5.639 allowed -0.880 SE 3.511

## F0 (pocket-1.s5b), graded on the generated league's seed set 1 with set 2 beside

- **s5b.sack** (graded; filed 3.9 to 5.9): **FAIL**: flat set 1 2.00, flat set 2 2.14, gen set 1 1.72, gen set 2 1.68
- **s5b.hitOrSack** (graded; filed 13.8 to 18.2): **PASS**: flat set 1 10.08, flat set 2 10.02, gen set 1 14.67, gen set 2 14.83
- **s5b.release** (graded; filed 2.45 to 2.85): **FAIL**: flat set 1 2.02, flat set 2 2.01, gen set 1 2.10, gen set 2 2.11
- **s5b.clockExpired** (graded; filed at most 1.5): **FAIL**: flat set 1 10.59, flat set 2 10.30, gen set 1 4.46, gen set 2 3.60
- **s5b.pressure** (graded; filed 25 to 42.263321313735545): **FAIL**: flat set 1 73.14, flat set 2 73.00, gen set 1 74.31, gen set 2 74.42
- **mr.bin20.raw** (graded; filed at most 36.2): **FAIL**: flat set 1 91.38, flat set 2 91.23, gen set 1 90.12, gen set 2 89.57
- **mr.unblockedPressures** (graded; filed at most 14): **FAIL**: flat set 1 15.68, flat set 2 15.87, gen set 1 15.30, gen set 2 16.07
- **mr.unblockedShare** (graded; filed at most 40): **PASS**: flat set 1 28.10, flat set 2 29.68, gen set 1 16.65, gen set 2 17.82
- **s5b.binsTwiceFtn** (reported; filed at most 0): **REPORTED**: flat set 1 4.00, flat set 2 4.00, gen set 1 4.00, gen set 2 4.00
- **s5b.quick** (reported; filed 30 to 55): **REPORTED**: flat set 1 98.00, flat set 2 98.08, gen set 1 97.80, gen set 2 97.69
- **s5b.standIn** (reported; filed against 1.95): **REPORTED**: flat set 1 2.00, flat set 2 2.14, gen set 1 1.72, gen set 2 1.68
- **mr.unblockedMen** (reported; filed reported): **REPORTED**: flat set 1 19.05, flat set 2 19.42, gen set 1 18.28, gen set 2 19.10

## Beside F0

- s5b.clockExpired, the pressured-only count (not CLEAN through the throwaway): flat set 1 5556 of 5556, flat set 2 5422 of 5422, gen set 1 1309 of 1309, gen set 2 1061 of 1061
- the new count beside s5b.pressure (AM-18 rows: pressured share of releases, %, F0): flat set 1 14.20, flat set 2 14.37, gen set 1 17.94, gen set 2 17.87; the row "flushed before the pocket turned" is not folded on F0's path
- mr.bin20.raw's fitted-shape status: the 2.0 s bin is one of the seven bins of the pressured curve, which AM-10's fallback moves into the fitted ledger; the winner is T6 (shape L, R = 6), so this grade reads a bin F0's shape was fitted on
- flat's direction against D1 (F0 minus D1, flat, set 1): sack_rate +0.12 (up); hit_or_sack_rate +2.62 (up); release_distribution +0.15 (up); threat_creation_rate +51.19 (up); unblocked_pressures_per_100 -0.14 (down); unblocked_share_of_hit_or_sack -4.58 (down); quick_pressure_share_by_origin +9.23 (up)
- flat's direction against D1 (F0 minus D1, flat, set 2): sack_rate +0.25 (up); hit_or_sack_rate +2.28 (up); release_distribution +0.14 (up); threat_creation_rate +51.04 (up); unblocked_pressures_per_100 +0.10 (up); unblocked_share_of_hit_or_sack -2.94 (down); quick_pressure_share_by_origin +9.61 (up)
- live-WON_REP CLEAN ticks on F0 (acc.liveWonRep.push's L band: PUSH ticks at most 0, AM-10, reported): flat set 1 PUSH ticks n/a, flat set 2 PUSH ticks n/a, gen set 1 PUSH ticks n/a, gen set 2 PUSH ticks n/a

## The miss rule on F0 (decided by the owner)

- missed: s5b.sack, s5b.release, s5b.clockExpired, s5b.pressure, mr.bin20.raw, mr.unblockedPressures
- set 1 class SUPPLY: completely unblocked pressures 15.3 per 100 dropbacks, above 14
- set 1 class TIMING: the 2.0 s bin fails without a free runner (n 87.92 > L 36.2); the quick-pressure share fails with no free runner (97.28); 269 free runner(s) arrive earlier than M8's table
- set 1 class CONVERSION: hit-or-sack is in its band but sacks short
- set 2 class SUPPLY: completely unblocked pressures 16.07 per 100 dropbacks, above 14
- set 2 class TIMING: the 2.0 s bin fails without a free runner (n 87 > L 36.2); the quick-pressure share fails with no free runner (97.1); 271 free runner(s) arrive earlier than M8's table
- set 2 class CONVERSION: hit-or-sack is in its band but sacks short
- A. A protection design: fewer blown pickups and missed stunt exchanges, first as an information arm, then as its own design with its own petitions. Priced by G1 (F0 with C15's band edges): s5b.sack flat set 1 1.29, flat set 2 1.32, gen set 1 1.23, gen set 2 1.27; s5b.hitOrSack flat set 1 7.14, flat set 2 7.13, gen set 1 11.46, gen set 2 11.59; s5b.release flat set 1 2.03, flat set 2 2.02, gen set 1 2.11, gen set 2 2.13; s5b.clockExpired flat set 1 11.67, flat set 2 11.80, gen set 1 4.74, gen set 2 4.12; s5b.pressure flat set 1 71.72, flat set 2 71.60, gen set 1 73.03, gen set 2 73.09; mr.bin20.raw flat set 1 90.84, flat set 2 90.60, gen set 1 88.80, gen set 2 88.29; mr.unblockedPressures flat set 1 6.40, flat set 2 6.19, gen set 1 6.07, gen set 2 6.34; mr.unblockedShare flat set 1 15.87, flat set 2 16.20, gen set 1 11.18, gen set 2 11.47
- B. Accept and report: the row is recorded in the ledger as a named, accepted miss and the build goes on; acceptance has not passed while it stands, unless the owner rules by name that it passes. Priced as F0 itself: the rows above.
- C. The owner revisits who counts as 'completely unblocked' (D19, reading (b), against reading (c)); reading (a) is never offered. G2 (F0 with C11's reading (c)) is NOT DEFINED at T6 (Phase A): this option is not priced, and if the owner wants it, it has to be built first.

## Class (iii)'s suppliers (missSplit, AM-18 item 6)

- step 6's rescoring, H12W minus F0: sacks per 100 dropbacks flat set 1 2.48, flat set 2 2.40, gen set 1 1.17, gen set 2 0.78
- step 6's deadline checklist (the deadline pick), H11W minus F0: sacks per 100 dropbacks flat set 1 0.08, flat set 2 -0.02, gen set 1 -0.06, gen set 2 0.03
- step 7's won-rep half of the alarm, J2RW minus H0W: sacks per 100 dropbacks flat set 1 1.37, flat set 2 1.45, gen set 1 0.77, gen set 2 0.81
- step 8b's situation term: a forecast, named and not measured at 5b

## Stream folds by arm

- T3 set 1: flat fnv1a:45e01a9d, gen fnv1a:9281392b
- T3 set 2: flat fnv1a:45fb2c2f, gen fnv1a:7772019f
- T4 set 1: flat fnv1a:233dc552, gen fnv1a:62ed0ff2
- T4 set 2: flat fnv1a:7d930b0e, gen fnv1a:51c8c5e9
- T5 set 1: flat fnv1a:e48a46a6, gen fnv1a:be5caaaa
- T5 set 2: flat fnv1a:c0b60494, gen fnv1a:4628c267
- T6 set 1: flat fnv1a:4cae9756, gen fnv1a:b1d27ea6
- T6 set 2: flat fnv1a:7b083e1c, gen fnv1a:87a42b44
- T7 set 1: flat fnv1a:1a6fbe0e, gen fnv1a:d189bf30
- T7 set 2: flat fnv1a:1d282c43, gen fnv1a:fb99ce4b
- T8 set 1: flat fnv1a:ed2da20b, gen fnv1a:c0efea6d
- T8 set 2: flat fnv1a:ef8d4ac3, gen fnv1a:231e1ab0
- T9 set 1: flat fnv1a:57bd3736, gen fnv1a:47e90c1f
- T9 set 2: flat fnv1a:26e39abc, gen fnv1a:56cab6fc
- T10 set 1: flat fnv1a:1503732d, gen fnv1a:6f7ea01a
- T10 set 2: flat fnv1a:30d44e00, gen fnv1a:a566fc8e
- D1 set 1: flat fnv1a:57ee8e40, gen fnv1a:614a57cd
- D1 set 2: flat fnv1a:24615e4f, gen fnv1a:bf4c0477
- F5 set 1: flat fnv1a:9befcd5c, gen fnv1a:a7030b39
- F5 set 2: flat fnv1a:7ddcf8b7, gen fnv1a:ff0c029c
- F0 set 1: flat fnv1a:389c3d9f, gen fnv1a:d9195aad
- F0 set 2: flat fnv1a:16b60a09, gen fnv1a:723d44fa
- H0W set 1: flat fnv1a:c2ace6e8, gen fnv1a:e27ec06b
- H0W set 2: flat fnv1a:d0f58f83, gen fnv1a:db85fa0d
- H0 set 1: flat fnv1a:6c981f55, gen fnv1a:3ed8f9f0
- H0 set 2: flat fnv1a:fc9ec183, gen fnv1a:c890e74e
- H7W set 1: flat fnv1a:a41f4528, gen fnv1a:f60ab306
- H7W set 2: flat fnv1a:2c1cef70, gen fnv1a:8d8a6b9d
- H8W set 1: flat fnv1a:b20144c4, gen fnv1a:557bb105
- H8W set 2: flat fnv1a:f2dfedb8, gen fnv1a:c0cf64db
- H9W set 1: flat fnv1a:c1e96537, gen fnv1a:063ff360
- H9W set 2: flat fnv1a:259cebda, gen fnv1a:59dacc50
- H10W set 1: flat fnv1a:18013348, gen fnv1a:8aabc0ea
- H10W set 2: flat fnv1a:80f223a1, gen fnv1a:3ec90f39
- H11W set 1: flat fnv1a:c5a3c2ac, gen fnv1a:815a08df
- H11W set 2: flat fnv1a:6b769083, gen fnv1a:f5c24ebc
- H12W set 1: flat fnv1a:895e7d37, gen fnv1a:0843ab13
- H12W set 2: flat fnv1a:f1b978c5, gen fnv1a:861f4a3e
- H13W set 1: flat fnv1a:3cd8f648, gen fnv1a:2abe56cd
- H13W set 2: flat fnv1a:3545778d, gen fnv1a:a2e05640
- H14W set 1: flat fnv1a:ac2c03b3, gen fnv1a:836527cc
- H14W set 2: flat fnv1a:a4424a14, gen fnv1a:562056e4
- H15W set 1: flat fnv1a:6c2c7425, gen fnv1a:f25bb7a2
- H15W set 2: flat fnv1a:f61c147a, gen fnv1a:8c243074
- H0MW set 1: flat fnv1a:faae7b24, gen fnv1a:5f1268d3
- H0MW set 2: flat fnv1a:48d55815, gen fnv1a:5d05f114
- J0 set 1: flat fnv1a:73d0ca3a, gen fnv1a:8782da42
- J0 set 2: flat fnv1a:b5a34f70, gen fnv1a:5cb31b5e
- J0W set 1: flat fnv1a:e43c396a, gen fnv1a:f7e6bca7
- J0W set 2: flat fnv1a:5f07a25b, gen fnv1a:f44eab4e
- J0MW set 1: flat fnv1a:00379306, gen fnv1a:64915c80
- J0MW set 2: flat fnv1a:dcd9c7dd, gen fnv1a:a9ac935b
- JF set 1: flat fnv1a:12907f4e, gen fnv1a:c6a34b6f
- JF set 2: flat fnv1a:4941259f, gen fnv1a:8e14c52e
- JFW set 1: flat fnv1a:4cae9756, gen fnv1a:b1d27ea6
- JFW set 2: flat fnv1a:7b083e1c, gen fnv1a:87a42b44
- J2W set 1: flat fnv1a:97f137b5, gen fnv1a:867b0d35
- J2W set 2: flat fnv1a:46da6410, gen fnv1a:22562c55
- J2RW set 1: flat fnv1a:7f9c6602, gen fnv1a:2c4ac13b
- J2RW set 2: flat fnv1a:b3095959, gen fnv1a:b94101da
- J10W set 1: flat fnv1a:394feb09, gen fnv1a:cb7148e2
- J10W set 2: flat fnv1a:ce62eac7, gen fnv1a:5700f2f8
- J11W set 1: flat fnv1a:fe64441b, gen fnv1a:35681688
- J11W set 2: flat fnv1a:7ca6a7b0, gen fnv1a:fa1e713b
- J12W set 1: flat fnv1a:9bfce84d, gen fnv1a:17659f93
- J12W set 2: flat fnv1a:1e596d89, gen fnv1a:0e7c173a
- J13W set 1: flat fnv1a:ca1de862, gen fnv1a:28f8ad01
- J13W set 2: flat fnv1a:d171e0ae, gen fnv1a:ecf4351a
- J14W set 1: flat fnv1a:8d6cc5a4, gen fnv1a:016364b3
- J14W set 2: flat fnv1a:61d8e3c2, gen fnv1a:4520fb2b
- J15W set 1: flat fnv1a:4129a331, gen fnv1a:532cbc9a
- J15W set 2: flat fnv1a:1174e4e2, gen fnv1a:5ab9acfe
- J16W set 1: flat fnv1a:313c0d27, gen fnv1a:0de70832
- J16W set 2: flat fnv1a:6a021eb1, gen fnv1a:5a36c911
- J17W set 1: flat fnv1a:78720a7f, gen fnv1a:cf34a228
- J17W set 2: flat fnv1a:b969f67f, gen fnv1a:61901ad7
- J18W set 1: flat fnv1a:3a6694e0, gen fnv1a:8822a9ad
- J18W set 2: flat fnv1a:24acf69d, gen fnv1a:bf35a21b
- J19W set 1: flat fnv1a:dff71e82, gen fnv1a:c4ce05e5
- J19W set 2: flat fnv1a:e2b8eef0, gen fnv1a:f336589c
- J20W set 1: flat fnv1a:2262c7f6, gen fnv1a:d03baffc
- J20W set 2: flat fnv1a:e755c001, gen fnv1a:76cc036e
- J21W set 1: flat fnv1a:8d12e828, gen fnv1a:9188a741
- J21W set 2: flat fnv1a:97284e93, gen fnv1a:e2253174
- J22W set 1: flat fnv1a:8e9d121a, gen fnv1a:2114fe14
- J22W set 2: flat fnv1a:d821fe6e, gen fnv1a:487282bb
- J23W set 1: flat fnv1a:3312be76, gen fnv1a:3f050cbf
- J23W set 2: flat fnv1a:870e0f7f, gen fnv1a:cade7742
- J24W set 1: flat fnv1a:db550296, gen fnv1a:f43a6b7e
- J24W set 2: flat fnv1a:283a8081, gen fnv1a:e8af4f90
- J25W set 1: flat fnv1a:5024be97, gen fnv1a:069c7714
- J25W set 2: flat fnv1a:8bade023, gen fnv1a:dcc824f7
- J26W set 1: flat fnv1a:2f4daf71, gen fnv1a:30eb6475
- J26W set 2: flat fnv1a:380365aa, gen fnv1a:cb6ba982
- J27W set 1: flat fnv1a:9c006c89, gen fnv1a:aedc0f6c
- J27W set 2: flat fnv1a:2b0c5910, gen fnv1a:1e54c0a1
- JF4W set 1: flat fnv1a:0c380618, gen fnv1a:8fe72cd3
- JF4W set 2: flat fnv1a:e529ab8d, gen fnv1a:cdb4a565
- JF5W set 1: flat fnv1a:14b78bdf, gen fnv1a:db0ea735
- JF5W set 2: flat fnv1a:60e8c3d4, gen fnv1a:9b6d354f
- JF6W set 1: flat fnv1a:f9fd2ca0, gen fnv1a:86a76e1c
- JF6W set 2: flat fnv1a:040caf8b, gen fnv1a:7d3b7c7e
- JF7W set 1: flat fnv1a:a6a5dc9e, gen fnv1a:ffec12b0
- JF7W set 2: flat fnv1a:a64a2fd5, gen fnv1a:6f9e927b
- JF8W set 1: flat fnv1a:f0aaf581, gen fnv1a:b45bb39e
- JF8W set 2: flat fnv1a:95a80dfd, gen fnv1a:e884e8a2
- JF9W set 1: flat fnv1a:4cae9756, gen fnv1a:b1d27ea6
- JF9W set 2: flat fnv1a:7b083e1c, gen fnv1a:87a42b44
- G1 set 1: flat fnv1a:f73aff65, gen fnv1a:51dcfb3a
- G1 set 2: flat fnv1a:902c645b, gen fnv1a:cab60904

