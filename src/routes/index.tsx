import { createFileRoute, redirect } from "@tanstack/react-router";
import { CityChooser } from "@/components/city-chooser";
import { APP_DESCRIPTION, APP_NAME, SITE_URL } from "@/lib/copy";
import { validateMapSearch } from "@/lib/map-url";
import { shareMeta } from "@/lib/page-head";

export const Route = createFileRoute("/")({
  validateSearch: validateMapSearch,
  beforeLoad: ({ search }) => {
    // Shared links such as /?s=bondi date from when the root was Sydney's map.
    if (Object.keys(search).length) {
      throw redirect({ to: "/sydney", search, statusCode: 301 });
    }
  },
  head: () => ({
    meta: shareMeta({
      title: `${APP_NAME}: crime, rent and who lives in each suburb of Sydney and Melbourne`,
      description: APP_DESCRIPTION,
      url: `${SITE_URL}/`,
      type: "website",
    }),
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
  }),
  component: CityChooser,
});
