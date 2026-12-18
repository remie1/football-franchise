/** The playing-time command's arguments (ADR-097 step 0); `main.ts` runs them. */
import { assertRulesAct, readAgingFlag, settleAging, type AgingFlags, type AgingSwitches } from "../season/agingFlags.js";
import { assertMoneyActs, readMoneyFlag, settleMoney, withInjuryRecord, withTradesOn, type MoneyFlags, type MoneySwitches } from "../season/moneyFlags.js";
import { isCareerArm, seedOf, type CareerArm } from "../season/careerCheckRun.js";

export interface Args {
  readonly league: string;
  readonly seasons: number;
  readonly arm: CareerArm;
  readonly aging: AgingSwitches;
  /** The cap check's money flags, the trade market and the early classes on unless typed off (`withTradesOn`). */
  readonly money: MoneySwitches;
  readonly report: boolean;
  /** ADR-097 step 1: play with the weekly snap plan computed, or read the records that did. */
  readonly snapSharing: boolean;
  readonly seed?: string;
  readonly seeds?: readonly string[];
  readonly set: "tune" | "grade";
  readonly out: string;
}

export function parse(argv: readonly string[]): Args {
  let league: string | undefined, seed: string | undefined, set: string | undefined, index: number | undefined;
  let arm = "both", seasons = 6, report = false, snapSharing = false, out = "reports/playing-time";
  let seeds: string[] | undefined;
  const agingFlags: AgingFlags = {};
  const moneyFlags: MoneyFlags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      return v;
    };
    if (arg === "--") continue;
    else if (readAgingFlag(arg, next, agingFlags)) continue;
    else if (readMoneyFlag(arg, next, moneyFlags)) continue;
    else if (arg === "--league") league = next();
    else if (arg === "--seed") seed = next();
    else if (arg === "--seed-set") set = next();
    else if (arg === "--index") index = Number(next());
    else if (arg === "--arm") arm = next();
    else if (arg === "--seasons") seasons = Number(next());
    else if (arg === "--report") report = true;
    else if (arg === "--snap-sharing") snapSharing = true;
    else if (arg === "--seeds") seeds = next().split(",").filter(Boolean);
    else if (arg === "--out") out = next();
    else throw new SyntaxError(`unknown argument ${arg}`);
  }
  if (league === undefined) throw new SyntaxError("--league <file> is required (the stand-in league)");
  if (!Number.isInteger(seasons) || seasons < 1) throw new SyntaxError("--seasons must be a whole number, 1 or more");
  if (!isCareerArm(arm)) throw new SyntaxError(`unknown arm ${arm}: both, development, incumbent or form`);
  if (set !== undefined && set !== "tune" && set !== "grade") throw new SyntaxError("--seed-set is tune or grade");
  const money = settleMoney(withTradesOn(moneyFlags));
  const aging = settleAging(withInjuryRecord(agingFlags, money));
  assertRulesAct(aging, { development: true, injuries: arm !== "development" }, `the ${arm} arm`);
  assertMoneyActs(money, { injuries: arm !== "development" }, `the ${arm} arm`);
  const base = { league, seasons, arm, aging, money, report, snapSharing, set: (set ?? "tune") as "tune" | "grade", out };
  if (report) {
    if (seed !== undefined || index !== undefined) throw new SyntaxError("--report reads cached seeds: name them with --seed-set or --seeds a,b");
    return { ...base, ...(seeds ? { seeds } : {}) };
  }
  if (seed !== undefined && set !== undefined) throw new SyntaxError("give --seed or --seed-set with --index, not both");
  if (set !== undefined) {
    if (index === undefined) throw new SyntaxError("--seed-set needs --index <n> (one seed a process)");
    seed = seedOf(set as "tune" | "grade", index);
  }
  if (seed === undefined) throw new SyntaxError("give --seed <seed>, or --seed-set tune|grade --index <n>");
  return { ...base, seed };
}
