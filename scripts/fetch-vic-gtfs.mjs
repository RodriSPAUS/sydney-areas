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
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const PACKAGE_URL = "https://discover.data.vic.gov.au/api/3/action/package_show?id=gtfs-schedule";
/** Folder in the feed → our mode. Buses, coaches and SkyBus are left out. */
const FEEDS = [
  { folder: "2", mode: "rail", types: ["400", "2", "1"] },
  { folder: "1", mode: "rail", types: ["2"] },
  { folder: "3", mode: "lightrail", types: ["0"] },
];
const PAD = 0.012;
const SAME_STOP_M = 250;
const M_PER_DEG = 111_320;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, "data", "cache", "vic-gtfs");
const dataDir = join(root, "src", "data", "melbourne");

function splitCsv(line) {
  const out = [];
  for (const m of line.replace(/^\uFEFF/, "").matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)) {
    out.push(m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]);
  }
  return out;
}

async function* table(zip, name) {
  const child = spawn("unzip", ["-p", zip, name], { stdio: ["ignore", "pipe", "ignore"] });
  let head = null;
  for await (const line of createInterface({ input: child.stdout, crlfDelay: Infinity })) {
    if (!line) continue;
    const cols = splitCsv(line);
    if (!head) head = cols;
    else yield Object.fromEntries(head.map((h, i) => [h, cols[i] ?? ""]));
  }
}

const metres = (a, b) => {
  const dy = (a[1] - b[1]) * M_PER_DEG;
  const dx = (a[0] - b[0]) * M_PER_DEG * Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot(dx, dy);
};

/** Points no more than ~80 m apart, so distance to them is distance to the line. */
function densify(pts) {
  return pts.flatMap((p, i) => {
    if (!i) return [p];
    const a = pts[i - 1];
    const n = Math.ceil(metres(a, p) / 80) || 1;
    return Array.from({ length: n }, (_, k) => [
      a[0] + ((p[0] - a[0]) * (k + 1)) / n,
      a[1] + ((p[1] - a[1]) * (k + 1)) / n,
    ]);
  });
}

function simplify(pts, eps) {
  if (pts.length <= 2) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = dx * dx + dy * dy;
  let max = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const t = len
      ? Math.max(0, Math.min(1, ((pts[i][0] - a[0]) * dx + (pts[i][1] - a[1]) * dy) / len))
      : 0;
    const d = Math.hypot(pts[i][0] - a[0] - t * dx, pts[i][1] - a[1] - t * dy);
    if (d > max) [max, at] = [d, i];
  }
  if (max < eps) return [a, b];
  return simplify(pts.slice(0, at + 1), eps)
    .slice(0, -1)
    .concat(simplify(pts.slice(at), eps));
}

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
const area = features.reduce(
  (b, f) => [
    Math.min(b[0], f.bbox[0]),
    Math.min(b[1], f.bbox[1]),
    Math.max(b[2], f.bbox[2]),
    Math.max(b[3], f.bbox[3]),
  ],
  [180, 90, -180, -90],
);
const within = ([lon, lat]) =>
  lon >= area[0] - PAD && lon <= area[2] + PAD && lat >= area[1] - PAD && lat <= area[3] + PAD;

const places = [];
const lines = [];
for (const { folder, mode, types } of FEEDS) {
  const un = spawnSync("unzip", ["-oq", zip, `${folder}/google_transit.zip`, "-d", cacheDir]);
  if (un.status !== 0) throw new Error(`Feed folder ${folder} is missing`);
  const inner = join(cacheDir, folder, "google_transit.zip");

  const routes = new Map();
  for await (const r of table(inner, "routes.txt")) {
    if (types.includes(r.route_type) && !/replacement/i.test(r.route_short_name)) {
      routes.set(r.route_id, r.route_short_name || r.route_long_name);
    }
  }
  const trips = new Set();
  const shapeUse = new Map();
  for await (const t of table(inner, "trips.txt")) {
    if (!routes.has(t.route_id)) continue;
    trips.add(t.trip_id);
    const short = routes.get(t.route_id);
    if (!shapeUse.has(short)) shapeUse.set(short, new Map());
    const use = shapeUse.get(short);
    use.set(t.shape_id, (use.get(t.shape_id) ?? 0) + 1);
  }
  const served = new Set();
  for await (const s of table(inner, "stop_times.txt"))
    if (trips.has(s.trip_id)) served.add(s.stop_id);

  const stops = new Map();
  for await (const s of table(inner, "stops.txt")) stops.set(s.stop_id, s);
  const parents = new Map();
  for (const id of served) {
    const own = stops.get(id);
    const stop = stops.get(own.parent_station) ?? own;
    parents.set(stop.stop_id, stop);
  }
  for (const stop of parents.values()) {
    const at = [Number(stop.stop_lon), Number(stop.stop_lat)];
    if (!within(at)) continue;
    const name = stop.stop_name
      .replace(/\s+(Railway )?Station\b.*$/i, "")
      .replace(/\s*#\S+$/, "")
      .replace(/^[A-Z]?\d+[A-Z]?-/, "")
      .trim();
    // One dot per stop: both sides of a tram road, or V/Line and Metro at one station.
    const twin = places.some(
      (p) => p.mode === mode && p.name === name && metres([p.lon, p.lat], at) < SAME_STOP_M,
    );
    if (!twin)
      places.push({ name, mode, lat: Number(at[1].toFixed(6)), lon: Number(at[0].toFixed(6)) });
  }

  const wanted = new Set([...shapeUse.values()].flatMap((use) => [...use.keys()]));
  const shapes = new Map();
  for await (const p of table(inner, "shapes.txt")) {
    if (!wanted.has(p.shape_id)) continue;
    if (!shapes.has(p.shape_id)) shapes.set(p.shape_id, []);
    shapes
      .get(p.shape_id)
      .push([Number(p.shape_pt_lon), Number(p.shape_pt_lat), Number(p.shape_pt_sequence)]);
  }
  for (const [short, use] of shapeUse) {
    // Most-used shape first, then only shapes that reach somewhere new.
    const drawn = [];
    for (const [shapeId] of [...use].sort((a, b) => b[1] - a[1])) {
      const pts = (shapes.get(shapeId) ?? [])
        .sort((a, b) => a[2] - b[2])
        .map(([lon, lat]) => [lon, lat])
        .filter(within);
      if (pts.length < 2) continue;
      const sample = densify(pts).filter((_, i) => i % 5 === 0);
      const fresh = sample.filter((p) => !drawn.some((q) => metres(p, q) < 150)).length;
      if (drawn.length && fresh / sample.length < 0.04) continue;
      drawn.push(...densify(pts));
      const coordinates = simplify(pts, 0.00012).map(([x, y]) => [
        Number(x.toFixed(5)),
        Number(y.toFixed(5)),
      ]);
      lines.push({
        type: "Feature",
        properties: { short, mode },
        geometry: { type: "LineString", coordinates },
      });
    }
  }
  console.error(`Folder ${folder}: ${routes.size} routes, ${parents.size} stops served`);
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
