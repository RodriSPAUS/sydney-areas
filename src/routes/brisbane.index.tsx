import { createFileRoute } from "@tanstack/react-router";
import { BRISBANE, defaultLayer } from "@/cities";
import { brisbane } from "@/cities/brisbane-data";
import { CityMapPage } from "@/components/city-map-page";
import { validateMapSearch } from "@/lib/map-url";
import { mapHead } from "@/lib/page-head";

export const Route = createFileRoute("/brisbane/")({
  validateSearch: (search: Record<string, unknown>) =>
    validateMapSearch(search, defaultLayer(BRISBANE)),
  loaderDeps: ({ search }) => ({ suburb: search.s }),
  loader: async ({ deps }) => {
    if (!deps.suburb) return { suburbName: undefined };
    const city = (await import("@/cities/brisbane-data")).brisbane;
    return { suburbName: city.byId[deps.suburb]?.name };
  },
  head: ({ match, loaderData }) => mapHead(BRISBANE, match.search, loaderData?.suburbName),
  component: () => <CityMapPage city={brisbane} />,
});
