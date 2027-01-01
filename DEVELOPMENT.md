# RailMY development roadmap

## Repository audit

Base: GitHub `main` at `01efc0c`. React and Vite produce a static PWA with an offline shell, bundled timetable, SVG introductory animation, Leaflet geographic mode and a Canvas network map. The router separates planned calls from geography and uses MYT. Cloudflare Pages auto-deploys the production branch. Work stays on `railmy-next` pending approval to release to production.

The official [data.gov.my GTFS Realtime documentation](https://developer.data.gov.my/realtime-api/gtfs-realtime) lists KTMB vehicle positions. Sample responses contain coordinates, timestamps and trip IDs. Stop and occupancy fields are optional. The vehicle-position endpoint supplies no predicted arrival or official disruption feed. Scheduled directions are shown only when a trip ID has a unique exact match. RailMY does not infer delays, disruption or crowding from positions.

## Implemented in this increment

- Nearby stations use the Geolocation API and straight-line distance, including within the cached shell. Location permission is requested on demand.
- Geographic map shows clickable, timestamped KTMB reports. Fresh reports are LIVE, three to fifteen minutes old are STALE, and older reports are removed. Polling pauses when the tab is hidden.
- Journey map and Active journey use the bundled terrain, with street detail when online. GPS is opt-in. A blue marker shows the device position and clears after 30 seconds without a fresh fix. Panning and Fit route release camera tracking. Follow me recentres it. Street tile requests identify the viewport to OpenFreeMap.
- Local advanced tracking confirms the next call using manual input or optional foreground GPS. The final road/walk destination requires manual confirmation. A confirmed station offers a fresh route search without altering the active trip.
- RailMY+ includes a device-local 14-day sandbox entitlement, monthly/yearly price cards and cancellation. No payment or auto-renewal.
- Guest preferences, morning/evening commute presets, calendar export, foreground reminders, recorded trip expenses, budget and pass quote comparisons, CSV and browser print-to-PDF. WhatsApp offers an opt-in text snapshot without GPS.
- Widget data models are separated from UI. Public `GET /api/v1/departures?station=Ipoh&date=2027-01-02&time=06:00` returns up to ten published departures. The generated service worker leaves API traffic network-only. The same API is mounted in local Vite preview and Cloudflare Pages Functions. Private progress is available as a structured in-memory snapshot, without a public endpoint.

## Next increments and dependencies

1. Introduce a migration-backed account store and provider configuration. Google and Apple require real OAuth client registration and callback URLs. Email sign-in requires a verified sending domain, email provider access and a secure session store. Sync, remote backup, server-managed preferences and account deletion depend on that identity boundary.
2. Build opt-in private sharing with short-lived opaque links, separate authenticated update/revocation calls, expiry enforced by the server, and no exact coordinates by default. The current WhatsApp snapshot cannot be revoked after sending.
3. Add subscription enrolment for Web Push with a configured VAPID key, server-side delivery scheduling and subscription deletion. Foreground reminders currently require a running tab. iOS requires an installed PWA for permission. Browsers cannot continuously track GPS in the background. Add the remaining reminder types only as supported by actual location, schedules or official status feeds.
4. Integrate verified operator trip updates and service alerts, if published or granted. Add predicted train arrivals, delay-triggered rerouting and last-train warnings once these inputs can be validated. No GTFS-derived real-time proxy or inferred crowding is presented as operator data.
5. Extend full Malay localisation, dark-theme coverage, expense breakdown and station statistics. Carbon figures require a documented factor and methodology. Pass comparison currently uses the traveller's quote and recorded expenditures, with eligibility determined by the operator.
6. Add authenticated widget endpoints with scoped, revocable access tokens for commute, activity, service status and expense data. WidgetKit and ActivityKit will be implemented in a future native client.
7. Verify notification delivery and geolocation on physical iOS/Android devices. Obtain explicit production deployment approval before pushing to `main`.
