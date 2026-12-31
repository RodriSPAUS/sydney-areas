import { createFileRoute } from "@tanstack/react-router";
import { SYDNEY } from "@/cities";
import { sydney } from "@/cities/sydney-data";
import { CityMapPage } from "@/components/city-map-page";
import { validateMapSearch } from "@/lib/map-url";
import { mapHead } from "@/lib/page-head";

export const Route = createFileRoute("/sydney/")({
  validateSearch: validateMapSearch,
  loaderDeps: ({ search }) => ({ suburb: search.s }),
  loader: async ({ deps }) => {
    if (!deps.suburb) return { suburbName: undefined };
    const city = (await import("@/cities/sydney-data")).sydney;
    return { suburbName: city.byId[deps.suburb]?.name };
  },
  head: ({ match, loaderData }) => mapHead(SYDNEY, match.search, loaderData?.suburbName),
  component: () => <CityMapPage city={sydney} />,
});
