import { BRISBANE } from "./brisbane.ts";
import { MELBOURNE } from "./melbourne.ts";
import { SYDNEY } from "./sydney.ts";
import type { CityConfig } from "./types.ts";

/** Settings only, no figures: safe to import on any page. */
export const CITIES: readonly CityConfig[] = [SYDNEY, MELBOURNE, BRISBANE];
export { BRISBANE, MELBOURNE, SYDNEY };
export type { CityConfig };

/** The layer a city's map opens on: not an empty one. */
export const defaultLayer = (city: CityConfig) => (city.crimePending ? "housing" : "safety");
