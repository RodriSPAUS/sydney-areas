import { formatAud } from "@/lib/choropleth";
import { useCity } from "@/lib/city-context";
import { rankSentence } from "@/lib/rank-sentence";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { Suburb } from "@/lib/suburb-types";

export function SuburbTooltip({
  suburb,
  layer,
  metric = "all",
  x,
  y,
}: {
  suburb: Suburb;
  layer: Choropleth;
  metric?: SafetyMetric;
  x: number;
  y: number;
}) {
  const { config, rank } = useCity();
  const sRank = rank(suburb.id, "safety", metric);
  const transitLine = (suburb: Suburb) => {
    const modes = config.modes
      .filter(({ id }) => suburb.transit.modesNearby.includes(id))
      .map(({ label }) => label);
    if (modes.length === 0) return `${config.copy.transitNone} within a short walk`;
    return modes.join(" · ");
  };

  const primary =
    layer === "safety"
      ? sRank
        ? `${sRank.value} / 1,000 residents`
        : suburb.safety?.last12Months
          ? "Counts only · no stable rate"
          : config.crimePending
            ? "Crime figures not available yet"
            : `No ${config.agencies.crime} extract`
      : layer === "housing"
        ? suburb.housing?.medianWeeklyRent != null
          ? `${formatAud(suburb.housing.medianWeeklyRent)} / week`
          : suburb.housing?.mixed
            ? "No single median"
            : "No rent figure in this extract"
        : layer === "transit"
          ? suburb.transit.walkPct === 0
            ? "No stop within a short walk"
            : `${suburb.transit.walkPct}% within a short walk`
          : suburb.backgrounds
            ? `${suburb.backgrounds.pctBornAustralia}% born in Australia`
            : "No Census 2021 ancestry figures";

  const secondary =
    layer === "safety"
      ? sRank
        ? rankSentence("safety", sRank, config.crimeUnit)
        : suburb.safety?.last12Months && suburb.safety.population
          ? "Fewer than 1,000 residents: too few for a stable rate"
          : config.crimePending
            ? "Grey does not mean safe or no crime"
            : "Boundary only"
      : layer === "housing"
        ? suburb.housing?.medianPurchase != null
          ? `Median purchase ${formatAud(suburb.housing.medianPurchase)}`
          : suburb.housing?.mixed
            ? suburb.housing.medianWeeklyRent != null
              ? "Census 2021 · not ranked"
              : "Rooms mixed in · figures by type only"
            : suburb.housing?.source === "bonds"
              ? `Postcode ${suburb.housing.postcode ?? ""} · ${suburb.housing.period ?? ""}`
              : suburb.housing
                ? "ABS Census 2021"
                : "Click for the name"
        : layer === "transit"
          ? transitLine(suburb)
          : suburb.backgrounds
            ? suburb.backgrounds.topAncestries.length
              ? `${suburb.backgrounds.topAncestries[0].name} ${suburb.backgrounds.topAncestries[0].pct}% · ${suburb.backgrounds.topLanguageOther ?? "—"}`
              : "ABS Census 2021"
            : "Click for the name";

  return (
    <div
      className="suburb-tooltip pointer-events-none absolute z-30 w-[228px] rounded-xl bg-surface px-3.5 py-3 shadow-[var(--shadow-border-hover)]"
      style={{ left: x, top: y }}
      role="status"
    >
      <p className="text-sm font-semibold tracking-tight text-fg">{suburb.name}</p>
      <p className="mt-1 text-sm text-fg">{primary}</p>
      <p className="mt-0.5 text-xs leading-snug text-muted">{secondary}</p>
      <p className="mt-2 text-[10px] tracking-wide text-subtle uppercase">
        Click for the full profile
      </p>
    </div>
  );
}
