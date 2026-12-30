import { SYDNEY } from "../cities/sydney.ts";
import type { SafetyMetric } from "@/lib/map-store";
import type { SafetyCounts } from "@/lib/suburb-types";

/**
 * Below this many Census 2021 usual residents a per-1,000 rate swings on a
 * handful of incidents (Barangaroo, Eastern Creek), so it is shown as counts
 * only and never ranked or coloured.
 */
export const MIN_POP = 1000;

/** Homicide, sexual offences, non-DV assault, assault on police, robbery, theft from person. */
export function violenceCount(c: SafetyCounts): number {
  return (
    c.homicide +
    c.sexualAssault +
    c.otherSexual +
    c.assaultNonDv +
    c.assaultPolice +
    c.robbery +
    c.stealFromPerson
  );
}

/** Break-and-enter, theft from home or vehicle, stolen vehicles, malicious damage. */
export function propertyCount(c: SafetyCounts): number {
  return (
    c.breakEnterDwelling +
    c.stealFromDwelling +
    c.stealFromVehicle +
    c.motorVehicleTheft +
    c.maliciousDamage
  );
}

export function domesticCount(c: SafetyCounts): number {
  return c.assaultDv;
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

export const VISITOR_HUB_IDS: ReadonlySet<string> = new Set(SYDNEY.visitorHubs);
