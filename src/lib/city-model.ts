/**
 * Joins one city's data files into what the app reads: suburbs, ranks, colour
 * bands and map features. Everything is compared within the city only.
 */
import type { Feature, FeatureCollection, LineString, MultiPolygon, Point, Polygon } from "geojson";
import type { CityConfig } from "@/cities/types";
import { buildBands, type Bands } from "@/lib/choropleth";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { Rank } from "@/lib/rank-sentence";
import { buildRankTables } from "@/lib/rank-tables";
import {
  allCount,
  domesticCount,
  MIN_POP,
  propertyCount,
  violenceCount,
} from "@/lib/safety-counts";
import type {
  AncestryShare,
  BBox,
  SafetyCounts,
  Suburb,
  SuburbTransit,
  TransitMode,
} from "@/lib/suburb-types";

type PolyGeom = Polygon | MultiPolygon;
type PolyFeature = Feature<PolyGeom, { id: string; name: string }> & { bbox: BBox };

type SafetyRow = {
  id: string;
  period12?: string;
  last12Months?: SafetyCounts;
  population?: number | null;
  populationYear?: string;
};

type CensusRow = {
  id: string;
  medianAge?: number | null;
  pctRenting?: number | null;
  pctFamiliesWithChildren?: number | null;
  pctBornAustralia?: number | null;
  topAncestries?: AncestryShare[];
  topLanguageOther?: string | null;
  medianWeeklyRent2021?: number | null;
  medianMortgageMonthly2021?: number | null;
};

type RentRow = {
  id: string;
  name?: string;
  medianWeeklyRent?: number | null;
  medianPurchase?: number | null;
  period?: string;
  postcode?: string;
  rentNote?: string;
  bondsNote?: string;
  rent1Br?: number | null;
  rent2Br?: number | null;
  rent3Br?: number | null;
  rentHouse?: number | null;
  rentFlat?: number | null;
  area?: string;
  byType?: { label: string; value: number }[];
  mixed?: boolean;
};

type TransitRow = {
  id: string;
  walkPct: number;
  inside: Partial<Record<TransitMode, number>>;
  stops: number[];
};

type Place = { name: string; mode: TransitMode; lat: number; lon: number };
type Lines = FeatureCollection<LineString>;

/** JSON imports are typed too narrowly to check here; scripts/check-data.mjs does. */
export type CityData = {
  census: { suburbs: unknown[] };
  polygons: { features: unknown[] };
  rent?: { suburbs: unknown[] };
  safety: { suburbs: unknown[] };
  stops: { places: unknown[] };
  transit: { suburbs: unknown[] };
  loadLines: () => Promise<{ default: unknown }>;
};

export type City = {
  config: CityConfig;
  suburbs: Suburb[];
  byId: Record<string, Suburb>;
  bands: Bands;
  sorted: ReturnType<typeof buildRankTables>["sorted"];
  rank: (id: string, layer: Choropleth, metric?: SafetyMetric) => Rank | undefined;
  geometry: (id: string) => PolyGeom | undefined;
  suburbsGeoJSON: () => FeatureCollection<PolyGeom>;
  transitPointsGeoJSON: () => FeatureCollection<Point>;
  loadTransitLines: () => Promise<Lines | null>;
};

const indexById = <T extends { id: string }>(rows: unknown[] | undefined) =>
  new Map(((rows ?? []) as T[]).map((row) => [row.id, row]));

function clampPersonPct(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < 0 || value > 100) return null;
  return value;
}

function per1000(count: number, population: number | null | undefined): number | null {
  if (population == null || population < MIN_POP) return null;
  return Math.round((count / population) * 10000) / 10;
}

function safetyOf(row: SafetyRow | undefined, noDomestic?: boolean): Suburb["safety"] {
  if (!row) return undefined;
  const { last12Months: counts, population } = row;
  return {
    period12: row.period12,
    last12Months: counts,
    population,
    populationYear: row.populationYear,
    violencePer1000: counts ? per1000(violenceCount(counts), population) : null,
    propertyPer1000: counts ? per1000(propertyCount(counts), population) : null,
    allPer1000: counts ? per1000(allCount(counts), population) : null,
    domesticPer1000: counts && !noDomestic ? per1000(domesticCount(counts), population) : null,
  };
}

function householdsOf(row: CensusRow | undefined): Suburb["households"] {
  const pctRenting = clampPersonPct(row?.pctRenting);
  if (row?.medianAge == null || pctRenting == null) return undefined;
  return {
    medianAge: row.medianAge,
    pctRenting,
    pctFamiliesWithChildren: clampPersonPct(row.pctFamiliesWithChildren),
  };
}

/** Ancestry and language can be missing on their own: they come from another ABS file. */
function backgroundsOf(row: CensusRow | undefined): Suburb["backgrounds"] {
  const born = clampPersonPct(row?.pctBornAustralia);
  if (!row || born == null) return undefined;
  return {
    pctBornAustralia: born,
    topAncestries: (row.topAncestries ?? []).filter(
      (item) => typeof item.pct === "number" && item.pct >= 0 && item.pct <= 100,
    ),
    topLanguageOther: row.topLanguageOther || null,
  };
}

function housingOf(
  census: CensusRow | undefined,
  rent: RentRow | undefined,
  rankCensus: boolean,
): Suburb["housing"] {
  const rent2021 = census?.medianWeeklyRent2021 ?? null;
  const fromCensus: Suburb["housing"] =
    rent2021 == null
      ? undefined
      : {
          medianWeeklyRent: rent2021,
          medianWeeklyRent2021: rent2021,
          medianMortgageMonthly2021: census?.medianMortgageMonthly2021,
          source: "census-2021",
          period: "Census 2021",
          ranked: rankCensus,
        };
  if (rent?.mixed) {
    // With no figure by type either, the 2021 rent is all there is. Not ranked.
    if (!rent.byType?.length && fromCensus) return { ...fromCensus, mixed: true, ranked: false };
    const { medianWeeklyRent: _census, ...rest } = fromCensus ?? {};
    return {
      ...rest,
      source: "bonds",
      mixed: true,
      ranked: false,
      byType: rent.byType,
      period: rent.period,
    };
  }
  if (!rent || (rent.medianWeeklyRent == null && rent.medianPurchase == null)) return fromCensus;
  return {
    ...fromCensus,
    ...(rent.medianWeeklyRent != null ? { medianWeeklyRent: rent.medianWeeklyRent } : {}),
    ...(rent.medianPurchase != null ? { medianPurchase: rent.medianPurchase } : {}),
    source: rent.medianWeeklyRent != null ? "bonds" : fromCensus?.source,
    ranked: rent.medianWeeklyRent != null || rankCensus,
    ...(rent.area && rent.area !== rent.name ? { area: rent.area } : {}),
    byType: rent.byType,
    period: rent.period ?? fromCensus?.period,
    postcode: rent.postcode,
    rentNote: rent.bondsNote ?? rent.rentNote,
    medianWeeklyRent2021: rent2021,
    rent1Br: rent.rent1Br ?? null,
    rent2Br: rent.rent2Br ?? null,
    rent3Br: rent.rent3Br ?? null,
    rentHouse: rent.rentHouse ?? null,
    rentFlat: rent.rentFlat ?? null,
  };
}

function transitOf(row: TransitRow | undefined, places: Place[]): SuburbTransit {
  const names = (row?.stops ?? []).map((i) => ({ name: places[i].name, mode: places[i].mode }));
  const inside = row?.inside ?? {};
  const [rail, metro, busway, lightrail, ferry] = [
    inside.rail ?? 0,
    inside.metro ?? 0,
    inside.busway ?? 0,
    inside.lightrail ?? 0,
    inside.ferry ?? 0,
  ];
  return {
    rail,
    metro,
    busway,
    lightrail,
    ferry,
    total: rail + metro + busway + lightrail + ferry,
    walkPct: row?.walkPct ?? 0,
    modesNearby: [...new Set(names.map((stop) => stop.mode))],
    names,
  };
}

export function createCity(config: CityConfig, data: CityData): City {
  const features = data.polygons.features as PolyFeature[];
  const places = data.stops.places as Place[];
  const safety = indexById<SafetyRow>(data.safety.suburbs);
  const census = indexById<CensusRow>(data.census.suburbs);
  const rent = indexById<RentRow>(data.rent?.suburbs);
  const transit = indexById<TransitRow>(data.transit.suburbs);

  const suburbs: Suburb[] = features.map(({ bbox, properties: { id, name } }) => ({
    id,
    name,
    bbox,
    transit: transitOf(transit.get(id), places),
    safety: safetyOf(safety.get(id), config.noDomestic),
    households: householdsOf(census.get(id)),
    backgrounds: backgroundsOf(census.get(id)),
    housing: housingOf(census.get(id), rent.get(id), config.copy.bondRent?.rankCensus ?? true),
  }));
  const byId = Object.fromEntries(suburbs.map((s) => [s.id, s]));
  const featureById = new Map(features.map((f) => [f.properties.id, f]));
  const bands = buildBands(suburbs);
  const tables = buildRankTables(suburbs);

  let lines: Promise<Lines | null> | undefined;

  return {
    config,
    suburbs,
    byId,
    bands,
    sorted: tables.sorted,
    rank: (id, layer, metric = "all") => tables.rank(id, layer, metric),
    geometry: (id) => featureById.get(id)?.geometry,
    suburbsGeoJSON: () => ({
      type: "FeatureCollection",
      features: features.map((f) => {
        const { id, name } = f.properties;
        return {
          type: "Feature",
          id,
          properties: {
            id,
            name,
            bandAll: bands.safety.all.get(id) ?? null,
            bandViolence: bands.safety.violence.get(id) ?? null,
            bandProperty: bands.safety.property.get(id) ?? null,
            bandDomestic: bands.safety.domestic.get(id) ?? null,
            rentBand: bands.housing.get(id) ?? null,
            bornBand: bands.backgrounds.get(id) ?? null,
            transitBand: bands.transit.get(id) ?? null,
            // Faded only where a city has crime figures and this suburb has none.
            hasFigures:
              !bands.safety.all.size || Object.values(bands.safety).some((band) => band.has(id))
                ? 1
                : 0,
          },
          geometry: f.geometry,
        };
      }),
    }),
    transitPointsGeoJSON: () => ({
      type: "FeatureCollection",
      features: places.map(({ name, mode, lon, lat }) => ({
        type: "Feature",
        properties: { name, mode },
        geometry: { type: "Point", coordinates: [lon, lat] },
      })),
    }),
    /** Up to 1 MB, so it is its own chunk, fetched the first time Transit is shown. */
    loadTransitLines: () => {
      lines ??= data
        .loadLines()
        .then((mod) => mod.default as Lines)
        .catch(() => {
          lines = undefined;
          return null;
        });
      return lines;
    },
  };
}
