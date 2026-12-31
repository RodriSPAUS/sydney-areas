import type { CityConfig } from "./types.ts";

export const SYDNEY: CityConfig = {
  id: "sydney",
  name: "Sydney",
  placeLine: "Greater Sydney",
  state: "NSW",
  center: [151.02, -33.86],
  maxBounds: [
    [150.55, -34.22],
    [151.42, -33.52],
  ],
  zoneBounds: [
    [150.72, -34.06],
    [151.32, -33.7],
  ],
  minZoom: 8.5,
  visitorHubs: [
    "sydney",
    "haymarket",
    "the-rocks-sydney-nsw",
    "barangaroo",
    "millers-point",
    "dawes-point",
  ],
  crimeUnit: "incidents",
  agencies: {
    crime: "BOCSAR",
    transit: "TfNSW",
    openData: "ABS, BOCSAR and DCJ",
    notAffiliated: "ABS, BOCSAR, DCJ or TfNSW",
  },
  offences: [
    { key: "homicide", label: "Homicide" },
    { key: "sexualAssault", label: "Sexual assault" },
    { key: "otherSexual", label: "Other sexual offences" },
    { key: "robbery", label: "Robbery" },
    { key: "assaultNonDv", label: "Non-DV assault" },
    { key: "assaultPolice", label: "Assault on police" },
    { key: "stealFromPerson", label: "Theft from person" },
    { key: "breakEnterDwelling", label: "Break and enter (home)" },
    { key: "motorVehicleTheft", label: "Stolen vehicles" },
    { key: "stealFromDwelling", label: "Theft from home" },
    { key: "stealFromVehicle", label: "Theft from vehicle" },
    { key: "maliciousDamage", label: "Property damage" },
    { key: "assaultDv", label: "Domestic assault" },
    { key: "stealRetail", label: "Retail theft" },
  ],
  modes: [
    { id: "metro", label: "Metro" },
    { id: "rail", label: "Rail" },
    { id: "lightrail", label: "Light rail" },
    { id: "ferry", label: "Ferry" },
  ],
  copy: {
    description:
      "Crime, rent and who lives there — ranked among Greater Sydney suburbs. Independent map on ABS, BOCSAR and DCJ open data. Not affiliated with those agencies. Not a live risk score.",
    aboutIntro:
      "Uvicus is an independent map of Greater Sydney suburbs. It is not affiliated with, or endorsed by, the ABS, BOCSAR or DCJ. Colours rank suburbs on this map. They are not a live risk score and not an official safety rating.",
    licences:
      "BOCSAR CC-BY 3.0 AU. ABS Census 2021 and SAL CC BY 4.0. DCJ Rent and Sales Report CC BY.",
    sources: [
      {
        name: "Safety",
        detail:
          "NSW Bureau of Crime Statistics and Research (BOCSAR) recorded incidents, last 12 months, per 1,000 Census 2021 residents. Violence: homicide, sexual offences, non-DV assault, assault on police, robbery, theft from person. Property: break-and-enter dwelling, theft from home / vehicle, stolen vehicles, malicious damage. All: violence + property. Not domestic. Not retail. Domestic: DV assault only, and it only colours the Domestic chip. Suburbs with fewer than 1,000 Census 2021 residents are listed but not ranked or coloured. Rates use 2021 residents, so fast-growing suburbs and the CBD, where most people are visitors or workers, read higher. Ranked on this map. Not an official BOCSAR score. Not a live risk score.",
      },
      {
        name: "Housing",
        detail:
          "NSW Department of Communities and Justice Rent and Sales Report: median weekly rent of new bonds by postcode, with 1/2/3-bed and house/flat figures on the sheet when published. ABS Census 2021 rent if a postcode median is missing. Not Domain or CoreLogic prices. Census 2021 median age, share renting, and families with children sit on the housing sheet, not on their own map layer.",
      },
      {
        name: "Backgrounds",
        detail:
          "Australian Bureau of Statistics Census 2021, Suburbs and Localities (SAL). Birthplace, ancestry, and language. Ancestry is multi-response: items can add up to more than 100%.",
      },
      {
        name: "Transit",
        detail:
          "Transport for NSW Complete GTFS (train, metro, light rail, ferry). Bus omitted. Colour is the share of the suburb within 800 m of those stops, not how many points fall inside the boundary. Lines are simplified GTFS shapes, clipped to Greater Sydney. Independent map; not affiliated with TfNSW.",
      },
      {
        name: "Boundaries",
        detail: "Australian Bureau of Statistics Suburbs and Localities 2021 (SAL).",
      },
    ],
    mapAttribution: "Boundaries ABS · Safety BOCSAR · Rent DCJ",
    footerSources:
      "Sources (open data, unofficial): Boundaries ABS SAL 2021 · Safety BOCSAR · Households and ancestry Census 2021 · Rent DCJ or Census 2021.",
    firstVisitSources:
      "Open data from ABS, BOCSAR and DCJ. Uvicus is independent — not a government site.",
    safetyDisclaimer:
      "Ranked on this map by recorded incidents per 1,000 residents. Not an official BOCSAR score and not a live risk score.",
    safetyDefinitions:
      "violence = homicide, sexual offences, non-DV assault, assault on police, robbery, theft from person; property = break and enter dwelling, theft from dwelling or vehicle, motor vehicle theft, malicious damage; all = violence + property; domestic = DV assault only. Retail theft is never counted.",
    safetyMissing:
      "No BOCSAR row in this extract. The boundary is from ABS Suburbs and Localities 2021.",
    safetySheetNote:
      "All is violence + property. Retail theft and domestic assault are not in All. The list is the last 12 months. NSW Bureau of Crime Statistics and Research (BOCSAR). CC-BY 3.0 AU. Population: ABS Census 2021.",
    bondRent: {
      rankCensus: true,
      agency: "DCJ",
      legendTitle: "Weekly rent (new bonds, DCJ)",
      legendNote:
        "All dwellings, by postcode. Darker = higher rent. Neighbouring suburbs may share a colour.",
      note: "Median weekly rent of new bonds (DCJ), by postcode. A neighbour may share this figure.",
      scope:
        "New rental bonds in this postcode, not this suburb alone. Cells with few bonds are omitted.",
      credit: "NSW Department of Communities and Justice, Rent and Sales Report. CC BY.",
      source: "NSW DCJ Rent and Sales Report, new bonds by postcode",
    },
    transitNote:
      "Share of this suburb within 800 m of a TfNSW rail, metro, light rail or ferry stop. A station in the next suburb still counts. Not a trip planner.",
    transitNoBus:
      "Bus is not included. Areas served mainly by bus, such as the Northern Beaches, read lighter than they ride.",
    transitNone: "No rail, metro, light rail or ferry",
    transitLegendLow: "Less of the suburb is a short walk to rail / metro / light rail / ferry",
    transitLegendNote:
      "Darker = more of the suburb is a short walk. Two or more modes within a short walk sit one step darker. Lines from zoom 9, dots from zoom 10. Simplified TfNSW GTFS shapes, CC-BY.",
  },
};
