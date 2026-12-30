import { createFileRoute, redirect } from "@tanstack/react-router";
import { validateMapSearch } from "@/lib/map-url";

/**
 * Sydney is the only city so far, so the root goes straight to its map and
 * keeps shared links such as /?s=bondi working. Temporary (302): this becomes
 * the city chooser when a second city ships.
 */
export const Route = createFileRoute("/")({
  validateSearch: validateMapSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/sydney", search, statusCode: 302 });
  },
});
