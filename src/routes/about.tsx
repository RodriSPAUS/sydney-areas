import { createFileRoute, Link } from "@tanstack/react-router";
import { CITIES } from "@/cities";
import {
  APP_DESCRIPTION,
  APP_NAME,
  CONTACT_BLURB,
  CONTACT_EMAIL,
  CONTACT_HEADING,
  OG_IMAGE,
  SITE_URL,
  TAGLINE,
} from "@/lib/copy";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: `About · ${APP_NAME}` },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: `About · ${APP_NAME}` },
      { property: "og:url", content: `${SITE_URL}/about` },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:site_name", content: APP_NAME },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/about` }],
  }),
  component: About,
});

function About() {
  return (
    <main className="h-dvh overflow-y-auto bg-bg text-fg">
      <article className="mx-auto max-w-lg px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <p className="text-sm">
          <Link to="/" className="font-medium text-primary underline-offset-2 hover:underline">
            ← {APP_NAME}
          </Link>
        </p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{APP_NAME}</h1>
        <p className="mt-1 text-sm text-muted">{TAGLINE}</p>

        <p className="mt-4 text-sm leading-relaxed">
          Each city is ranked on its own. States record crime in different ways, so a rate in one
          city cannot be set against a rate in another.
        </p>

        {CITIES.map((city) => (
          <section key={city.id} id={city.id} className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight">{city.name}</h2>
            <p className="mt-2 text-sm leading-relaxed">{city.copy.aboutIntro}</p>
            <dl className="mt-4 space-y-4">
              {city.copy.sources.map((row) => (
                <div key={row.name}>
                  <dt className="text-sm font-semibold text-fg">{row.name}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted">
                    {row.detail}
                    {row.name === "Safety" && city.crimePending ? (
                      <>
                        {" "}
                        <a
                          href={city.crimePending.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-primary underline underline-offset-2"
                        >
                          {city.crimePending.linkLabel}
                        </a>
                      </>
                    ) : null}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-sm font-semibold text-fg">Licences</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted">{city.copy.licences}</dd>
              </div>
            </dl>
          </section>
        ))}

        <h2 className="mt-8 text-[11px] font-semibold tracking-wide text-primary uppercase">
          AI assistants (MCP)
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The same figures are open to AI assistants through a read-only MCP server. Add{" "}
          <code className="text-fg">{`${SITE_URL}/mcp`}</code> as a custom connector. No account or
          key. Please keep the attribution and the caveats it returns.
        </p>

        <h2 className="mt-8 text-[11px] font-semibold tracking-wide text-primary uppercase">
          Privacy
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          No account and no cookies. Visits are counted with Plausible, which stores no personal
          data. If you ask for update emails, your address and the suburbs you follow are kept by
          Buttondown for those notices only.
        </p>

        <h2 className="mt-8 text-[11px] font-semibold tracking-wide text-primary uppercase">
          {CONTACT_HEADING}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{CONTACT_BLURB}</p>
        <p className="mt-2 text-sm">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </article>
    </main>
  );
}
