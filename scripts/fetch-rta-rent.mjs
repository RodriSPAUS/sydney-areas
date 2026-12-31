#!/usr/bin/env node
/**
 * Build src/data/brisbane/rent.json from the Residential Tenancies Authority's
 * bond statistics workbook: median weekly rent of new bonds by suburb, newest
 * quarter.
 *
 *   npm run data:rent:qld
 *   npm run data:rent:qld -- --file <path>  uses a copy you already have
 *
 * A suburb gets a figure only under its own name. A suburb without one is left
 * out, never given a neighbour's.
 *
 * "All dwellings" includes rented rooms (the state sheets add up that way:
 * general tenancies plus rooming accommodation). By suburb the RTA does not
 * list rooms, so where more than MIXED_SHARE of the new bonds are in none of
 * its house, flat and townhouse rows, the all-dwellings median is dropped: the
 * suburb keeps its figures by type, marked `mixed`, and is not ranked.
 *
 * When the download or the workbook fails and rent.json already has rents, that
 * file is left as it is and the script exits 0. In a GitHub Action it also sets
 * the `rent_kept` output to the quarter that was kept.
 */
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";

const WORKBOOK_URL =
  "https://www.rta.qld.gov.au/sites/default/files/2023-04/rta-bond-statistics.xlsx";
const ATTRIBUTION = "Residential Tenancies Authority (Queensland), bond statistics";
const LICENCE = "CC BY 3.0 AU";
const TOTAL = "All dwellings";
/** Statewide the share is under a fifth. */
const MIXED_SHARE = 1 / 3;
const TYPES = {
  "Flat 1": "1 bed flat",
  "Flat 2": "2 bed flat",
  "Flat 3": "3 bed flat",
  "House 2": "2 bed house",
  "House 3": "3 bed house",
  "House 4": "4 bed house",
  "Townhouse 2": "2 bed townhouse",
  "Townhouse 3": "3 bed townhouse",
};

/** The RTA calls the city centre "Brisbane": with Spring Hill and Petrie Terrace it adds up to postcode 4000. */
const RENAMED = { "brisbane-city": "Brisbane" };

/**
 * Suburbs whose name is used elsewhere in Queensland, and the RTA row that is
 * theirs. The RTA adds a postcode to some such names and not to others, so a
 * bare name can be the other place: its "Mount Pleasant" is Mackay's and its
 * "White Rock" is Cairns's. Each entry was checked against ABS Census 2021:
 * the row's bonds match this suburb's rented dwellings and the namesake has
 * almost none. A suburb of this kind that is not listed gets no figure.
 */
const NAMESAKES = {
  "albion-brisbane": "Albion",
  "ascot-brisbane": "Ascot",
  "clontarf-moreton-bay": "Clontarf",
  "mackenzie-brisbane": "Mackenzie",
  "newtown-ipswich": "Newtown (4305)",
  "red-hill-brisbane": "Red Hill",
  "springfield-ipswich": "Springfield",
  "the-gap-brisbane": "The Gap (4061)",
  "west-end-brisbane": "West End (4101)",
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "src", "data", "brisbane");
const outPath = join(dataDir, "rent.json");
const cachePath = join(root, "data", "cache", "rta-bond-statistics.xlsx");

async function workbookPath() {
  const at = process.argv.indexOf("--file");
  if (at !== -1) return process.argv[at + 1];
  // The address stays the same when the figures change, so no cached copy.
  const res = await fetch(WORKBOOK_URL, { headers: { "User-Agent": "Uvicus/1.0" } });
  if (!res.ok) throw new Error(`download answered ${res.status}`);
  await mkdir(dirname(cachePath), { recursive: true });
  await writeFile(cachePath, Buffer.from(await res.arrayBuffer()));
  return cachePath;
}

const fold = (name) => name.toLowerCase().replace(/\s+/g, " ").trim();
const number = (value) => (typeof value === "number" && value > 0 ? value : null);

/** The sheet whose name starts with `prefix`: suburb → dwelling → newest quarter. */
function readSheet(book, prefix) {
  const sheet = book.worksheets.find((s) => s.name.startsWith(prefix));
  if (!sheet) throw new Error(`no sheet "${prefix}…"`);
  const head = (row, col) => sheet.getRow(row).getCell(col).value;
  if (head(5, 3) !== "Suburb" || head(5, 4) !== "Dwelling") {
    throw new Error(`"${sheet.name}" has moved its headings`);
  }
  const last = sheet.getRow(7).cellCount;
  const month = String(head(6, last));
  const year = Number(head(7, last));
  if (!/^(Mar|Jun|Sep|Dec)$/.test(month) || !(year > 2020)) {
    throw new Error(`"${sheet.name}" does not end in a quarter`);
  }
  const suburbs = new Map();
  let suburb = "";
  sheet.eachRow((row, at) => {
    if (at < 9) return;
    suburb = String(row.getCell(3).value ?? "") || suburb;
    const dwelling = String(row.getCell(4).value ?? "");
    if (!suburb || !dwelling) return;
    const key = fold(suburb);
    if (!suburbs.has(key)) suburbs.set(key, {});
    suburbs.get(key)[dwelling] = number(row.getCell(last).value);
  });
  return { month, year, suburbs };
}

/** Sortable: later quarters are larger. */
const quarterKey = (period) => {
  const [month, year] = String(period).split(" ");
  return Number(year) * 4 + ["Mar", "Jun", "Sep", "Dec"].indexOf(month);
};

async function build() {
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await workbookPath());
  const rents = readSheet(book, "4 ");
  const lodged = readSheet(book, "5 ");
  const period = `${rents.month} ${rents.year} quarter`;

  const { features } = JSON.parse(await readFile(join(dataDir, "polygons.json"), "utf8"));
  const suburbs = features.flatMap(({ properties: { id, name } }) => {
    // A name still ending in "(…)" is one the ABS had to tell apart.
    const source = RENAMED[id] ?? NAMESAKES[id] ?? (name.includes("(") ? null : name);
    const row = source ? rents.suburbs.get(fold(source)) : null;
    if (!row?.[TOTAL]) return [];
    const bonds = lodged.suburbs.get(fold(source));
    const total = bonds?.[TOTAL];
    const listed = Object.keys(TYPES).reduce((sum, key) => sum + (bonds?.[key] ?? 0), 0);
    // Without a count of bonds the mix is unknown, so the median is not trusted.
    const mixed = !total || (total - listed) / total > MIXED_SHARE;
    return [
      {
        id,
        name,
        ...(mixed ? { mixed } : { medianWeeklyRent: row[TOTAL] }),
        bonds: total ?? null,
        byType: Object.entries(TYPES).flatMap(([key, label]) =>
          row[key] ? [{ label, value: row[key] }] : [],
        ),
        period,
      },
    ];
  });
  // A moved bonds sheet would mark almost everything.
  const mixed = suburbs.filter((s) => s.mixed).length;
  if (mixed > suburbs.length / 3)
    throw new Error(`${mixed} of ${suburbs.length} suburbs look mixed`);
  return { period, suburbs };
}

/** The current rent.json if it has rents worth keeping, else null. */
async function readPrevious() {
  try {
    const data = JSON.parse(await readFile(outPath, "utf8"));
    return data.suburbs.length ? data : null;
  } catch {
    return null;
  }
}

const previous = await readPrevious();
try {
  const { period, suburbs } = await build();
  if (!suburbs.length) throw new Error("no suburb matched");
  if (previous && quarterKey(period) < quarterKey(previous.period)) {
    throw new Error(`the workbook ends at the ${period}`);
  }
  // A layout change can parse "successfully" and lose most rows.
  if (previous && suburbs.length < previous.suburbs.length * 0.9) {
    throw new Error(`only ${suburbs.length} suburbs got a rent, was ${previous.suburbs.length}`);
  }
  const payload = {
    source: ATTRIBUTION,
    sourceUrl: WORKBOOK_URL,
    licence: LICENCE,
    attribution: ATTRIBUTION,
    period,
    extractedAt: new Date().toISOString(),
    suburbs,
  };
  await writeFile(outPath, `${JSON.stringify(payload, null, 1)}\n`);
  const mixed = suburbs.filter((s) => s.mixed).map((s) => s.name);
  console.error(`Wrote ${outPath}: ${suburbs.length} suburbs, ${period}`);
  console.error(`No single median (rooms mixed in), ${mixed.length}: ${mixed.join(", ")}`);
} catch (err) {
  const reason = err instanceof Error ? err.message : String(err);
  if (!previous) {
    console.error(`RTA rents failed: ${reason}`);
    process.exit(1);
  }
  const message = `RTA rents not updated (${reason}). Keeping ${outPath} from the ${previous.period}.`;
  console.error(`WARNING: ${message}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::warning::${message}`);
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `rent_kept=${previous.period}\n`);
  }
}
