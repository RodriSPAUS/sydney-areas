export type SafetyBand = 1 | 2 | 3 | 4 | 5;

export type AncestryShare = {
  name: string;
  pct: number;
};

/** Bounding box: [minLng, minLat, maxLng, maxLat] */
export type BBox = [number, number, number, number];

/**
 * Offence counts. Which keys are present depends on what the state's crime
 * agency publishes by suburb; see `offences` in each city's config.
 */
export type SafetyCounts = Partial<
  Record<
    | "homicide"
    | "sexualAssault"
    | "otherSexual"
    /** Victoria: homicide, sexual offences, abduction and blackmail in one count. */
    | "otherPerson"
    | "assaultNonDv"
    /** Queensland: all assault, domestic included. */
    | "assault"
    | "assaultPolice"
    | "assaultDv"
    | "robbery"
    | "stealFromPerson"
    | "breakEnterDwelling"
    /** Queensland: homes and other premises together. */
    | "unlawfulEntry"
    | "stealFromDwelling"
    | "stealFromVehicle"
    | "motorVehicleTheft"
    | "maliciousDamage"
    | "stealRetail",
    number
  >
>;

export type TransitMode = "rail" | "metro" | "busway" | "lightrail" | "ferry";

export type SuburbTransit = {
  rail: number;
  metro: number;
  busway: number;
  lightrail: number;
  ferry: number;
  total: number;
  walkPct: number;
  modesNearby: TransitMode[];
  names: { name: string; mode: TransitMode }[];
};

export type Suburb = {
  id: string;
  name: string;
  bbox: BBox;
  safety?: {
    period12?: string;
    last12Months?: SafetyCounts;
    population?: number | null;
    populationYear?: string;
    violencePer1000?: number | null;
    propertyPer1000?: number | null;
    allPer1000?: number | null;
    domesticPer1000?: number | null;
  };
  housing?: {
    medianWeeklyRent?: number;
    medianPurchase?: number;
    medianWeeklyRent2021?: number | null;
    medianMortgageMonthly2021?: number | null;
    /** "bonds" = the state's rental bond figures. */
    source?: "bonds" | "census-2021";
    period?: string;
    postcode?: string;
    rentNote?: string;
    rent1Br?: number | null;
    rent2Br?: number | null;
    rent3Br?: number | null;
    rentHouse?: number | null;
    rentFlat?: number | null;
    /** Area the bond figure covers, when that is not this suburb alone. */
    area?: string;
    /** Medians by dwelling, where the state publishes them this way. */
    byType?: { label: string; value: number }[];
    /** False for a Census rent shown beside newer bond rents: too old to rank with them. */
    ranked?: boolean;
    /** Rooms are mixed into the all-dwellings figure, so there is none: by type only. */
    mixed?: boolean;
  };
  households?: {
    medianAge: number;
    pctRenting: number;
    pctFamiliesWithChildren: number | null;
  };
  backgrounds?: {
    pctBornAustralia: number;
    topAncestries: AncestryShare[];
    topLanguageOther: string | null;
  };
  transit: SuburbTransit;
};
