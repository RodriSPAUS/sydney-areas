import type { SafetyMetric } from "@/lib/map-store";
import type { SafetyCounts } from "@/lib/suburb-types";

/**
 * Below this many Census 2021 usual residents a per-1,000 rate swings on a
 * handful of incidents (Barangaroo, Eastern Creek), so it is shown as counts
 * only and never ranked or coloured.
 */
export const MIN_POP = 1000;

const sum = (c: SafetyCounts, keys: readonly (keyof SafetyCounts)[]) =>
  keys.reduce((total, key) => total + (c[key] ?? 0), 0);

/** Offences against a person, except domestic assault where police separate it. */
export function violenceCount(c: SafetyCounts): number {
  return sum(c, [
    "homicide",
    "sexualAssault",
    "otherSexual",
    "otherPerson",
    "assaultNonDv",
    "assault",
    "assaultPolice",
    "robbery",
    "stealFromPerson",
  ]);
}

/** Home burglary, theft from home or vehicle, stolen vehicles, damage. */
export function propertyCount(c: SafetyCounts): number {
  return sum(c, [
    "breakEnterDwelling",
    "unlawfulEntry",
    "stealFromDwelling",
    "stealFromVehicle",
    "motorVehicleTheft",
    "maliciousDamage",
  ]);
}

export function domesticCount(c: SafetyCounts): number {
  return c.assaultDv ?? 0;
}

/** Violence + property. Not domestic. Not retail. */
export function allCount(c: SafetyCounts): number {
  return violenceCount(c) + propertyCount(c);
}

export function metricCount(c: SafetyCounts, metric: SafetyMetric): number {
  if (metric === "violence") return violenceCount(c);
  if (metric === "property") return propertyCount(c);
  if (metric === "domestic") return domesticCount(c);
  return allCount(c);
}
