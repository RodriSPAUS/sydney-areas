#!/usr/bin/env node
/**
 * ABS SAL 2021 polygons for a Greater Capital City, from the ABS Census 2021
 * feature service. Keeps a suburb when the middle of its area is inside the
 * capital-city boundary. Sydney keeps its own older script and envelope.
 *
 *   npm run data:polygons:city -- --city melbourne
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cityFromArgs } from "./lib/cities.mjs";
import { contains, polygonsOf } from "./lib/walkshed.mjs";

const SERVICE =
  "https://services1.arcgis.com/vHnIGBHHqDR6y0CR/arcgis/rest/services/2021_ABS_General_Community_Profile/FeatureServer";
const GCCSA_LAYER = 2;
const SAL_LAYER = 5;
const OFFSET = 0.00028;
const PAGE = 400;

const city = cityFromArgs();
if (city.id === "sydney") {
  console.error("Sydney uses npm run data:polygons.");
  process.exit(1);
}
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "src", "data", city.id, "polygons.json");

async function query(layer, params) {
  const search = new URLSearchParams({ outSR: "4326", f: "geojson", ...params });
  const res = await fetch(`${SERVICE}/${layer}/query?${search}`);
  if (!res.ok) throw new Error(`ABS feature service answered ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(`ABS feature service: ${body.error.message}`);
  return body;
}

/** "Richmond (Vic.)" → "Richmond"; "Hillside (Melton - Vic.)" → "Hillside (Melton)". */
function displayName(absName) {
  return absName
    .replace(/\s*\((?:[^()]*?\s-\s)?(?:Vic\.|Qld|NSW)\)\s*$/i, (m) => {
      const place = m.match(/\(([^()]*?)\s-\s/);
      return place ? ` (${place[1]})` : "";
    })
    .trim();
}

function slugId(name) {
  return name
    .toLowerCase()
    .replace(/['’.()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function bboxOf(geom) {
  const box = [180, 90, -180, -90];
  for (const [outer] of polygonsOf(geom)) {
    for (const [x, y] of outer) {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
  }
  return box;
}

/** Area-weighted centre of the largest ring. */
function centreOf(geom) {
  let best = null;
  for (const [outer] of polygonsOf(geom)) {
    let a = 0;
    let cx = 0;
    let cy = 0;
    const [ox, oy] = outer[0];
    for (let i = 0; i < outer.length - 1; i++) {
      const x1 = outer[i][0] - ox;
      const y1 = outer[i][1] - oy;
      const x2 = outer[i + 1][0] - ox;
      const y2 = outer[i + 1][1] - oy;
      const cross = x1 * y2 - x2 * y1;
      a += cross;
      cx += (x1 + x2) * cross;
      cy += (y1 + y2) * cross;
    }
    if (a !== 0 && (!best || Math.abs(a) > best.area)) {
      best = { area: Math.abs(a), at: [ox + cx / (3 * a), oy + cy / (3 * a)] };
    }
  }
  return best?.at ?? null;
}

const boundary = (
  await query(GCCSA_LAYER, {
    where: `GCCSA_CODE_2021='${city.gccsa}'`,
    outFields: "GCCSA_NAME_2021",
    maxAllowableOffset: "0.0005",
  })
).features[0];
if (!boundary) throw new Error(`No boundary for ${city.gccsa}`);

const raw = [];
for (let offset = 0; ;) {
  const body = await query(SAL_LAYER, {
    where: `SAL_CODE_2021 LIKE '${city.stateCode}%'`,
    outFields: "SAL_CODE_2021,SAL_NAME_2021",
    geometry: bboxOf(boundary.geometry).join(","),
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    maxAllowableOffset: String(OFFSET),
    geometryPrecision: "5",
    orderByFields: "SAL_CODE_2021",
    resultRecordCount: String(PAGE),
    resultOffset: String(offset),
  });
  raw.push(...body.features);
  console.error(`SAL page at ${offset}: ${body.features.length}`);
  const more = body.exceededTransferLimit ?? body.properties?.exceededTransferLimit;
  if (!body.features.length || !more) break;
  offset += body.features.length;
}

const seen = new Set();
const features = [];
for (const f of raw) {
  if (!f.geometry) continue;
  const at = centreOf(f.geometry);
  if (!at || !contains(at[0], at[1], boundary.geometry)) continue;
  const name = displayName(String(f.properties.SAL_NAME_2021));
  const id = slugId(name);
  if (seen.has(id)) throw new Error(`Two suburbs share the id "${id}". Give one a longer name.`);
  seen.add(id);
  features.push({
    type: "Feature",
    id,
    bbox: bboxOf(f.geometry),
    properties: { id, name, code: String(f.properties.SAL_CODE_2021) },
    geometry: f.geometry,
  });
}
features.sort((a, b) => a.properties.name.localeCompare(b.properties.name, "en"));

const json = `${JSON.stringify({ type: "FeatureCollection", features })}\n`;
await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, json);
console.error(
  `Wrote ${outPath} (${features.length} suburbs, ${(json.length / 1e6).toFixed(2)} MB)`,
);
