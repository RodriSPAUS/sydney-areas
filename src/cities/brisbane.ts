import type { CityConfig } from "./types.ts";

export const BRISBANE: CityConfig = {
  id: "brisbane",
  name: "Brisbane",
  placeLine: "Greater Brisbane",
  state: "Queensland",
  center: [153.02, -27.47],
  maxBounds: [
    [151.9, -28.6],
    [153.75, -26.2],
  ],
  zoneBounds: [
    [152.74, -27.72],
    [153.3, -27.2],
  ],
  minZoom: 7.8,
  visitorHubs: ["brisbane-city"],
  crimeUnit: "offences",
  noDomestic: true,
  crimePending: {
    url: "https://www.police.qld.gov.au/maps-and-statistics",
    linkLabel: "QPS maps and statistics",
  },
  agencies: {
    crime: "QPS",
    transit: "Translink",
    openData: "the ABS, the Residential Tenancies Authority (RTA) and Translink",
    notAffiliated: "ABS, Queensland Police Service, RTA or Translink",
  },
  // Provisional until the police file is in: check these against its columns.
  // It has no sexual offences or domestic-violence order breaches by suburb.
  offences: [
    { key: "homicide", label: "Homicide" },
    { key: "assault", label: "Assault (domestic included)" },
    { key: "robbery", label: "Robbery" },
    { key: "otherPerson", label: "Other offences against the person" },
    { key: "unlawfulEntry", label: "Unlawful entry" },
    { key: "motorVehicleTheft", label: "Unlawful use of a motor vehicle" },
    { key: "maliciousDamage", label: "Arson and property damage" },
  ],
  modes: [
    { id: "rail", label: "Train" },
    { id: "busway", label: "Busway" },
    { id: "ferry", label: "Ferry" },
  ],
  copy: {
    description:
      "Rent, transit and who lives there — ranked among Greater Brisbane suburbs. Independent map on ABS, Residential Tenancies Authority and Translink open data. Not affiliated with those agencies. Crime figures are not available yet.",
    aboutIntro:
      "Uvicus is an independent map of Greater Brisbane suburbs. It is not affiliated with, or endorsed by, the ABS, the Queensland Police Service, the Residential Tenancies Authority (RTA) or Translink. Colours rank suburbs on this map. Crime figures are not available yet.",
    licences:
      "Residential Tenancies Authority bond statistics CC BY 3.0 AU. ABS Census 2021 and SAL CC BY 4.0. Translink SEQ GTFS CC BY 4.0.",
    sources: [
      {
        name: "Safety",
        detail:
          "Crime figures by suburb are not available here yet. The open data files from the Queensland Police Service (QPS) cannot be downloaded at the moment, and QPS says on its website that some links are temporarily unavailable because of security updates. We will add the figures as soon as we can. Grey does not mean there is no crime or that a suburb is safe. When they are added, they will not include sexual offences or breaches of domestic violence orders, which QPS does not publish by suburb, and domestic assault will not be shown separately.",
      },
      {
        name: "Housing",
        detail:
          "Residential Tenancies Authority (Queensland) bond statistics: median weekly rent of new bonds in the latest quarter, by suburb, with figures by dwelling type. The all-dwellings figure includes rented rooms, so where more than a third of a suburb’s new bonds are for none of the listed house, flat or townhouse sizes, there is no single median, colour or rank: only the figures by type. Suburbs without an RTA figure, often those with few new bonds, show their ABS Census 2021 rent on the sheet and get no colour or rank, because 2021 and 2026 rents cannot be compared. Not Domain or CoreLogic prices. Census 2021 median age and share renting sit on the housing sheet, not on their own map layer.",
      },
      {
        name: "Backgrounds",
        detail:
          "Australian Bureau of Statistics Census 2021, Suburbs and Localities (SAL). Share of residents born in Australia.",
      },
      {
        name: "Transit",
        detail:
          "Translink South East Queensland GTFS: trains, ferries and busway stations (roads for buses only, also used by Brisbane Metro, which is a bus). Ordinary bus stops are omitted. Gold Coast trams are outside this map. Colour is the share of the suburb within 800 m of those stops, not how many points fall inside the boundary. Lines are simplified GTFS shapes for trains and ferries. Independent map; not affiliated with Translink.",
      },
      {
        name: "Boundaries",
        detail:
          "Australian Bureau of Statistics Suburbs and Localities 2021 (SAL), inside the Greater Brisbane capital city area.",
      },
    ],
    mapAttribution: "Boundaries ABS · Rent RTA · Transit Translink",
    footerSources:
      "Sources (open data, unofficial): Boundaries ABS SAL 2021 · Households and birthplace Census 2021 · Rent RTA or Census 2021 · Transit Translink.",
    firstVisitSources:
      "Open data from ABS, the Residential Tenancies Authority and Translink. Uvicus is independent — not a government site.",
    safetyDisclaimer:
      "Crime figures for Brisbane are not available yet. That is not a sign of low crime or of safety.",
    safetyDefinitions:
      "No figures yet. Planned: violence = homicide, assault (domestic included), robbery and other offences against the person; property = unlawful entry, unlawful use of a motor vehicle, arson and property damage. Sexual offences and domestic violence order breaches are not published by suburb.",
    safetyMissing:
      "Crime figures by suburb are not available here yet. The open data files from the Queensland Police Service (QPS) cannot be downloaded at the moment, and QPS says on its website that some links are temporarily unavailable because of security updates. We will add the figures as soon as we can. Grey does not mean there is no crime or that a suburb is safe.",
    safetySheetNote:
      "Queensland Police Service does not publish sexual offences or domestic violence order breaches by suburb.",
    bondRent: {
      rankCensus: false,
      agency: "RTA",
      legendTitle: "Weekly rent (new bonds, RTA)",
      legendNote:
        "All dwellings. Darker = higher rent. Grey: no RTA figure, or rooms mixed into it.",
      note: "Median weekly rent of new bonds lodged in the quarter (RTA). Not today’s advertised price.",
      scope: "Suburbs and dwelling types with few new bonds have no figure.",
      credit: "Residential Tenancies Authority (Queensland), bond statistics. CC BY 3.0 AU.",
      source: "Residential Tenancies Authority (Queensland), new bonds by suburb",
    },
    transitNote:
      "Share of this suburb within 800 m of a train station, busway station or ferry terminal. A stop in the next suburb still counts. Not a trip planner.",
    transitNoBus:
      "Ordinary bus stops are not included, so suburbs served mainly by street buses read lighter than they ride. Busway stations are included.",
    transitNone: "No train, busway or ferry",
    transitLegendLow: "Less of the suburb is a short walk to a train, busway or ferry",
    transitLegendNote:
      "Darker = more of the suburb is a short walk. Two or more modes within a short walk sit one step darker. Train and ferry lines from zoom 9, dots from zoom 10; busway stations are dots only. Simplified Translink GTFS shapes, CC BY 4.0.",
  },
};
