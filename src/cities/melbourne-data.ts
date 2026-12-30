import census from "@/data/melbourne/census.json";
import polygons from "@/data/melbourne/polygons.json";
import rent from "@/data/melbourne/rent.json";
import safety from "@/data/melbourne/safety.json";
import stops from "@/data/melbourne/transit-stops.json";
import transit from "@/data/melbourne/transit.json";
import { MELBOURNE } from "@/cities/melbourne";
import { createCity } from "@/lib/city-model";

/** About 1.5 MB. Import only from Melbourne routes and the server. */
export const melbourne = createCity(MELBOURNE, {
  census,
  polygons,
  rent,
  safety,
  stops,
  transit,
  loadLines: () => import("@/data/melbourne/transit-lines.json"),
});
