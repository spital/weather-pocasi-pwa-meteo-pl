# Počasí PWA

A mobile-first **Progressive Web App** that launches the [meteo.pl](https://www.meteo.pl)
ICM/UM **meteogram** for your location — by GPS or by one of three saved cities.
A reworking of the old `index.php` redirect page.

Built with **Vite + React + TypeScript + Tailwind** and `vite-plugin-pwa` (Workbox).

![day app](./day-app.jpeg)

![meteo pl](./meteo-pl.jpeg)

## Features

- **One screen, big touch targets**, tuned for iPhone 14 (390×844) and Android.
- **GPS button** — when location is allowed it auto-reads the fix, shows the
  **nearest city** (offline reverse-geocode of a bundled European cities table)
  with the GPS coordinates beneath, and a **5-second countdown** auto-launches
  the meteogram. The countdown sits directly above the button and can be tapped
  to cancel.
- When location is **not yet allowed** the button becomes **“Najít polohu”**
  (Locate); when **blocked** a clear explanation tells the user exactly where to
  re-enable it (iOS Safari + Chrome/Android), and the city buttons still work.
- **3 predefined city buttons** (Olomouc / Praha / Brno) with coordinates — work
  even with no GPS.
- **Live animated sky** behind the UI: the sun and moon are placed from their
  **real altitude/azimuth** (time + location), the gradient/stars/clouds change
  with the part of day, the moon shows its **real phase**, plus the odd shooting
  star at night. Honors `prefers-reduced-motion`.
- **Installable + offline** (manifest, service worker, icons). Degrades
  gracefully on plain HTTP (where GPS/SW are unavailable).

## Configuration — `app.config.ts`

Everything operators change lives in one file:

| Constant | Meaning |
| --- | --- |
| `PWA_ACCESS_URL` | Set in `.env.local` (read by `vite.config.ts`); copy from `.env.example`. |
| `METEOGRAM_URL_TEMPLATE` | meteo.pl endpoint with `{lat}`/`{lon}` placeholders. |
| `PREDEFINED_LOCATIONS` | The three quick-launch cities. |
| `GPS_COUNTDOWN_SECONDS` | Auto-launch countdown length. |
| `EUROPE_BOUNDS` | Box used for the cities table + the “outside coverage” gate. |

## Commands

```bash
npm install
npm run gen:cities   # rebuild public/data/cities.json from GeoNames (one-off)
npm run gen:icons    # rebuild PWA icons from the master SVG (one-off)
npm run dev          # local dev server
npm run build        # production build -> dist/
npm run deploy       # copy dist/ into the served web root + write app.html
npm run release      # build + deploy
npm run typecheck    # tsc --noEmit
node tests/run-tests.mjs   # headless-Chromium e2e (needs the app deployed)
```

## Deployment notes

- Deployed under the sub-path **`/kacka/pocasi_pwa/`** (nginx serves
  `/shared/pocasi_pwa`). `npm run deploy` writes the build into that root and
  also creates **`app.html`** — the documented launch URL — as a copy of
  `index.html`. Both `…/` and `…/app.html` load the app.
- **HTTPS is required** for Geolocation and Service Workers (secure-context
  rule; `localhost` is exempt). On plain HTTP the app still runs: the predefined
  buttons work and the GPS button explains that a secure connection is needed.
- nginx needs the `application/manifest+json webmanifest;` MIME mapping (added
  to `/etc/nginx/mime.types`).

## Source map

```
app.config.ts            central config (PWA_ACCESS_URL, cities, countdown…)
index.html               shell: critical CSS, iOS meta, <noscript> fallback
src/
  App.tsx                composition: GPS state → city → countdown → redirect
  lib/sun.ts             solar + lunar position, sky palette
  lib/geo.ts             haversine + nearest-city + coord formatting
  lib/cities.ts          lazy loader for the bundled cities table
  lib/meteo.ts           meteogram URL builder
  hooks/useGeolocation.ts  permission/insecure/denied state machine
  components/            SkyBackground, Header, PrimaryButton, LocationButton,
                         Countdown, StatusNote
scripts/                 gen-cities, gen-icons, deploy
tests/run-tests.mjs      e2e suite (screenshots in tests/shots/)
```

Cities data © GeoNames (CC BY 4.0). Weather model © ICM, University of Warsaw (meteo.pl).
