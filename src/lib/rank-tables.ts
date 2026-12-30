import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { Rank } from "@/lib/rank-sentence";
import type { Suburb } from "@/lib/suburb-types";

export const SAFETY_METRICS: readonly SafetyMetric[] = ["all", "violence", "property", "domestic"];

/** Rank 1 is always the lowest value. Ties break on id so the order is stable. */
function rankMap(rows: { id: string; value: number }[]): Map<string, Rank> {
  const sorted = [...rows].sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  const of = sorted.length;
  const map = new Map<string, Rank>();
  sorted.forEach((row, i) => {
    map.set(row.id, { rank: i + 1, of, value: row.value });
  });
  return map;
}

export function safetyRate(suburb: Suburb, metric: SafetyMetric): number | null {
  const s = suburb.safety;
  if (!s) return null;
  const value =
    metric === "violence"
      ? s.violencePer1000
      : metric === "property"
        ? s.propertyPer1000
        : metric === "domestic"
          ? s.domesticPer1000
          : s.allPer1000;
  return value == null ? null : value;
}

/** The value a layer colours a suburb by, or null when it is not ranked. */
export function layerValue(suburb: Suburb, layer: Choropleth, metric: SafetyMetric): number | null {
  if (layer === "safety") return safetyRate(suburb, metric);
  if (layer === "housing")
    return suburb.housing?.ranked === false ? null : (suburb.housing?.medianWeeklyRent ?? null);
  if (layer === "transit") return suburb.transit.walkPct > 0 ? suburb.transit.walkPct : null;
  return suburb.backgrounds?.pctBornAustralia ?? null;
}

export type RankTables = {
  /** Ranked rows for one layer, lowest value first. */
  sorted: (layer: Choropleth, metric: SafetyMetric) => { id: string; rank: Rank }[];
  rank: (id: string, layer: Choropleth, metric: SafetyMetric) => Rank | undefined;
};

/** Every layer's ranking over one list of suburbs, built once. */
export function buildRankTables(suburbs: readonly Suburb[]): RankTables {
  const build = (layer: Choropleth, metric: SafetyMetric) =>
    rankMap(
      suburbs.flatMap((s) => {
        const value = layerValue(s, layer, metric);
        return value == null ? [] : [{ id: s.id, value }];
      }),
    );
  const safety = Object.fromEntries(SAFETY_METRICS.map((m) => [m, build("safety", m)])) as Record<
    SafetyMetric,
    Map<string, Rank>
  >;
  const tables: Record<Exclude<Choropleth, "safety">, Map<string, Rank>> = {
    housing: build("housing", "all"),
    transit: build("transit", "all"),
    backgrounds: build("backgrounds", "all"),
  };
  const table = (layer: Choropleth, metric: SafetyMetric) =>
    layer === "safety" ? safety[metric] : tables[layer];
  return {
    rank: (id, layer, metric) => table(layer, metric).get(id),
    sorted: (layer, metric) =>
      [...table(layer, metric)]
        .map(([id, rank]) => ({ id, rank }))
        .sort((a, b) => a.rank.rank - b.rank.rank),
  };
}
