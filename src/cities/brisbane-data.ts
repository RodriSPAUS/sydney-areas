import census from "@/data/brisbane/census.json";
import polygons from "@/data/brisbane/polygons.json";
import rent from "@/data/brisbane/rent.json";
import safety from "@/data/brisbane/safety.json";
import stops from "@/data/brisbane/transit-stops.json";
import transit from "@/data/brisbane/transit.json";
import { BRISBANE } from "@/cities/brisbane";
import { createCity } from "@/lib/city-model";

/** About 1.8 MB. Import only from Brisbane routes and the server. */
export const brisbane = createCity(BRISBANE, {
  census,
  polygons,
  rent,
  safety,
  stops,
  transit,
  loadLines: () => import("@/data/brisbane/transit-lines.json"),
});
