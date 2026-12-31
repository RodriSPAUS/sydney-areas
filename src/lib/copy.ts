export const APP_NAME = "Uvicus";

/** Production origin, for canonical links and absolute share-card URLs. */
export const SITE_URL = "https://uvicus.com";

/**
 * Share card. Bump `v` whenever public/og.jpg changes: Teams, Slack and
 * WhatsApp cache previews by image URL and have no public re-scrape tool.
 */
export const OG_IMAGE = `${SITE_URL}/og.jpg?v=2`;

export const TAGLINE =
  "Crime, rent, and who lives there — every suburb ranked within its own city.";

export const APP_DESCRIPTION =
  "Crime, rent, transit and who lives there, suburb by suburb, for Sydney and Melbourne. Independent maps on open government data. No account.";

export const FOOTER_LINE_SHORT = "Open data, unofficial ·";

export const SAFETY_WINDOW = "Last 12 months";

export const SAFETY_DENOMINATOR_NOTE =
  "Rates divide by Census 2021 residents. Suburbs that have grown since 2021, or that draw many visitors or workers, read higher than a resident would feel.";

export const SAFETY_VISITOR_NOTE =
  "Most people here on a given day are workers or visitors, not residents. Incidents involving them still count, so the per-resident rate overstates it.";

export const SAFETY_TOO_FEW =
  "No map colour: fewer than 1,000 Census 2021 residents, too few for a stable rate.";

export const HOUSING_CENSUS_NOTE =
  "ABS Census 2021 median rent. Not today’s advertised price. Not Domain or CoreLogic.";

export const RENT_NOT_RANKED =
  "No newer rent is published for this suburb by name. A 2021 rent cannot be ranked with 2026 ones.";

export const BACKGROUNDS_NOTE =
  "Ancestry is Census 2021. People can report more than one origin. This is not a judgement of the suburb.";

export const FIRST_VISIT_TITLE = "This is Uvicus";

export const FIRST_VISIT_KEY = "uvicus-first-visit-v1";

export const FIRST_VISIT_BULLETS = [
  "Tap a suburb for recorded crime, rent, and a census snapshot.",
  "Colours rank suburbs on this map. They are not a live risk score and not an official safety rating.",
] as const;

export const FIRST_VISIT_CTA = "Show the map";

export const NO_DATA_LABEL = "No data";

export const SIGNUP_BLURB = "Get an email when rent or crime figures for {suburb} update.";

export const SIGNUP_PRIVACY =
  "A few emails a year at most. Your address is kept by Buttondown for these notices only. Unsubscribe from any email.";

export const CONTACT_EMAIL = "c8labs@agentmail.to";

export const CONTACT_HEADING = "Contact";

export const CONTACT_BLURB =
  "Questions or something that looks wrong on the map — email and say which suburb.";

/** The city this browser opened last, so the chooser can put it first. */
export const LAST_CITY_KEY = "uvicus-last-city";
