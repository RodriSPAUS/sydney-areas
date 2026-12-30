#!/usr/bin/env node
/**
 * Build src/data/melbourne/safety.json from the Crime Statistics Agency (CSA)
 * "Recorded offences by LGA" workbook, Table 03: offence counts by suburb/town.
 *
 *   npm run data:csa
 *   npm run data:csa -- --fresh
 *
 * Counts, population and period only; rates and ranks are derived in the app.
 */
import { createWriteStream, readFileSync } from "node:fs";
import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { sheetRows } from "./lib/xlsx-rows.mjs";

const PACKAGE_URL =
  "https://discover.data.vic.gov.au/api/3/action/package_show?id=data-tables-recorded-offences";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * CSA offence subgroup → our count. "Other crimes against the person" is how
 * CSA folds homicide, sexual offences, abduction and blackmail at suburb level.
 * FV is family violence, which CSA defines more broadly than domestic partners.
 */
const GROUPS = [
  ["assaultDv", /^A2(11|31)\b/],
  ["assaultNonDv", /^A2(12|32)\b/],
  ["assaultPolice", /^A22\b/],
  ["robbery", /^A5\d\b/],
  ["otherPerson", /^Other crimes against the person/i],
  ["breakEnterDwelling", /^B3(11|21)\b/],
  ["stealFromVehicle", /^B42\b/],
  ["motorVehicleTheft", /^B41\b/],
  ["maliciousDamage", /^B2[12]\b/],
  ["stealRetail", /^B43\b/],
];
const KEYS = GROUPS.map(([key]) => key);

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, "data", "cache");
const dataDir = join(root, "src", "data", "melbourne");

function fail(message) {
  console.error(message);
  process.exit(1);
}

const fold = (name) =>
  String(name ?? "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The newest "Recorded offences by LGA" file; its name carries the period. */
async function latestWorkbook() {
  const res = await fetch(PACKAGE_URL);
  if (!res.ok) fail(`DataVic answered ${res.status}.`);
  const resources = (await res.json()).result.resources;
  const files = resources.flatMap((r) => {
    const m = String(r.url).match(/LGA_Recorded_Offences_Year_Ending_([A-Za-z]+)_(\d{4})\.xlsx$/i);
    const month = m ? MONTHS.indexOf(m[1].slice(0, 3)) : -1;
    return month < 0 ? [] : [{ url: r.url, year: Number(m[2]), month }];
  });
  files.sort((a, b) => b.year - a.year || b.month - a.month);
  return files[0] ?? fail("No CSA LGA workbook found on DataVic.");
}

async function download(url, fresh) {
  const path = join(cacheDir, basename(new URL(url).pathname));
  if (!fresh) {
    const cached = await stat(path).catch(() => null);
    if (cached?.size) return path;
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) fail(`CSA download failed (${res.status}).`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(`${path}.partial`));
  await rename(`${path}.partial`, path);
  return path;
}

await mkdir(cacheDir, { recursive: true });
const file = await latestWorkbook();
const path = await download(file.url, process.argv.includes("--fresh"));
console.error(`Reading ${basename(path)}`);

/** suburb name → LGA → counts, for the newest year in the table. */
const bySuburb = new Map();
let col = null;
let otherYears = 0;
for await (const v of sheetRows(path, "Table 03")) {
  if (!col) {
    col = Object.fromEntries(v.map((name, i) => [String(name).trim(), i]));
    for (const need of [
      "Year",
      "Local Government Area",
      "Suburb/Town Name",
      "Offence Subgroup",
      "Offence Subdivision",
      "Offence Count",
    ]) {
      if (!(need in col)) fail(`CSA Table 03 has no "${need}" column. The layout changed.`);
    }
    continue;
  }
  if (v[col.Year] !== file.year) {
    otherYears += 1;
    continue;
  }
  const subgroup = String(v[col["Offence Subgroup"]] ?? "").trim();
  const subdivision = String(v[col["Offence Subdivision"]] ?? "").trim();
  const key = GROUPS.find(([, re]) => re.test(subgroup) || re.test(subdivision))?.[0];
  const name = fold(v[col["Suburb/Town Name"]]);
  const lga = fold(v[col["Local Government Area"]]);
  if (!bySuburb.has(name)) bySuburb.set(name, new Map());
  const lgas = bySuburb.get(name);
  if (!lgas.has(lga)) lgas.set(lga, Object.fromEntries(KEYS.map((k) => [k, 0])));
  if (key) lgas.get(lga)[key] += Number(v[col["Offence Count"]]) || 0;
}
if (!col || !otherYears) fail("CSA Table 03 was not read.");

const polygons = JSON.parse(readFileSync(join(dataDir, "polygons.json"), "utf8")).features;
const census = JSON.parse(readFileSync(join(dataDir, "census.json"), "utf8")).suburbs;
const population = new Map(census.map((row) => [row.id, row.usualResidentPopulation]));

const end = `${MONTHS[file.month]} ${file.year}`;
const startMonth = (file.month + 1) % 12;
const period12 = `${MONTHS[startMonth]} ${startMonth === 0 ? file.year : file.year - 1} – ${end}`;

const unmatched = [];
const suburbs = polygons.map(({ properties: { id, name } }) => {
  const place = name.match(/^(.*?)\s*\((.+)\)$/);
  const lgas = bySuburb.get(fold(place ? place[1] : name));
  // A name used in two places, e.g. "Hillside (Melton)": only that council's rows.
  const rows = lgas ? [...lgas].filter(([lga]) => !place || lga === fold(place[2])) : [];
  if (!rows.length) unmatched.push(name);
  const counts = rows.length
    ? Object.fromEntries(KEYS.map((k) => [k, rows.reduce((sum, [, c]) => sum + c[k], 0)]))
    : null;
  return {
    id,
    name,
    period12,
    ...(counts ? { last12Months: counts } : {}),
    population: population.get(id) ?? null,
    populationYear: "2021",
  };
});

const payload = {
  source: "CSA Data Tables, LGA Recorded Offences, Table 03 (offences by suburb/town)",
  sourceUrl: file.url,
  licence: "CC BY 4.0",
  attribution: "Crime Statistics Agency Victoria (CSA)",
  populationSource:
    "Australian Bureau of Statistics, Census of Population and Housing 2021, usual resident population by SAL",
  extractedAt: new Date().toISOString(),
  latestMonthInFile: end,
  suburbs,
};
await writeFile(join(dataDir, "safety.json"), `${JSON.stringify(payload, null, 1)}\n`);
console.error(
  `Wrote safety.json (${suburbs.length - unmatched.length}/${suburbs.length} suburbs, ${period12})`,
);
if (unmatched.length) console.error(`No CSA rows: ${unmatched.join(", ")}`);
