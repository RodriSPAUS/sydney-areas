import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BRISBANE, MELBOURNE, SYDNEY } from "../../cities/index.ts";
import type { Suburb } from "../suburb-types.ts";
import { createMcpHandler, LATEST_PROTOCOL_VERSION } from "./protocol.ts";
import { buildTools, normalise } from "./tools.ts";

const counts = (n: number) => ({
  homicide: 0,
  sexualAssault: 0,
  otherSexual: 0,
  assaultNonDv: n,
  assaultPolice: 0,
  assaultDv: 1,
  robbery: 0,
  stealFromPerson: 0,
  breakEnterDwelling: n,
  stealFromDwelling: 0,
  stealFromVehicle: 0,
  motorVehicleTheft: 0,
  maliciousDamage: 0,
  stealRetail: 99,
});

function suburb(id: string, name: string, extra: Partial<Suburb> = {}): Suburb {
  return {
    id,
    name,
    bbox: [151, -34, 151.1, -33.9],
    transit: {
      rail: 0,
      metro: 0,
      busway: 0,
      lightrail: 0,
      ferry: 0,
      total: 0,
      walkPct: 0,
      modesNearby: [],
      names: [],
    },
    ...extra,
  };
}

const SUBURBS: Suburb[] = [
  suburb("bondi", "Bondi", {
    safety: {
      period12: "Jul 2025 – Jun 2026",
      last12Months: counts(10),
      population: 10000,
      allPer1000: 2,
      violencePer1000: 1,
      propertyPer1000: 1,
      domesticPer1000: 0.1,
    },
    housing: {
      medianWeeklyRent: 900,
      source: "bonds",
      period: "Jun 2026 quarter",
      postcode: "2026",
      rent2Br: 950,
    },
  }),
  suburb("bondi-beach", "Bondi Beach", {
    safety: {
      period12: "Jul 2025 – Jun 2026",
      last12Months: counts(40),
      population: 10000,
      allPer1000: 8,
      violencePer1000: 4,
      propertyPer1000: 4,
      domesticPer1000: 0.1,
    },
    housing: {
      medianWeeklyRent: 1000,
      source: "bonds",
      period: "Jun 2026 quarter",
      postcode: "2026",
    },
  }),
  suburb("sydney", "Sydney", {
    safety: {
      period12: "Jul 2025 – Jun 2026",
      last12Months: counts(500),
      population: 18000,
      allPer1000: 55,
      violencePer1000: 27,
      propertyPer1000: 28,
      domesticPer1000: 0.1,
    },
  }),
  suburb("tiny", "Tiny Place", {
    safety: { last12Months: counts(3), population: 200, allPer1000: null },
  }),
  suburb("st-marys", "St. Mary's"),
  suburb("richmond", "Richmond"),
];

const MELBOURNE_SUBURBS: Suburb[] = [
  suburb("richmond", "Richmond", {
    safety: {
      period12: "Oct 2025 – Sep 2026",
      last12Months: { assaultNonDv: 100, otherPerson: 20, motorVehicleTheft: 80, stealRetail: 50 },
      population: 20000,
      allPer1000: 10,
      violencePer1000: 6,
      propertyPer1000: 4,
      domesticPer1000: 0,
    },
    housing: { medianWeeklyRent: 450, source: "census-2021", period: "Census 2021" },
  }),
  suburb("footscray", "Footscray"),
];

const BRISBANE_SUBURBS: Suburb[] = [
  suburb("paddington", "Paddington"),
  suburb("herston", "Herston", {
    housing: {
      source: "bonds",
      mixed: true,
      ranked: false,
      period: "Sep 2026 quarter",
      byType: [{ label: "2 bed flat", value: 550 }],
    },
  }),
];

const handle = createMcpHandler(
  { name: "uvicus", title: "Uvicus", version: "test" },
  buildTools({
    siteUrl: "https://uvicus.com",
    cities: [
      { config: SYDNEY, suburbs: SUBURBS, datasets: [] },
      { config: MELBOURNE, suburbs: MELBOURNE_SUBURBS, datasets: [] },
      { config: BRISBANE, suburbs: BRISBANE_SUBURBS, datasets: [] },
    ],
  }),
);

let nextId = 1;
async function rpc(method: string, params?: unknown) {
  const res = await handle(
    new Request("https://uvicus.com/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
    }),
  );
  return { status: res.status, body: await res.json() };
}

async function call(name: string, args: unknown) {
  const { body } = await rpc("tools/call", { name, arguments: args });
  return body.result;
}

test("initialize negotiates the protocol version", async () => {
  const known = await rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "t", version: "1" },
  });
  assert.equal(known.body.result.protocolVersion, "2025-06-18");
  assert.deepEqual(known.body.result.capabilities, { tools: { listChanged: false } });
  const unknown = await rpc("initialize", { protocolVersion: "1999-01-01" });
  assert.equal(unknown.body.result.protocolVersion, LATEST_PROTOCOL_VERSION);
});

test("notifications get 202 and no body; GET gets 405", async () => {
  const res = await handle(
    new Request("https://uvicus.com/mcp", {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    }),
  );
  assert.equal(res.status, 202);
  assert.equal(await res.text(), "");
  const get = await handle(new Request("https://uvicus.com/mcp"));
  assert.equal(get.status, 405);
});

test("bad JSON, unknown method and unsupported version header", async () => {
  const bad = await handle(new Request("https://uvicus.com/mcp", { method: "POST", body: "{" }));
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, -32700);
  const { body } = await rpc("resources/list");
  assert.equal(body.error.code, -32601);
  const v = await handle(
    new Request("https://uvicus.com/mcp", {
      method: "POST",
      headers: { "mcp-protocol-version": "2000-01-01" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    }),
  );
  assert.equal(v.status, 400);
});

test("tools/list exposes five read-only tools with JSON schemas", async () => {
  const { body } = await rpc("tools/list");
  const tools = body.result.tools;
  assert.deepEqual(
    tools.map((t: { name: string }) => t.name),
    ["search_suburbs", "get_suburb", "compare_suburbs", "rank_suburbs", "get_sources"],
  );
  for (const t of tools) {
    assert.equal(t.inputSchema.type, "object");
    assert.equal(t.annotations.readOnlyHint, true);
  }
  const search = tools[0];
  assert.deepEqual(search.inputSchema.required, ["query"]);
});

test("search by name, punctuation-free name and postcode", async () => {
  const byName = await call("search_suburbs", { query: "bondi" });
  assert.deepEqual(
    byName.structuredContent.suburbs.map((s: { id: string }) => s.id),
    ["bondi", "bondi-beach"],
  );
  const marys = await call("search_suburbs", { query: "st marys" });
  assert.equal(marys.structuredContent.suburbs[0].id, "st-marys");
  const postcode = await call("search_suburbs", { query: "2026" });
  assert.equal(postcode.structuredContent.count, 2);
  assert.equal(normalise("St. Mary’s"), "st marys");
});

test("get_suburb keeps caveats, drops retail theft, ranks among ranked suburbs", async () => {
  const r = await call("get_suburb", { suburb: "Bondi" });
  const p = r.structuredContent;
  assert.equal(p.id, "bondi");
  assert.equal(p.url, "https://uvicus.com/sydney/suburb/bondi");
  assert.equal("stealRetail" in p.safety.incidents.byOffence, false);
  assert.equal(p.safety.ranks.all.rank, 1);
  assert.equal(p.safety.ranks.all.of, 3); // "tiny" has no rate
  assert.match(p.safety.notes[0], /Not an official BOCSAR score/);
  assert.equal(p.housing.weeklyRentByDwellingAud.twoBedroom, 950);
  assert.equal(JSON.parse(r.content[0].text).id, "bondi");
});

test("get_suburb flags small and visitor-hub suburbs", async () => {
  const tiny = (await call("get_suburb", { suburb: "tiny" })).structuredContent;
  assert.equal(tiny.safety.ranks.all, null);
  assert.ok(tiny.safety.notes.some((n: string) => n.includes("fewer than 1,000")));
  const cbd = (await call("get_suburb", { suburb: "sydney" })).structuredContent;
  assert.ok(cbd.safety.notes.some((n: string) => n.includes("workers or visitors")));
});

test("unknown or ambiguous suburbs are tool errors, not protocol errors", async () => {
  const none = await call("get_suburb", { suburb: "Atlantis" });
  assert.equal(none.isError, true);
  assert.match(none.content[0].text, /search_suburbs/);
  const bad = await call("get_suburb", {});
  assert.equal(bad.isError, true);
  const { body } = await rpc("tools/call", { name: "nope", arguments: {} });
  assert.equal(body.error.code, -32602);
});

test("rank_suburbs lists highest first when asked", async () => {
  const r = (await call("rank_suburbs", { layer: "safety", order: "highest", limit: 2 }))
    .structuredContent;
  assert.deepEqual(
    r.suburbs.map((s: { id: string }) => s.id),
    ["sydney", "bondi-beach"],
  );
  assert.equal(r.rankedSuburbs, 3);
  assert.equal(r.suburbs[0].rank, 3);
  const rent = (await call("rank_suburbs", { layer: "housing" })).structuredContent;
  assert.equal(rent.metric, null);
  assert.deepEqual(
    rent.suburbs.map((s: { value: number }) => s.value),
    [900, 1000],
  );
});

test("compare_suburbs needs two different suburbs", async () => {
  const ok = (await call("compare_suburbs", { suburbs: ["bondi", "Sydney"] })).structuredContent;
  assert.equal(ok.suburbs.length, 2);
  assert.equal(ok.suburbs[1].safetyAllPer1000, 55);
  const same = await call("compare_suburbs", { suburbs: ["bondi", "Bondi"] });
  assert.equal(same.isError, true);
});

test("calls without a city mean Sydney; the city argument reaches Melbourne", async () => {
  const both = (await call("search_suburbs", { query: "richmond" })).structuredContent;
  assert.deepEqual(
    both.suburbs.map((s: { city: string }) => s.city),
    ["sydney", "melbourne"],
  );
  const plain = (await call("get_suburb", { suburb: "richmond" })).structuredContent;
  assert.equal(plain.url, "https://uvicus.com/sydney/suburb/richmond");
  const melb = (await call("get_suburb", { suburb: "Richmond", city: "melbourne" }))
    .structuredContent;
  assert.equal(melb.url, "https://uvicus.com/melbourne/suburb/richmond");
  assert.equal(melb.safety.incidents.violence, 120); // otherPerson counts as violence
  assert.equal(melb.safety.incidents.all, 200);
  assert.equal(melb.housing.source, "ABS Census 2021");
  assert.match(melb.safety.notes[0], /Not an official CSA score/);
  assert.doesNotMatch(JSON.stringify(melb), /BOCSAR|DCJ|TfNSW/);
  const mixed = await call("compare_suburbs", { suburbs: ["bondi", "footscray"] });
  assert.equal(mixed.isError, true);
});

test("Brisbane says it has no crime figures and no domestic metric", async () => {
  const p = (await call("get_suburb", { suburb: "paddington", city: "brisbane" }))
    .structuredContent;
  assert.equal(p.safety, null);
  assert.match(p.safetyNote, /not available here yet/);
  assert.match(p.safetyNote, /does not mean there is no crime/);
  // The interface switch and the data marker are removed together.
  const data = JSON.parse(readFileSync("src/data/brisbane/safety.json", "utf8"));
  assert.equal(Boolean(data.pending), Boolean(BRISBANE.crimePending));
  const domestic = await call("rank_suburbs", {
    layer: "safety",
    metric: "domestic",
    city: "brisbane",
  });
  assert.equal(domestic.isError, true);
});

test("a suburb with rooms mixed in has figures by type and no median", async () => {
  const { housing } = (await call("get_suburb", { suburb: "herston", city: "brisbane" }))
    .structuredContent;
  assert.equal(housing.medianWeeklyRentAud, null);
  assert.equal(housing.rank, null);
  assert.equal(housing.weeklyRentByDwellingAud.byDwelling[0].value, 550);
  assert.match(housing.notes[0], /rented rooms/);
});

test("batch requests answer each request", async () => {
  const res = await handle(
    new Request("https://uvicus.com/mcp", {
      method: "POST",
      body: JSON.stringify([
        { jsonrpc: "2.0", id: "a", method: "ping" },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        { jsonrpc: "2.0", id: "b", method: "tools/list" },
      ]),
    }),
  );
  const out = await res.json();
  assert.deepEqual(
    out.map((r: { id: string }) => r.id),
    ["a", "b"],
  );
});
