import { createFileRoute, notFound } from "@tanstack/react-router";
import { MELBOURNE } from "@/cities";
import { melbourne } from "@/cities/melbourne-data";
import { SuburbNotFound, SuburbPage } from "@/components/suburb-page";
import { suburbCard, suburbHead } from "@/lib/page-head";

export const Route = createFileRoute("/melbourne/suburb/$id")({
  loader: async ({ params }) => {
    const city = (await import("@/cities/melbourne-data")).melbourne;
    const suburb = city.byId[params.id];
    if (!suburb) throw notFound();
    return suburbCard(suburb, MELBOURNE);
  },
  head: ({ loaderData }) => suburbHead(MELBOURNE, loaderData),
  component: Page,
  notFoundComponent: () => <SuburbNotFound city={MELBOURNE} />,
});

function Page() {
  return <SuburbPage city={melbourne} id={Route.useLoaderData().id} />;
}
