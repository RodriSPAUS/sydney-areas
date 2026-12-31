import type {
  ExpressionSpecification,
  Map as MapLibreMap,
  MapGeoJSONFeature,
  StyleSpecification,
} from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { SuburbShapes } from "@/components/suburb-shapes";
import { SuburbTooltip } from "@/components/suburb-tooltip";
import { fillColorExpression, TRANSIT_MODE_COLOR } from "@/lib/choropleth";
import { useCity } from "@/lib/city-context";
import type { City } from "@/lib/city-model";
import { bboxCorners, expandBBox, fitPadding } from "@/lib/geo";
import { useMapStore } from "@/lib/map-store";

const DEFAULT_ZOOM = 9.4;

/**
 * OpenFreeMap Positron: vector OSM basemap, free for commercial use, no key.
 * The Esri Canvas tiles this replaces are licensed for ArcGIS accounts only.
 */
const BASEMAP_URL = "https://tiles.openfreemap.org/styles/positron";

/** If the basemap style cannot be fetched, suburbs still draw on a plain ground. */
const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  name: "plain",
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#e8e4dc" } }],
};

async function loadBasemap(): Promise<StyleSpecification> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(BASEMAP_URL, { signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as StyleSpecification;
  } catch {
    return FALLBACK_STYLE;
  } finally {
    window.clearTimeout(timer);
  }
}

/*
 * Selected and hovered must never look alike: the selected suburb gets the
 * strongest fill and a thick near-black outline; a hovered one only lifts its
 * fill a little and gets a medium outline, so with the sheet open there is
 * still exactly one suburb that reads as "chosen".
 */
function fillOpacity(selectedId: string): ExpressionSpecification {
  return [
    "case",
    ["==", ["get", "id"], selectedId],
    0.92,
    ["boolean", ["feature-state", "hover"], false],
    selectedId ? 0.7 : 0.82,
    ["==", ["get", "hasFigures"], 1],
    selectedId ? 0.62 : 0.72,
    selectedId ? 0.48 : 0.58,
  ];
}

function selectedFilter(selectedId: string): ExpressionSpecification {
  return ["==", ["get", "id"], selectedId];
}

const LINE_WIDTH: ExpressionSpecification = [
  "case",
  ["boolean", ["feature-state", "hover"], false],
  1.8,
  1.15,
];

const LINE_COLOR: ExpressionSpecification = [
  "case",
  ["boolean", ["feature-state", "hover"], false],
  "#6B645C",
  "#4A433C",
];

function canHover() {
  return (
    typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
}

function fitToSelected(map: MapLibreMap, city: City) {
  const id = useMapStore.getState().selectedId;
  if (!id) return;
  const suburb = city.byId[id];
  if (!suburb) return;
  const box = expandBBox(suburb.bbox);
  const padding = fitPadding(true);
  const [west, south, east, north] = box;
  const run = () => {
    try {
      map.stop();
      map.fitBounds(bboxCorners(box), {
        padding,
        duration: 800,
        maxZoom: 14.5,
        essential: true,
      });
    } catch {
      map.easeTo({
        center: [(west + east) / 2, (south + north) / 2],
        zoom: 14,
        duration: 800,
        essential: true,
        padding,
      });
    }
  };
  run();
}

function transitPaint(): ExpressionSpecification {
  return [
    "match",
    ["get", "mode"],
    "rail",
    TRANSIT_MODE_COLOR.rail,
    "metro",
    TRANSIT_MODE_COLOR.metro,
    "busway",
    TRANSIT_MODE_COLOR.busway,
    "lightrail",
    TRANSIT_MODE_COLOR.lightrail,
    "ferry",
    TRANSIT_MODE_COLOR.ferry,
    TRANSIT_MODE_COLOR.rail,
  ];
}

const TRANSIT_LAYER_IDS = ["transit-stops", "transit-lines", "transit-lines-casing"];

/** Adds the GTFS line layers under the stop dots once their chunk has loaded. */
function ensureTransitLines(map: MapLibreMap, city: City) {
  void city.loadTransitLines().then((lines) => {
    if (!lines || map.getSource("transit-lines") || !map.getLayer("transit-stops")) return;
    const visibility = useMapStore.getState().choropleth === "transit" ? "visible" : "none";
    map.addSource("transit-lines", { type: "geojson", data: lines });
    map.addLayer(
      {
        id: "transit-lines-casing",
        type: "line",
        source: "transit-lines",
        minzoom: 9,
        layout: { visibility, "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#FFFCFF",
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3.5, 14, 7],
          "line-opacity": 0.85,
        },
      },
      "transit-stops",
    );
    map.addLayer(
      {
        id: "transit-lines",
        type: "line",
        source: "transit-lines",
        minzoom: 9,
        layout: { visibility, "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": transitPaint(),
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.6, 14, 3.4],
          "line-opacity": 0.92,
        },
      },
      "transit-stops",
    );
  });
}

function addLayers(map: MapLibreMap, city: City) {
  if (map.getSource("suburbs")) return;
  map.addSource("suburbs", {
    type: "geojson",
    data: city.suburbsGeoJSON(),
    promoteId: "id",
  });

  const st = useMapStore.getState();
  const selectedId = st.selectedId ?? "";

  map.addLayer({
    id: "suburbs-fill",
    type: "fill",
    source: "suburbs",
    paint: {
      "fill-color": fillColorExpression(st.choropleth, st.safetyMetric),
      "fill-opacity": fillOpacity(selectedId),
      "fill-opacity-transition": { duration: 160 },
      "fill-antialias": true,
    },
  });
  map.addLayer({
    id: "suburbs-casing",
    type: "line",
    source: "suburbs",
    paint: {
      "line-color": "#FFFCFF",
      "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.8, 12, 2.6],
      "line-opacity": 0.55,
    },
  });
  map.addLayer({
    id: "suburbs-outline",
    type: "line",
    source: "suburbs",
    paint: {
      "line-color": LINE_COLOR,
      "line-width": LINE_WIDTH,
      "line-opacity": 0.95,
    },
  });
  // Drawn last among the lines so a neighbour's edge never paints over it.
  map.addLayer({
    id: "suburbs-selected",
    type: "line",
    source: "suburbs",
    filter: selectedFilter(selectedId),
    layout: { "line-join": "round" },
    paint: { "line-color": "#1C1917", "line-width": 3.2 },
  });
  map.addLayer({
    id: "suburb-labels",
    type: "symbol",
    source: "suburbs",
    minzoom: 12,
    layout: {
      "text-field": ["get", "name"],
      "text-size": 11,
      "text-font": ["Noto Sans Regular"],
      "text-padding": 4,
    },
    paint: {
      "text-color": "#1C1917",
      "text-halo-color": "#FFFCFF",
      "text-halo-width": 1.2,
    },
  });

  const showTransit = st.choropleth === "transit" ? "visible" : "none";
  map.addSource("transit-stops", {
    type: "geojson",
    data: city.transitPointsGeoJSON(),
  });
  map.addLayer(
    {
      id: "transit-stops",
      type: "circle",
      source: "transit-stops",
      minzoom: 10,
      layout: { visibility: showTransit },
      paint: {
        "circle-color": transitPaint(),
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 3, 13, 5.5, 16, 9],
        "circle-stroke-width": 1.25,
        "circle-stroke-color": "#FFFCFF",
        "circle-opacity": 0.95,
      },
    },
    "suburb-labels",
  );
  if (st.choropleth === "transit") ensureTransitLines(map, city);
}

/** Mount one per city (give it a key): the map keeps its city for life. */
export function CityMap() {
  const city = useCity();
  const { config } = city;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const fittedFor = useRef<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  const [mapObj, setMapObj] = useState<MapLibreMap | null>(null);
  const [svgOnly, setSvgOnly] = useState(false);
  const [ready, setReady] = useState(false);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ x: 24, y: 24 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    let ro: ResizeObserver | undefined;
    let map: MapLibreMap | undefined;
    let onResize: (() => void) | undefined;
    const timers: number[] = [];

    const ready = Promise.all([
      import("maplibre-gl"),
      loadBasemap(),
      import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"),
    ])
      .then(([maplibregl, basemap, worker]) => {
        if (cancelled || !containerRef.current) return;
        maplibregl.setWorkerUrl(worker.default);
        const instance = new maplibregl.Map({
          container: containerRef.current,
          style: basemap,
          center: config.center,
          zoom: DEFAULT_ZOOM,
          minZoom: config.minZoom,
          maxZoom: 16,
          maxBounds: config.maxBounds,
          attributionControl: {
            compact: true,
            customAttribution: config.copy.mapAttribution,
          },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          maxPitch: 0,
        });
        map = instance;
        mapRef.current = instance;
        setMapObj(instance);

        onResize = () => {
          if (!instance.getContainer().clientWidth) return;
          instance.resize();
        };

        // Suburbs are our own GeoJSON: draw them as soon as the style is parsed,
        // not on "load", which waits for every Esri basemap tile. A slow or
        // blocked tile host must not leave the map empty.
        let styled = false;
        const onStyleReady = () => {
          if (styled) return;
          styled = true;
          onResize?.();
          addLayers(instance, city);
          setReady(true);
          const selected = useMapStore.getState().selectedId;
          if (selected) {
            fittedFor.current = `${selected}:${useMapStore.getState().focusSeq}`;
            fitToSelected(instance, city);
          } else {
            try {
              instance.fitBounds(config.zoneBounds, {
                padding: 28,
                duration: 0,
                essential: true,
              });
            } catch {
              /* keep default center */
            }
          }
        };

        instance.on("style.load", onStyleReady);
        instance.on("load", onStyleReady);
        if (instance.isStyleLoaded()) onStyleReady();

        instance.on("click", (e) => {
          let id: string | undefined;
          try {
            if (instance.getLayer("suburbs-fill")) {
              id = instance.queryRenderedFeatures(e.point, { layers: ["suburbs-fill"] })[0]
                ?.properties?.id as string | undefined;
            }
          } catch {
            id = undefined;
          }
          useMapStore.getState().selectSuburb(id ?? null);
        });
        instance.on("mousemove", "suburbs-fill", (e) => {
          if (!canHover()) return;
          const feat = e.features?.[0] as MapGeoJSONFeature | undefined;
          const id = (feat?.properties?.id as string | undefined) ?? null;
          instance.getCanvas().style.cursor = id ? "pointer" : "";
          if (hoveredRef.current && hoveredRef.current !== id) {
            instance.setFeatureState(
              { source: "suburbs", id: hoveredRef.current },
              { hover: false },
            );
          }
          if (id) instance.setFeatureState({ source: "suburbs", id }, { hover: true });
          hoveredRef.current = id;
          setHoverId(id);
          const rect = instance.getContainer().getBoundingClientRect();
          setCursor({
            x: Math.min(e.point.x + 16, rect.width - 244),
            y: Math.min(e.point.y + 16, rect.height - 128),
          });
        });
        instance.on("mouseleave", "suburbs-fill", () => {
          if (hoveredRef.current) {
            instance.setFeatureState(
              { source: "suburbs", id: hoveredRef.current },
              { hover: false },
            );
          }
          hoveredRef.current = null;
          setHoverId(null);
          instance.getCanvas().style.cursor = "";
        });
        instance.on("webglcontextlost", () => {
          setSvgOnly(true);
          setMapObj(null);
        });

        ro = new ResizeObserver(() => onResize?.());
        ro.observe(containerRef.current);
        window.addEventListener("resize", onResize);
        timers.push(window.setTimeout(() => onResize?.(), 80));
        timers.push(window.setTimeout(() => onResize?.(), 300));
        timers.push(window.setTimeout(() => onResize?.(), 1000));
      })
      .catch(() => {
        if (!cancelled) setSvgOnly(true);
      });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      ro?.disconnect();
      if (onResize) window.removeEventListener("resize", onResize);
      void ready.then(() => {
        map?.remove();
        if (mapRef.current === map) mapRef.current = null;
      });
      setMapObj(null);
    };
  }, [city, config]);

  const choropleth = useMapStore((s) => s.choropleth);
  const safetyMetric = useMapStore((s) => s.safetyMetric);
  const selectedId = useMapStore((s) => s.selectedId);
  const focusSeq = useMapStore((s) => s.focusSeq);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("suburbs-fill")) return;
    map.setPaintProperty(
      "suburbs-fill",
      "fill-color",
      fillColorExpression(choropleth, safetyMetric),
    );
    const visibility = choropleth === "transit" ? "visible" : "none";
    for (const id of TRANSIT_LAYER_IDS) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visibility);
    }
    if (choropleth === "transit") ensureTransitLines(map, city);
  }, [city, choropleth, safetyMetric]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("suburbs-fill")) return;
    const id = selectedId ?? "";
    map.setPaintProperty("suburbs-fill", "fill-opacity", fillOpacity(id));
    map.setFilter("suburbs-selected", selectedFilter(id));
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!selectedId) {
      fittedFor.current = null;
      return;
    }
    const token = `${selectedId}:${focusSeq}`;
    if (fittedFor.current === token) return;
    let layerReady = false;
    try {
      layerReady = !!map.getLayer("suburbs-fill");
    } catch {
      layerReady = false;
    }
    if (!layerReady) return;
    fittedFor.current = token;
    fitToSelected(map, city);
  }, [city, selectedId, focusSeq]);

  const hovered = hoverId ? city.byId[hoverId] : undefined;

  return (
    <div className="absolute inset-0 h-full w-full bg-[#e8e4dc]">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        aria-label={`Map of ${config.placeLine} suburbs`}
        data-suburb-count={city.suburbs.length}
      />
      {!ready && !svgOnly ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <p
            role="status"
            className="flex items-center gap-2 rounded-full bg-surface/90 px-4 py-2 text-sm text-muted shadow-[var(--shadow-border)]"
          >
            <span
              className="size-4 animate-spin rounded-full border-2 border-border border-t-fg motion-reduce:animate-none"
              aria-hidden
            />
            Loading suburbs…
          </p>
        </div>
      ) : null}
      {svgOnly ? <SuburbShapes map={mapObj} /> : null}
      {!svgOnly && hovered ? (
        <SuburbTooltip
          suburb={hovered}
          layer={choropleth}
          metric={safetyMetric}
          x={cursor.x}
          y={cursor.y}
        />
      ) : null}
    </div>
  );
}
