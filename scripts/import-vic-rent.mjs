#!/usr/bin/env node
/**
 * Build src/data/melbourne/rent.json from Homes Victoria's "Moving annual
 * median rent by suburb and town" workbook.
 *
 *   npm run data:rent:vic -- <file.xlsx>
 *
 * Download the file by hand each quarter from
 * https://discover.data.vic.gov.au/dataset/rental-report-quarterly-moving-annual-rents-by-suburb-and-town
 *
 * The workbook reports about 110 metropolitan areas, some of them several
 * suburbs together ("Richmond-Burnley"). Only suburbs an area names get its
 * figure. The rest, such as Point Cook, are left out rather than guessed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import ExcelJS from "exceljs";

const SOURCE_URL =
  "https://discover.data.vic.gov.au/dataset/rental-report-quarterly-moving-annual-rents-by-suburb-and-town";
const TOTAL = "All properties";
const TYPES = [
  "1 bedroom flat",
  "2 bedroom flat",
  "3 bedroom flat",
  "2 bedroom house",
  "3 bedroom house",
  "4 bedroom house",
];
const REGIONS = /Melbourne$|^Mornington Peninsula$/;
/** Areas whose name is not a suburb name. */
const ALIAS = { "CBD-St Kilda Rd": ["Melbourne"], "Yarra Ranges": [] };

function fail(message) {
  console.error(message);
  process.exit(1);
}

const file = process.argv[2];
if (!file) fail("Usage: npm run data:rent:vic -- <file.xlsx>");
const book = new ExcelJS.Workbook();
await book.xlsx.readFile(file);

const cell = (row, col) => {
  const v = row.getCell(col).value;
  return v && typeof v === "object" && "result" in v ? v.result : v;
};

/** area → { count, median } for the newest year, metropolitan regions only. */
function readSheet(name) {
  const sheet = book.getWorksheet(name) ?? fail(`No "${name}" sheet. The layout changed.`);
  const [periods, heads] = [sheet.getRow(2), sheet.getRow(3)];
  let col = 0;
  for (let c = 3; c <= sheet.columnCount; c++) if (cell(periods, c)) col = c;
  if (cell(heads, col) !== "Median" || cell(heads, col - 1) !== "Count")
    fail(`"${name}" does not end in Count and Median columns. The layout changed.`);
  const areas = new Map();
  let region = "";
  for (let r = 4; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    region = cell(row, 1) || region;
    const area = cell(row, 2);
    if (!area || area === "Group Total" || !REGIONS.test(region)) continue;
    const median = cell(row, col);
    areas.set(String(area).trim(), {
      median: typeof median === "number" ? median : null,
      count: Number(cell(row, col - 1)) || null,
    });
  }
  return { period: String(cell(periods, col)), areas };
}

const all = readSheet(TOTAL);
const byType = TYPES.map((label) => ({ label, ...readSheet(label) }));
if (byType.some(({ period }) => period !== all.period)) fail("Sheets end in different quarters.");

const { features } = JSON.parse(readFileSync("src/data/melbourne/polygons.json", "utf8"));
const byName = new Map(features.map((f) => [f.properties.name, f.properties]));

/** "East Brunswick" is the ABS suburb Brunswick East. */
function suburbFor(part) {
  const name = part.trim().replace(/^Mt /, "Mount ");
  const turned = name.match(/^(East|West|North|South) (.+)$/);
  return byName.get(name) ?? (turned && byName.get(`${turned[2]} ${turned[1]}`));
}

const rows = new Map();
const unknown = [];
for (const [area, { median, count }] of all.areas) {
  for (const part of ALIAS[area] ?? area.split("-")) {
    const suburb = suburbFor(part);
    if (!suburb) {
      unknown.push(`${part} (${area})`);
      continue;
    }
    if (rows.has(suburb.id)) fail(`${suburb.name} is in two areas.`);
    rows.set(suburb.id, {
      id: suburb.id,
      name: suburb.name,
      area,
      medianWeeklyRent: median,
      bonds: count,
      byType: byType.flatMap(({ label, areas }) => {
        const value = areas.get(area)?.median;
        return value ? [{ label, value }] : [];
      }),
      period: `Year to ${all.period}`,
    });
  }
}
if (unknown.length) fail(`Areas that match no suburb: ${unknown.join(", ")}. Add them to ALIAS.`);

const suburbs = features.flatMap((f) => rows.get(f.properties.id) ?? []);
writeFileSync(
  "src/data/melbourne/rent.json",
  `${JSON.stringify(
    {
      source: "Homes Victoria Rental Report, moving annual median rent by suburb and town",
      sourceUrl: SOURCE_URL,
      licence: "CC BY 4.0",
      attribution: "Homes Victoria, Rental Report",
      period: `Year to ${all.period}`,
      extractedAt: new Date().toISOString(),
      suburbs,
    },
    null,
    1,
  )}\n`,
);
console.error(
  `${suburbs.length} of ${features.length} suburbs, ${all.areas.size} areas, ${all.period}`,
);
