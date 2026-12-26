/**
 * DEPTH CHART → PERSONNEL PACKAGE.
 *
 * The other half of the template seam. A card names roles; this binds roles to the
 * players a team actually has, from the `depthChart` shape contracts already
 * defines on `Team` — so nothing new crosses a boundary and franchise's depth chart
 * is the input on day one of Phase 4.
 *
 * FALLBACKS ARE STATED, NOT IMPROVISED. Almost no team rosters a fullback any more,
 * so `FB` falls back to the second back and then to a tight end. That is a football
 * decision and it is written down as an ordered preference list rather than
 * happening inside an `??`. Exhausting the list throws — a 12-personnel card
 * against a roster with one tight end is a selection error, and selecting a card a
 * team cannot field is exactly the kind of thing that must not resolve quietly.
 */
import type { PlayerId, Position } from "@ff/contracts";
import { PersonnelUnavailableError } from "./errors.js";
import type {
  AnyDefensiveUnit,
  AnyOffensiveUnit,
  DefensePersonnel,
  DefenseRole,
  OffensePersonnel,
  OffenseRole,
} from "./roles.js";
import { DEFENSE_ROLES, OFFENSE_LINE_ROLES, SKILL_ROLES } from "./roles.js";

export type DepthChart = Readonly<Partial<Record<Position, readonly PlayerId[]>>>;

const OFFENSE_PREFERENCE: Readonly<Record<OffenseRole, readonly Position[]>> = {
  QB: ["QB"],
  LT: ["LT", "RT", "LG"],
  LG: ["LG", "RG", "C"],
  C: ["C", "LG", "RG"],
  RG: ["RG", "LG", "C"],
  RT: ["RT", "LT", "RG"],
  RB: ["RB", "FB"],
  FB: ["FB", "RB", "TE"],
  X: ["WR", "TE", "RB"],
  Z: ["WR", "TE", "RB"],
  SLOT: ["WR", "TE", "RB"],
  SLOT2: ["WR", "TE", "RB"],
  SLOT3: ["WR", "TE", "RB"],
  TE_Y: ["TE", "FB", "WR"],
  TE_U: ["TE", "FB", "WR"],
  TE_H: ["TE", "FB", "WR"],
};

const DEFENSE_PREFERENCE: Readonly<Record<DefenseRole, readonly Position[]>> = {
  DE_L: ["DE", "OLB", "DT"],
  DE_R: ["DE", "OLB", "DT"],
  DT_L: ["DT", "NT", "DE"],
  DT_R: ["DT", "NT", "DE"],
  NT: ["NT", "DT", "DE"],
  LB_W: ["OLB", "ILB", "MLB"],
  LB_M: ["MLB", "ILB", "OLB"],
  LB_S: ["OLB", "ILB", "MLB"],
  CB_L: ["CB", "FS", "SS"],
  CB_R: ["CB", "FS", "SS"],
  CB_N: ["CB", "SS", "FS"],
  CB_D: ["CB", "SS", "FS"],
  S_F: ["FS", "SS", "CB"],
  S_S: ["SS", "FS", "CB"],
};

/** The first man in the preferred lists who is not on the field yet; he is from here on. */
function take(chart: DepthChart, used: Set<string>, preference: readonly Position[]): PlayerId | undefined {
  for (const position of preference) {
    for (const player of chart[position] ?? []) {
      if (!used.has(String(player))) {
        used.add(String(player));
        return player;
      }
    }
  }
  return undefined;
}

/** Every role bound in the order given. A role nobody is left for throws, or stays absent for a reader that only shows the unit. */
function bind<R extends string>(
  roles: readonly R[],
  preference: Readonly<Record<R, readonly Position[]>>,
  chart: DepthChart,
  context: string,
  gaps: "THROW" | "LEAVE",
): Partial<Record<R, PlayerId>> {
  const used = new Set<string>();
  const unit: Partial<Record<R, PlayerId>> = {};
  for (const role of roles) {
    const player = take(chart, used, preference[role]);
    if (player !== undefined) unit[role] = player;
    else if (gaps === "THROW") {
      throw new PersonnelUnavailableError(
        `${context}: no available player for role ${role} ` +
          `(tried ${preference[role].join(", ")}; ${used.size} already on the field)`,
      );
    }
  }
  return unit;
}

/**
 * Allocation order is `SKILL_ROLES` order, then the line, then the quarterback —
 * fixed, so the same depth chart always produces the same package and personnel is
 * never a hidden source of variance across seeds.
 */
function offenseUnit(personnel: OffensePersonnel, chart: DepthChart, gaps: "THROW" | "LEAVE"): AnyOffensiveUnit {
  const order: readonly OffenseRole[] = [
    ...(SKILL_ROLES[personnel] as readonly OffenseRole[]),
    ...OFFENSE_LINE_ROLES,
    "QB",
  ];
  return bind(order, OFFENSE_PREFERENCE, chart, `offensive personnel ${personnel}`, gaps);
}

function defenseUnit(personnel: DefensePersonnel, chart: DepthChart, gaps: "THROW" | "LEAVE"): AnyDefensiveUnit {
  return bind(
    DEFENSE_ROLES[personnel] as readonly DefenseRole[],
    DEFENSE_PREFERENCE,
    chart,
    `defensive personnel ${personnel}`,
    gaps,
  );
}

export function buildOffensiveUnit(personnel: OffensePersonnel, chart: DepthChart): AnyOffensiveUnit {
  return offenseUnit(personnel, chart, "THROW");
}

export function buildDefensiveUnit(personnel: DefensePersonnel, chart: DepthChart): AnyDefensiveUnit {
  return defenseUnit(personnel, chart, "THROW");
}

/**
 * The same units for a reader that shows a lineup and plays nothing (ADR-109 D7): a role
 * nobody is left for is absent, where the units above throw.
 */
export function offenseOnPaper(personnel: OffensePersonnel, chart: DepthChart): AnyOffensiveUnit {
  return offenseUnit(personnel, chart, "LEAVE");
}

export function defenseOnPaper(personnel: DefensePersonnel, chart: DepthChart): AnyDefensiveUnit {
  return defenseUnit(personnel, chart, "LEAVE");
}
