/** `pnpm --filter game scenes`: given the wrong thing it says so, fails, and puts nothing in `public/`. */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const script = join(__dirname, "../scripts/scenes.mjs");
const pub = join(__dirname, "../public/scenes");
const temp = mkdtempSync(join(tmpdir(), "scenes-test-"));
afterAll(() => rmSync(temp, { recursive: true }));

/** Every file in `public/scenes/` with when it was written: the same before and after means nothing was copied. */
const inPlace = (): string[] => (existsSync(pub) ? (readdirSync(pub, { recursive: true }) as string[]).map((f) => `${f} ${statSync(join(pub, f)).mtimeMs}`).sort() : []);

function fails(args: string[], words: RegExp): void {
  const before = inPlace();
  const run = spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, INIT_CWD: temp } });
  expect(run.status).toBe(1);
  expect(run.stderr).toMatch(words);
  expect(run.stderr).not.toMatch(/\n\s+at /);   // plain words, no stack
  expect(inPlace()).toEqual(before);
}

describe("the pictures' script", () => {
  it("asks where the pictures are", () => fails([], /Say where the pictures are/));
  it("refuses a path that is not there", () => fails([join(temp, "nowhere.tar")], /There is nothing at/));
  it("refuses a folder with a wrong file", () => {
    mkdirSync(join(temp, "bad/office"), { recursive: true });
    writeFileSync(join(temp, "bad/office/office-day.jpg"), "not the picture");
    fails([join(temp, "bad")], /nothing was copied: .*office-day\.jpg/);
  });
  it("refuses a folder with no room in it", () => {
    mkdirSync(join(temp, "empty"));
    fails([join(temp, "empty")], /no rooms' pictures/);
  });
  it("refuses a file that is not a tar", () => {
    writeFileSync(join(temp, "broken.tar"), "not a tar ".repeat(200));
    fails([join(temp, "broken.tar")], /could not be unpacked/);
  });
});
