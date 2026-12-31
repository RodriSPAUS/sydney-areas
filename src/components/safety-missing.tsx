import type { CityConfig } from "@/cities";

/** Why a suburb has no crime figures, with the police page while they are pending. */
export function SafetyMissing({ config, className }: { config: CityConfig; className?: string }) {
  const { copy, crimePending } = config;
  return (
    <p className={className}>
      {copy.safetyMissing}
      {crimePending ? (
        <>
          {" "}
          <a
            href={crimePending.url}
            target="_blank"
            rel="noreferrer"
            className="pointer-events-auto font-medium underline underline-offset-2"
          >
            {crimePending.linkLabel}
          </a>
        </>
      ) : null}
    </p>
  );
}
