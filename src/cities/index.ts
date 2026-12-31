import { MELBOURNE } from "./melbourne.ts";
import { SYDNEY } from "./sydney.ts";
import type { CityConfig } from "./types.ts";

/** Settings only, no figures: safe to import on any page. */
export const CITIES: readonly CityConfig[] = [SYDNEY, MELBOURNE];
export { MELBOURNE, SYDNEY };
export type { CityConfig };
