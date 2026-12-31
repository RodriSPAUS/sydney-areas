import { createFileRoute, notFound } from "@tanstack/react-router";
import { BRISBANE } from "@/cities";
import { brisbane } from "@/cities/brisbane-data";
import { SuburbNotFound, SuburbPage } from "@/components/suburb-page";
import { suburbCard, suburbHead } from "@/lib/page-head";

export const Route = createFileRoute("/brisbane/suburb/$id")({
  loader: async ({ params }) => {
    const city = (await import("@/cities/brisbane-data")).brisbane;
    const suburb = city.byId[params.id];
    if (!suburb) throw notFound();
    return suburbCard(suburb, BRISBANE);
  },
  head: ({ loaderData }) => suburbHead(BRISBANE, loaderData),
  component: Page,
  notFoundComponent: () => <SuburbNotFound city={BRISBANE} />,
});

function Page() {
  return <SuburbPage city={brisbane} id={Route.useLoaderData().id} />;
}
