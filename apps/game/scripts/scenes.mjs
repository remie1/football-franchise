/**
 * Puts the rooms' pictures where the game looks for them, `apps/game/public/scenes/`, after checking each
 * file against its list in `assets/scenes/`. The pictures are not in the repository (assets/scenes/README.md);
 * without them the game shows its screens on plain paper.
 *
 *   pnpm --filter game scenes -- <a place's pack, such as office-1.tar, or the folder it was unpacked to>
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const lists = fileURLToPath(new URL("../../../assets/scenes/", import.meta.url));
const pub = fileURLToPath(new URL("../public/scenes/", import.meta.url));
const given = process.argv.slice(2).find((a) => a !== "--");
if (given === undefined) {
  console.error("Say where the pictures are: pnpm --filter game scenes -- <a place's pack, such as office-1.tar, or the folder it was unpacked to>");
  process.exit(1);
}
const from = resolve(process.env.INIT_CWD ?? ".", given);   // pnpm runs this in apps/game; the path is as typed
if (!existsSync(from)) {
  console.error(`There is nothing at ${from}`);
  process.exit(1);
}

const unpacked = from.endsWith(".tar") ? mkdtempSync(join(tmpdir(), "scenes-")) : null;
let failed = false;
let found = 0;
try {
  if (unpacked !== null) {
    try { execFileSync("tar", ["-xf", from, "-C", unpacked], { stdio: "ignore" }); }
    catch { throw new Error(`${from} could not be unpacked: it is not a whole tar file`); }
  }
  const root = unpacked ?? from;
  for (const name of readdirSync(lists).filter((f) => f.endsWith(".json"))) {
    const { id, files } = JSON.parse(readFileSync(join(lists, name), "utf8"));
    const folder = basename(root) === id ? root : join(root, id);
    if (!existsSync(folder)) { console.log(`${id}: no folder of that name here, left as it is`); continue; }
    found++;
    const wrong = files.filter(({ file, sha256 }) => {
      const path = join(folder, file);
      return !existsSync(path) || createHash("sha256").update(readFileSync(path)).digest("hex") !== sha256;
    });
    if (wrong.length > 0) {
      failed = true;
      console.error(`${id}: ${wrong.length} of ${files.length} files are missing or are not the listed ones, so nothing was copied: ${wrong.map((f) => f.file).join(", ")}`);
      continue;
    }
    mkdirSync(join(pub, id), { recursive: true });
    for (const { file } of files) copyFileSync(join(folder, file), join(pub, id, file));
    console.log(`${id}: ${files.length} files in place (${Math.round(files.reduce((n, f) => n + f.bytes, 0) / 1e6)} MB)`);
  }
  if (found === 0) throw new Error(`There are no rooms' pictures in ${from}, so nothing was copied`);
} catch (e) {
  failed = true;
  console.error(e instanceof Error ? e.message : String(e));
} finally {
  if (unpacked !== null) rmSync(unpacked, { recursive: true });
}
process.exit(failed ? 1 : 0);
