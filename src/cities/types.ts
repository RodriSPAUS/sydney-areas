/** What differs from one city to the next. Data files stay in src/data. */
export type CityConfig = {
  /** URL segment: /<id> and /<id>/suburb/<suburb>. */
  id: string;
  name: string;
  /** The area ranks compare, e.g. "Greater Sydney". */
  placeLine: string;
  center: [number, number];
  /** How far the camera may pan: [[west, south], [east, north]]. */
  maxBounds: [[number, number], [number, number]];
  /** The view on first load. */
  zoneBounds: [[number, number], [number, number]];
  /**
   * Rail stops drawn as metro, matched by name without " Station". Per city:
   * "Central" is a metro stop in Sydney and an ordinary one in Brisbane.
   */
  metroStations: readonly string[];
  /**
   * City-centre SALs where daytime population dwarfs usual residents. Kept to
   * the CBD core on purpose: a longer list would be our opinion, not the data's.
   */
  visitorHubs: readonly string[];
};
