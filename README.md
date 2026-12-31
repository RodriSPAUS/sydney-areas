# Uvicus

Maps of Greater Sydney, Greater Melbourne and Greater Brisbane suburbs. No account.

Sydney: Safety is BOCSAR recorded incidents. Who lives there is ABS Census 2021. Weekly rent is NSW DCJ new-bond medians by postcode, with Census 2021 as fallback. Census age, renting, and families sit on the Housing sheet.

Melbourne: Safety is Crime Statistics Agency (CSA) recorded offences. Rent is Homes Victoria new bonds over 12 months, for the 166 suburbs it names. Who lives there is ABS Census 2021. Transit is trains and trams.

Brisbane: weekly rent is Residential Tenancies Authority (RTA) new bonds by suburb. Who lives there is ABS Census 2021. Transit is trains, busway stations and ferries. **Crime figures are not available yet:** Safety says so and links to the police page, and `/brisbane` opens on Housing.

## Cities

`/` picks a city, `/<city>` is its map and `/<city>/suburb/<id>` a text page. Ranks and colours compare suburbs within one city only.

- `src/cities/<city>.ts`: settings and every sentence that names the city or its agencies
- `src/cities/<city>-data.ts`: loads `src/data/<city>/*.json`; only that city's routes import it
- `src/lib/city-model.ts`: joins the files into suburbs, ranks and colours
- `scripts/lib/cities.mjs`: state and capital-city codes for the data scripts

## What it does

- Full-screen map (MapLibre on the OpenFreeMap Positron basemap, © OpenStreetMap contributors)
- Real suburb shapes (ABS SAL 2021)
- Layers: Safety, Housing, Transit, Backgrounds
- Shareable URL for suburb, layer, and safety metric, plus a Share button
- A text page per suburb at `/<city>/suburb/<id>` for search engines and links
- Hover for a snapshot (mouse); tap or click for the profile

## Run

```bash
npm install
npm run dev
```

## Data

- Safety for mapped suburbs: `src/data/sydney/safety.json`, generated from the BOCSAR SuburbData.csv (CC-BY 3.0 AU). The JSON keeps counts, population and period only; rates, bands and ranks are derived in the app. Map colour is incidents per 1,000 usual residents (ABS Census 2021), ranked among Greater Sydney suburbs on this map. Suburbs under 1,000 residents keep their counts but get no rate, colour or rank. All = violence + property; retail theft is never used; domestic assault only colours the Domestic chip. Darker fill = more incidents.
- Census 2021: `src/data/sydney/census.json` (ABS GCP, SAL). Backgrounds colour is share born in Australia. Median age, % renting, and % families with children are on the Housing sheet. CC BY 4.0.
- Housing: `src/data/sydney/rent.json` (NSW DCJ Rent and Sales Report, postcode). All-dwellings median colours the map; 1/2/3-bed and house/flat medians appear on the profile when published. Census 2021 rent if a postcode median is missing. CC BY.
- Transit: `src/data/sydney/transit-stops.json` (stops) and `src/data/sydney/transit-lines.json` (simplified shapes). Transport for NSW Complete GTFS, CC-BY. Rail, metro, light rail, and ferry only. Metro is a named subset of the rail points, drawn in its own colour, and is not double-counted as rail. Suburb colour is the share of the polygon within 800 m of one of those stops, not the count of points inside the boundary. Lines are the GTFS shapes for those services, clipped to Greater Sydney and simplified, and are loaded only when Transit is first shown. No bus.
- Melbourne safety: `src/data/melbourne/safety.json`, CSA LGA Recorded Offences, Table 03 (CC BY 4.0). CSA folds homicide and sexual offences into one count by suburb. Offences, not incidents: do not compare with Sydney.
- Melbourne transit: Transport Victoria GTFS Schedule (CC BY 4.0), metropolitan and V/Line trains and trams.
- Melbourne gaps: no ancestry, language or family figures until `npm run data:census -- --city melbourne` can reach the ABS DataPack. The same goes for nine Sydney suburbs, see the decision log.
- Melbourne rent: `src/data/melbourne/rent.json`. By hand each quarter: download the workbook and run `npm run data:rent:vic -- <file.xlsx>`. Suburbs it does not name show their 2021 rent without colour or rank.
- Brisbane rent: `src/data/brisbane/rent.json`. `npm run data:rent:qld` downloads the RTA workbook (CC BY 3.0 AU) and takes its latest quarter; if that fails the last rents stay. A suburb gets a figure only under its own name; see the list of shared names in `scripts/fetch-rta-rent.mjs`. "All dwellings" includes rented rooms: where more than a third of the new bonds are in none of the house, flat and townhouse rows, the suburb shows figures by type only, unranked; with no figure by type, it shows the Census 2021 rent, unranked.
- Brisbane transit: Translink SEQ GTFS (CC BY 4.0), `npm run data:gtfs:qld`. Busway stations are a list in the script.
- Brisbane safety: `src/data/brisbane/safety.json` holds Census population and no counts, marked `pending`, which `npm run data:check` reports as a note. When the Queensland Police Service data is loaded, remove `pending` there and `crimePending` in `src/cities/brisbane.ts` (a test keeps them in step), and check the Brisbane wording in `src/lib/copy.ts`, `src/cities/brisbane.ts`, `src/routes/mcp.ts` and `src/lib/mcp/tools.ts`. QPS leaves out sexual offences and domestic-violence order breaches by suburb.
- `src/data/<city>/transit.json` holds the walking shares. Re-run `data:transit` after stops or polygons change.
- Refresh:

```bash
npm run data:polygons
npm run data:bocsar
npm run data:bocsar -- --fresh
npm run data:census
npm run data:housing
npm run data:polygons:city -- --city melbourne
npm run data:census -- --city melbourne
npm run data:csa -- --fresh
npm run data:gtfs:vic
npm run data:transit -- --city melbourne
npm run data:polygons:city -- --city brisbane
npm run data:census -- --city brisbane
npm run data:rent:qld
npm run data:gtfs:qld
npm run data:transit -- --city brisbane
npm run data:sitemap   # also the suburb index for the city chooser
npm run data:check   # sanity gate: row counts, periods, rent range
```

`.github/workflows/refresh-data.yml` runs BOCSAR, DCJ, CSA and the RTA on the 20th of each month and opens a `data/refresh` PR only when something changed and `data:check` passes. The DCJ script finds the newest quarter's tables on the DCJ report page.

Zips and xlsx are cached under `data/cache/` (gitignored). `unzip` is required for BOCSAR, Census DataPack and the SAL–POA correspondence. The app never downloads source tables in the browser.

- Polygons: `src/data/sydney/polygons.json`

## MCP connector

`/mcp` is a public, read-only MCP server (Streamable HTTP, stateless, JSON
responses, no key). Add `https://uvicus.com/mcp` as a custom connector in an
AI client. Tools:

- `search_suburbs` — by name or 4-digit postcode
- `get_suburb` — full profile: safety counts and rates, rent, Census, transit, each with its rank on this map and its caveats
- `compare_suburbs` — 2 to 4 suburbs side by side
- `rank_suburbs` — lowest or highest on one layer
- `get_sources` — periods, licences, method

Tools take `city`; without it they mean Sydney. `search_suburbs` covers every city.

It reads the same bundled data as the map (`src/lib/city-model.ts`), so a data
refresh updates it too. Protocol: `src/lib/mcp/protocol.ts`. Tools:
`src/lib/mcp/tools.ts`. Route: `src/routes/mcp.ts`. Tests: `npm run test:app`.

## Update emails (optional)

Set `VITE_SIGNUP_ENDPOINT` in `.env.production` to your Buttondown embed URL,
`https://buttondown.com/api/emails/embed-subscribe/<username>`. Each signup is
tagged `suburb:<id>`. Without the variable the form is not shown.

## Deploy (Cloudflare Pages)

The app defaults to a Vercel Nitro build (`.vercel/output`). Cloudflare Pages
looks for `dist`. Set:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Node | 22 |

Cloudflare sets `CF_PAGES=1`, which switches Nitro to `cloudflare_pages` and
writes `dist/`. You can also force it with `NITRO_PRESET=cloudflare_pages`.
`nodejs_compat` is in `wrangler.toml`.

Analytics is off until Cloudflare Pages has `VITE_PLAUSIBLE_DOMAIN`.
Set it to `uvicus.com`, or to `sydney-areas.pages.dev` until the custom domain
is live. Create that site in Plausible first. With the variable empty, the
app does not load the Plausible script and events are a no-op.
