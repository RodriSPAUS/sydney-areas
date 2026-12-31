import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { CityConfig } from "@/cities";
import { EmailSignup } from "@/components/email-signup";
import { SafetyMissing } from "@/components/safety-missing";
import { formatAud } from "@/lib/choropleth";
import { CityProvider, useCity } from "@/lib/city-context";
import type { City } from "@/lib/city-model";
import {
  BACKGROUNDS_NOTE,
  HOUSING_CENSUS_NOTE,
  RENT_MIXED,
  RENT_MIXED_CENSUS,
  RENT_NOT_RANKED,
  SAFETY_DENOMINATOR_NOTE,
  SAFETY_TOO_FEW,
  SAFETY_VISITOR_NOTE,
} from "@/lib/copy";
import { rankSentence } from "@/lib/rank-sentence";
import { allCount } from "@/lib/safety-counts";
import type { Suburb } from "@/lib/suburb-types";

/** Enough stops to be useful: central Melbourne has over 150 within 800 m. */
const MAX_STOPS = 40;

/** One plain sentence per figure we have, for the meta description. */
export function pageDescription(suburb: Suburb, city: CityConfig): string {
  const parts: string[] = [];
  const rate = suburb.safety?.allPer1000;
  if (rate != null)
    parts.push(`${rate} recorded violence and property ${city.crimeUnit} per 1,000 residents`);
  const rent = suburb.housing?.medianWeeklyRent;
  if (rent != null) {
    const what = suburb.housing?.mixed ? "Census 2021 median rent" : "median rent";
    parts.push(`${what} ${formatAud(rent)} a week`);
  }
  const born = suburb.backgrounds?.pctBornAustralia;
  if (born != null) parts.push(`${born}% born in Australia`);
  const lead = parts.length
    ? `${suburb.name}, ${city.placeLine}: ${parts.join(", ")}.`
    : `${suburb.name}, ${city.placeLine}.`;
  return `${lead} Ranked against other ${city.name} suburbs on open data from ${city.agencies.openData}.`;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-[11px] font-semibold tracking-wide text-primary uppercase">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function Big({ children }: { children: ReactNode }) {
  return <p className="text-2xl font-semibold tracking-tight tabular-nums">{children}</p>;
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted">{children}</p>;
}

function SafetySection({ suburb }: { suburb: Suburb }) {
  const { config, rank: rankOf } = useCity();
  const s = suburb.safety;
  if (!s?.last12Months) return <SafetyMissing config={config} className="text-muted" />;
  const incidents = allCount(s.last12Months);
  const rank = rankOf(suburb.id, "safety");
  return (
    <>
      {s.allPer1000 != null ? (
        <Big>
          {s.allPer1000}
          <span className="ml-1 text-sm font-medium text-muted">
            violence + property {config.crimeUnit} per 1,000 residents
          </span>
        </Big>
      ) : (
        <Big>
          {incidents.toLocaleString("en-AU")}
          <span className="ml-1 text-sm font-medium text-muted">recorded {config.crimeUnit}</span>
        </Big>
      )}
      <p className="text-muted">
        {incidents.toLocaleString("en-AU")} recorded {config.crimeUnit}
        {s.period12 ? `, ${s.period12}` : ""}
        {s.population ? `, ${s.population.toLocaleString("en-AU")} residents (Census 2021)` : ""}.
      </p>
      {rank ? (
        <p className="font-medium">{rankSentence("safety", rank, config.crimeUnit)}.</p>
      ) : (
        <p>{SAFETY_TOO_FEW}</p>
      )}
      {s.violencePer1000 != null ? (
        <p>
          Violence {s.violencePer1000} · Property {s.propertyPer1000 ?? "—"}
          {config.noDomestic ? "" : ` · Domestic assault ${s.domesticPer1000 ?? "—"}`} per 1,000
          residents.
        </p>
      ) : null}
      {config.visitorHubs.includes(suburb.id) ? <p>{SAFETY_VISITOR_NOTE}</p> : null}
      <Note>{config.copy.safetyDisclaimer}</Note>
      <Note>{SAFETY_DENOMINATOR_NOTE}</Note>
    </>
  );
}

function HousingSection({ suburb }: { suburb: Suburb }) {
  const h = suburb.housing;
  const hh = suburb.households;
  const { config, rank: rankOf } = useCity();
  const rank = rankOf(suburb.id, "housing");
  const bonds = h?.source === "bonds" ? config.copy.bondRent : null;
  const beds =
    bonds && h
      ? (
          [
            ["1 bed", h.rent1Br],
            ["2 bed", h.rent2Br],
            ["3 bed", h.rent3Br],
            ["House", h.rentHouse],
            ["Flat", h.rentFlat],
            ...(h.byType ?? []).map(({ label, value }) => [label, value]),
          ] as [string, number | null | undefined][]
        ).filter((row): row is [string, number] => row[1] != null)
      : [];
  if (!h && !hh) return <p className="text-muted">No rent or household figures for this suburb.</p>;
  return (
    <>
      {h?.medianWeeklyRent != null ? (
        <Big>
          {formatAud(h.medianWeeklyRent)}
          <span className="ml-1 text-sm font-medium text-muted">median weekly rent</span>
        </Big>
      ) : null}
      {h?.mixed ? <p>{h.medianWeeklyRent != null ? RENT_MIXED_CENSUS : RENT_MIXED}</p> : null}
      {rank ? <p className="font-medium">{rankSentence("housing", rank)}.</p> : null}
      {beds.length ? (
        <p>{beds.map(([label, value]) => `${label} ${formatAud(value)}`).join(" · ")}</p>
      ) : null}
      {h?.medianPurchase != null ? (
        <p>
          Median sale price {formatAud(h.medianPurchase)} ({config.copy.bondRent?.agency}).
        </p>
      ) : null}
      {hh ? <p>{householdLine(hh)}</p> : null}
      {h ? (
        <Note>
          {h.mixed && h.medianWeeklyRent == null
            ? `New bonds, ${h.period}. ${bonds?.credit}`
            : bonds
              ? `${bonds.note} ${h.area ? `Covers ${h.area}. ` : ""}${h.postcode ? `Postcode ${h.postcode}, ` : ""}${h.period ?? ""}.`
              : h.mixed
                ? "Australian Bureau of Statistics, Census 2021. CC BY 4.0."
                : HOUSING_CENSUS_NOTE}
          {h.ranked === false && !h.mixed ? ` ${RENT_NOT_RANKED}` : ""}
        </Note>
      ) : null}
    </>
  );
}

function householdLine(hh: NonNullable<Suburb["households"]>): string {
  const parts: string[] = [];
  if (hh.medianAge != null) parts.push(`Median age ${hh.medianAge}.`);
  if (hh.pctRenting != null) parts.push(`${hh.pctRenting}% of households rent.`);
  if (hh.pctFamiliesWithChildren != null)
    parts.push(`${hh.pctFamiliesWithChildren}% of families have children.`);
  return parts.length ? `${parts.join(" ")} (Census 2021)` : "";
}

function TransitSection({ suburb }: { suburb: Suburb }) {
  const t = suburb.transit;
  const { config, rank: rankOf } = useCity();
  const rank = rankOf(suburb.id, "transit");
  const label = Object.fromEntries(config.modes.map((mode) => [mode.id, mode.label]));
  const more = t.names.length - MAX_STOPS;
  return (
    <>
      <Big>
        {t.walkPct === 0
          ? `${config.copy.transitNone} stop within 800 m`
          : `${t.walkPct}% within 800 m of a stop`}
      </Big>
      {rank ? <p className="font-medium">{rankSentence("transit", rank)}.</p> : null}
      {t.names.length ? (
        <p>
          Nearby:{" "}
          {t.names
            .slice(0, MAX_STOPS)
            .map((stop) => `${stop.name} (${label[stop.mode]})`)
            .join(", ")}
          {more > 0 ? ` and ${more} more` : ""}.
        </p>
      ) : null}
      <Note>{config.copy.transitNote}</Note>
      <Note>{config.copy.transitNoBus}</Note>
    </>
  );
}

function BackgroundsSection({ suburb }: { suburb: Suburb }) {
  const b = suburb.backgrounds;
  const rank = useCity().rank(suburb.id, "backgrounds");
  if (!b) return <p className="text-muted">No Census 2021 ancestry figures for this suburb.</p>;
  return (
    <>
      <Big>
        {b.pctBornAustralia}%
        <span className="ml-1 text-sm font-medium text-muted">born in Australia</span>
      </Big>
      {rank ? <p className="font-medium">{rankSentence("backgrounds", rank)}.</p> : null}
      {b.topAncestries.length ? (
        <>
          <p>Top ancestries: {b.topAncestries.map((a) => `${a.name} ${a.pct}%`).join(", ")}.</p>
          <p>Most common language other than English: {b.topLanguageOther ?? "—"}.</p>
          <Note>{BACKGROUNDS_NOTE}</Note>
        </>
      ) : (
        <Note>ABS Census 2021.</Note>
      )}
    </>
  );
}

export function SuburbPage({ city, id }: { city: City; id: string }) {
  const { config } = city;
  const suburb = city.byId[id]!;
  const map = `/${config.id}` as const;
  return (
    <CityProvider city={city}>
      <main className="h-dvh overflow-y-auto bg-bg text-fg">
        <article className="mx-auto max-w-lg px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
          <p className="flex items-center justify-between text-sm">
            <Link to={map} className="font-medium text-primary underline-offset-2 hover:underline">
              ← {config.name} map
            </Link>
            <Link
              to="/about"
              className="text-muted underline-offset-2 hover:text-fg hover:underline"
            >
              About
            </Link>
          </p>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">{suburb.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {config.placeLine} · {config.crimePending ? "" : "crime, "}rent, transit and who lives
            there, ranked against other suburbs.
          </p>
          <p className="mt-4">
            <Link
              to={map}
              search={{ s: suburb.id }}
              className="inline-flex h-11 items-center rounded-xl bg-ink px-4 text-sm font-medium text-bg"
            >
              See {suburb.name} on the map
            </Link>
          </p>

          <Section title="Safety">
            <SafetySection suburb={suburb} />
          </Section>
          <Section title="Housing">
            <HousingSection suburb={suburb} />
          </Section>
          <Section title="Transit">
            <TransitSection suburb={suburb} />
          </Section>
          <Section title="Backgrounds">
            <BackgroundsSection suburb={suburb} />
          </Section>

          <EmailSignup
            suburbId={suburb.id}
            suburbName={suburb.name}
            className="mt-10 bg-surface shadow-[var(--shadow-border)]"
          />

          <p className="mt-10 text-xs text-muted">
            Independent map, not affiliated with {config.agencies.notAffiliated}.{" "}
            <Link to="/about" className="underline underline-offset-2">
              Sources and licences
            </Link>
            .
          </p>
        </article>
      </main>
    </CityProvider>
  );
}

export function SuburbNotFound({ city }: { city: CityConfig }) {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-3 bg-bg px-6 text-center text-fg">
      <h1 className="text-lg font-semibold">We don’t have that suburb</h1>
      <p className="text-sm text-muted">
        It may be outside {city.placeLine} or spelled differently.
      </p>
      <Link
        to={`/${city.id}`}
        className="text-sm font-medium text-primary underline-offset-2 hover:underline"
      >
        Search the map
      </Link>
    </main>
  );
}
