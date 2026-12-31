import type { ExpressionSpecification } from "maplibre-gl";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { SafetyBand, Suburb, TransitMode } from "@/lib/suburb-types";

/**
 * Colorblind-safe 5-class sequential fills. Darker = more of the mapped value.
 * Safety is orange-brown (no red/green). Housing / backgrounds
 * use quintiles so neighbouring suburbs do not wash into one mid-tone.
 */
export const SAFETY_FILL: Record<SafetyBand, string> = {
  5: "#F2E4CC",
  4: "#E0B06A",
  3: "#C67A3C",
  2: "#9A4A28",
  1: "#5C2418",
};

/** 1 = lowest rent (light), 5 = highest (dark). */
export const HOUSING_FILL: Record<SafetyBand, string> = {
  1: "#C5E4F5",
  2: "#5FA8D3",
  3: "#2171B5",
  4: "#0B4F86",
  5: "#06233F",
};

/** 1 = fewest families, 5 = most. */
export const FAMILIES_FILL: Record<SafetyBand, string> = {
  1: "#F0DCC0",
  2: "#D4A06A",
  3: "#B06830",
  4: "#7A3C16",
  5: "#3A1A08",
};

/** 1 = lowest share born in Australia, 5 = highest. */
export const BORN_AU_FILL: Record<SafetyBand, string> = {
  1: "#C6EDE6",
  2: "#5CBBAE",
  3: "#1A8A7C",
  4: "#0B5A50",
  5: "#022E2A",
};

/** 1 = lowest short-walk share (light), 5 = highest (dark). Not the safety ramp. */
export const TRANSIT_FILL: Record<SafetyBand, string> = {
  1: "#E7DFF2",
  2: "#C4B0DE",
  3: "#9674C4",
  4: "#6A45A0",
  5: "#3C2268",
};

export const HOUSING_LOW = HOUSING_FILL[1];
export const HOUSING_HIGH = HOUSING_FILL[5];
export const FAMILIES_LOW = FAMILIES_FILL[1];
export const FAMILIES_HIGH = FAMILIES_FILL[5];
export const BORN_AU_LOW = BORN_AU_FILL[1];
export const BORN_AU_HIGH = BORN_AU_FILL[5];
export const NEUTRAL_FILL = "#B0A89C";

function quintileBands(rows: { id: string; value: number }[]): Map<string, SafetyBand> {
  const sorted = [...rows].sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  const n = sorted.length;
  const map = new Map<string, SafetyBand>();
  sorted.forEach((row, i) => {
    const band = Math.min(5, Math.floor((i / Math.max(n, 1)) * 5) + 1) as SafetyBand;
    map.set(row.id, band);
  });
  return map;
}

/** Band 1 = most incidents (darkest). Band 5 = fewest. */
function safetyQuintileBands(rows: { id: string; value: number }[]): Map<string, SafetyBand> {
  const sorted = [...rows].sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  const n = sorted.length;
  const map = new Map<string, SafetyBand>();
  sorted.forEach((row, i) => {
    const band = Math.min(5, Math.floor((i / Math.max(n, 1)) * 5) + 1) as SafetyBand;
    map.set(row.id, band);
  });
  return map;
}

/** Suburbs that share one published figure must not fall either side of a cut. */
function shareTies(
  bands: Map<string, SafetyBand>,
  rows: { id: string; value: number }[],
): Map<string, SafetyBand> {
  const lowest = new Map<number, SafetyBand>();
  for (const { id, value } of rows) {
    const band = bands.get(id)!;
    lowest.set(value, Math.min(band, lowest.get(value) ?? 5) as SafetyBand);
  }
  return new Map(rows.map(({ id, value }) => [id, lowest.get(value)!]));
}

type Range = { min: number; max: number };

export type Bands = {
  safety: Record<SafetyMetric, Map<string, SafetyBand>>;
  housing: Map<string, SafetyBand>;
  transit: Map<string, SafetyBand>;
  backgrounds: Map<string, SafetyBand>;
  rentRange: Range;
  bornRange: Range;
};

function rangeOf(rows: { value: number }[]): Range {
  if (!rows.length) return { min: 0, max: 1 };
  const values = rows.map((row) => row.value);
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Quintiles for every layer, among one city's suburbs. */
export function buildBands(suburbs: readonly Suburb[]): Bands {
  const rows = (pick: (s: Suburb) => number | null | undefined) =>
    suburbs.flatMap((s) => {
      const value = pick(s);
      return value == null ? [] : [{ id: s.id, value }];
    });
  const rents = rows((s) => (s.housing?.ranked === false ? null : s.housing?.medianWeeklyRent));
  const born = rows((s) => s.backgrounds?.pctBornAustralia);
  const transit = quintileBands(rows((s) => s.transit.walkPct || null));
  for (const { id, transit: t } of suburbs) {
    const band = transit.get(id);
    if (band && band < 5 && t.modesNearby.length >= 2) transit.set(id, (band + 1) as SafetyBand);
  }
  return {
    safety: {
      all: safetyQuintileBands(rows((s) => s.safety?.allPer1000)),
      violence: safetyQuintileBands(rows((s) => s.safety?.violencePer1000)),
      property: safetyQuintileBands(rows((s) => s.safety?.propertyPer1000)),
      domestic: safetyQuintileBands(rows((s) => s.safety?.domesticPer1000)),
    },
    housing: shareTies(quintileBands(rents), rents),
    transit,
    backgrounds: quintileBands(born),
    rentRange: rangeOf(rents),
    bornRange: rangeOf(born),
  };
}

export const TRANSIT_MODE_COLOR: Record<TransitMode, string> = {
  rail: "#1C1917",
  metro: "#DB2777",
  busway: "#15803D",
  lightrail: "#C2410C",
  ferry: "#0369A1",
};

const BAND_PROP: Record<SafetyMetric, string> = {
  all: "bandAll",
  violence: "bandViolence",
  property: "bandProperty",
  domestic: "bandDomestic",
};

function discreteFill(prop: string, fills: Record<SafetyBand, string>): ExpressionSpecification {
  return [
    "case",
    ["==", ["typeof", ["get", prop]], "number"],
    [
      "match",
      ["get", prop],
      1,
      fills[1],
      2,
      fills[2],
      3,
      fills[3],
      4,
      fills[4],
      5,
      fills[5],
      NEUTRAL_FILL,
    ],
    NEUTRAL_FILL,
  ];
}

export function fillColorExpression(
  layer: Choropleth,
  metric: SafetyMetric = "all",
): ExpressionSpecification {
  if (layer === "safety") return discreteFill(BAND_PROP[metric], SAFETY_FILL);
  if (layer === "housing") return discreteFill("rentBand", HOUSING_FILL);
  if (layer === "transit") return discreteFill("transitBand", TRANSIT_FILL);
  return discreteFill("bornBand", BORN_AU_FILL);
}

export function formatAud(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function suburbFill(
  bands: Bands,
  id: string,
  layer: Choropleth,
  metric: SafetyMetric = "all",
): string {
  const [band, fills] =
    layer === "safety"
      ? [bands.safety[metric].get(id), SAFETY_FILL]
      : layer === "housing"
        ? [bands.housing.get(id), HOUSING_FILL]
        : layer === "transit"
          ? [bands.transit.get(id), TRANSIT_FILL]
          : [bands.backgrounds.get(id), BORN_AU_FILL];
  return band ? fills[band] : NEUTRAL_FILL;
}
