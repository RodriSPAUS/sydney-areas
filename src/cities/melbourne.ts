import type { CityConfig } from "./types.ts";

export const MELBOURNE: CityConfig = {
  id: "melbourne",
  name: "Melbourne",
  placeLine: "Greater Melbourne",
  state: "Victoria",
  center: [145.03, -37.85],
  maxBounds: [
    [144.1, -38.7],
    [146.4, -37.0],
  ],
  zoneBounds: [
    [144.62, -38.08],
    [145.42, -37.58],
  ],
  minZoom: 7.8,
  visitorHubs: ["melbourne", "docklands", "southbank"],
  crimeUnit: "offences",
  agencies: {
    crime: "CSA",
    transit: "Transport Victoria",
    openData: "the ABS, the Crime Statistics Agency (CSA) and Homes Victoria",
    notAffiliated: "ABS, CSA, Homes Victoria or Transport Victoria",
  },
  offences: [
    { key: "assaultNonDv", label: "Non-family assault" },
    { key: "assaultPolice", label: "Assault on police or emergency workers" },
    { key: "robbery", label: "Robbery" },
    { key: "otherPerson", label: "Homicide, sexual and other person offences" },
    { key: "breakEnterDwelling", label: "Burglary (home)" },
    { key: "motorVehicleTheft", label: "Stolen vehicles" },
    { key: "stealFromVehicle", label: "Theft from vehicle" },
    { key: "maliciousDamage", label: "Criminal damage and graffiti" },
    { key: "assaultDv", label: "Family violence assault" },
    { key: "stealRetail", label: "Retail theft" },
  ],
  modes: [
    { id: "rail", label: "Train" },
    { id: "lightrail", label: "Tram" },
  ],
  copy: {
    description:
      "Crime, rent and who lives there — ranked among Greater Melbourne suburbs. Independent map on ABS, Crime Statistics Agency and Homes Victoria open data. Not affiliated with those agencies. Not a live risk score.",
    aboutIntro:
      "Uvicus is an independent map of Greater Melbourne suburbs. It is not affiliated with, or endorsed by, the ABS, the Crime Statistics Agency (CSA), Homes Victoria or Transport Victoria. Colours rank suburbs on this map. They are not a live risk score and not an official safety rating.",
    licences:
      "Crime Statistics Agency CC BY 4.0. Homes Victoria Rental Report CC BY 4.0. ABS Census 2021 and SAL CC BY 4.0. Transport Victoria GTFS Schedule CC BY 4.0.",
    sources: [
      {
        name: "Safety",
        detail:
          "Crime Statistics Agency Victoria (CSA) recorded offences by suburb/town, last 12 months, per 1,000 Census 2021 residents. Violence: non-family assault, assault on police or emergency workers, robbery, and the group CSA calls other crimes against the person (homicide, sexual offences, abduction, blackmail), which it does not split by suburb. Property: residential burglary, stolen vehicles, theft from vehicles, criminal damage and graffiti. All: violence + property. Not family violence assault. Not retail theft. Domestic: family violence assault only, and it only colours the Domestic chip. CSA counts offences where NSW counts incidents, and the groups differ, so do not compare these rates with Sydney’s. Suburbs with fewer than 1,000 Census 2021 residents are listed but not ranked or coloured. Rates use 2021 residents, so fast-growing suburbs and the CBD read higher. Ranked on this map. Not an official CSA score. Not a live risk score.",
      },
      {
        name: "Housing",
        detail:
          "Homes Victoria Rental Report: median weekly rent of new bonds over 12 months, with figures by dwelling type. It names about 165 Greater Melbourne suburbs, some of them in groups that share one figure. Other suburbs show their ABS Census 2021 rent on the sheet and get no colour or rank, because 2021 and 2026 rents cannot be compared. Not Domain or CoreLogic prices. Census 2021 median age and share renting sit on the housing sheet, not on their own map layer.",
      },
      {
        name: "Backgrounds",
        detail:
          "Australian Bureau of Statistics Census 2021, Suburbs and Localities (SAL). Share of residents born in Australia.",
      },
      {
        name: "Transit",
        detail:
          "Transport Victoria GTFS Schedule: metropolitan trains, V/Line trains and trams. Bus omitted. Colour is the share of the suburb within 800 m of those stops, not how many points fall inside the boundary. Lines are simplified GTFS shapes. Independent map; not affiliated with Transport Victoria.",
      },
      {
        name: "Boundaries",
        detail:
          "Australian Bureau of Statistics Suburbs and Localities 2021 (SAL), inside the Greater Melbourne capital city area.",
      },
    ],
    mapAttribution: "Boundaries ABS · Safety CSA · Rent Homes Victoria",
    footerSources:
      "Sources (open data, unofficial): Boundaries ABS SAL 2021 · Safety Crime Statistics Agency · Households and birthplace Census 2021 · Rent Homes Victoria or Census 2021.",
    firstVisitSources:
      "Open data from ABS, the Crime Statistics Agency and Homes Victoria. Uvicus is independent — not a government site.",
    safetyDisclaimer:
      "Ranked on this map by recorded offences per 1,000 residents. Not an official CSA score and not a live risk score.",
    safetyDefinitions:
      "violence = non-family assault, assault on police or emergency workers, robbery, and CSA's 'other crimes against the person' (homicide, sexual offences, abduction, blackmail); property = residential burglary, motor vehicle theft, theft from vehicle, criminal damage and graffiti; all = violence + property; domestic = family violence assault only. Retail theft is never counted. Not comparable with other cities.",
    safetyMissing:
      "No CSA row for this suburb. The boundary is from ABS Suburbs and Localities 2021.",
    safetySheetNote:
      "All is violence + property. Retail theft and family violence assault are not in All. CSA does not split homicide and sexual offences by suburb. The list is the last 12 months. Crime Statistics Agency Victoria. CC BY 4.0. Population: ABS Census 2021.",
    bondRent: {
      rankCensus: false,
      agency: "Homes Victoria",
      legendTitle: "Weekly rent (new bonds, 12 months)",
      legendNote:
        "All dwellings. Darker = higher rent. Homes Victoria names about 165 suburbs, some in groups that share a colour. The rest are grey.",
      note: "Median weekly rent of new bonds over 12 months (Homes Victoria). Not today’s advertised price.",
      scope: "Homes Victoria reports some suburbs together. Cells with few bonds are omitted.",
      credit: "Homes Victoria, Rental Report. CC BY 4.0.",
      source: "Homes Victoria Rental Report, new bonds over 12 months",
    },
    transitNote:
      "Share of this suburb within 800 m of a train station or tram stop. A stop in the next suburb still counts. Not a trip planner.",
    transitNoBus:
      "Bus is not included. Areas served mainly by bus, such as Doncaster, read lighter than they ride.",
    transitNone: "No train or tram",
    transitLegendLow: "Less of the suburb is a short walk to a train or tram",
    transitLegendNote:
      "Darker = more of the suburb is a short walk. Suburbs with both train and tram sit one step darker. Lines from zoom 9, dots from zoom 10. Simplified Transport Victoria GTFS shapes, CC BY 4.0.",
  },
};
