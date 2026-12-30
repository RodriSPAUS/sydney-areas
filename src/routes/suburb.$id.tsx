import { createFileRoute, redirect } from "@tanstack/react-router";

/** Suburb pages lived here before URLs carried the city. */
export const Route = createFileRoute("/suburb/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/sydney/suburb/$id", params, statusCode: 301 });
  },
});
