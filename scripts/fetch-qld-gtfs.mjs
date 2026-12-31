#!/usr/bin/env node
/**
 * Brisbane train, busway-station and ferry stops and line shapes from
 * Translink's South East Queensland GTFS.
 *
 *   npm run data:gtfs:qld                  downloads the feed (about 45 MB)
 *   npm run data:gtfs:qld -- --zip <path>  uses a copy you already have
 *
 * Writes transit-stops.json and transit-lines.json, then run
 * npm run data:transit -- --city brisbane for the walking shares.
 */
import { createWriteStream, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { addMode, withinSuburbs } from "./lib/gtfs.mjs";

const FEED_URL = "https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip";

/**
 * Stations on the busways (roads for buses only). The feed has no field that
 * says so: an interchange beside a shopping centre is also a "station".
 */
const BUSWAY = new Set(
  [
    // South East
    "qsbs ccbs sbank mater wogba burbs stcbs lapkbs grebs hpwbs grunbs upmgbs empbs rocbs",
    // Northern
    "kgbs rompl normbs qukgbs rchbs rbwhp fedbwy lutbwy trubwy kedbwy",
    // Eastern
    "uqlksa dutbwy brse pahste",
  ]
    .join(" ")
    .split(" ")
    .map((code) => `place_${code}`),
);

// The tram on this feed is Gold Coast's light rail, outside the map.
const MODES = [
  { mode: "rail", types: ["2"] },
  // Stations only: the bus routes run on ordinary streets too, so no lines.
  { mode: "busway", types: ["3"], keep: (s) => BUSWAY.has(s.stop_id), drawLines: false },
  { mode: "ferry", types: ["4"] },
];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, "data", "cache");
const dataDir = join(root, "src", "data", "brisbane");

const stopName = (name) => name.replace(/\s+((busway |bus )?station|ferry terminal)$/i, "").trim();

async function feedZip() {
  const at = process.argv.indexOf("--zip");
  if (at !== -1) return process.argv[at + 1];
  const res = await fetch(FEED_URL);
  if (!res.ok || !res.body) throw new Error(`GTFS download failed (${res.status})`);
  const path = join(cacheDir, "seq-gtfs.zip");
  await pipeline(Readable.fromWeb(res.body), createWriteStream(path));
  return path;
}

await mkdir(cacheDir, { recursive: true });
const zip = await feedZip();
const { features } = JSON.parse(readFileSync(join(dataDir, "polygons.json"), "utf8"));
const within = withinSuburbs(features);

const places = [];
const lines = [];
for (const feed of MODES) {
  const found = await addMode({ ...feed, zip, within, stopName, places, lines });
  console.error(`${feed.mode}: ${found.routes} routes, ${found.stops} stops served`);
}

places.sort((a, b) => a.mode.localeCompare(b.mode) || a.name.localeCompare(b.name, "en"));
const day = new Date().toISOString().slice(0, 10);
await writeFile(
  join(dataDir, "transit-stops.json"),
  `${JSON.stringify({ source: `Translink SEQ GTFS (CC BY 4.0). Extracted ${day}.`, places })}\n`,
);
const json = `${JSON.stringify({ type: "FeatureCollection", features: lines })}\n`;
await writeFile(join(dataDir, "transit-lines.json"), json);
console.error(
  `${places.length} stops, ${lines.length} lines, ${(json.length / 1e6).toFixed(2)} MB of shapes`,
);
