import { Link } from "@tanstack/react-router";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { LAYERS } from "@/components/layer-bar";
import { EmailSignup } from "@/components/email-signup";
import { SafetyMissing } from "@/components/safety-missing";
import { ShareButton } from "@/components/share-button";
import { formatAud, SAFETY_FILL } from "@/lib/choropleth";
import { useCity } from "@/lib/city-context";
import {
  BACKGROUNDS_NOTE,
  HOUSING_CENSUS_NOTE,
  RENT_MIXED,
  RENT_MIXED_CENSUS,
  RENT_NOT_RANKED,
  NO_DATA_LABEL,
  SAFETY_DENOMINATOR_NOTE,
  SAFETY_TOO_FEW,
  SAFETY_VISITOR_NOTE,
  SAFETY_WINDOW,
} from "@/lib/copy";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import { useMapStore } from "@/lib/map-store";
import { rankSentence } from "@/lib/rank-sentence";
import { metricCount } from "@/lib/safety-counts";
import type { SafetyBand, Suburb } from "@/lib/suburb-types";
import { cn } from "@/lib/utils";

const SECTION_ORDER: Choropleth[] = ["safety", "housing", "transit", "backgrounds"];

function Block({
  title,
  featured,
  children,
}: {
  title: string;
  featured?: boolean;
  children: ReactNode;
}) {
  if (featured) {
    return (
      <section>
        <h3 className="text-[11px] font-semibold tracking-wide text-primary uppercase">{title}</h3>
        <div className="mt-1.5 space-y-1 text-sm leading-snug text-fg">{children}</div>
      </section>
    );
  }
  return (
    <details className="group border-t border-border pt-1">
      <summary className="flex h-11 cursor-pointer list-none items-center justify-between text-[11px] font-semibold tracking-wide text-primary uppercase">
        {title}
        <ChevronDown
          className="size-4 text-muted transition-transform duration-150 group-open:rotate-180"
          strokeWidth={2}
          aria-hidden
        />
      </summary>
      <div className="space-y-1 pb-2 text-sm leading-snug text-fg">{children}</div>
    </details>
  );
}

function BandBar({ band }: { band: SafetyBand }) {
  return (
    <div className="flex h-2 overflow-hidden rounded-full" aria-hidden>
      {([5, 4, 3, 2, 1] as const).map((b) => (
        <span
          key={b}
          className={cn(
            "h-full flex-1 first:rounded-l-full last:rounded-r-full",
            b === band && "ring-2 ring-fg ring-inset",
          )}
          style={{ backgroundColor: SAFETY_FILL[b], opacity: b === band ? 1 : 0.45 }}
        />
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-bg px-3 py-2">
      <p className="text-[10px] tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-0.5 text-base font-semibold tracking-tight text-fg tabular-nums">{value}</p>
    </div>
  );
}

function rateLabel(value: number | null | undefined): string {
  return value == null ? "—" : String(value);
}

function personPctLabel(value: number | null | undefined): string {
  if (value == null || value < 0 || value > 100) return NO_DATA_LABEL;
  return `${value}%`;
}

function metricRate(suburb: Suburb, metric: SafetyMetric): number | null | undefined {
  const safety = suburb.safety;
  if (!safety) return null;
  if (metric === "violence") return safety.violencePer1000;
  if (metric === "property") return safety.propertyPer1000;
  if (metric === "domestic") return safety.domesticPer1000;
  return safety.allPer1000;
}

function headerNote(suburb: Suburb, layer: Choropleth): string {
  if (layer === "housing" && suburb.housing) {
    return suburb.housing.source === "bonds"
      ? `New bonds · ${suburb.housing.period ?? ""}`
      : "Census 2021 rent";
  }
  if (layer === "backgrounds")
    return suburb.backgrounds?.topAncestries.length
      ? "ABS Census 2021 · ancestry"
      : "ABS Census 2021";
  if (layer === "transit") return "Within a short walk";
  return suburb.safety?.period12
    ? `${SAFETY_WINDOW} · ${suburb.safety.period12}`
    : "Suburb boundary · ABS SAL 2021";
}

function SafetyBody({ suburb }: { suburb: Suburb }) {
  const safetyMetric = useMapStore((s) => s.safetyMetric);
  const { bands, config, rank } = useCity();
  const { copy } = config;
  const metricBand = bands.safety[safetyMetric].get(suburb.id);
  const sRank = rank(suburb.id, "safety", safetyMetric);
  const counts = suburb.safety?.last12Months;

  if (!suburb.safety || !counts) return <SafetyMissing config={config} className="text-muted" />;

  const incidents = metricCount(counts, safetyMetric);
  const population = suburb.safety.population;
  const rate = metricRate(suburb, safetyMetric);

  return (
    <>
      <div className="space-y-2">
        {rate != null ? (
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {rateLabel(rate)}
            <span className="ml-1 text-sm font-medium text-muted">/ 1,000 residents</span>
          </p>
        ) : (
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {incidents.toLocaleString("en-AU")}
            <span className="ml-1 text-sm font-medium text-muted">recorded {config.crimeUnit}</span>
          </p>
        )}
        <p className="text-xs text-muted">
          {rate != null
            ? `${incidents.toLocaleString("en-AU")} recorded ${config.crimeUnit}`
            : SAFETY_WINDOW}
          {suburb.safety.period12 ? ` · ${suburb.safety.period12}` : ""}
          {population ? ` · ${population.toLocaleString("en-AU")} residents (Census 2021)` : ""}
        </p>
        {metricBand ? (
          <>
            <BandBar band={metricBand} />
            {sRank ? (
              <p className="font-medium">{rankSentence("safety", sRank, config.crimeUnit)}</p>
            ) : null}
          </>
        ) : (
          <p className="font-medium">{SAFETY_TOO_FEW}</p>
        )}
        {config.visitorHubs.includes(suburb.id) ? (
          <p className="rounded-xl bg-bg px-3 py-2 text-xs text-fg">{SAFETY_VISITOR_NOTE}</p>
        ) : null}
        <p className="text-xs text-muted">{copy.safetyDisclaimer}</p>
      </div>
      <div className={cn("mt-2 hidden grid-cols-2 gap-2", rate != null && "md:grid")}>
        <Stat label="All / 1,000" value={rateLabel(suburb.safety.allPer1000)} />
        <Stat label="Violence / 1,000" value={rateLabel(suburb.safety.violencePer1000)} />
        <Stat label="Property / 1,000" value={rateLabel(suburb.safety.propertyPer1000)} />
        {config.noDomestic ? null : (
          <Stat label="Domestic / 1,000" value={rateLabel(suburb.safety.domesticPer1000)} />
        )}
      </div>
      <details className="group mt-2">
        <summary className="flex h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-fg">
          Recorded {config.crimeUnit}
          <ChevronDown
            className="size-4 text-muted transition-transform duration-150 group-open:rotate-180"
            strokeWidth={2}
            aria-hidden
          />
        </summary>
        <ul className="mt-2 divide-y divide-border">
          {config.offences.map(({ key, label }) => (
            <li key={key} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
              <span className="text-muted">{label}</span>
              <span className="tabular-nums text-fg">{counts[key] ?? 0}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">{SAFETY_DENOMINATOR_NOTE}</p>
        <p className="mt-2 text-xs text-muted">{copy.safetySheetNote}</p>
      </details>
    </>
  );
}

function HousingBody({ suburb }: { suburb: Suburb }) {
  const h = suburb.housing;
  const hh = suburb.households;
  const { config, rank } = useCity();
  const hRank = rank(suburb.id, "housing");
  if (!h && !hh) return <p className="text-muted">No rent or sale figure for this suburb.</p>;
  const bonds = h?.source === "bonds" ? config.copy.bondRent : null;
  const beds: { label: string; value: number }[] = [];
  if (bonds && h) {
    beds.push(...(h.byType ?? []));
    if (h.rent1Br != null) beds.push({ label: "1 bed", value: h.rent1Br });
    if (h.rent2Br != null) beds.push({ label: "2 bed", value: h.rent2Br });
    if (h.rent3Br != null) beds.push({ label: "3 bed", value: h.rent3Br });
  }
  const showHouseFlat = Boolean(bonds && h && (h.rentHouse != null || h.rentFlat != null));

  return (
    <>
      {h?.mixed && h.medianWeeklyRent != null ? (
        <p className="text-xs text-muted">{RENT_MIXED_CENSUS}</p>
      ) : null}
      {h?.medianWeeklyRent != null ? (
        <p className="text-2xl font-semibold tracking-tight tabular-nums">
          {formatAud(h.medianWeeklyRent)}
          <span className="ml-1 text-sm font-medium text-muted">/ week</span>
        </p>
      ) : h?.mixed ? (
        <p>{RENT_MIXED}</p>
      ) : (
        <p className="text-muted">No rent figure for this suburb.</p>
      )}
      {bonds && h && !h.mixed ? (
        <p className="text-sm text-muted">
          All dwellings{h.postcode ? ` · postcode ${h.postcode}` : ""}
          {h.area ? ` · ${h.area} together` : ""} · {h.period ?? ""}
        </p>
      ) : h && !h.mixed ? (
        <p className="text-muted">ABS Census 2021</p>
      ) : null}
      {h && !h.mixed ? (
        <p className="text-xs text-muted">{bonds ? bonds.note : HOUSING_CENSUS_NOTE}</p>
      ) : null}
      {h?.ranked === false && !h.mixed ? (
        <p className="text-xs text-muted">{RENT_NOT_RANKED}</p>
      ) : null}
      {hRank ? <p className="text-xs text-muted">{rankSentence("housing", hRank)}</p> : null}
      {hh ? (
        <>
          <div
            className={cn(
              "mt-2 grid gap-2",
              hh.pctFamiliesWithChildren == null ? "grid-cols-2" : "grid-cols-3",
            )}
          >
            <Stat
              label="Median age"
              value={hh.medianAge == null ? NO_DATA_LABEL : String(hh.medianAge)}
            />
            <Stat label="Renting" value={personPctLabel(hh.pctRenting)} />
            {hh.pctFamiliesWithChildren != null ? (
              <Stat label="With children" value={personPctLabel(hh.pctFamiliesWithChildren)} />
            ) : null}
          </div>
          <p className="text-xs text-muted">ABS Census 2021</p>
        </>
      ) : null}
      {h?.mixed && beds.length ? (
        <p className="text-sm text-muted">By dwelling type, new bonds · {h.period}</p>
      ) : null}
      {beds.length ? (
        <div className="mt-1 grid grid-cols-3 gap-2">
          {beds.map(({ label, value }) => (
            <Stat key={label} label={label} value={formatAud(value)} />
          ))}
        </div>
      ) : null}
      {showHouseFlat && h ? (
        <p>
          {h.rentHouse != null ? (
            <>
              House <span className="font-semibold tabular-nums">{formatAud(h.rentHouse)}</span>
            </>
          ) : null}
          {h.rentHouse != null && h.rentFlat != null ? " · " : null}
          {h.rentFlat != null ? (
            <>
              Flat <span className="font-semibold tabular-nums">{formatAud(h.rentFlat)}</span>
            </>
          ) : null}
        </p>
      ) : null}
      {h?.medianPurchase != null ? (
        <p>
          Median purchase{" "}
          <span className="font-semibold tabular-nums">{formatAud(h.medianPurchase)}</span>
          {bonds ? ` · ${bonds.agency} sales` : ""}
        </p>
      ) : null}
      {bonds && !h?.mixed && h?.medianWeeklyRent2021 != null ? (
        <p className="text-muted">Census 2021 median rent {formatAud(h.medianWeeklyRent2021)}</p>
      ) : null}
      {bonds ? <p className="text-xs text-muted">{bonds.scope}</p> : null}
      {h ? (
        <p className="text-xs text-muted">
          {bonds ? bonds.credit : "Australian Bureau of Statistics, Census 2021. CC BY 4.0."}
        </p>
      ) : null}
    </>
  );
}

function TransitBody({ suburb }: { suburb: Suburb }) {
  const transit = suburb.transit;
  const { config, rank: rankOf } = useCity();
  const rank = rankOf(suburb.id, "transit");
  const modes = config.modes
    .filter(({ id }) => transit.modesNearby.includes(id))
    .map(({ label }) => label);
  const shown = transit.names.slice(0, 12);
  const extra = transit.names.length - shown.length;
  const groups = config.modes
    .map(({ id, label }) => ({ mode: id, label, items: shown.filter((stop) => stop.mode === id) }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <p className="text-2xl font-semibold tracking-tight">
        {transit.walkPct === 0 ? (
          "No stop within a short walk"
        ) : (
          <span className="tabular-nums">{transit.walkPct}% within a short walk</span>
        )}
      </p>
      {modes.length ? <p className="text-sm text-muted">{modes.join(" · ")}</p> : null}
      {rank ? <p className="text-xs text-muted">{rankSentence("transit", rank)}</p> : null}
      {groups.map((group) => (
        <div key={group.mode}>
          <p className="text-[10px] tracking-wide text-muted uppercase">{group.label}</p>
          <ul className="mt-0.5">
            {group.items.map((stop) => (
              <li key={`${group.mode}-${stop.name}`}>{stop.name}</li>
            ))}
          </ul>
        </div>
      ))}
      {extra > 0 ? <p className="text-xs text-muted">+{extra} more</p> : null}
      <p className="text-xs text-muted">{config.copy.transitNote}</p>
      <p className="text-xs text-muted">{config.copy.transitNoBus}</p>
    </>
  );
}

function BackgroundsBody({ suburb }: { suburb: Suburb }) {
  const rank = useCity().rank(suburb.id, "backgrounds");
  if (!suburb.backgrounds) return <p className="text-muted">No Census 2021 ancestry figures.</p>;
  const { pctBornAustralia: born, topAncestries, topLanguageOther } = suburb.backgrounds;
  const bornOk = born != null && born >= 0 && born <= 100;
  return (
    <>
      {bornOk ? (
        <p className="text-2xl font-semibold tracking-tight tabular-nums">
          {born}% <span className="text-sm font-medium text-muted">born in Australia</span>
        </p>
      ) : (
        <p className="text-2xl font-semibold tracking-tight">{NO_DATA_LABEL}</p>
      )}
      {rank ? <p className="text-xs text-muted">{rankSentence("backgrounds", rank)}</p> : null}
      {topAncestries.length ? (
        <>
          <p>{topAncestries.map((a) => `${a.name} ${a.pct}%`).join(" · ")}</p>
          <p className="text-muted">Top language other than English: {topLanguageOther ?? "—"}</p>
          <p className="text-xs text-muted">{BACKGROUNDS_NOTE}</p>
        </>
      ) : null}
    </>
  );
}

export function SuburbSheet() {
  const { byId, config } = useCity();
  const selectedId = useMapStore((s) => s.selectedId);
  const selectSuburb = useMapStore((s) => s.selectSuburb);
  const choropleth = useMapStore((s) => s.choropleth);
  const setChoropleth = useMapStore((s) => s.setChoropleth);
  const suburb = selectedId ? byId[selectedId] : undefined;
  const open = Boolean(suburb);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [suburb?.id, choropleth]);

  const sections: { id: Choropleth; title: string; body: ReactNode }[] = suburb
    ? [
        { id: "safety", title: "Safety", body: <SafetyBody suburb={suburb} /> },
        { id: "housing", title: "Housing", body: <HousingBody suburb={suburb} /> },
        { id: "transit", title: "Transit", body: <TransitBody suburb={suburb} /> },
        { id: "backgrounds", title: "Backgrounds", body: <BackgroundsBody suburb={suburb} /> },
      ]
    : [];

  const ordered = [...sections].sort((a, b) => {
    if (a.id === choropleth) return -1;
    if (b.id === choropleth) return 1;
    return SECTION_ORDER.indexOf(a.id) - SECTION_ORDER.indexOf(b.id);
  });

  return (
    <aside
      aria-hidden={!open}
      className={cn(
        "pointer-events-none fixed z-40 flex flex-col bg-surface",
        "inset-x-0 bottom-0 max-h-[42vh] rounded-t-2xl shadow-[var(--shadow-sheet)]",
        "md:inset-y-0 md:right-0 md:left-auto md:h-full md:max-h-none md:w-[360px] md:rounded-none md:shadow-[var(--shadow-drawer)]",
        "transition-transform duration-[400ms] ease-[var(--ease-out)]",
        "motion-reduce:transition-none",
        open
          ? "pointer-events-auto translate-y-0 md:translate-x-0"
          : "translate-y-full md:translate-y-0 md:translate-x-full",
      )}
    >
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-border md:hidden" aria-hidden />
      {suburb ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <header className="flex items-start justify-between gap-3 px-5 pt-3 pb-2">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-fg">{suburb.name}</h2>
              <p className="text-xs text-muted">{headerNote(suburb, choropleth)}</p>
            </div>
            <div className="flex shrink-0 items-center">
              <ShareButton label="Share" />
              <button
                type="button"
                aria-label="Close"
                onClick={() => selectSuburb(null)}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-bg hover:text-fg"
              >
                <X className="size-5" strokeWidth={2} />
              </button>
            </div>
          </header>

          <div className="px-5 pb-2 md:hidden">
            <div
              role="radiogroup"
              aria-label="Map layer"
              className="flex gap-1 overflow-x-auto no-scrollbar"
            >
              {LAYERS.map(({ id, label }) => {
                const on = choropleth === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setChoropleth(id)}
                    className={cn(
                      "flex h-11 shrink-0 items-center rounded-xl px-2.5 text-xs font-medium whitespace-nowrap",
                      "transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96]",
                      on ? "bg-ink text-bg" : "bg-bg text-muted",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            ref={scroller}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {ordered.map((section) => (
              <Block key={section.id} title={section.title} featured={section.id === choropleth}>
                {section.body}
              </Block>
            ))}
            <p className="border-t border-border pt-3 text-sm">
              <Link
                to={`/${config.id}/suburb/$id`}
                params={{ id: suburb.id }}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Full page for {suburb.name} →
              </Link>
            </p>
            <EmailSignup suburbId={suburb.id} suburbName={suburb.name} />
          </div>
        </div>
      ) : null}
    </aside>
  );
}
