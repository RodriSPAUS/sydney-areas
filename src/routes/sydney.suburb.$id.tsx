import { createFileRoute, notFound } from "@tanstack/react-router";
import { SYDNEY } from "@/cities";
import { sydney } from "@/cities/sydney-data";
import { SuburbNotFound, SuburbPage } from "@/components/suburb-page";
import { suburbCard, suburbHead } from "@/lib/page-head";

export const Route = createFileRoute("/sydney/suburb/$id")({
  loader: async ({ params }) => {
    const city = (await import("@/cities/sydney-data")).sydney;
    const suburb = city.byId[params.id];
    if (!suburb) throw notFound();
    return suburbCard(suburb, SYDNEY);
  },
  head: ({ loaderData }) => suburbHead(SYDNEY, loaderData),
  component: Page,
  notFoundComponent: () => <SuburbNotFound city={SYDNEY} />,
});

function Page() {
  return <SuburbPage city={sydney} id={Route.useLoaderData().id} />;
}
