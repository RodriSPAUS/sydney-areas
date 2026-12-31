import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { CITIES, type CityConfig } from "@/cities";
import suburbIndex from "@/data/suburb-index.json";
import { track } from "@/lib/analytics";
import { APP_NAME, CONTACT_EMAIL, LAST_CITY_KEY, TAGLINE } from "@/lib/copy";
import { cn } from "@/lib/utils";

type Hit = { city: CityConfig; id: string; name: string };

const CITY_NAMES = new Intl.ListFormat("en-AU", { type: "disjunction" }).format(
  CITIES.map(({ name }) => name),
);

const ALL: Hit[] = CITIES.flatMap((city) =>
  suburbIndex[city.id].suburbs.map(([id, name]) => ({ city, id, name })),
);

function find(query: string): Hit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const score = (name: string) => (name === q ? 0 : name.startsWith(q) ? 1 : 2);
  return ALL.map((hit) => ({ hit, key: hit.name.toLowerCase() }))
    .filter(({ key }) => key.includes(q))
    .sort((a, b) => score(a.key) - score(b.key) || a.key.localeCompare(b.key))
    .slice(0, 8)
    .map(({ hit }) => hit);
}

function SuburbFinder() {
  const listId = useId();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const hits = useMemo(() => find(query), [query]);

  function open({ city, id, name }: Hit) {
    track("search", { city: city.id, suburb: id, name });
    void navigate({ to: `/${city.id}`, search: { s: id } });
  }

  return (
    <div className="relative">
      <label htmlFor="find-suburb" className="text-sm font-medium">
        Know the suburb?
      </label>
      <div className="relative mt-2">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
          strokeWidth={2}
          aria-hidden
        />
        <input
          id="find-suburb"
          type="search"
          autoComplete="off"
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          placeholder="Richmond, Bondi, Footscray…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((i) => Math.max(0, Math.min(i + step, hits.length - 1)));
            } else if (e.key === "Enter" && hits[active]) {
              e.preventDefault();
              open(hits[active]);
            } else if (e.key === "Escape") setQuery("");
          }}
          className="h-12 w-full rounded-xl bg-surface pr-3 pl-10 text-base shadow-[var(--shadow-border)] outline-none placeholder:text-subtle focus:ring-2 focus:ring-primary/30"
        />
      </div>
      {query.trim() ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-10 mt-1.5 overflow-hidden rounded-xl bg-surface py-1 shadow-[var(--shadow-border-hover)]"
        >
          {hits.length ? (
            hits.map((hit, i) => (
              <li key={`${hit.city.id}/${hit.id}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => open(hit)}
                  className={cn(
                    "flex h-11 w-full items-center justify-between gap-3 px-3.5 text-left text-sm",
                    i === active && "bg-bg",
                  )}
                >
                  {hit.name}
                  <span className="text-xs text-muted">{hit.city.name}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="px-3.5 py-2.5 text-sm text-muted">
              No suburb by that name in {CITY_NAMES}
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}

function CityCard({ city }: { city: CityConfig }) {
  const { suburbs, crimeTo } = suburbIndex[city.id];
  return (
    <Link
      to={`/${city.id}`}
      className="group flex items-center justify-between gap-4 rounded-2xl bg-surface px-5 py-5 shadow-[var(--shadow-border)] transition-shadow duration-150 hover:shadow-[var(--shadow-border-hover)]"
    >
      <span>
        <span className="block text-xl font-semibold tracking-tight">{city.name}</span>
        <span className="mt-1 block text-sm text-muted">
          {suburbs.length} suburbs ·{" "}
          {crimeTo ? `crime figures to ${crimeTo}` : "crime figures not available yet"}
        </span>
      </span>
      <ArrowRight
        className="size-5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5"
        strokeWidth={2}
        aria-hidden
      />
    </Link>
  );
}

/** The front page: pick a city or go straight to a suburb. Not a landing page. */
export function CityChooser() {
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    try {
      setLast(window.localStorage.getItem(LAST_CITY_KEY));
    } catch {
      /* private mode */
    }
  }, []);

  const cities = [...CITIES].sort((a, b) => Number(b.id === last) - Number(a.id === last));

  return (
    <main className="h-dvh overflow-y-auto bg-bg text-fg">
      <div className="mx-auto flex min-h-full max-w-lg flex-col px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pt-24">
        <h1 className="text-2xl font-semibold tracking-tight">{APP_NAME}</h1>
        <p className="mt-1 text-sm text-muted">{TAGLINE}</p>

        <div className="mt-8">
          <SuburbFinder />
        </div>

        <h2 className="mt-8 text-sm font-medium">Or open a map</h2>
        <ul className="mt-2 space-y-3">
          {cities.map((city) => (
            <li key={city.id}>
              <CityCard city={city} />
            </li>
          ))}
        </ul>

        <p className="mt-auto pt-10 text-xs text-muted">
          Independent, on open government data. No account.{" "}
          <Link
            to="/about"
            className="font-medium underline-offset-2 hover:text-fg hover:underline"
          >
            Sources and limits
          </Link>
          {" · "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium underline-offset-2 hover:text-fg hover:underline"
          >
            Contact
          </a>
        </p>
      </div>
    </main>
  );
}
