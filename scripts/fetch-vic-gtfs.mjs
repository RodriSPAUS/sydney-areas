#!/usr/bin/env node
/**
 * Melbourne train and tram stops and line shapes from the Victorian GTFS.
 *
 *   npm run data:gtfs:vic                  downloads the feed (about 300 MB)
 *   npm run data:gtfs:vic -- --zip <path>  uses a copy you already have
 *
 * Writes transit-stops.json and transit-lines.json, then run
 * npm run data:transit -- --city melbourne for the walking shares.
 */
import { spawnSync } from "node:child_process";
import { createWriteStream, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { addMode, withinSuburbs } from "./lib/gtfs.mjs";

const PACKAGE_URL = "https://discover.data.vic.gov.au/api/3/action/package_show?id=gtfs-schedule";
/** Folder in the feed → our mode. Buses, coaches and SkyBus are left out. */
const FEEDS = [
  { folder: "2", mode: "rail", types: ["400", "2", "1"] },
  { folder: "1", mode: "rail", types: ["2"] },
  { folder: "3", mode: "lightrail", types: ["0"] },
];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, "data", "cache", "vic-gtfs");
const dataDir = join(root, "src", "data", "melbourne");

const stopName = (name) =>
  name
    .replace(/\s+(Railway )?Station\b.*$/i, "")
    .replace(/\s*#\S+$/, "")
    .replace(/^[A-Z]?\d+[A-Z]?-/, "")
    .trim();

async function feedZip() {
  const at = process.argv.indexOf("--zip");
  if (at !== -1) return process.argv[at + 1];
  const meta = await (await fetch(PACKAGE_URL)).json();
  const url = meta.result.resources
    .map((r) => r.url)
    .filter((u) => /gtfs\.zip$/i.test(u))
    .at(-1);
  if (!url) throw new Error("No gtfs.zip on DataVic");
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`GTFS download failed (${res.status})`);
  const path = join(cacheDir, "gtfs.zip");
  await pipeline(Readable.fromWeb(res.body), createWriteStream(path));
  return path;
}

await mkdir(cacheDir, { recursive: true });
const zip = await feedZip();
const { features } = JSON.parse(readFileSync(join(dataDir, "polygons.json"), "utf8"));
const within = withinSuburbs(features);

const places = [];
const lines = [];
for (const { folder, mode, types } of FEEDS) {
  const un = spawnSync("unzip", ["-oq", zip, `${folder}/google_transit.zip`, "-d", cacheDir]);
  if (un.status !== 0) throw new Error(`Feed folder ${folder} is missing`);
  const inner = join(cacheDir, folder, "google_transit.zip");
  const found = await addMode({ zip: inner, mode, types, within, stopName, places, lines });
  console.error(`Folder ${folder}: ${found.routes} routes, ${found.stops} stops served`);
}

places.sort((a, b) => a.mode.localeCompare(b.mode) || a.name.localeCompare(b.name, "en"));
const day = new Date().toISOString().slice(0, 10);
await writeFile(
  join(dataDir, "transit-stops.json"),
  `${JSON.stringify({ source: `Transport Victoria GTFS Schedule (CC BY 4.0). Extracted ${day}.`, places })}\n`,
);
const json = `${JSON.stringify({ type: "FeatureCollection", features: lines })}\n`;
await writeFile(join(dataDir, "transit-lines.json"), json);
console.error(
  `${places.length} stops, ${lines.length} lines, ${(json.length / 1e6).toFixed(2)} MB of shapes`,
);
