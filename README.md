# RailMY

RailMY is a React and Vite journey planner for Peninsular Malaysia. It includes interactive maps, trip comparison, official ticket links and offline support.

## Run locally

Use Node 24. Launch the development server with `npm ci` followed by `npm run dev`. Run `npm run build` and `npm run preview` to try the built version. Run `npm test` for route and feed tests. With a server running, `npm run check` exercises a journey, saving, map layers, airport planning and mobile station selection in Chromium. Set URL and CHROMIUM to override the default localhost port 5173 and /usr/bin/chromium.

## Data and maintenance

The checked-in snapshot works without running the importer. The raw operator downloads and generated SQLite file are excluded. To rebuild the data, create a `data` folder, place the 2026 network alignment PDF at `data/map.pdf`, use Python 3.12, install dependencies with `python -m pip install -r requirements.txt` and run `python scripts/import.py --refresh`. Run `python scripts/import.py` for later rebuilds using the cached inputs. Review the new files and rerun tests before deploying. The importer targets the January 2027 KTMB publication and rejects changes to expected ETS services and time columns. When timetables change, review service IDs, exceptions, effective dates, names, prices, operating status and alignment changes before updating the selectors and tests. The airport product pages are reference captures with basic assertions. Their adult fare matrices and intervals are transcribed in code.

- [KTMB](https://www.ktmb.com.my/TrainTime.html) and [government GTFS](https://developer.data.gov.my/realtime-api/gtfs-static) supply rail trips. The import checks each ETS train number and ordered departure times against both January PDFs. GTFS supplies the station IDs, arrivals, service days and exceptions. The database is data/rail.db with key and JSON value columns per table. The client loads its exported snapshot.json. The sources table records retrieval timestamps, not operator revision times.
- [ECRL](https://www.ecrl.com.my/en) supplies both directional departure tables and phase information. [Ticket terms](https://www.ecrl.com.my/en/faq) describe dynamic pricing. There is no operator price or inventory integration. Two train categories are represented in the January ETS tables, Gold and Platinum. Business filters Gold out. Confirm class, price and inventory at booking.
- The supplied Network Alignment Map 2026 is data/map.pdf. The importer converts its path geometry into alignment.svg, annotating each rail line. Map.jsx crops the artwork to the network and legend, adds interactive controls and traces journeys over the line paths. locations.js maps stops onto these paths and builds the separate, simplified national diagram. The national overview abbreviates urban lines. Use Klang Valley for the full urban detail.
- [Airport services](https://www.kliaekspres.com/schedule/) use operator product-page frequencies and journey times. The app does not cover every peak, late-night or short-running service. [KTMB positions](https://developer.data.gov.my/realtime-api/gtfs-realtime) refresh every 30 seconds in Geographic mode. Reports older than three minutes are discarded. Positions are not used as predictions. Rapid KL shapes come from GTFS. Other tracks connect station coordinates schematically. Some ECRL and airport locations are approximate.
- External requests include OpenStreetMap tiles and, only on explicit address lookup, Nominatim. The client requests the public KTMB feed and falls back to a Vite middleware cache. Saved searches and their locations stay in local storage. Review provider usage terms, data redistribution rights and production hosting before public deployment.

## Interpreting journeys

All times use Malaysia time. The KTMB calendar runs through 5 January 2027. Later recurring patterns are estimates. January ETS patterns are disabled from 1 March 2027. Rapid KL estimates use the feed ending 31 December 2026, including Shah Alam. Verify operating conditions directly. Skypark Link and future ECRL stations are excluded from the timetable.

The planner searches up to seven boardings, with the first departure within 24 hours, through the next service day. It retains earlier arrival labels by station, arriving line and initial airport connection cost. This pruning means the sort modes compare the returned candidates and cannot guarantee a global optimum. A complete fare is shown only when every segment is priced. Connections use explicit links and station identities, never a geographic radius. Walks, gate allowances and waiting margins are estimates. Gombak in particular needs local confirmation. Ferry services are outside the graph. Road and pedestrian access use straight-line distance adjusted by a factor, not verified roads or live traffic. No booking is made by the app.

### Choosing a journey

- Balanced starts with arrival time, adds eight minutes per change and half a minute per minute walked. When the earliest option and candidate both have complete fares, each ringgit saved offsets 1.4 minutes up to a 45-minute cap. These weights are planning preferences, not changes to displayed travel times.
- Arrive first counts the initial wait. Fastest compares the duration of the trip itself. Low fare compares journeys arriving within 60 minutes of the first arrival. Cheapest looks across the entire result set, which can include the next service day.
- For an incomplete fare, RailMY identifies the missing operators. If no complete fare is available in the comparison window, the price filter can compare the ERL portion of trips with the same unpriced operators and no road leg. Otherwise it falls back to arrival time. An ERL saving alone does not establish a saving on the whole trip.
- [KLIA Transit](https://www.kliaekspres.com/products-fares/klia-transit/) and [KLIA Ekspres](https://www.kliaekspres.com/products-fares/klia-ekspres/) adult single fares were checked on 2 January 2027. Promotions are excluded. Where RailMY shows two separate KLIA Transit journeys, each has its own fare and ticket. Exit the gates, buy the next ticket, re-enter and catch a later train. RailMY allows an estimated 15 minutes before the next service wait and excludes reboarding gaps over one hour. Check availability and [ERL conditions](https://www.kliaekspres.com/conditions-of-carriage/) before travel.
- Walk-only results for attractions use the existing station access estimates. Confirm the pedestrian route with the directions link.

Run `node scripts/check-tourist.mjs` against the build running on port 4173, or set `URL` to another local preview. Set `ENGINE=webkit` for WebKit.

For a regression example, search Kota Bharu to Universiti Teknologi PETRONAS on 2 January 2027 at 06:00. One result uses ME31, Kelana Jaya and EP9132 via KL Sentral. The planner also considers the Pasar Seni connection. Check services and walking links before travelling.

## Malaysia 3D

The opening view projects a height mesh with an orthographic camera. Use the curved arrows to rotate, the 3D button to switch to an overhead view, and the target button to reset. Drag to pan, pinch or scroll to zoom, and use Shift-drag or right-drag to turn and tilt. With keyboard focus on the map, use the arrow keys, +/- and Home. Use Find station for stations hidden by label spacing. Select one of the four network cards to frame its routes. The Layers and Map legend controls cover all operators and lines. Dashed segments are future or suspended services. The animated journey stroke illustrates the route, not train movement.

The terrain mesh was generated on 1 January 2027 using [Natural Earth 1:10m administrative boundaries](https://www.naturalearthdata.com/) and [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) from Mapzen / Tilezen including SRTM elevation. The generalised coastline omits small islands. Heights are exaggerated and the network uses Rapid KL GTFS shapes where available and otherwise joins station coordinates. To regenerate terrain.json install numpy, scipy, shapely 2, pyshp and Pillow, then run `python scripts/terrain.py /tmp/railmy-terrain`. Source downloads are cached outside the deployment. The interactive SVG schematic and Geographic map remain separate views of the same network.

### Zoomed street view

At 6× in Malaysia 3D, the renderer requests only visible vector tiles from the [OpenFreeMap](https://openfreemap.org/) public instance using its [TileJSON](https://tiles.openfreemap.org/planet) template. [© OpenMapTiles](https://www.openmaptiles.org/) schema, data [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. No API key or street data download is needed at build time. Street detail needs a connection. The service receives requests for the visible area. A bounded memory cache and the normal HTTP cache support revisiting areas. Use Retry after a failed request.

Selecting a station zooms to street level. Mouse wheel, pinch, double-click or the zoom controls change scale. The projection reduces exaggerated terrain at local scales to align the railway overlay with streets. Visible buildings use mapped footprints and illustrative height groups with a screen-space cap. Labels depend on local coverage, zoom level and label spacing. No street data changes routing or the existing road transfer estimates. The Geographic view requests higher-resolution Leaflet tiles on high-density displays.

### Laptop performance and motion

The planner loads the alignment SVG chunk on demand in Diagram and Klang Valley. During short drags the canvas reuses a padded background and redraws stations, labels and track targets at the current coordinates. After a zoom the map rebuilds the background at device resolution. The motion timing follows the HyperFrames motion guide and Motion Doctrine from heygen-com/hyperframes at f75538e25bbd70628a1079d68cce1ea90b1fa4a9. Native CSS and Web Animations handle the interactive controls without a video runtime. Press feedback releases on a longer ease-out, with separate cues for exchanging stations, rotating the map and saving journeys. The system reduced-motion preference disables these effects.

### Journey display and ECRL service selection

Malaysia 3D and Geographic show major stops by default. Smaller stations remain searchable and appear when used as origins, transfers or destinations. The Diagram and Klang Valley buttons open the complete network for reference. A selected journey displays only its own legs and any walking or road connections. Dashed access segments are estimates between endpoints. One result is shown initially. Expand Compare other journeys to change it.

When an endpoint is on ECRL, the All ECRL, Express and Transit controls filter services before timetable search. Express markers come from actual calls on the chosen segment. Geometry through skipped stations is retained. Both timetable tables in data/ecrl.html were compared against the English operator homepage on 1 January 2027 and matched.

### Installed app and intro

The production build serves a web app manifest and a root-scoped service worker over HTTPS. The Install panel offers the browser install prompt when available, platform-specific instructions otherwise, offline readiness, update activation and intro replay. The automatic 2.6-second SVG intro uses the silent RailMY V3 animation. It runs once per tab session and respects reduced motion. Launch shortcuts for the network and saved trips skip it.

Run `npm run build` for production. The Vite build hook generates `dist/sw.js` from the complete output and worker code. Publish the whole dist folder at the origin root. The development server intentionally skips service worker registration. Keep the first online session open until the panel shows “Ready for offline use”. A waiting version can be applied with Update and reload. The worker only handles the entry page and known static assets. It stores no planner queries, live feeds or third-party tiles. Trips remain in local browser storage. Storage eviction or clearing site data can remove local content. Offline routing uses the bundled timetable snapshot with the same validity and estimation limits shown online.

Run `npm test` for router, geometry, animation, icon and simulated worker tests. For device QA, install from a secure context, wait for offline readiness and reopen in airplane mode. Check both map diagrams, a saved journey and intro replay. Reconnect to use Geographic, street detail, address lookup and operator booking.

### ECRL tickets

Verified on 1 January 2027. The booking button on [ECRL’s site](https://www.ecrl.com.my/) opens [the official ticket portal](https://ticket.ecrl.com.my/). The portal does not document a search URL with station, class or date fields. RailMY therefore shows the selected ECRL leg and lets travellers copy both the trip and individual station names. The portal handles search, seat availability, final fares and payment. A 20-minute sales warning follows [FAQ section 5.2](https://www.ecrl.com.my/en/faq) and is advisory. Departure dates use the individual leg’s Malaysia time, including next-day connections.

### Operator ticket links

Checked 1 January 2027. The selected journey uses the planner’s ticket boundaries, with one tab per ticket. Each tab shows its own stations, date in MYT, service and class preference where applicable. Approximate times stay marked as estimates. Copying works independently of opening a website. No payment, passenger information or ticket search is submitted by RailMY.

- [KTMB KITS](https://online.ktmb.com.my/) handles ETS and KTM Intercity. Komuter purchases use the region menu in KITS, including Shuttle Selatan for the [Pasir Gudang branch](https://www.ktmb.com.my/komuter-selatan/). Region links are session-specific. [Shuttle Tebrau](https://online.ktmb.com.my/Home/Shuttle) has a dedicated form.
- [ERL Train Tickets](https://www.kliaekspres.com/) lists Putrajaya Sentral as Putrajaya & Cyberjaya. The [Ekspres](https://www.kliaekspres.com/products-fares/klia-ekspres/) and [Transit](https://www.kliaekspres.com/products-fares/klia-transit/) fare guides are separate. The [combined purchase form](https://www.kliaekspres.com/products-fares/interrail-tickets-for-erl-ktmb/) is offered for matching same-day two-leg ETS and ERL journeys via KL Sentral. The operator checks availability and issues separate tickets.
- Rapid KL services show station payment guidance. No web purchase or advance reservation is assumed. The operator site declined automated verification during this update.
