import census from "@/data/sydney/census.json";
import polygons from "@/data/sydney/polygons.json";
import rent from "@/data/sydney/rent.json";
import safety from "@/data/sydney/safety.json";
import stops from "@/data/sydney/transit-stops.json";
import transit from "@/data/sydney/transit.json";
import { SYDNEY } from "@/cities/sydney";
import { createCity } from "@/lib/city-model";

/** About 2 MB. Import only from Sydney routes and the server. */
export const sydney = createCity(SYDNEY, {
  census,
  polygons,
  rent,
  safety,
  stops,
  transit,
  loadLines: () => import("@/data/sydney/transit-lines.json"),
});
