/**
 * The Uvicus MCP tools: read-only views of the same suburb data the map uses.
 *
 * Built from a plain list of suburbs (not the bundled JSON) so tests can pass
 * fixtures. Every answer keeps the map's caveats: ranks are on this map, not
 * an official score, and each figure says where and when it is from.
 */
import { z } from "zod";
import { SYDNEY } from "../../cities/index.ts";
import {
  BACKGROUNDS_NOTE,
  HOUSING_CENSUS_NOTE,
  RENT_MIXED,
  RENT_MIXED_CENSUS,
  RENT_NOT_RANKED,
  SAFETY_DENOMINATOR_NOTE,
  SAFETY_TOO_FEW,
  SAFETY_VISITOR_NOTE,
} from "../copy.ts";
import { rankSentence } from "../rank-sentence.ts";
import { buildRankTables, SAFETY_METRICS } from "../rank-tables.ts";
import {
  allCount,
  domesticCount,
  MIN_POP,
  propertyCount,
  violenceCount,
} from "../safety-counts.ts";
import type { CityConfig } from "@/cities/types";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { Rank } from "@/lib/rank-sentence";
import type { Suburb } from "@/lib/suburb-types";
import { defineTool, type McpTool, ToolError } from "./protocol.ts";

export type DatasetMeta = {
  name: string;
  attribution: string;
  licence: string;
  sourceUrl?: string;
  period?: string;
  extractedAt?: string;
};

/** One city's figures, and where they came from. */
export type ToolCity = {
  config: CityConfig;
  suburbs: readonly Suburb[];
  datasets: readonly DatasetMeta[];
  /** Quarter of the sale prices, which lags the rent quarter. */
  salesPeriod?: string;
};

export type ToolContext = {
  siteUrl: string;
  /** The first is used when a call names no city. */
  cities: readonly ToolCity[];
};

const attribution = ({ agencies, copy }: CityConfig) =>
  `Uvicus (independent, not affiliated with ${agencies.notAffiliated}). ${copy.licences}`;

const NOT_ACROSS_CITIES =
  "Each city is ranked on its own and states record crime differently: never compare a rate or rank in one city with another.";

const RANK_NOTE =
  "rank 1 is the lowest value among suburbs ranked on this map; `of` is how many are ranked.";

function layerLabel(layer: Choropleth, { agencies, copy, crimeUnit }: CityConfig): string {
  if (layer === "safety")
    return `Recorded ${crimeUnit} per 1,000 Census 2021 residents, last 12 months (${agencies.crime})`;
  if (layer === "housing")
    return `Median weekly rent, AUD (${copy.bondRent ? `${copy.bondRent.source}${copy.bondRent.rankCensus ? ", else ABS Census 2021" : ""}` : "ABS Census 2021"})`;
  if (layer === "transit") return `% of the suburb near a stop. ${copy.transitNote}`;
  return "% of residents born in Australia (ABS Census 2021)";
}

/** Lower case, no accents or punctuation, single spaces: "St. Mary's" → "st marys". */
export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

type RankOut = { rank: number; of: number; value: number; sentence: string } | null;

/** Lookups and answers for one city. */
function cityReader({ config, suburbs, salesPeriod }: ToolCity, siteUrl: string) {
  const { copy } = config;
  const byId = new Map(suburbs.map((s) => [s.id, s]));
  const ranks = buildRankTables(suburbs);
  const names = suburbs.map((s) => ({ suburb: s, key: normalise(s.name) }));

  const hasCrime = suburbs.some((s) => s.safety?.last12Months);
  const url = (s: Suburb) => `${siteUrl}/${config.id}/suburb/${s.id}`;

  const rankOut = (layer: Choropleth, rank: Rank | undefined): RankOut =>
    rank ? { ...rank, sentence: rankSentence(layer, rank, config.crimeUnit) } : null;

  function search(query: string, limit: number): Suburb[] {
    const q = normalise(query);
    if (!q) return [];
    if (/^\d{4}$/.test(q)) {
      return suburbs
        .filter((s) => s.housing?.postcode === q)
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, limit);
    }
    const score = (key: string) =>
      key === q ? 0 : key.startsWith(q + " ") || key.startsWith(q) ? 1 : 2;
    return names
      .filter(({ key }) => key.includes(q))
      .sort((a, b) => score(a.key) - score(b.key) || a.key.localeCompare(b.key))
      .slice(0, limit)
      .map(({ suburb }) => suburb);
  }

  /** An id, or a name that matches exactly one suburb (or exactly by name). */
  function resolve(ref: string): Suburb {
    const direct = byId.get(ref.trim().toLowerCase());
    if (direct) return direct;
    const q = normalise(ref);
    const exact = names.filter(({ key }) => key === q);
    if (exact.length === 1) return exact[0].suburb;
    const hits = exact.length ? exact.map((e) => e.suburb) : search(ref, 6);
    if (hits.length === 1) return hits[0];
    if (!hits.length) {
      throw new ToolError(
        `No ${config.placeLine} suburb on this map matches "${ref}". Use search_suburbs to find the id and its city.`,
      );
    }
    const list = hits.map((s) => `${s.name} (${s.id})`).join(", ");
    throw new ToolError(`"${ref}" matches several suburbs: ${list}. Pass one id.`);
  }

  function safetyOut(s: Suburb) {
    const safety = s.safety;
    if (!safety?.last12Months) return null;
    const c = safety.last12Months;
    const { stealRetail: _retail, ...byOffence } = c;
    const notes = [copy.safetyDisclaimer, SAFETY_DENOMINATOR_NOTE];
    if (safety.population == null || safety.population < MIN_POP) notes.push(SAFETY_TOO_FEW);
    if (config.visitorHubs.includes(s.id)) notes.push(SAFETY_VISITOR_NOTE);
    return {
      period: safety.period12 ?? null,
      residents: safety.population ?? null,
      residentsSource: `ABS Census ${safety.populationYear ?? "2021"} usual residents`,
      per1000Residents: {
        all: safety.allPer1000 ?? null,
        violence: safety.violencePer1000 ?? null,
        property: safety.propertyPer1000 ?? null,
        domestic: safety.domesticPer1000 ?? null,
      },
      incidents: {
        all: allCount(c),
        violence: violenceCount(c),
        property: propertyCount(c),
        domestic: config.noDomestic ? null : domesticCount(c),
        byOffence,
      },
      ranks: Object.fromEntries(
        SAFETY_METRICS.map((m) => [m, rankOut("safety", ranks.rank(s.id, "safety", m))]),
      ) as Record<SafetyMetric, RankOut>,
      definitions: copy.safetyDefinitions,
      notes,
    };
  }

  function housingOut(s: Suburb) {
    const h = s.housing;
    if (!h) return null;
    const bonds = h.source === "bonds" ? copy.bondRent : null;
    return {
      medianWeeklyRentAud: h.medianWeeklyRent ?? null,
      source: bonds?.source ?? "ABS Census 2021",
      period: h.period ?? null,
      postcode: h.postcode ?? null,
      weeklyRentByDwellingAud: bonds
        ? {
            oneBedroom: h.rent1Br ?? null,
            twoBedroom: h.rent2Br ?? null,
            threeBedroom: h.rent3Br ?? null,
            house: h.rentHouse ?? null,
            flat: h.rentFlat ?? null,
            ...(h.byType ? { byDwelling: h.byType } : {}),
          }
        : null,
      coversArea: h.area ?? null,
      medianSalePriceAud: h.medianPurchase ?? null,
      salePeriod: h.medianPurchase != null ? (salesPeriod ?? null) : null,
      census2021: {
        medianWeeklyRentAud: h.medianWeeklyRent2021 ?? null,
        medianMortgageMonthlyAud: h.medianMortgageMonthly2021 ?? null,
      },
      rank: rankOut("housing", ranks.rank(s.id, "housing", "all")),
      notes: [
        h.mixed
          ? h.medianWeeklyRent != null
            ? RENT_MIXED_CENSUS
            : RENT_MIXED
          : (bonds?.note ?? HOUSING_CENSUS_NOTE),
        h.rentNote,
        h.ranked === false && !h.mixed ? RENT_NOT_RANKED : null,
      ].filter((n): n is string => Boolean(n)),
    };
  }

  function transitOut(s: Suburb) {
    const t = s.transit;
    return {
      pctWithin800mOfStop: t.walkPct,
      modesNearby: t.modesNearby,
      stopsInsideBoundary: {
        rail: t.rail,
        metro: t.metro,
        ...(config.modes.some(({ id }) => id === "busway") ? { busway: t.busway } : {}),
        lightRail: t.lightrail,
        ferry: t.ferry,
        total: t.total,
      },
      nearbyStops: t.names.slice(0, 12),
      rank: rankOut("transit", ranks.rank(s.id, "transit", "all")),
      notes: [copy.transitNote, copy.transitNoBus],
    };
  }

  function profile(s: Suburb) {
    return {
      id: s.id,
      name: s.name,
      city: config.id,
      url: url(s),
      safety: safetyOut(s),
      ...(hasCrime
        ? {}
        : { safetyNote: [copy.safetyMissing, config.crimePending?.url].filter(Boolean).join(" ") }),
      housing: housingOut(s),
      households: s.households ? { ...s.households, source: "ABS Census 2021" } : null,
      backgrounds: s.backgrounds
        ? {
            pctBornAustralia: s.backgrounds.pctBornAustralia,
            topAncestries: s.backgrounds.topAncestries,
            topLanguageOtherThanEnglish: s.backgrounds.topLanguageOther,
            rank: rankOut("backgrounds", ranks.rank(s.id, "backgrounds", "all")),
            notes: s.backgrounds.topAncestries.length ? [BACKGROUNDS_NOTE] : [],
          }
        : null,
      transit: transitOut(s),
      rankNote: RANK_NOTE,
      attribution: attribution(config),
    };
  }

  /** The headline figure per layer, for side-by-side answers. */
  function summary(s: Suburb) {
    const safetyRank = ranks.rank(s.id, "safety", "all");
    return {
      id: s.id,
      name: s.name,
      url: url(s),
      safetyAllPer1000: s.safety?.allPer1000 ?? null,
      safetyViolencePer1000: s.safety?.violencePer1000 ?? null,
      safetyPropertyPer1000: s.safety?.propertyPer1000 ?? null,
      safetyRank: rankOut("safety", safetyRank),
      safetyPeriod: s.safety?.period12 ?? null,
      medianWeeklyRentAud: s.housing?.medianWeeklyRent ?? null,
      rentSource: s.housing
        ? s.housing.source === "bonds"
          ? `${copy.bondRent?.agency} new bonds`
          : "Census 2021"
        : null,
      rentPeriod: s.housing?.period ?? null,
      ...(s.housing?.mixed
        ? { rentNote: s.housing.medianWeeklyRent != null ? RENT_MIXED_CENSUS : RENT_MIXED }
        : {}),
      rentRank: rankOut("housing", ranks.rank(s.id, "housing", "all")),
      medianAge: s.households?.medianAge ?? null,
      pctRenting: s.households?.pctRenting ?? null,
      pctFamiliesWithChildren: s.households?.pctFamiliesWithChildren ?? null,
      pctBornAustralia: s.backgrounds?.pctBornAustralia ?? null,
      pctWithin800mOfStop: s.transit.walkPct,
      transitModesNearby: s.transit.modesNearby,
    };
  }

  return { config, hasCrime, suburbs, byId, ranks, url, search, resolve, profile, summary };
}

export function buildTools(ctx: ToolContext): McpTool[] {
  const readers = ctx.cities.map((city) => cityReader(city, ctx.siteUrl));
  const ids = ctx.cities.map(({ config }) => config.id);
  const names = ctx.cities.map(({ config }) => config.placeLine).join(" or ");
  const fallback = ids[0];
  const readerFor = (id: string) => readers.find(({ config }) => config.id === id)!;

  const readOnly = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  };

  const suburbRef = z
    .string()
    .trim()
    .min(1)
    .max(80)
    .describe("Suburb id from search_suburbs (e.g. 'bondi'), or its exact name.");

  const cityRef = z
    .enum(ids as [string, ...string[]])
    .default(fallback)
    .describe(
      `City the suburb is in. Defaults to ${fallback}. Some names, such as Richmond, exist in more than one.`,
    );

  return [
    defineTool({
      name: "search_suburbs",
      title: "Search suburbs",
      description: `Find ${names} suburbs on the Uvicus maps by name (or part of a name) or, for Sydney, by 4-digit postcode. Returns each suburb's id and city to pass to get_suburb, compare_suburbs or links.`,
      input: z.object({
        query: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .describe("Suburb name, part of one, or a NSW postcode."),
        city: z
          .enum(ids as [string, ...string[]])
          .optional()
          .describe("Leave out to search every city."),
        limit: z.number().int().min(1).max(25).default(10),
      }),
      annotations: readOnly,
      run: ({ query, city, limit }) => {
        const exact = normalise(query);
        const hits = readers
          .filter(({ config }) => !city || config.id === city)
          .flatMap((reader) => reader.search(query, limit).map((suburb) => ({ reader, suburb })))
          // Exact names first, so one city's partial matches cannot crowd out another's.
          .sort(
            (a, b) =>
              Number(normalise(b.suburb.name) === exact) -
              Number(normalise(a.suburb.name) === exact),
          )
          .slice(0, limit);
        return {
          query,
          count: hits.length,
          suburbs: hits.map(({ reader, suburb }) => ({
            id: suburb.id,
            name: suburb.name,
            city: reader.config.id,
            postcode: suburb.housing?.postcode ?? null,
            url: reader.url(suburb),
          })),
        };
      },
    }),
    defineTool({
      name: "get_suburb",
      title: "Suburb profile",
      description: `Everything Uvicus has for one ${names} suburb: recorded crime (last 12 months, counts and per 1,000 residents; not yet available for Brisbane), weekly rent, Census 2021 households and backgrounds, and rail, busway, tram, light rail or ferry access, each with its rank among that city's suburbs, period and caveats. Ranks are not an official safety score.`,
      input: z.object({ suburb: suburbRef, city: cityRef }),
      annotations: readOnly,
      run: ({ suburb, city }) => {
        const reader = readerFor(city);
        return reader.profile(reader.resolve(suburb));
      },
    }),
    defineTool({
      name: "compare_suburbs",
      title: "Compare suburbs",
      description:
        "Headline figures for 2 to 4 suburbs of one city side by side: recorded crime per 1,000 residents (not yet available for Brisbane), median weekly rent, Census 2021 age, renting and families, share born in Australia, and train, busway, tram or ferry access. Suburbs of different cities cannot be compared. Use get_suburb for the full detail and caveats of one suburb.",
      input: z.object({
        suburbs: z.array(suburbRef).min(2).max(4).describe("2 to 4 suburb ids or names."),
        city: cityRef,
      }),
      annotations: readOnly,
      run: ({ suburbs: refs, city }) => {
        const reader = readerFor(city);
        const picked = refs.map(reader.resolve);
        const unique = [...new Map(picked.map((s) => [s.id, s])).values()];
        if (unique.length < 2) throw new ToolError("Pass at least two different suburbs.");
        return {
          city,
          suburbs: unique.map(reader.summary),
          notes: [reader.config.copy.safetyDisclaimer, SAFETY_DENOMINATOR_NOTE, RANK_NOTE],
          attribution: attribution(reader.config),
        };
      },
    }),
    defineTool({
      name: "rank_suburbs",
      title: "Rank suburbs on one layer",
      description:
        "List one city's suburbs with the lowest or highest value on one map layer: safety (recorded crime per 1,000 residents; metric all, violence, property or domestic), housing (median weekly rent), transit (% within 800 m of a train, metro, busway, light rail, tram or ferry stop) or backgrounds (% born in Australia). Suburbs under 1,000 residents are not ranked for safety. Brisbane has no crime figures yet. This is a ranking on this map, not an official safety rating.",
      input: z.object({
        layer: z.enum(["safety", "housing", "transit", "backgrounds"]),
        city: cityRef,
        metric: z
          .enum(["all", "violence", "property", "domestic"])
          .default("all")
          .describe("Safety only. Ignored for other layers."),
        order: z.enum(["lowest", "highest"]).default("lowest"),
        limit: z.number().int().min(1).max(25).default(10),
      }),
      annotations: readOnly,
      run: ({ layer, city, metric, order, limit }) => {
        const { config, hasCrime, byId, ranks, url } = readerFor(city);
        if (layer === "safety" && metric === "domestic" && config.noDomestic) {
          throw new ToolError(`${config.name} police figures do not separate domestic assault.`);
        }
        const all = ranks.sorted(layer, metric);
        const rows = (order === "lowest" ? all : [...all].reverse()).slice(0, limit);
        return {
          city,
          layer,
          metric: layer === "safety" ? metric : null,
          measure: layerLabel(layer, config),
          order,
          rankedSuburbs: all.length,
          suburbs: rows.map(({ id, rank }) => {
            const s = byId.get(id)!;
            return { id, name: s.name, value: rank.value, rank: rank.rank, url: url(s) };
          }),
          notes: [
            RANK_NOTE,
            ...(layer === "safety" && !hasCrime ? [config.copy.safetyMissing] : []),
            ...(layer === "safety" ? [config.copy.safetyDisclaimer, SAFETY_DENOMINATOR_NOTE] : []),
            ...(layer === "transit" ? [config.copy.transitNoBus] : []),
            ...(layer === "backgrounds" ? [BACKGROUNDS_NOTE] : []),
          ],
          attribution: attribution(config),
        };
      },
    }),
    defineTool({
      name: "get_sources",
      title: "Sources, periods and licences",
      description:
        "Where every Uvicus figure comes from in each city, the period it covers, when it was extracted, its licence and its limits. Call this before quoting figures as current.",
      input: z.object({}),
      annotations: readOnly,
      run: () => ({
        about: `Uvicus is an independent set of suburb maps for ${ctx.cities.map(({ config }) => config.placeLine).join(" and ")}. ${NOT_ACROSS_CITIES}`,
        cities: ctx.cities.map(({ config, suburbs, datasets }) => ({
          city: config.id,
          about: config.copy.aboutIntro,
          suburbsOnMap: suburbs.length,
          datasets,
          method: config.copy.sources.map((line) => ({ layer: line.name, detail: line.detail })),
          attribution: attribution(config),
          map: `${ctx.siteUrl}/${config.id}`,
        })),
        website: ctx.siteUrl,
      }),
    }),
  ];
}

export const SERVER_INSTRUCTIONS = `Uvicus answers questions about Sydney, Melbourne and Brisbane suburbs from open data: recorded crime, weekly rent, who lives there (Census 2021), and train, metro, busway, light rail, tram and ferry access. Use search_suburbs to find an id and its city, get_suburb for one suburb, compare_suburbs for 2-4 in one city, rank_suburbs for top/bottom lists, get_sources for periods and licences. Calls without a city mean ${SYDNEY.name}: pass city "melbourne" or "brisbane" for the others. Brisbane crime figures are not available yet: say so, do not estimate them, and never read their absence as low crime or safety.

When you quote figures: say they rank suburbs on the Uvicus map and are not an official or live safety score; give the period; say whether rent is a median of new bonds or a Census 2021 figure, not today's advertised prices; say crime rates divide by 2021 residents, so busy centres read high. ${NOT_ACROSS_CITIES} Credit Uvicus and the agencies in "attribution", and link the suburb's url.`;
