import { APP_NAME } from "@/lib/copy";
import type { Choropleth } from "@/lib/map-store";

const LAYER_LABELS: Record<Choropleth, string> = {
  safety: "Safety",
  housing: "Housing",
  backgrounds: "Backgrounds",
  transit: "Transit",
};

/** "Bondi · Safety · Uvicus", or "Safety · Uvicus Melbourne" with nothing selected. */
export function shareTitle(
  suburbName: string | null | undefined,
  choropleth: Choropleth,
  cityName: string,
): string {
  const layer = LAYER_LABELS[choropleth];
  if (suburbName) return `${suburbName}, ${cityName} · ${layer} · ${APP_NAME}`;
  return `${layer} · ${APP_NAME} ${cityName}`;
}
