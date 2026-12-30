import type { MultiPolygon, Polygon } from "geojson";
import type { BBox } from "@/lib/suburb-types";

type PolyGeom = Polygon | MultiPolygon;

/** Pad a tiny suburb so fitBounds centres it in the remaining map, not edge-on. */
export function expandBBox(bbox: BBox, minSpan = 0.022): BBox {
  const [west, south, east, north] = bbox;
  const lngPad = Math.max((minSpan - (east - west)) / 2, (east - west) * 0.45, 0.004);
  const latPad = Math.max((minSpan - (north - south)) / 2, (north - south) * 0.45, 0.004);
  return [west - lngPad, south - latPad, east + lngPad, north + latPad];
}

export function projectGeometry(
  geom: PolyGeom,
  project: (lng: number, lat: number) => { x: number; y: number },
): string {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  return polys
    .flatMap((rings) =>
      rings.map((ring) => {
        const pts = ring.map(([lng, lat], i) => {
          const p = project(lng, lat);
          return `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        });
        return `${pts.join(" ")} Z`;
      }),
    )
    .join(" ");
}

export function bboxCorners(bbox: BBox): [[number, number], [number, number]] {
  const [west, south, east, north] = bbox;
  return [
    [west, south],
    [east, north],
  ];
}

export function fitPadding(sheetOpen: boolean): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  const w = Math.max(typeof window === "undefined" ? 390 : window.innerWidth, 1);
  const h = Math.max(typeof window === "undefined" ? 640 : window.innerHeight, 1);
  const desktop = w >= 768;
  const headerBottom =
    typeof document === "undefined"
      ? 148
      : Math.round(document.querySelector("main > header")?.getBoundingClientRect().bottom ?? 148);
  const top = headerBottom + 12;
  let bottom = sheetOpen ? (desktop ? 64 : Math.round(h * 0.42) + 12) : 56;
  const left = 16;
  let right = sheetOpen && desktop ? 376 : 16;
  if (h - top - bottom < 120) bottom = Math.max(48, h - top - 120);
  if (w - left - right < 120) right = Math.max(16, w - left - 120);
  return { top, bottom, left, right };
}
