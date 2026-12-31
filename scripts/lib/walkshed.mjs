/**
 * Share of each suburb within 800 m of a stop. Samples the polygon on a ~200 m
 * grid. Run at build time: with Melbourne's tram stops it is too slow to do on
 * every page load.
 */
const MODE_ORDER = { metro: 0, rail: 1, busway: 2, lightrail: 3, ferry: 4 };
const LAT_STEP = 0.0018;
const WALK_M = 800;
const M_PER_DEG = 111_320;

function ringLength(ring) {
  const n = ring.length;
  if (n > 1 && ring[0][0] === ring[n - 1][0] && ring[0][1] === ring[n - 1][1]) return n - 1;
  return n;
}

function onSegment(lon, lat, x1, y1, x2, y2) {
  const cross = (lat - y1) * (x2 - x1) - (lon - x1) * (y2 - y1);
  if (Math.abs(cross) > 1e-9) return false;
  return (
    lon >= Math.min(x1, x2) - 1e-9 &&
    lon <= Math.max(x1, x2) + 1e-9 &&
    lat >= Math.min(y1, y2) - 1e-9 &&
    lat <= Math.max(y1, y2) + 1e-9
  );
}

function onBoundary(lon, lat, ring) {
  const n = ringLength(ring);
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    if (onSegment(lon, lat, a[0], a[1], b[0], b[1])) return true;
  }
  return false;
}

function rayInside(lon, lat, ring) {
  const n = ringLength(ring);
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polygonsOf(geom) {
  return geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
}

export function contains(lon, lat, geom) {
  for (const [outer, ...holes] of polygonsOf(geom)) {
    if (!onBoundary(lon, lat, outer) && !rayInside(lon, lat, outer)) continue;
    if (!holes.some((hole) => !onBoundary(lon, lat, hole) && rayInside(lon, lat, hole)))
      return true;
  }
  return false;
}

function gridSamples(geom, [west, south, east, north]) {
  const pts = [];
  const cos = Math.cos((((south + north) / 2) * Math.PI) / 180) || 1;
  const lonStep = LAT_STEP / cos;
  for (let lat = south + LAT_STEP / 2; lat <= north + 1e-12; lat += LAT_STEP) {
    for (let lon = west + lonStep / 2; lon <= east + 1e-12; lon += lonStep) {
      if (contains(lon, lat, geom)) pts.push([lon, lat]);
    }
  }
  if (pts.length) return pts;
  const mid = [(west + east) / 2, (south + north) / 2];
  if (contains(mid[0], mid[1], geom)) return [mid];
  for (const [outer] of polygonsOf(geom)) {
    for (let i = 0; i < ringLength(outer); i++) {
      if (contains(outer[i][0], outer[i][1], geom)) return [[outer[i][0], outer[i][1]]];
    }
  }
  return pts;
}

/**
 * One row per polygon feature. `inside` counts stops within the boundary by
 * mode; `stops` are indexes into `places` for every stop within 800 m.
 */
export function transitRows(features, places) {
  const firstAt = places.map(({ lon, lat }) =>
    features.findIndex(({ bbox, geometry }) => {
      if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) return false;
      return contains(lon, lat, geometry);
    }),
  );
  const limit = WALK_M * WALK_M;
  return features.map((feature, index) => {
    const { bbox, geometry, properties } = feature;
    const [west, south, east, north] = bbox;
    const inside = {};
    firstAt.forEach((at, i) => {
      if (at === index) inside[places[i].mode] = (inside[places[i].mode] ?? 0) + 1;
    });
    const cos = Math.cos((((south + north) / 2) * Math.PI) / 180) || 1;
    const latPad = WALK_M / M_PER_DEG;
    const lonPad = latPad / cos;
    const nearby = places.flatMap((p, i) =>
      p.lon < west - lonPad ||
      p.lon > east + lonPad ||
      p.lat < south - latPad ||
      p.lat > north + latPad
        ? []
        : [i],
    );
    const samples = nearby.length ? gridSamples(geometry, bbox) : [];
    const hit = new Set();
    let served = 0;
    for (const [lon, lat] of samples) {
      let ok = false;
      for (const i of nearby) {
        const dy = (places[i].lat - lat) * M_PER_DEG;
        const dx = (places[i].lon - lon) * M_PER_DEG * cos;
        if (dx * dx + dy * dy > limit) continue;
        ok = true;
        hit.add(i);
      }
      if (ok) served += 1;
    }
    const stops = [...hit].sort(
      (a, b) =>
        MODE_ORDER[places[a].mode] - MODE_ORDER[places[b].mode] ||
        places[a].name.localeCompare(places[b].name, "en"),
    );
    return {
      id: properties.id,
      walkPct: samples.length ? Math.round((served / samples.length) * 100) : 0,
      inside,
      stops,
    };
  });
}
