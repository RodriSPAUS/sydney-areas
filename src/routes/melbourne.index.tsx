import { createFileRoute } from "@tanstack/react-router";
import { MELBOURNE } from "@/cities";
import { melbourne } from "@/cities/melbourne-data";
import { CityMapPage } from "@/components/city-map-page";
import { validateMapSearch } from "@/lib/map-url";
import { mapHead } from "@/lib/page-head";

export const Route = createFileRoute("/melbourne/")({
  validateSearch: validateMapSearch,
  loaderDeps: ({ search }) => ({ suburb: search.s }),
  loader: async ({ deps }) => {
    if (!deps.suburb) return { suburbName: undefined };
    const city = (await import("@/cities/melbourne-data")).melbourne;
    return { suburbName: city.byId[deps.suburb]?.name };
  },
  head: ({ match, loaderData }) => mapHead(MELBOURNE, match.search, loaderData?.suburbName),
  component: () => <CityMapPage city={melbourne} />,
});
