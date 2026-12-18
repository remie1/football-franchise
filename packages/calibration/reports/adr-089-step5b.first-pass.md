# ADR-089 relocated step 5b: the first pass

Filing fnv1a:9a1c90e9; amendments at 5b fnv1a:36801a39; fingerprint 193fb0727fa53829; commits 72302312e6292c5ccff6ac4de6c7dbd72b444d8e; node v22.23.5; caller v7.

The first pass plays JF's tree at each grid clock (N1 to N14) and JF re-played, both leagues, both seed sets. Nothing here is graded against a band: the selection reads the pressured-by-release curve on the new count (AM-18, AM-22), generated league, seed set 1 deciding.

## Faults

None.

## The selection and what is printed beside it

- JF set 1 re-played equals its step-7 record on that record's own keys (10 keys)
- JF set 2 re-played equals its step-7 record on that record's own keys (10 keys)
- gen, the new count: winner L:R=8; the step stops: a shape-L point wins
  the pressured-by-release curve selects at 5b by the owner's word (AM-10 selectionCurve, I.9 item 1); the hit curve is printed beside and decides nothing
  the hit curve would pick S:theta=13 (separated); it decides nothing
  L:R=8 wins on the pressured-by-release curve
  within twice their own spread of the best (printed, deciding nothing): L:R=5, L:R=6, L:R=7
  the pressured-by-release curve moves out of the falsifiers and into the fitted ledger
  a shape-L point wins: the step stops after the first pass; the winner is not restamped and F0, G1 and G2 do not run (AM-10 ifL)
  new count S:theta=7: set 1 0.2218, set 2 0.2150; attempts set 1 10536/8835/3277/2310/695/697/334
  new count S:theta=8: set 1 0.2490, set 2 0.2361; attempts set 1 10450/8638/3227/2318/731/727/365
  new count S:theta=9: set 1 0.2511, set 2 0.2517; attempts set 1 10406/8597/3173/2309/661/756/402
  new count S:theta=10: set 1 0.2763, set 2 0.2655; attempts set 1 10366/8572/3187/2290/686/789/454
  new count S:theta=11: set 1 0.2667, set 2 0.3060; attempts set 1 10355/8508/3223/2286/674/782/499
  new count S:theta=12: set 1 0.2721, set 2 0.3062; attempts set 1 10315/8310/3171/2248/686/763/561
  new count S:theta=13: set 1 0.3102, set 2 0.3239; attempts set 1 10349/8336/3175/2317/664/758/551
  new count S:theta=14: set 1 0.3397, set 2 0.3440; attempts set 1 10315/8272/3108/2286/678/806/571
  new count S:theta=15: set 1 0.3528, set 2 0.3460; attempts set 1 10287/8212/3089/2261/648/820/599
  new count L:R=4: set 1 0.2444, set 2 0.3158; attempts set 1 11765/9720/3523/2261/490/244/70
  new count L:R=5: set 1 0.1989, set 2 0.2580; attempts set 1 11602/9801/3651/2361/562/289/63
  new count L:R=6: set 1 0.1488, set 2 0.1987; attempts set 1 11428/9660/3778/2430/555/317/63
  new count L:R=7: set 1 0.0888, set 2 0.1086; attempts set 1 11305/9485/3951/2488/564/339/68
  new count L:R=8: set 1 0.0813, set 2 0.1029; attempts set 1 11125/9321/4037/2694/570/356/72
- beside, the physical count on the same plays (decides nothing): winner S:theta=9; S:theta=7 0.0846, S:theta=8 0.0875, S:theta=9 0.0674, S:theta=10 0.0717, S:theta=11 0.0711, S:theta=12 0.0694, S:theta=13 0.0771, S:theta=14 0.0785, S:theta=15 0.0866, L:R=4 0.3043, L:R=5 0.2841, L:R=6 0.2763, L:R=7 0.2794, L:R=8 0.2825
- beside, the flat league's new count (decides nothing): winner L:R=5; unscorable none
- beside, J0's physical curve at the interim point (step 7's record, gen set 1): 13.7 / 20.7 / 28.3 / 30.1 / 37.6 / 42.7 / 40.0; loss 0.0600
- N1 S:theta=7: new count 12.8 / 33.7 / 37.4 / 41.3 / 43.6 / 38.0 / 24.3, loss 0.2218; physical 15.6 / 32.3 / 46.1 / 49.1 / 56.0 / 57.7 / 55.1, loss 0.0846; earlyShare flat.set1 0.882, flat.set2 0.882, gen.set1 0.884, gen.set2 0.883 (M7 by looks, not re-fit)
- N2 S:theta=8: new count 12.4 / 30.7 / 33.3 / 34.6 / 38.3 / 35.9 / 16.7, loss 0.2490; physical 14.4 / 28.5 / 40.4 / 42.1 / 49.1 / 53.8 / 45.2, loss 0.0875; earlyShare flat.set1 0.887, flat.set2 0.888, gen.set1 0.889, gen.set2 0.889 (M7 by looks, not re-fit)
- N3 S:theta=9: new count 11.9 / 28.5 / 29.7 / 31.4 / 34.0 / 33.5 / 14.9, loss 0.2511; physical 13.6 / 25.2 / 36.0 / 38.2 / 45.1 / 50.3 / 46.5, loss 0.0674; earlyShare flat.set1 0.892, flat.set2 0.893, gen.set1 0.893, gen.set2 0.895 (M7 by looks, not re-fit)
- N4 S:theta=10: new count 11.9 / 27.0 / 27.4 / 26.8 / 32.2 / 30.5 / 11.7, loss 0.2763; physical 13.2 / 22.5 / 32.5 / 32.8 / 40.8 / 46.9 / 39.4, loss 0.0717; earlyShare flat.set1 0.897, flat.set2 0.898, gen.set1 0.898, gen.set2 0.899 (M7 by looks, not re-fit)
- N5 S:theta=11: new count 11.5 / 25.6 / 24.8 / 24.9 / 29.8 / 27.0 / 13.0, loss 0.2667; physical 12.7 / 20.9 / 29.4 / 30.9 / 38.3 / 43.0 / 36.9, loss 0.0711; earlyShare flat.set1 0.902, flat.set2 0.903, gen.set1 0.903, gen.set2 0.903 (M7 by looks, not re-fit)
- N6 S:theta=12: new count 11.1 / 24.5 / 22.5 / 22.2 / 29.7 / 25.8 / 11.4, loss 0.2721; physical 12.1 / 19.1 / 26.7 / 27.4 / 37.0 / 37.6 / 34.9, loss 0.0694; earlyShare flat.set1 0.906, flat.set2 0.907, gen.set1 0.907, gen.set2 0.908 (M7 by looks, not re-fit)
- N7 S:theta=13: new count 11.1 / 23.8 / 21.5 / 19.2 / 25.3 / 20.7 / 11.6, loss 0.3102; physical 11.7 / 18.0 / 25.3 / 24.6 / 34.6 / 34.0 / 31.8, loss 0.0771; earlyShare flat.set1 0.911, flat.set2 0.911, gen.set1 0.911, gen.set2 0.911 (M7 by looks, not re-fit)
- N8 S:theta=14: new count 10.8 / 23.0 / 20.1 / 17.2 / 21.2 / 21.7 / 9.1, loss 0.3397; physical 11.7 / 17.1 / 22.9 / 21.7 / 29.6 / 32.8 / 28.7, loss 0.0785; earlyShare flat.set1 0.914, flat.set2 0.915, gen.set1 0.914, gen.set2 0.915 (M7 by looks, not re-fit)
- N9 S:theta=15: new count 10.8 / 22.9 / 18.6 / 15.0 / 19.1 / 20.6 / 9.8, loss 0.3528; physical 11.6 / 16.2 / 21.4 / 19.6 / 26.9 / 31.3 / 25.7, loss 0.0866; earlyShare flat.set1 0.918, flat.set2 0.918, gen.set1 0.917, gen.set2 0.918 (M7 by looks, not re-fit)
- N10 L:R=4: new count 14.2 / 50.3 / 53.9 / 61.5 / 72.7 / 53.3 / 31.4, loss 0.2444; physical 64.4 / 83.1 / 91.8 / 91.9 / 90.8 / 81.1 / 54.3, loss 0.3043; earlyShare flat.set1 0.870, flat.set2 0.871, gen.set1 0.873, gen.set2 0.873 (M7 by looks, not re-fit)
  read differently on L by design (not misses): s7.pressure; s7.sack; s7.hitOrSack; the flushed row (AM-20 readings.flushed); the clean-expiry shares; the LATE read-penalty count
- N11 L:R=5: new count 11.1 / 39.6 / 45.0 / 52.5 / 68.0 / 51.2 / 30.2, loss 0.1989; physical 57.1 / 82.2 / 91.6 / 91.1 / 90.6 / 83.0 / 54.0, loss 0.2841; earlyShare flat.set1 0.876, flat.set2 0.876, gen.set1 0.877, gen.set2 0.878 (M7 by looks, not re-fit)
  read differently on L by design (not misses): s7.pressure; s7.sack; s7.hitOrSack; the flushed row (AM-20 readings.flushed); the clean-expiry shares; the LATE read-penalty count
- N12 L:R=6: new count 10.1 / 31.7 / 36.7 / 44.0 / 60.9 / 55.2 / 28.6, loss 0.1488; physical 50.2 / 81.5 / 91.1 / 90.4 / 89.5 / 84.9 / 50.8, loss 0.2763; earlyShare flat.set1 0.882, flat.set2 0.883, gen.set1 0.882, gen.set2 0.883 (M7 by looks, not re-fit)
  read differently on L by design (not misses): s7.pressure; s7.sack; s7.hitOrSack; the flushed row (AM-20 readings.flushed); the clean-expiry shares; the LATE read-penalty count
- N13 L:R=7: new count 10.1 / 25.0 / 28.9 / 36.9 / 51.4 / 49.0 / 35.3, loss 0.0888; physical 44.3 / 80.9 / 90.4 / 89.8 / 89.9 / 83.2 / 47.1, loss 0.2794; earlyShare flat.set1 0.890, flat.set2 0.890, gen.set1 0.888, gen.set2 0.889 (M7 by looks, not re-fit)
  read differently on L by design (not misses): s7.pressure; s7.sack; s7.hitOrSack; the flushed row (AM-20 readings.flushed); the clean-expiry shares; the LATE read-penalty count
- N14 L:R=8: new count 10.2 / 21.0 / 23.4 / 32.3 / 47.9 / 46.3 / 31.9, loss 0.0813; physical 38.2 / 79.5 / 90.8 / 90.5 / 91.1 / 83.1 / 43.1, loss 0.2825; earlyShare flat.set1 0.899, flat.set2 0.899, gen.set1 0.894, gen.set2 0.895 (M7 by looks, not re-fit)
  read differently on L by design (not misses): s7.pressure; s7.sack; s7.hitOrSack; the flushed row (AM-20 readings.flushed); the clean-expiry shares; the LATE read-penalty count

