#!/usr/bin/env node
/**
 * src/data/<city>/transit.json: how much of each suburb is near a stop. Run
 * after the stops or the polygons change.
 *
 *   npm run data:transit -- --city melbourne
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cityFromArgs } from "./lib/cities.mjs";
import { transitRows } from "./lib/walkshed.mjs";

const dir = `src/data/${cityFromArgs().id}`;
const read = (name) => JSON.parse(readFileSync(`${dir}/${name}.json`, "utf8"));
const rows = transitRows(read("polygons").features, read("transit-stops").places);
writeFileSync(`${dir}/transit.json`, `${JSON.stringify({ suburbs: rows })}\n`);
const near = rows.filter((r) => r.walkPct > 0);
console.error(
  `${dir}/transit.json: ${near.length} of ${rows.length} suburbs near a stop, ${near.filter((r) => r.walkPct === 100).length} fully`,
);
