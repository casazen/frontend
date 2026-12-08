# Third-party data of the schematic maps

| What | Source | Licence | Used for |
|---|---|---|---|
| Natural Earth 1:10m: land, admin 0 countries, admin 1 states and provinces (5.1.1), populated places (5.1.2), lakes and lakes Europe (5.0.0) | https://www.naturalearthdata.com (files from `naturalearth.s3.amazonaws.com`, downloaded on 30 October 2026) | Public domain: https://www.naturalearthdata.com/about/terms-of-use/ | Coast, islands, lakes, borders between regions and between Italy and Switzerland, and names of the towns in `src/features/site-maps/data/italy.ts` (simplified and re-coded by `tools/maps/build-italy.mjs`); borders of the provinces of Lombardia and of the cantons of Switzerland, towns and the shape of the lakes whose names are written, in `data/lombardia.ts`, `data/svizzera.ts` and `data/regions.ts` (`tools/maps/build-packs.mjs`) |

Credit line for the footer of the pages that show a map (not required by the licence, but proper): «Mappe schematiche: dati Natural Earth».

Written by hand, not from Natural Earth: ten towns that it lacks (Brescia, Monza, Pavia, Varese, Cremona, Mantova, Sondrio, Lodi, Lecco, Locarno) with their position to a hundredth of a degree, and the choice of the names to write. No other source is used.

Not used: OpenStreetMap (ODbL: attribution and share-alike of the derived data), tile or map services of any provider.

Outside these maps, the section «Zona» of the page of a house (`src/features/public-booking/location/`) links to Google Maps (Maps URLs,
free, no key) and, when `VITE_GOOGLE_MAPS_API_KEY` is set, shows Google's street map (Maps JavaScript API, loaded when the section
comes into view) and offers a 3D view (Photorealistic 3D Maps, loaded only when the guest opens it). Google's code and imagery are
shown with Google's own attribution and are under the Google Maps Platform Terms of Service; nothing of them enters these maps or
their data.
The raw Natural Earth files are not in the repository: only the simplified data generated from them.
