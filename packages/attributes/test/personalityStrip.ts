/**
 * ADR-102 step 2 (P1 and the sheets): the pins' second strip. Every attributes pin object holds hashes over
 * players, so each moved once when the sheets were filled: every man gained `footballIdentity`, `bodyControl`
 * and `leadership` (last in his rating map, after `pocketFeel`) and a rolled sheet (`personality.needs` and
 * `personality.type`, where the placeholder `{ needs: {}, type: "quiet" }` stood). `pin` (`pocketFeelStrip.ts`)
 * holds each pin three ways: the hash today (`PERSONALITY_PINS`, by the pin's label), the hash with this
 * file's strip (the value the test file names, recorded at P19), and the hash with Pocket Feel taken off too
 * (the value before P19). So a strip that leaves any other byte moved fails.
 */
import { createHash } from "node:crypto";
import { expect } from "vitest";
import type { PlayerState } from "@ff/contracts";
import { serializeLeagueFile, type LeagueFileLike } from "../src/importer/real/leagueFile.js";
import { withoutStandinPersonality } from "../src/importer/real/personalityCommand.js";

/** ADR-102 P1's ratings, in the registry's order. */
export const PERSONALITY_RATING_KEYS = ["footballIdentity", "bodyControl", "leadership"] as const;

/** One man with the three ratings taken off and the sheet's placeholder back (his `patience` kept, in its place). */
export function withoutPersonalityOne(p: PlayerState): PlayerState {
  const values = { ...p.attributes.values };
  for (const k of PERSONALITY_RATING_KEYS) delete values[k];
  return { ...p, attributes: { ...p.attributes, values }, personality: { ...p.personality, needs: {}, type: "quiet" } };
}

/** The players with ADR-102's ratings and sheets taken off; nothing else touched. */
export const withoutPersonality = (players: readonly PlayerState[]): PlayerState[] => players.map(withoutPersonalityOne);

/** `x` with its players' ADR-102 ratings and sheets taken off. */
export const stripPersonality = <T extends { players: readonly PlayerState[] }>(x: T): T => ({ ...x, players: withoutPersonality(x.players) });

/**
 * A stand-in league file with `standin-personality` taken off (`withoutStandinPersonality`): the three ratings,
 * the sheets, each leaned man's volatility back to his roll, and the record in `league.provenance`. What is
 * left is the file before the step, to the byte.
 */
export const withoutPersonalityFile = <F extends LeagueFileLike>(file: F): F => withoutStandinPersonality(file);

const fileHash = (f: LeagueFileLike) => createHash("sha256").update(serializeLeagueFile(f)).digest("hex");

/**
 * A pin on a state of the committed stand-in league file that moved at ADR-102 step 2: `f`'s hash is
 * `PERSONALITY_PINS[label]`, and with `standin-personality` taken off it is `now` (the value recorded before
 * the step); `strip`, when given (Pocket Feel's, say), takes it back further, to `old`. With FF_RECORD_PINS set
 * it prints the hashes and then FAILS, as `pin` does.
 */
export function pinPersonalityFile<F extends LeagueFileLike>(
  f: F, now: string, label: string, back?: { readonly strip: (f: F) => F; readonly old: string },
): void {
  const beforeSheets = withoutPersonalityFile(f);
  if (process.env["FF_RECORD_PINS"]) {
    console.log(`PIN ${label} sheets=${fileHash(f)} now=${fileHash(beforeSheets)}${back === undefined ? "" : ` old=${fileHash(back.strip(beforeSheets))}`}`);
    expect.fail(`FF_RECORD_PINS is set: pin ${label} printed its hashes and was not checked; unset it to run the pins`);
  }
  expect(PERSONALITY_PINS[label], `PERSONALITY_PINS has no hash for ${label}`).toBeDefined();
  expect(fileHash(f)).toBe(PERSONALITY_PINS[label]);
  expect(fileHash(beforeSheets)).toBe(now);
  if (back !== undefined) expect(fileHash(back.strip(beforeSheets))).toBe(back.old);
}

/**
 * Each pin's hash today, by the label its `pin` call carries (recorded at ADR-102 step 2 with FF_RECORD_PINS;
 * `pin` proves each strips to the value recorded before).
 */
export const PERSONALITY_PINS: Readonly<Record<string, string>> = {
  "BASE_CLASS_BUT_OVERALL.ability": "256ae5b399087199954dcec382cab4c9df1c7663e8d7d06aad9dedc2df24364a",
  "BASE_CLASS_BUT_OVERALL.growth": "57fcf7987f326af193e3ceec80ed3bb1cc4b20cbcb8acb8b778b631efb9b97e7",
  "BASE_CLASS_BUT_OVERALL.off": "69939f08cc5f3aeb6b0da196e353e6a32d2a64236d7a75fa2e96079b07f66ef2",
  "BASE_INSIDE_REST.ability": "237fbcdfcfd6cffe798eafbbd08d82ccb72b4ba7e4d8f368ea736b373519cd40",
  "BASE_INSIDE_REST.growth": "7177d2d0f00c4eecc9e0e008fa50921e1442abb130b0a78a1d6eb7e922c6b10f",
  "BASE_INSIDE_REST.off": "cc85d865c3e560adffad5dda93da9771027344d706d3c37c7401fb2858d96009",
  "BASE_OTHERS.ability": "59ef20417ce626b1d81eab170227aa73b4d6d1040ddc2f3ac8c7e8e3d8b3a5a8",
  "BASE_OTHERS.growth": "b04f11132d4d5e76f3059519aadda9a9b4b2ec17fa4bd8f5fcbe128c4b1f7634",
  "BASE_OTHERS.off": "535b3fd08b01ec15b3382ee9fcdaaf8ae6111ae7c3c4193c2ba4ef1e8832fdbb",
  "BASE_RATINGS.draftClass": "f829b44f2b9ce0515a66d61e1ea1cfc536364550703e6b4199e6f782343aafe7",
  "BASE_RATINGS.league": "faad27cb613ec7d26813e637ee6b5e6545c76baf9cbb0f254494485e67c28296",
  "BEFORE.draftClass": "7d700661e5fc0fdcdb9b1fe35847c488d84a5f84bcec58d48a0e0b4f014ad7a1",
  "BEFORE.draftClass2": "98f8d8f420c7e6f0f8a8090b03766b9355b256fd5788fe9f5275a19e3c336bb5",
  "BEFORE.league": "9e311f27a7af1eac606c334e99d4e5dde7e34887a6f0634807e8daf857b81826",
  "BEFORE.league2": "e1f146336aa11fc876780300bc30c4ffbdb58c9e4adbaeea816e92a9d6e73102",
  "MAIN.off": "7d700661e5fc0fdcdb9b1fe35847c488d84a5f84bcec58d48a0e0b4f014ad7a1",
  "MAIN.on": "468188c753c046f65ccaf2147d0a12c814f92592ca1230afc448c6a5ed43aabf",
  "WITH_GROWTH.draftClass": "25eb4becb38633d80f421bdbdf686a5ac8677d1987fcb477af9f58d9d20dbcaf",
  "WITH_GROWTH.draftClass2": "3cb81c69e8fed270053a409658e5bf9530a25b12262937510bd6409fe0b01901",
  "WITH_RECORDS.draftClass": "468188c753c046f65ccaf2147d0a12c814f92592ca1230afc448c6a5ed43aabf",
  "WITH_RECORDS.draftClass2": "a1985903b1bf83ccc1c6cb03735c3d20bda995aa871d5dda98189486baf66d5a",
  "WITH_RECORDS.league": "4ba53124b27511769053ffa9e75e261dce448ad074ff98d5a71b90142382f123",
  "WITH_RECORDS.league2": "6dcfbff76aec805d391492e3cf47e7f4dcc2678fbe5ed0a14143605971d25036",
  // The committed stand-in league file's states (`pinFile`, `pinPersonalityFile`), after `standin-personality`.
  "FILE.atV1": "3cbd27395261644492cca25faac351adf82d2e4f8706b21cf3044c3257219b04",
  "FILE.atV2": "3e481525a68ff19f0fa1ffc48aa6a4a4c1d646cf5fc0dbc0ad6cbc6caed4a2ac",
  "FILE.beforeNames": "0789a63cbab86ed0db1da637cad623c7cf27138bb58ac88e458ed79d44dc6e67",
  "FILE.beforeOfficials": "d0b908bbd5ca4a5dcf0edf5ed6f5c0e76e289b138dbf8a0ec358e413d9b1fa0f",
  "FILE.beforeRecords": "218fe0771c047f071ca944eb739e133f6c956ebc3754ca5b93efe5d582ef3cb7",
  "FILE.committed": "d23f279ca18ffc13aa00cd5efee2da04cc2506fc2e5b98caee0a8de831fb500b",
};
