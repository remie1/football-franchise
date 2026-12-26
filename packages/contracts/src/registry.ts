/**
 * The attribute registry. Attributes are DATA, not fields — this is what makes
 * calibration's kill/merge/split recommendations a migration instead of a refactor.
 * Dev-time scaffolding; freezes for ship (Spec #1 §2).
 */
import type { AttrId, CoachAttrId, TraitId, PositionGroup } from "./ids.js";
import { attrId, coachAttrId, traitId } from "./ids.js";

export type AttrCategory = "physical" | "skill" | "mental" | "knowledge";

export interface AttributeDefinition {
  id: AttrId;
  name: string;
  description: string;
  positionGroups: PositionGroup[];
  category: AttrCategory;
  status: "active" | "deprecated";
  introducedIn: number;
  deprecatedIn?: number;
}

export interface AttributeRegistry {
  schemaVersion: number;
  attributes: Record<string, AttributeDefinition>;
}

export const ATTR_SCALE = { min: 0, max: 99 } as const;

export type AttributeMap = Partial<Record<string, number>>;

/** The ONLY sanctioned attribute read path. Never hard-code attribute fields. */
export function getAttr(map: AttributeMap, id: AttrId, fallback = 50): number {
  const v = map[id as unknown as string];
  return typeof v === "number" ? v : fallback;
}

export function setAttr(map: AttributeMap, id: AttrId, value: number): AttributeMap {
  const clamped = Math.max(ATTR_SCALE.min, Math.min(ATTR_SCALE.max, Math.round(value)));
  return { ...map, [id as unknown as string]: clamped };
}

/** Contributes Rating/5 to a roll, per the match design doc. */
export function attrMod(map: AttributeMap, id: AttrId, fallback = 50): number {
  return Math.round(getAttr(map, id, fallback) / 5);
}

const A = (
  id: string, name: string, groups: PositionGroup[], category: AttrCategory, description = ""
): AttributeDefinition => ({
  id: attrId(id), name, description, positionGroups: groups,
  category, status: "active", introducedIn: 1,
});

const ALL: PositionGroup[] = ["QB","RB","FB","WR","TE","OL","DL","LB","DB","ST"];
const SKILL: PositionGroup[] = ["RB","FB","WR","TE"];
const FRONT: PositionGroup[] = ["OL","DL"];

/** v0 registry, populated from match-engine.md §4. */
export const ATTRIBUTE_REGISTRY_V1: AttributeRegistry = {
  schemaVersion: 7,
  attributes: Object.fromEntries([
    // Universal
    A("speed","Speed",ALL,"physical"),
    A("acceleration","Acceleration",ALL,"physical"),
    A("agility","Agility",ALL,"physical"),
    A("strength","Strength",ALL,"physical"),
    A("stamina","Stamina",ALL,"physical","Recovery rate and fatigue resistance"),
    A("awareness","Awareness",ALL,"mental"),
    A("reaction","Reaction",ALL,"mental"),
    A("durability","Durability",ALL,"physical"),
    // QB
    A("footballIQ","Football IQ",["QB"],"knowledge"),
    A("decisionMaking","Decision Making",["QB"],"mental"),
    A("accuracy","Accuracy",["QB"],"skill"),
    A("armStrength","Arm Strength",["QB"],"physical"),
    A("touch","Touch",["QB"],"skill"),
    A("pocketPatience","Pocket Patience",["QB"],"mental"),
    A("poise","Poise",["QB"],"mental"),
    A("improvisation","Improvisation",["QB"],"skill"),
    A("release","Release",["QB"],"skill"),
    A("mobility","Mobility",["QB"],"physical"),
    // OL
    A("passBlock","Pass Block",["OL","TE","FB"],"skill"),
    A("runBlock","Run Block",["OL","TE","FB","WR"],"skill"),
    A("anchor","Anchor",["OL"],"physical"),
    A("footwork","Footwork",["OL"],"skill"),
    A("sustain","Sustain",["OL","TE","FB"],"skill"),
    A("pullSkill","Pulling",["OL"],"skill"),
    // DL
    A("passRush","Pass Rush",["DL","LB"],"skill"),
    A("runStuff","Run Stuff",["DL","LB"],"skill"),
    A("powerMove","Power Move",["DL","LB"],"skill"),
    A("finesseMove","Finesse Move",["DL","LB"],"skill"),
    A("firstStep","First Step",["DL","LB"],"physical"),
    A("blockShed","Block Shed",["DL","LB"],"skill"),
    A("pursuit","Pursuit",["DL","LB","DB"],"physical"),
    // LB / DB
    A("tackling","Tackling",["DL","LB","DB","ST"],"skill"),
    A("playRecognition","Play Recognition",["LB","DB"],"mental"),
    A("zoneCoverage","Zone Coverage",["LB","DB"],"skill"),
    A("manCoverage","Man Coverage",["LB","DB"],"skill"),
    A("instincts","Instincts",["LB","DB"],"mental"),
    A("press","Press",["DB"],"skill"),
    A("ballSkills","Ball Skills",["DB","WR","TE"],"skill"),
    // Receiving
    A("routeRunning","Route Running",["WR","TE","RB"],"skill"),
    A("releaseWR","Release",["WR","TE"],"skill"),
    A("catching","Catching",SKILL,"skill"),
    A("catchInTraffic","Catch in Traffic",SKILL,"skill"),
    A("spectacularCatch","Spectacular Catch",SKILL,"skill"),
    A("yac","YAC",SKILL,"skill"),
    // Rushing
    A("vision","Vision",["RB","FB"],"mental"),
    A("elusiveness","Elusiveness",["RB","WR","TE"],"skill"),
    A("power","Power",["RB","FB"],"physical"),
    A("ballSecurity","Ball Security",SKILL,"skill"),
    A("jumping","Jumping",["WR","TE","RB","DB","LB"],"physical","Vertical explosiveness; contested-catch and high-point term (ADR-003)"),
    A("patience","Patience",["RB"],"mental"),
    // Blocking-adjacent front
    A("gapDiscipline","Gap Discipline",FRONT.concat(["LB"]),"knowledge"),
    // Special teams (ADR-014). K, P and LS existed as positions with nothing describing them.
    A("kickPower","Kick Power",["ST"],"physical","Placekick distance"),
    A("kickAccuracy","Kick Accuracy",["ST"],"skill","Placekick precision, independent of leg"),
    A("puntPower","Punt Power",["ST"],"physical","Punt distance"),
    A("puntHangTime","Punt Hang Time",["ST"],"skill","Airtime — what makes a punt net rather than gross"),
    // Personality (Spec #14)
    A("volatility","Volatility",ALL,"mental","Rate morale moves in BOTH directions"),
    // ADR-068 step 2 / ADR-072. The quarterback's leash reads it first; pre-snap penalties later.
    // `introducedIn` is the schema version that added it (contracts.md §2): 4, not the helper's 1.
    { ...A("discipline","Discipline",ALL,"mental","Stays inside his coach's instructions when his own read says otherwise (ADR-072)"), introducedIn: 4 },
    // ADR-089 P19 (backlog 100). Step 7 reads it first: his own guess of the time a rusher he has
    // spotted needs to reach him (his clock).
    // ADR-089 P19r: it also carries his feel for whether he is outside the tackle box at the
    // hemmed-in pick (the owner's One rating answer, ADR-089 step 7).
    // ADR-089 P32: from `pocket-1.s7j` it also counts when a rusher reaches him, in the contest,
    // the second arrival and the dodge (P31's arrival_contest text).
    // `introducedIn` is the schema version that added it (contracts.md §2): 5, not the helper's 1.
    { ...A("pocketFeel","Pocket Feel",ALL,"mental","Judges how long a spotted rusher needs to reach him, whether he is outside the tackle box, and how well he slips a rusher who reaches him (ADR-089)"), introducedIn: 5 },
    // ADR-102 P1 (player personality, first part): three parts of his personality sheet, fixed for
    // life like volatility and discipline. Appended after pocketFeel, so every rating keeps its place.
    // `introducedIn` is the schema version that added them (contracts.md §2): 6, not the helper's 1.
    { ...A("footballIdentity","Football Identity",ALL,"mental","How much football is his whole life: low has a full life beyond it, high lives for it (ADR-102)"), introducedIn: 6 },
    { ...A("bodyControl","Body Control",ALL,"mental","Whose plan he trusts for his body: low the team's doctors and timing, high his own people and his own timing (ADR-102)"), introducedIn: 6 },
    { ...A("leadership","Leadership",ALL,"mental","How far his mood carries to others; his standing on the team sets the reach (ADR-102)"), introducedIn: 6 },
    // ADR-105 B5 (off-field marks, §11): hidden, fixed for life; appended after leadership, so every rating keeps its place.
    // `introducedIn` is the schema version that added it (contracts.md §2): 7, not the helper's 1.
    { ...A("offFieldRisk","Off-Field Risk",ALL,"mental","How likely he is to find trouble away from the field: low stays out of it (ADR-105)"), introducedIn: 7 },
  ].map((d) => [d.id as unknown as string, d])),
};

export interface TraitDefinition {
  id: TraitId;
  name: string;
  description: string;
  positionGroups: PositionGroup[];
}

export type TraitSet = ReadonlySet<string>;

const T = (id: string, name: string, groups: PositionGroup[], description = ""): TraitDefinition =>
  ({ id: traitId(id), name, description, positionGroups: groups });

export const TRAIT_REGISTRY_V1: Record<string, TraitDefinition> = Object.fromEntries([
  T("ballHawk","Ball Hawk",["DB","LB"]),
  T("clutch","Clutch",ALL),
  T("highMotor","High Motor",["DL","LB"]),
  T("passSwatter","Pass Swatter",["DL"]),
  T("pressSpecialist","Press Specialist",["DB"]),
  T("reliableHands","Reliable Hands",["WR","TE","RB"]),
  T("routeTechnician","Route Technician",["WR","TE"]),
  T("shutdown","Shutdown",["DB"]),
  T("powerRunner","Power Runner",["RB","FB"]),
  T("homeRunHitter","Home Run Hitter",["RB","WR"]),
  T("runStuffer","Run Stuffer",["DL","LB"]),
  T("quickTwitch","Quick Twitch",["DL"]),
  T("pocketAwareness","Pocket Awareness",["QB"]),
  T("improviser","Improviser",["QB"]),
  T("brickWall","Brick Wall",["OL"]),
  T("roadGrader","Road Grader",["OL"]),
].map((t) => [t.id as unknown as string, t]));

/** Registry migrations: how a kill/merge/split ships (Spec #1 §2). */
export type RegistryMigrationOp =
  | { op: "add"; attr: AttributeDefinition; defaultFrom?: { sources: AttrId[]; method: "mean" | "max" } }
  | { op: "deprecate"; id: AttrId }
  | { op: "rename"; from: AttrId; to: AttrId };

export interface RegistryMigration {
  fromVersion: number;
  toVersion: number;
  ops: RegistryMigrationOp[];
}

export function applyMigration(map: AttributeMap, m: RegistryMigration): AttributeMap {
  let out: AttributeMap = { ...map };
  for (const op of m.ops) {
    if (op.op === "rename") {
      const k = op.from as unknown as string;
      if (k in out) { out[op.to as unknown as string] = out[k]; delete out[k]; }
    } else if (op.op === "deprecate") {
      delete out[op.id as unknown as string];
    } else if (op.op === "add" && op.defaultFrom) {
      const vals = op.defaultFrom.sources
        .map((s) => out[s as unknown as string])
        .filter((v): v is number => typeof v === "number");
      if (vals.length) {
        out[op.attr.id as unknown as string] =
          op.defaultFrom.method === "max"
            ? Math.max(...vals)
            : Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
      }
    }
  }
  return out;
}

/**
 * ADR-003: adds `jumping` so the contested-catch formula (match-engine.md §11.3)
 * has the term the doc specifies on both sides of the roll. Existing rosters seed
 * from the mean of `spectacularCatch` and `ballSkills` until the attributes
 * pipeline derives it from combine vertical jump (a Family A source).
 */
export const MIGRATION_V1_TO_V2: RegistryMigration = {
  fromVersion: 1,
  toVersion: 2,
  ops: [{
    op: "add",
    attr: ATTRIBUTE_REGISTRY_V1.attributes["jumping"]!,
    defaultFrom: { sources: [attrId("spectacularCatch"), attrId("ballSkills")], method: "mean" },
  }],
};

/**
 * ADR-014: kicking attributes. `K`, `P` and `LS` existed as positions with nothing in the
 * registry describing what any of them could do, so the game loop's special teams ran on
 * `strength`/`accuracy`/`speed` — a 99-accuracy quarterback would have kicked like a
 * 99-accuracy kicker. `defaultFrom` reproduces exactly that interim mapping, so ratification
 * changes four strings in the engine's tunables and no behaviour.
 */
export const MIGRATION_V2_TO_V3: RegistryMigration = {
  fromVersion: 2,
  toVersion: 3,
  ops: [
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["kickPower"]!,
      defaultFrom: { sources: [attrId("strength")], method: "mean" } },
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["kickAccuracy"]!,
      defaultFrom: { sources: [attrId("accuracy")], method: "mean" } },
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["puntPower"]!,
      defaultFrom: { sources: [attrId("strength")], method: "mean" } },
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["puntHangTime"]!,
      // ADR-014 §E's table: hang time is a punter's skill, not raw leg. Seeded from
      // `accuracy`, not `strength` — the migration must match the ratified table.
      defaultFrom: { sources: [attrId("accuracy")], method: "mean" } },
  ],
};

/**
 * ADR-072 (ADR-068 step 2, ruling 2): adds `discipline`, every position, `mental` — whether a
 * player stays inside his coach's instructions when his own read says otherwise. The quarterback's
 * leash is its first reader.
 *
 * NO `defaultFrom`, deliberately. Nothing in the tree measures discipline, and seeding it from
 * `awareness` would tie the two together by construction. A map without it reads `getAttr`'s 50,
 * league average, until the attributes pipeline derives it (`attributes.md` §3's L3 menu names
 * pre-snap penalty rates as its source).
 */
export const MIGRATION_V3_TO_V4: RegistryMigration = {
  fromVersion: 3,
  toVersion: 4,
  ops: [{ op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["discipline"]! }],
};

/**
 * ADR-089 P19 (backlog 100): adds `pocketFeel`, every position, `mental`: how long a rusher he has
 * spotted needs to reach him. Step 7 is its first reader.
 *
 * NO `defaultFrom`, as `MIGRATION_V3_TO_V4`. Nothing in the tree measures it, and seeding it from
 * `pocketPatience`, `poise` or `awareness` would tie them together by construction. A map without it
 * reads `getAttr`'s 50, league average.
 */
export const MIGRATION_V4_TO_V5: RegistryMigration = {
  fromVersion: 4,
  toVersion: 5,
  ops: [{ op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["pocketFeel"]! }],
};

/**
 * ADR-102 P1 (player personality, first part): adds `footballIdentity`, `bodyControl` and
 * `leadership`, every position, `mental`, fixed for life. ADR-102's later steps are their readers.
 *
 * NO `defaultFrom`, as `MIGRATION_V3_TO_V4`. Nothing in the tree measures them, and seeding one from
 * another rating would tie them together by construction. A map without them reads `getAttr`'s 50.
 */
export const MIGRATION_V5_TO_V6: RegistryMigration = {
  fromVersion: 5,
  toVersion: 6,
  ops: [
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["footballIdentity"]! },
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["bodyControl"]! },
    { op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["leadership"]! },
  ],
};

/**
 * ADR-105 B5 (off-field marks, §11): adds `offFieldRisk`, every position, `mental`, fixed for life. Franchise's off-field
 * step is its one roller and reader: no man has it until that step first reads him, with its switch on.
 *
 * NO `defaultFrom`, as `MIGRATION_V3_TO_V4`: nothing in the tree measures it, and no real man's record may seed it (Q2 a,
 * Q4 b). A map without it reads `getAttr`'s 50.
 */
export const MIGRATION_V6_TO_V7: RegistryMigration = {
  fromVersion: 6,
  toVersion: 7,
  ops: [{ op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes["offFieldRisk"]! }],
};

/** Coach attributes live in a separate namespace (Spec #11 §3). */
export interface CoachAttributeDefinition {
  id: CoachAttrId; name: string; description: string;
  timescale: "game" | "season" | "career";
}
const C = (id: string, name: string, timescale: "game"|"season"|"career", description = ""):
  CoachAttributeDefinition => ({ id: coachAttrId(id), name, description, timescale });

export const COACH_ATTRIBUTE_REGISTRY_V1: Record<string, CoachAttributeDefinition> =
  Object.fromEntries([
    C("gamePlanning","Game Planning","game"),
    C("inGameAdjustment","In-Game Adjustment","game"),
    C("situationalJudgment","Situational Judgment","game"),
    C("playCalling","Play Calling","game"),
    C("schemeDesign","Scheme Design","game"),
    C("development","Development","season"),
    C("teaching","Teaching","season","Playbook install rate"),
    C("motivation","Motivation","season"),
    C("culture","Culture","season"),
    C("talentEvaluation","Talent Evaluation","season"),
    C("playerTrust","Player Trust","season","Engagement director: disclosure depth"),
    C("readAccuracy","Read Accuracy","season","Engagement director: report correctness"),
    C("intervention","Intervention","season"),
    C("staffDevelopment","Staff Development","career"),
    C("mediaHandling","Media Handling","career"),
    C("gravity","Gravity","career","Free-agent attraction"),
    C("politics","Politics","career"),
    C("trendReceptivity","Trend Receptivity","career","Owner/president: fashion appetite"),
    C("schemeOrthodoxy","Scheme Orthodoxy","career","HC: commitment to own system"),
    // ADR-081 G5: the end-of-season meeting's skills; every staff member carries them (one ruler).
    C("performanceAnalysis","Performance Analysis","season","Reading what happened"),
    C("forecasting","Forecasting","season","Reading what will happen"),
    C("capManagement","Cap Management","season","The team's own books: cap space, dead money, deal structure"),
    C("marketSense","Market Sense","season","What a player would fetch in a trade or cost on the open market"),
    C("nuance","Nuance","career","How well stated certainty matches being right, and how often it is volunteered"),
    // ADR-102 P2 (player personality, first part): every coach's edge, then three traits read only on
    // the president. Appended after the meeting's five, so every earlier skill keeps its place.
    C("edge","Edge","career","How demanding and abrasive he is: a unit accepts him or turns on him faster"),
    C("patience","Patience","career","President: how long he waits on a losing head coach or GM before firing"),
    C("handsOn","Hands-On","career","President: how often he steps into football decisions"),
    C("playersVoice","Players' Voice","career","President: how much the locker room weighs in his verdict on the head coach"),
  ].map((c) => [c.id as unknown as string, c]));
