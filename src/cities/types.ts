import type { SafetyCounts, TransitMode } from "@/lib/suburb-types";

export type SourceLine = { name: string; detail: string };

/** Every sentence that names a city or one of its agencies. */
export type CityCopy = {
  /** One line for the city chooser and link previews. */
  description: string;
  aboutIntro: string;
  licences: string;
  sources: readonly SourceLine[];
  /** Caption in the corner of the map. */
  mapAttribution: string;
  footerSources: string;
  firstVisitSources: string;
  safetyDisclaimer: string;
  safetyDefinitions: string;
  safetyMissing: string;
  safetySheetNote: string;
  /** Null while the city only has Census 2021 rents. */
  bondRent: {
    agency: string;
    legendTitle: string;
    legendNote: string;
    note: string;
    scope: string;
    credit: string;
    /** Rank and colour a Census 2021 rent where no bond figure exists. */
    rankCensus: boolean;
    /** For AI assistants: what the figure is, and what it covers. */
    source: string;
  } | null;
  transitNote: string;
  transitNoBus: string;
  transitNone: string;
  transitLegendLow: string;
  transitLegendNote: string;
};

/** What differs from one city to the next. Figures live in src/data/<id>. */
export type CityConfig = {
  /** URL segment: /<id> and /<id>/suburb/<suburb>. */
  id: "sydney" | "melbourne";
  name: string;
  /** The area ranks compare, e.g. "Greater Sydney". */
  placeLine: string;
  state: string;
  center: [number, number];
  /** How far the camera may pan: [[west, south], [east, north]]. */
  maxBounds: [[number, number], [number, number]];
  /** The view on first load. */
  zoneBounds: [[number, number], [number, number]];
  minZoom: number;
  /**
   * City-centre SALs where daytime population dwarfs usual residents. Kept to
   * the CBD core on purpose: a longer list would be our opinion, not the data's.
   */
  visitorHubs: readonly string[];
  /** What the crime agency counts. NSW counts incidents, Victoria offences. */
  crimeUnit: "incidents" | "offences";
  agencies: {
    /** Short names, as they appear in a sentence. */
    crime: string;
    transit: string;
    /** "ABS, BOCSAR and DCJ" */
    openData: string;
    /** "ABS, BOCSAR, DCJ or TfNSW" */
    notAffiliated: string;
  };
  /** Offence counts the police source publishes by suburb, in display order. */
  offences: readonly { key: keyof SafetyCounts; label: string }[];
  /** Transit modes on this map, in display order. */
  modes: readonly { id: TransitMode; label: string }[];
  copy: CityCopy;
};
