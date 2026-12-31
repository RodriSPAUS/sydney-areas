import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CITIES, type CityConfig, defaultLayer } from "@/cities";
import { AnalyticsBridge } from "@/components/analytics-bridge";
import { CityMap } from "@/components/city-map";
import { FirstVisitCard } from "@/components/first-visit-card";
import { LayerBar } from "@/components/layer-bar";
import { MapLegend } from "@/components/map-legend";
import { ShareButton } from "@/components/share-button";
import { SuburbSearch } from "@/components/suburb-search";
import { SuburbSheet } from "@/components/suburb-sheet";
import { CityProvider, useCity } from "@/lib/city-context";
import type { City } from "@/lib/city-model";
import { APP_NAME, CONTACT_EMAIL, FOOTER_LINE_SHORT, LAST_CITY_KEY } from "@/lib/copy";
import { useMapStore } from "@/lib/map-store";
import { layerFromSearch, type MapSearch, metricFromSearch, searchFromState } from "@/lib/map-url";

export function CityMapPage({ city }: { city: City }) {
  useEffect(() => {
    try {
      window.localStorage.setItem(LAST_CITY_KEY, city.config.id);
    } catch {
      /* private mode */
    }
  }, [city]);
  return (
    <CityProvider city={city}>
      <MapScreen key={city.config.id} />
    </CityProvider>
  );
}

/** The other maps, keeping the layer on screen. */
function CityLinks({ current }: { current: CityConfig }) {
  const layer = useMapStore((s) => s.choropleth);
  return (
    <p className="flex items-center gap-1.5 text-[10px] leading-tight text-muted">
      {current.placeLine}
      {CITIES.filter(({ id }) => id !== current.id).map((city) => (
        <Link
          key={city.id}
          to={`/${city.id}`}
          search={layer === defaultLayer(city) ? {} : { layer }}
          className="-my-2 py-2 font-medium text-primary underline-offset-2 hover:underline"
        >
          Go to {city.name}
        </Link>
      ))}
    </p>
  );
}

function UrlSync() {
  const { byId, config } = useCity();
  const search: MapSearch = useSearch({ strict: false });
  const navigate = useNavigate();

  useLayoutEffect(() => {
    const selectedId = search.s && byId[search.s] ? search.s : null;
    const choropleth = layerFromSearch(search, defaultLayer(config));
    const asked = metricFromSearch(search);
    const safetyMetric = config.noDomestic && asked === "domestic" ? "all" : asked;
    const st = useMapStore.getState();
    if (
      st.selectedId !== selectedId ||
      st.choropleth !== choropleth ||
      st.safetyMetric !== safetyMetric
    ) {
      useMapStore.setState({
        selectedId,
        choropleth,
        safetyMetric,
        ...(selectedId && selectedId !== st.selectedId ? { focusSeq: st.focusSeq + 1 } : {}),
      });
    }
  }, [byId, config, search.s, search.layer, search.metric]);

  useEffect(() => {
    const write = () => {
      const next = searchFromState(useMapStore.getState(), defaultLayer(config));
      const params = new URLSearchParams(window.location.search);
      const rawLayer = params.get("layer") ?? undefined;
      const rawMetric = params.get("metric") ?? undefined;
      const rawId = params.get("s") ?? undefined;
      if (rawId === next.s && rawLayer === next.layer && rawMetric === next.metric) return;
      void navigate({
        to: `/${config.id}`,
        search: next,
        replace: true,
      });
    };
    write();
    return useMapStore.subscribe(write);
  }, [config, navigate]);

  return null;
}

function MapScreen() {
  const { config } = useCity();
  const selectedId = useMapStore((s) => s.selectedId);
  const headerRef = useRef<HTMLElement>(null);
  const [legendTop, setLegendTop] = useState(156);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () => setLegendTop(Math.round(el.getBoundingClientRect().bottom + 8));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") useMapStore.getState().selectSuburb(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg text-fg">
      <UrlSync />
      <AnalyticsBridge />
      <CityMap />

      <header
        ref={headerRef}
        className="pointer-events-none absolute inset-x-0 top-0 z-30 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] md:px-4"
      >
        <div className="pointer-events-auto mx-auto max-w-lg rounded-2xl bg-surface/80 px-3 py-1.5 shadow-[var(--shadow-border)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-sm font-semibold tracking-tight text-fg md:text-base">
              <Link to="/" className="underline-offset-2 hover:underline">
                {APP_NAME}
              </Link>
            </h1>
            <div className="flex shrink-0 items-center gap-1">
              <ShareButton label="Share" className="-my-2 h-8 px-2" />
              <Link
                to="/about"
                className="text-xs font-medium text-muted underline-offset-2 hover:text-fg hover:underline"
              >
                About
              </Link>
            </div>
          </div>
          <CityLinks current={config} />
          <div className="mt-1">
            <SuburbSearch />
          </div>
        </div>
      </header>

      <div className="pointer-events-none absolute left-3 z-20" style={{ top: legendTop }}>
        <MapLegend />
      </div>

      <div
        className={
          selectedId
            ? "pointer-events-none absolute inset-x-0 bottom-[calc(42vh+0.5rem)] z-20 hidden px-3 md:right-[372px] md:bottom-12 md:left-0 md:block md:px-4"
            : "pointer-events-none absolute inset-x-0 bottom-14 z-20 px-3 md:bottom-12 md:px-4"
        }
      >
        <div className="flex justify-center md:justify-start">
          <LayerBar />
        </div>
      </div>

      <p className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-bg/90 px-3 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] text-center text-[10px] leading-tight text-muted md:bg-transparent md:text-left">
        <span className="md:hidden">{FOOTER_LINE_SHORT}</span>
        <span className="hidden md:inline">{config.copy.footerSources}</span>{" "}
        <Link
          to="/about"
          className="pointer-events-auto font-medium underline-offset-2 hover:text-fg hover:underline"
        >
          About
        </Link>
        {" · "}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="pointer-events-auto font-medium underline-offset-2 hover:text-fg hover:underline"
        >
          Contact
        </a>
      </p>

      <FirstVisitCard />
      <SuburbSheet />
    </main>
  );
}
