import { suburbs } from "@/data/suburbs";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { Rank } from "@/lib/rank-sentence";
import { buildRankTables } from "@/lib/rank-tables";

export type { Rank } from "@/lib/rank-sentence";
export { rankSentence } from "@/lib/rank-sentence";

export const rankTables = buildRankTables(suburbs);

export function safetyRank(id: string, metric: SafetyMetric): Rank | undefined {
  return rankTables.rank(id, "safety", metric);
}

export function layerRank(id: string, layer: Choropleth, metric: SafetyMetric): Rank | undefined {
  return rankTables.rank(id, layer, metric);
}
