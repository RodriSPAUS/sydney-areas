/** What the data scripts need to know about each city. The app's side is src/cities. */
export const CITIES = {
  sydney: { id: "sydney", name: "Sydney", stateCode: "1", stateAbbr: "NSW", gccsa: "1GSYD" },
  melbourne: {
    id: "melbourne",
    name: "Melbourne",
    stateCode: "2",
    stateAbbr: "VIC",
    gccsa: "2GMEL",
  },
  brisbane: {
    id: "brisbane",
    name: "Brisbane",
    stateCode: "3",
    stateAbbr: "QLD",
    gccsa: "3GBRI",
  },
};

/** `--city <id>`, Sydney when it is left out. */
export function cityFromArgs(argv = process.argv) {
  const at = argv.indexOf("--city");
  const id = at === -1 ? "sydney" : argv[at + 1];
  const city = CITIES[id];
  if (!city) {
    console.error(`Unknown --city "${id}". Use one of: ${Object.keys(CITIES).join(", ")}.`);
    process.exit(1);
  }
  return city;
}
