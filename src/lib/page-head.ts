import { type CityConfig, defaultLayer } from "@/cities";
import { pageDescription } from "@/components/suburb-page";
import { APP_NAME, OG_IMAGE, SITE_URL } from "@/lib/copy";
import { layerFromSearch, type MapSearch } from "@/lib/map-url";
import { shareTitle } from "@/lib/share-title";
import type { Suburb } from "@/lib/suburb-types";

type Card = { title: string; description: string; url: string; type: "website" | "article" };

export function shareMeta({ title, description, url, type }: Card) {
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: url },
    { property: "og:image", content: OG_IMAGE },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:site_name", content: APP_NAME },
    { name: "twitter:title", content: title },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

export function mapHead(city: CityConfig, search: MapSearch, suburbName: string | undefined) {
  // A shared suburb link keeps its own card URL; search engines get one canonical map.
  const query = new URLSearchParams(
    Object.entries(search).filter((e): e is [string, string] => typeof e[1] === "string"),
  ).toString();
  const canonical = `${SITE_URL}/${city.id}`;
  return {
    meta: shareMeta({
      title: shareTitle(suburbName, layerFromSearch(search, defaultLayer(city)), city.name),
      description: city.copy.description,
      url: query ? `${canonical}?${query}` : canonical,
      type: "website",
    }),
    links: [{ rel: "canonical", href: canonical }],
  };
}

/** What a suburb page's <head> needs; small enough to send with the page. */
export function suburbCard(suburb: Suburb, city: CityConfig) {
  return { id: suburb.id, name: suburb.name, description: pageDescription(suburb, city) };
}

export function suburbHead(city: CityConfig, card: ReturnType<typeof suburbCard> | undefined) {
  if (!card) return { meta: [{ title: `Suburb not found · ${APP_NAME}` }] };
  const url = `${SITE_URL}/${city.id}/suburb/${card.id}`;
  return {
    meta: shareMeta({
      title: `${card.name}, ${city.name}: ${city.crimePending ? "rent, transit" : "crime, rent"} and who lives there · ${APP_NAME}`,
      description: card.description,
      url,
      type: "article",
    }),
    links: [{ rel: "canonical", href: url }],
  };
}
