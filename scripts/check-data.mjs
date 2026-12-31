#!/usr/bin/env node
/**
 * Sanity gate for refreshed data. A failed download makes some fetch scripts
 * write an empty or partial file on purpose (the app falls back to Census),
 * which is fine locally but must never reach main unnoticed. Exit 1 on any
 * failed check, so the refresh workflow stops before opening a PR.
 */
import { readFileSync } from "node:fs";
import { CITIES } from "./lib/cities.mjs";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const problems = [];

function check(label, ok, detail) {
  console.error(`${ok ? "ok  " : "FAIL"} ${label}: ${detail}`);
  if (!ok) problems.push(label);
}

const index = read("src/data/suburb-index.json");
/** Cities whose safety.json may say `pending` instead of holding counts. */
const MAY_PEND = ["brisbane"];

for (const { id, name } of Object.values(CITIES)) {
  const dir = `src/data/${id}`;
  const ids = read(`${dir}/polygons.json`).features.map((f) => f.properties.id);
  const total = ids.length;

  const { suburbs: safety, pending } = read(`${dir}/safety.json`);
  const withCounts = safety.filter((r) => r.last12Months && r.population != null).length;
  if (pending && MAY_PEND.includes(id)) {
    // Published without police figures, on purpose. Half-loaded ones still fail.
    console.error(`note ${name} crime pending: ${pending}`);
    check(
      `${name} crime pending`,
      !withCounts && safety.length === total,
      `${safety.length} of ${total} rows, ${withCounts} with counts`,
    );
  } else {
    check(`${name} crime rows`, withCounts >= total * 0.9, `${withCounts} of ${total} suburbs`);
    const period = safety[0]?.period12 ?? "missing";
    check(`${name} crime period`, /\d{4}/.test(period), period);
  }

  const census = read(`${dir}/census.json`).suburbs;
  check(
    `${name} Census rows`,
    census.length >= total * 0.95,
    `${census.length} of ${total} suburbs`,
  );
  const withAncestry = census.filter((r) => r.topAncestries?.length).length;
  if (!withAncestry) console.error(`note ${name}: no ancestry, language or family figures yet`);

  // Joining by name once gave nine Sydney suburbs the figures of a namesake elsewhere.
  const codes = new Map(
    read(`${dir}/polygons.json`).features.map((f) => [f.properties.id, f.properties.code]),
  );
  const wrong = census.filter((r) => r.salCode !== codes.get(r.id));
  check(
    `${name} Census is the right suburb`,
    !wrong.length,
    wrong.length ? wrong.map((r) => r.id).join(", ") : "every SAL code agrees",
  );

  const stops = read(`${dir}/transit-stops.json`).places.length;
  const transit = read(`${dir}/transit.json`).suburbs;
  const inStep =
    transit.length === total &&
    transit.every((r, i) => r.id === ids[i] && r.stops.every((stop) => stop < stops));
  check(`${name} transit`, inStep, inStep ? `${stops} stops` : "re-run npm run data:transit");

  const listed = index[id]?.suburbs.length;
  check(`${name} name index`, listed === total, `${listed} of ${total}; npm run data:sitemap`);
}

const dcj = read("src/data/sydney/rent.json");
const vicRents = read("src/data/melbourne/rent.json").suburbs.map((r) => r.medianWeeklyRent);
const vicOk = vicRents.length >= 150 && vicRents.every((v) => v >= 100 && v <= 5000);
check("Homes Victoria rents", vicOk, `${vicRents.length} suburbs`);

const rta = read("src/data/brisbane/rent.json");
// Suburbs with rooms mixed in have figures by type only.
const qldRents = rta.suburbs.filter((r) => !r.mixed).map((r) => r.medianWeeklyRent);
const qldOk = qldRents.length >= 220 && qldRents.every((v) => v >= 100 && v <= 5000);
check("RTA rents", qldOk, `${qldRents.length} suburbs`);
check("RTA period", /quarter/i.test(rta.period ?? ""), rta.period ?? "missing");

const polygons = read("src/data/sydney/polygons.json").features.length;
const withRent = dcj.suburbs.filter((r) => r.medianWeeklyRent != null).length;
check(
  "DCJ rent rows",
  withRent >= polygons * 0.85,
  `${withRent} of ${polygons} suburbs have a median rent`,
);
check("DCJ period", /quarter/i.test(dcj.period ?? ""), dcj.period ?? "missing");

const rents = dcj.suburbs.map((r) => r.medianWeeklyRent).filter((v) => v != null);
const outOfRange = rents.filter((v) => v < 100 || v > 5000).length;
check("DCJ rent range", outOfRange === 0, `${outOfRange} medians outside $100–$5,000 a week`);

if (problems.length) {
  console.error(`\n${problems.length} check(s) failed: ${problems.join(", ")}`);
  process.exit(1);
}
