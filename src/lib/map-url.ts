import type { Choropleth, SafetyMetric } from "@/lib/map-store";

export const LAYER_IDS = ["safety", "housing", "transit", "backgrounds"] as const;
export const METRIC_IDS = ["all", "violence", "property", "domestic"] as const;

export type MapSearch = {
  s?: string;
  layer?: Choropleth;
  metric?: SafetyMetric;
};

function readLayer(value: unknown): Choropleth | undefined {
  if (value === "safety") return "safety";
  if (value === "households" || value === "housing") return "housing";
  if (value === "backgrounds") return "backgrounds";
  if (value === "access" || value === "transit") return "transit";
  return undefined;
}

function readMetric(value: unknown): SafetyMetric {
  if (value === "street" || value === "violence") return "violence";
  if (value === "dwelling" || value === "property") return "property";
  if (value === "domestic") return "domestic";
  return "all";
}

/** `fallback` is the layer a city opens on; only other layers go in the URL. */
export function validateMapSearch(
  search: Record<string, unknown>,
  fallback: Choropleth = "safety",
): MapSearch {
  const next: MapSearch = {};
  if (typeof search.s === "string" && search.s.length > 0 && search.s.length < 80) {
    next.s = search.s;
  }
  const layer = readLayer(search.layer);
  if (layer && layer !== fallback) next.layer = layer;
  const metric = readMetric(search.metric);
  if ((layer ?? fallback) === "safety" && metric !== "all") next.metric = metric;
  return next;
}

export function searchFromState(
  state: { selectedId: string | null; choropleth: Choropleth; safetyMetric: SafetyMetric },
  fallback: Choropleth = "safety",
): MapSearch {
  const raw = {
    s: state.selectedId ?? undefined,
    layer: state.choropleth,
    ...(state.choropleth === "safety" ? { metric: state.safetyMetric } : {}),
  };
  return validateMapSearch(raw, fallback);
}

export function layerFromSearch(search: MapSearch, fallback: Choropleth = "safety"): Choropleth {
  return readLayer(search.layer) ?? fallback;
}

export function metricFromSearch(search: MapSearch): SafetyMetric {
  if ((readLayer(search.layer) ?? "safety") !== "safety") return "all";
  return readMetric(search.metric);
}
