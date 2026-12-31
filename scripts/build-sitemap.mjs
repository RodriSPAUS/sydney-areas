#!/usr/bin/env node
/**
 * Writes public/sitemap.xml and src/data/suburb-index.json (the names the city
 * chooser searches). Re-run after any city's polygons or figures change.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CITIES } from "./lib/cities.mjs";

const SITE_URL = "https://uvicus.com";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

const urls = ["/", "/about"];
const index = {};
for (const { id } of Object.values(CITIES)) {
  const suburbs = read(`src/data/${id}/polygons.json`).features.map((f) => f.properties);
  urls.push(
    `/${id}`,
    ...suburbs
      .map((s) => s.id)
      .sort()
      .map((s) => `/${id}/suburb/${encodeURIComponent(s)}`),
  );
  index[id] = {
    crimeTo: read(`src/data/${id}/safety.json`).latestMonthInFile,
    suburbs: suburbs.map((s) => [s.id, s.name]),
  };
}

const body = urls.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join("\n");
writeFileSync(
  "public/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
);
writeFileSync("src/data/suburb-index.json", `${JSON.stringify(index)}\n`);
console.error(`Wrote public/sitemap.xml (${urls.length} URLs) and src/data/suburb-index.json`);
