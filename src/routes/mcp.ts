/**
 * Public MCP endpoint: https://uvicus.com/mcp (Streamable HTTP, stateless).
 * Add it as a custom connector in an AI client to read suburb data.
 */
import { createFileRoute } from "@tanstack/react-router";
import { brisbane } from "@/cities/brisbane-data";
import { melbourne } from "@/cities/melbourne-data";
import { sydney } from "@/cities/sydney-data";
import brisbaneCensus from "@/data/brisbane/census.json";
import brisbaneRent from "@/data/brisbane/rent.json";
import melbourneCensus from "@/data/melbourne/census.json";
import melbourneRent from "@/data/melbourne/rent.json";
import melbourneSafety from "@/data/melbourne/safety.json";
import sydneyCensus from "@/data/sydney/census.json";
import sydneyRent from "@/data/sydney/rent.json";
import sydneySafety from "@/data/sydney/safety.json";
import { APP_NAME, SITE_URL } from "@/lib/copy";
import { createMcpHandler } from "@/lib/mcp/protocol";
import { buildTools, type DatasetMeta, SERVER_INSTRUCTIONS } from "@/lib/mcp/tools";

type Provenance = {
  attribution: string;
  licence: string;
  sourceUrl: string;
  extractedAt: string;
};

const dataset = (name: string, period: string, from: Provenance): DatasetMeta => ({
  name,
  period,
  attribution: from.attribution,
  licence: from.licence,
  sourceUrl: from.sourceUrl,
  extractedAt: from.extractedAt,
});

const BOUNDARIES: DatasetMeta = {
  name: "Boundaries",
  attribution: "Australian Bureau of Statistics, Suburbs and Localities (SAL) 2021",
  licence: "CC BY 4.0",
};

const handle = createMcpHandler(
  {
    name: "uvicus",
    title: `${APP_NAME} — Sydney, Melbourne and Brisbane suburbs`,
    version: "1.2.0",
    websiteUrl: SITE_URL,
    instructions: SERVER_INSTRUCTIONS,
  },
  buildTools({
    siteUrl: SITE_URL,
    cities: [
      {
        config: sydney.config,
        suburbs: sydney.suburbs,
        salesPeriod: sydneyRent.salesPeriod,
        datasets: [
          dataset("Safety", `12 months to ${sydneySafety.latestMonthInFile}`, sydneySafety),
          dataset(
            "Housing",
            `Rent ${sydneyRent.period}; sales ${sydneyRent.salesPeriod}`,
            sydneyRent,
          ),
          dataset("Households and backgrounds", "Census 2021", sydneyCensus),
          {
            name: "Transit",
            attribution: "Transport for NSW, Complete GTFS",
            licence: "CC BY",
            period: "Rail, metro, light rail and ferry stops; no bus",
          },
          BOUNDARIES,
        ],
      },
      {
        config: melbourne.config,
        suburbs: melbourne.suburbs,
        datasets: [
          dataset("Safety", `12 months to ${melbourneSafety.latestMonthInFile}`, melbourneSafety),
          dataset("Housing", melbourneRent.period, melbourneRent),
          dataset("Households and backgrounds", "Census 2021", melbourneCensus),
          {
            name: "Transit",
            attribution: "Transport Victoria, GTFS Schedule",
            licence: "CC BY 4.0",
            period: "Train and tram stops; no bus",
          },
          BOUNDARIES,
        ],
      },
      {
        config: brisbane.config,
        suburbs: brisbane.suburbs,
        datasets: [
          {
            name: "Safety",
            attribution: "Queensland Police Service (no figures here yet)",
            licence: "None: no figures published here",
            period: "Crime figures not available yet. This is not a sign of low crime or safety.",
            sourceUrl: brisbane.config.crimePending?.url,
          },
          dataset("Housing", brisbaneRent.period, brisbaneRent),
          dataset("Households and backgrounds", "Census 2021", brisbaneCensus),
          {
            name: "Transit",
            attribution: "Translink, SEQ GTFS",
            licence: "CC BY 4.0",
            period: "Train, busway station and ferry stops; no ordinary bus stops",
          },
          BOUNDARIES,
        ],
      },
    ],
  }),
);

export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
      OPTIONS: ({ request }) => handle(request),
    },
  },
});
