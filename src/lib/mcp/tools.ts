/**
 * The Uvicus MCP tools: read-only views of the same suburb data the map uses.
 *
 * Built from a plain list of suburbs (not the bundled JSON) so tests can pass
 * fixtures. Every answer keeps the map's caveats: ranks are on this map, not
 * an official BOCSAR score, and each figure says where and when it is from.
 */
import { z } from "zod";
import {
  BACKGROUNDS_NOTE,
  HOUSING_CENSUS_NOTE,
  HOUSING_DCJ_NOTE,
  SAFETY_DENOMINATOR_NOTE,
  SAFETY_DISCLAIMER,
  SAFETY_TOO_FEW,
  SAFETY_VISITOR_NOTE,
  SOURCE_LINES,
  TRANSIT_NO_BUS,
  TRANSIT_NOTE,
} from "../copy.ts";
import { rankSentence } from "../rank-sentence.ts";
import { buildRankTables, SAFETY_METRICS } from "../rank-tables.ts";
import {
  allCount,
  domesticCount,
  MIN_POP,
  propertyCount,
  VISITOR_HUB_IDS,
  violenceCount,
} from "../safety-counts.ts";
import type { Choropleth, SafetyMetric } from "@/lib/map-store";
import type { Rank } from "@/lib/rank-sentence";
import type { SafetyCounts, Suburb } from "@/lib/suburb-types";
import { defineTool, type McpTool, ToolError } from "./protocol.ts";

export type DatasetMeta = {
  name: string;
  attribution: string;
  licence: string;
  sourceUrl?: string;
  period?: string;
  extractedAt?: string;
};

export type ToolContext = {
  suburbs: readonly Suburb[];
  siteUrl: string;
  datasets: readonly DatasetMeta[];
  /** DCJ sales quarter, which lags the rent quarter. */
  salesPeriod?: string;
};

export const ATTRIBUTION =
  "Uvicus (independent, not affiliated with ABS, BOCSAR, DCJ or TfNSW) on open data: BOCSAR (CC BY 3.0 AU), ABS Census 2021 and SAL boundaries (CC BY 4.0), NSW DCJ Rent and Sales Report (CC BY 4.0), Transport for NSW GTFS (CC BY).";

const RANK_NOTE =
  "rank 1 is the lowest value among suburbs ranked on this map; `of` is how many are ranked.";

const LAYER_LABEL: Record<Choropleth, string> = {
  safety: "Recorded incidents per 1,000 Census 2021 residents, last 12 months (BOCSAR)",
  housing: "Median weekly rent, AUD (DCJ new bonds by postcode, else Census 2021)",
  transit: "% of the suburb within 800 m of a rail, metro, light rail or ferry stop (TfNSW)",
  backgrounds: "% of residents born in Australia (ABS Census 2021)",
};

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

export function buildTools(ctx: ToolContext): McpTool[] {
  const { suburbs, siteUrl } = ctx;
  const byId = new Map(suburbs.map((s) => [s.id, s]));
  const ranks = buildRankTables(suburbs);
  const names = suburbs.map((s) => ({ suburb: s, key: normalise(s.name) }));

  const url = (s: Suburb) => `${siteUrl}/sydney/suburb/${s.id}`;

  const rankOut = (layer: Choropleth, rank: Rank | undefined): RankOut =>
    rank ? { ...rank, sentence: rankSentence(layer, rank) } : null;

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
        `No Greater Sydney suburb on this map matches "${ref}". Use search_suburbs to find the id.`,
      );
    }
    const list = hits.map((s) => `${s.name} (${s.id})`).join(", ");
    throw new ToolError(`"${ref}" matches several suburbs: ${list}. Pass one id.`);
  }

  function safetyOut(s: Suburb) {
    const safety = s.safety;
    if (!safety?.last12Months) return null;
    const c = safety.last12Months;
    const { stealRetail: _retail, ...byOffence } = c as SafetyCounts;
    const notes = [SAFETY_DISCLAIMER, SAFETY_DENOMINATOR_NOTE];
    if (safety.population == null || safety.population < MIN_POP) notes.push(SAFETY_TOO_FEW);
    if (VISITOR_HUB_IDS.has(s.id)) notes.push(SAFETY_VISITOR_NOTE);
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
        domestic: domesticCount(c),
        byOffence,
      },
      ranks: Object.fromEntries(
        SAFETY_METRICS.map((m) => [m, rankOut("safety", ranks.rank(s.id, "safety", m))]),
      ) as Record<SafetyMetric, RankOut>,
      definitions:
        "violence = homicide, sexual offences, non-DV assault, assault on police, robbery, theft from person; property = break and enter dwelling, theft from dwelling or vehicle, motor vehicle theft, malicious damage; all = violence + property; domestic = DV assault only. Retail theft is never counted.",
      notes,
    };
  }

  function housingOut(s: Suburb) {
    const h = s.housing;
    if (!h) return null;
    const dcj = h.source === "dcj";
    return {
      medianWeeklyRentAud: h.medianWeeklyRent ?? null,
      source: dcj ? "NSW DCJ Rent and Sales Report, new bonds by postcode" : "ABS Census 2021",
      period: h.period ?? null,
      postcode: h.postcode ?? null,
      weeklyRentByDwellingAud: dcj
        ? {
            oneBedroom: h.rent1Br ?? null,
            twoBedroom: h.rent2Br ?? null,
            threeBedroom: h.rent3Br ?? null,
            house: h.rentHouse ?? null,
            flat: h.rentFlat ?? null,
          }
        : null,
      medianSalePriceAud: h.medianPurchase ?? null,
      salePeriod: h.medianPurchase != null ? (ctx.salesPeriod ?? null) : null,
      census2021: {
        medianWeeklyRentAud: h.medianWeeklyRent2021 ?? null,
        medianMortgageMonthlyAud: h.medianMortgageMonthly2021 ?? null,
      },
      rank: rankOut("housing", ranks.rank(s.id, "housing", "all")),
      notes: [dcj ? HOUSING_DCJ_NOTE : HOUSING_CENSUS_NOTE, h.rentNote].filter((n): n is string =>
        Boolean(n),
      ),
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
        lightRail: t.lightrail,
        ferry: t.ferry,
        total: t.total,
      },
      nearbyStops: t.names.slice(0, 12),
      rank: rankOut("transit", ranks.rank(s.id, "transit", "all")),
      notes: [TRANSIT_NOTE, TRANSIT_NO_BUS],
    };
  }

  function profile(s: Suburb) {
    return {
      id: s.id,
      name: s.name,
      url: url(s),
      safety: safetyOut(s),
      housing: housingOut(s),
      households: s.households ? { ...s.households, source: "ABS Census 2021" } : null,
      backgrounds: s.backgrounds
        ? {
            pctBornAustralia: s.backgrounds.pctBornAustralia,
            topAncestries: s.backgrounds.topAncestries,
            topLanguageOtherThanEnglish: s.backgrounds.topLanguageOther,
            rank: rankOut("backgrounds", ranks.rank(s.id, "backgrounds", "all")),
            notes: [BACKGROUNDS_NOTE],
          }
        : null,
      transit: transitOut(s),
      rankNote: RANK_NOTE,
      attribution: ATTRIBUTION,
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
      rentSource: s.housing ? (s.housing.source === "dcj" ? "DCJ new bonds" : "Census 2021") : null,
      rentPeriod: s.housing?.period ?? null,
      rentRank: rankOut("housing", ranks.rank(s.id, "housing", "all")),
      medianAge: s.households?.medianAge ?? null,
      pctRenting: s.households?.pctRenting ?? null,
      pctFamiliesWithChildren: s.households?.pctFamiliesWithChildren ?? null,
      pctBornAustralia: s.backgrounds?.pctBornAustralia ?? null,
      pctWithin800mOfStop: s.transit.walkPct,
      transitModesNearby: s.transit.modesNearby,
    };
  }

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

  return [
    defineTool({
      name: "search_suburbs",
      title: "Search Greater Sydney suburbs",
      description:
        "Find Greater Sydney suburbs on the Uvicus map by name (or part of a name) or by 4-digit NSW postcode. Returns ids to pass to get_suburb, compare_suburbs or links.",
      input: z.object({
        query: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .describe("Suburb name, part of one, or a postcode."),
        limit: z.number().int().min(1).max(25).default(10),
      }),
      annotations: readOnly,
      run: ({ query, limit }) => {
        const hits = search(query, limit);
        return {
          query,
          count: hits.length,
          suburbs: hits.map((s) => ({
            id: s.id,
            name: s.name,
            postcode: s.housing?.postcode ?? null,
            url: url(s),
          })),
        };
      },
    }),
    defineTool({
      name: "get_suburb",
      title: "Suburb profile",
      description:
        "Everything Uvicus has for one Greater Sydney suburb: recorded crime (BOCSAR, last 12 months, counts and per 1,000 residents), weekly rent (NSW DCJ new bonds or Census 2021), Census 2021 households and backgrounds, and rail/metro/light rail/ferry access, each with its rank among suburbs on this map, period and caveats. Ranks are not an official safety score.",
      input: z.object({ suburb: suburbRef }),
      annotations: readOnly,
      run: ({ suburb }) => profile(resolve(suburb)),
    }),
    defineTool({
      name: "compare_suburbs",
      title: "Compare suburbs",
      description:
        "Headline figures for 2 to 4 Greater Sydney suburbs side by side: recorded incidents per 1,000 residents, median weekly rent, Census 2021 age, renting and families, share born in Australia, and train/ferry access. Use get_suburb for the full detail and caveats of one suburb.",
      input: z.object({
        suburbs: z.array(suburbRef).min(2).max(4).describe("2 to 4 suburb ids or names."),
      }),
      annotations: readOnly,
      run: ({ suburbs: refs }) => {
        const picked = refs.map(resolve);
        const unique = [...new Map(picked.map((s) => [s.id, s])).values()];
        if (unique.length < 2) throw new ToolError("Pass at least two different suburbs.");
        return {
          suburbs: unique.map(summary),
          notes: [SAFETY_DISCLAIMER, SAFETY_DENOMINATOR_NOTE, RANK_NOTE],
          attribution: ATTRIBUTION,
        };
      },
    }),
    defineTool({
      name: "rank_suburbs",
      title: "Rank suburbs on one layer",
      description:
        "List Greater Sydney suburbs with the lowest or highest value on one map layer: safety (recorded incidents per 1,000 residents; metric all, violence, property or domestic), housing (median weekly rent), transit (% within 800 m of a rail, metro, light rail or ferry stop) or backgrounds (% born in Australia). Suburbs under 1,000 residents are not ranked for safety. This is a ranking on this map, not an official safety rating.",
      input: z.object({
        layer: z.enum(["safety", "housing", "transit", "backgrounds"]),
        metric: z
          .enum(["all", "violence", "property", "domestic"])
          .default("all")
          .describe("Safety only. Ignored for other layers."),
        order: z.enum(["lowest", "highest"]).default("lowest"),
        limit: z.number().int().min(1).max(25).default(10),
      }),
      annotations: readOnly,
      run: ({ layer, metric, order, limit }) => {
        const all = ranks.sorted(layer, metric);
        const rows = (order === "lowest" ? all : [...all].reverse()).slice(0, limit);
        return {
          layer,
          metric: layer === "safety" ? metric : null,
          measure: LAYER_LABEL[layer],
          order,
          rankedSuburbs: all.length,
          suburbs: rows.map(({ id, rank }) => {
            const s = byId.get(id)!;
            return { id, name: s.name, value: rank.value, rank: rank.rank, url: url(s) };
          }),
          notes: [
            RANK_NOTE,
            ...(layer === "safety" ? [SAFETY_DISCLAIMER, SAFETY_DENOMINATOR_NOTE] : []),
            ...(layer === "transit" ? [TRANSIT_NO_BUS] : []),
            ...(layer === "backgrounds" ? [BACKGROUNDS_NOTE] : []),
          ],
          attribution: ATTRIBUTION,
        };
      },
    }),
    defineTool({
      name: "get_sources",
      title: "Sources, periods and licences",
      description:
        "Where every Uvicus figure comes from, the period it covers, when it was extracted, its licence and its limits. Call this before quoting figures as current.",
      input: z.object({}),
      annotations: readOnly,
      run: () => ({
        about:
          "Uvicus is an independent map of Greater Sydney suburbs. It is not affiliated with, or endorsed by, the ABS, BOCSAR, DCJ or TfNSW. Colours and ranks compare suburbs on this map; they are not a live risk score and not an official safety rating.",
        suburbsOnMap: suburbs.length,
        datasets: ctx.datasets,
        method: SOURCE_LINES.map((line) => ({ layer: line.name, detail: line.detail })),
        attribution: ATTRIBUTION,
        website: siteUrl,
      }),
    }),
  ];
}

export const SERVER_INSTRUCTIONS = `Uvicus answers questions about Greater Sydney suburbs from open data: recorded crime (BOCSAR), weekly rent (NSW DCJ new bonds by postcode, else ABS Census 2021), who lives there (Census 2021), and rail, metro, light rail and ferry access (TfNSW). Use search_suburbs to find an id, get_suburb for one suburb, compare_suburbs for 2-4, rank_suburbs for top/bottom lists, get_sources for periods and licences.

When you quote figures: say they rank suburbs on the Uvicus map and are not an official BOCSAR score or a live risk score; give the period; say rent is a postcode median of new bonds (or Census 2021), not today's advertised prices; say crime rates divide by 2021 residents, so busy centres read high. Credit "Uvicus, using BOCSAR, ABS, DCJ and TfNSW open data" and link the suburb's url.`;
