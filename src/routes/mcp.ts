/**
 * Public MCP endpoint: https://uvicus.com/mcp (Streamable HTTP, stateless).
 * Add it as a custom connector in an AI client to read suburb data.
 */
import { createFileRoute } from "@tanstack/react-router";
import bocsarSafety from "@/data/bocsar-safety.json";
import census2021 from "@/data/census-2021.json";
import dcjHousing from "@/data/dcj-housing.json";
import { suburbs } from "@/data/suburbs";
import { APP_NAME, SITE_URL } from "@/lib/copy";
import { createMcpHandler } from "@/lib/mcp/protocol";
import { buildTools, SERVER_INSTRUCTIONS } from "@/lib/mcp/tools";

const handle = createMcpHandler(
  {
    name: "uvicus",
    title: `${APP_NAME} — Greater Sydney suburbs`,
    version: "1.0.0",
    websiteUrl: SITE_URL,
    instructions: SERVER_INSTRUCTIONS,
  },
  buildTools({
    suburbs,
    siteUrl: SITE_URL,
    salesPeriod: dcjHousing.salesPeriod,
    datasets: [
      {
        name: "Safety",
        attribution: bocsarSafety.attribution,
        licence: bocsarSafety.licence,
        sourceUrl: bocsarSafety.sourceUrl,
        period: `12 months to ${bocsarSafety.latestMonthInFile}`,
        extractedAt: bocsarSafety.extractedAt,
      },
      {
        name: "Housing",
        attribution: dcjHousing.attribution,
        licence: dcjHousing.licence,
        sourceUrl: dcjHousing.sourceUrl,
        period: `Rent ${dcjHousing.period}; sales ${dcjHousing.salesPeriod}`,
        extractedAt: dcjHousing.extractedAt,
      },
      {
        name: "Households and backgrounds",
        attribution: census2021.attribution,
        licence: census2021.licence,
        sourceUrl: census2021.sourceUrl,
        period: "Census 2021",
        extractedAt: census2021.extractedAt,
      },
      {
        name: "Transit",
        attribution: "Transport for NSW, Complete GTFS",
        licence: "CC BY",
        period: "Rail, metro, light rail and ferry stops; no bus",
      },
      {
        name: "Boundaries",
        attribution: "Australian Bureau of Statistics, Suburbs and Localities (SAL) 2021",
        licence: "CC BY 4.0",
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
