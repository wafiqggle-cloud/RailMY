import { validFix, watchJourneyGps } from "./journeyGps.js";
import React, { useEffect, useState } from "react";
import {
  LocateFixed,
  Navigation,
  ChevronDown,
  Bell,
  CalendarClock,
  ChartColumn,
  Settings2,
  Info,
  CirclePlus,
  Star,
} from "lucide-react";
import { S, upcoming, now, sources } from "./engine.js";
import {
  advance,
  beginJourney,
  calendarFile,
  downloadFile,
  historyCsv,
  journeySummary,
  mytInstant,
  nearestStations,
  plusActive,
  progress,
  startTrial,
  widgetSnapshot,
} from "./companion.js";

function useLocal(key, initial) {
  const [value, set] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (!data || typeof data !== "object") return initial;
      if (key === "railmy.history.v1")
        return Array.isArray(data)
          ? data.filter(
              (h) =>
                typeof h?.date === "string" &&
                typeof h.from === "string" &&
                typeof h.to === "string",
            )
          : initial;
      if (Array.isArray(data)) return initial;
      if (key === "railmy.preferences.v1")
        return {
          ...initial,
          ...data,
          favorites: Array.isArray(data.favorites)
            ? data.favorites.filter(
                (n) => typeof n === "string" && Object.hasOwn(S, n),
              )
            : [],
        };
      if (
        key === "railmy.tracking.v1" &&
        (!Array.isArray(data.journey?.path) ||
          !data.journey.finish ||
          !data.journey.path.every((p) => Array.isArray(p?.stops)) ||
          !Number.isFinite(mytInstant(data.date, data.journey.end)))
      )
        return initial;
      return data;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, set];
}
const ringgit = (n) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    n,
  );
const myTime = new Intl.DateTimeFormat("en-MY", {
  timeZone: "Asia/Kuala_Lumpur",
  hour: "2-digit",
  minute: "2-digit",
});
const stamp = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10);
const modes = ["Fastest", "Cheapest", "Least walking", "Fewest transfers"];

export function useCompanion() {
  const [tracking, setTracking] = useLocal("railmy.tracking.v1", null);
  const [history, setHistory] = useLocal("railmy.history.v1", []);
  const [membership, setMembership] = useLocal("railmy.membership.v1", null);
  const [prefs, setPrefs] = useLocal("railmy.preferences.v1", {
    theme: "light",
    language: "en",
    reminders: false,
  });
  const [clock, tick] = useState(Date.now);
  const [gps, setGps] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [useGps, setGpsTracking] = useState(false);
  const [notice, setNotice] = useState("");
  const [panel, open] = useState("");
  const plus = plusActive(membership, clock);
  useEffect(() => {
    let timer;
    function refresh() {
      clearInterval(timer);
      if (document.hidden) return;
      tick(Date.now());
      timer = setInterval(
        () => tick(Date.now()),
        tracking?.status === "active" ? 5000 : 30000,
      );
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [tracking?.status]);
  React.useLayoutEffect(() => {
    document.documentElement.dataset.railTheme = prefs.theme;
  }, [prefs.theme]);
  function readPosition(p) {
    const coords = [p.coords.latitude, p.coords.longitude];
    if (!validFix(coords, p.coords.accuracy) || !Number.isFinite(p.timestamp))
      return locationFailed();
    setGps({ coords, accuracy: p.coords.accuracy, at: p.timestamp });
    setLocationError("");
    setLocating(false);
  }
  function locationFailed(e) {
    setLocating(false);
    setGps(null);
    setLocationError(
      e?.code === 1
        ? "Location permission denied."
        : "Location unavailable. Try again outdoors.",
    );
  }
  function locate() {
    if (!navigator.geolocation) return locationFailed();
    setLocating(true);
    navigator.geolocation.getCurrentPosition(readPosition, locationFailed, {
      timeout: 12000,
      maximumAge: 30000,
    });
  }
  const [tripFix, setTripFix] = useState(null);
  const [gpsStatus, setGpsStatus] = useState("");
  const gpsActive = tracking?.status === "active" && useGps && plus;
  useEffect(() => {
    if (!gpsActive) {
      setTripFix(null);
      setGpsStatus("");
      return;
    }
    return watchJourneyGps((fix) => {
      setTripFix(fix);
      if (fix)
        setTracking((previous) =>
          previous ? progress(previous, fix.coords, fix.accuracy) : previous,
        );
    }, setGpsStatus);
  }, [gpsActive]);
  useEffect(() => {
    if (!tracking) return;
    const w = widgetSnapshot(tracking);
    const last =
      tracking.index >= 0 &&
      tracking.journey.path.some(
        (leg, i) =>
          i < tracking.journey.path.length - 1 &&
          tracking.journey.path
            .slice(0, i + 1)
            .reduce((n, p) => n + p.stops.length, 0) -
            1 ===
            tracking.index,
      );
    const message =
      tracking.status === "arrived"
        ? "Destination reached"
        : tracking.status === "active"
          ? last
            ? "Interchange · Next board at " + w.nextStation
            : w.remaining === 2
              ? "Two stops left · " + tracking.to
              : clock >=
                    mytInstant(tracking.date, tracking.journey.start) -
                      10 * 60000 &&
                  clock < mytInstant(tracking.date, tracking.journey.start)
                ? "Departure in " +
                  Math.ceil(
                    (mytInstant(tracking.date, tracking.journey.start) -
                      clock) /
                      60000,
                  ) +
                  " min"
                : ""
          : "";
    setNotice(message);
    if (
      !plus ||
      !prefs.reminders ||
      !message ||
      globalThis.Notification?.permission !== "granted"
    )
      return;
    const key =
      "railmy.notice." +
      tracking.id +
      "." +
      (message.startsWith("Departure")
        ? "departure"
        : tracking.index + "." + tracking.status);
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      navigator.serviceWorker
        ?.getRegistration()
        .then((reg) =>
          reg?.showNotification("RailMY", { body: message, tag: key }),
        )
        .catch(() => {});
    } catch {}
  }, [tracking, clock, plus, prefs.reminders]);
  function start(journey, date, from, to) {
    if (!plus) {
      open("plus");
      return;
    }
    if (tracking) {
      open("journey");
      return;
    }
    setTracking(beginJourney(journey, date, from, to));
    open("journey");
  }
  function finish(expense) {
    const summary = journeySummary(tracking, expense);
    setHistory((old) =>
      [summary, ...old.filter((h) => h.id !== summary.id)].slice(0, 500),
    );
    setTracking(null);
    setGpsTracking(false);
    open("insights");
  }
  return {
    tracking,
    setTracking,
    history,
    setHistory,
    membership,
    setMembership,
    prefs,
    setPrefs,
    clock,
    gps,
    tripFix: gpsActive ? tripFix : null,
    gpsStatus: gpsActive ? gpsStatus : "",
    locating,
    locationError,
    locate,
    useGps,
    setGpsTracking,
    notice,
    panel,
    open,
    plus,
    start,
    finish,
  };
}

function ProfileGroup({ icon: Icon, title, children }) {
  return (
    <details className="profileGroup">
      <summary>
        <Icon />
        {title}
        <ChevronDown />
      </summary>
      <div>{children}</div>
    </details>
  );
}

function TravelInfo({ ms }) {
  const updated = [
    ...new Set(Object.values(sources).map(([, at]) => at.slice(0, 10))),
  ].sort();
  return (
    <ProfileGroup
      icon={Info}
      title={ms ? "Maklumat perjalanan" : "Travel information"}
    >
      <p>
        All times are Malaysia time. Check fares, seat availability and service
        changes with your operator.
      </p>
      <p>
        KTMB times after 5 January 2027 are estimates. ETS journeys cover
        January and February. Rapid KL and airport train times are approximate.
      </p>
      <p>
        Allow extra time for road travel and transfers. Confirm the walk between
        the two Gombak stations locally.
      </p>
      <p>
        Train positions are available for KTMB only. RailMY cannot confirm
        delays or disruptions.
      </p>
      <small>Timetables downloaded {updated.join(", ")}</small>
      <a
        href="https://www.ktmb.com.my/TrainTime.html"
        target="_blank"
        rel="noreferrer"
      >
        KTMB timetables
      </a>
      <a href="https://myrapid.com.my/" target="_blank" rel="noreferrer">
        Rapid KL
      </a>
      <a href="https://www.kliaekspres.com/" target="_blank" rel="noreferrer">
        KLIA Ekspres and Transit
      </a>
      <a href="https://www.ecrl.com.my/en/faq" target="_blank" rel="noreferrer">
        ECRL tickets and boarding
      </a>
      <details className="mapCredits">
        <summary>Map credits</summary>
        <p>
          Routes and terrain are approximate. Building heights are illustrative.
        </p>
        <a href="https://openfreemap.org/">OpenFreeMap</a>
        <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>
        <a href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>
        <a href="https://www.naturalearthdata.com/">Natural Earth</a>
        <a href="https://registry.opendata.aws/terrain-tiles/">
          AWS Terrain Tiles · Mapzen, SRTM
        </a>
      </details>
    </ProfileGroup>
  );
}

export default function Companion({
  c,
  Dialog,
  assign,
  planCommute,
  JourneyTerrain,
}) {
  const { panel, open, tracking, plus, prefs, setPrefs } = c;
  const [expense, setExpense] = useState("");
  const [choice, setChoice] = useState("monthly");
  const [message, inform] = useState("");
  const [month, setMonth] = useState(() => stamp().slice(0, 7));
  const [commuteMode, setCommuteMode] = useState("Fastest");
  const [isEvening, setEvening] = useState(false);
  const [shareConsent, consent] = useState(false);
  const w = tracking && widgetSnapshot(tracking, c.clock);
  const ms = prefs.language === "ms";
  const close = () => {
    open("");
    inform("");
    consent(false);
  };
  const labels = {
    location: ms ? "Stesen terdekat" : "Nearby stations",
    plus: "RailMY+",
    journey: ms ? "Perjalanan aktif" : "Active journey",
    commute: ms ? "Ulang-alik" : "Smart commute",
    insights: ms ? "Statistik perjalanan" : "Travel insights",
    settings: ms ? "Profil" : "Profile",
  };
  const localPanel = [
    "location",
    "plus",
    "journey",
    "commute",
    "insights",
    "settings",
  ].includes(panel);
  const range = c.history.filter((h) => h.date.startsWith(month));
  const total = range.reduce((sum, h) => sum + (h.expense ?? 0), 0);
  const distances = range.reduce((sum, h) => sum + h.distance, 0);
  const daily = Object.entries(
    range.reduce(
      (dates, h) => ({
        ...dates,
        [h.date]: (dates[h.date] || 0) + (h.expense ?? 0),
      }),
      {},
    ),
  ).sort();
  const minutes = Math.ceil((Date.parse(w?.eta) - c.clock) / 60000);
  return (
    <>
      {tracking && (
        <button className="activeJourney" onClick={() => open("journey")}>
          <Navigation size={17} />{" "}
          {tracking.status === "paused"
            ? "Paused"
            : tracking.status === "arrived"
              ? "Arrived"
              : "Tracking"}{" "}
          · {tracking.to}
        </button>
      )}
      {localPanel && (
        <Dialog title={labels[panel]} close={close}>
          <div className="companion">
            {panel === "location" && (
              <>
                <p>
                  Find nearby stations by straight-line distance. Location stays
                  on this device.
                </p>
                <button
                  className="primary"
                  disabled={c.locating}
                  onClick={c.locate}
                >
                  <LocateFixed />
                  {c.locating ? "Locating…" : "Use my location"}
                </button>
                <p role="status">{c.locationError}</p>
                {c.gps && (
                  <>
                    <p>
                      GPS · {myTime.format(c.gps.at)} MYT · ±
                      {Math.round(c.gps.accuracy)} m{" "}
                      {c.clock - c.gps.at > 60000 ? "· STALE" : ""}
                    </p>
                    {nearestStations(c.gps.coords).map((s) => {
                      const departure = upcoming(s.name, stamp(), now())[0];
                      return (
                        <div className="companionRow" key={s.name}>
                          <span>
                            <strong>{s.name}</strong>
                            <small>{s.distance.toFixed(2)} km</small>
                            {departure && (
                              <small>
                                {departure.estimated
                                  ? "ESTIMATED"
                                  : "SCHEDULED"}{" "}
                                ·{" "}
                                {myTime.format(
                                  mytInstant(stamp(), departure.d),
                                )}{" "}
                                MYT · {departure.t.calls.at(-1)[0]}
                              </small>
                            )}
                          </span>
                          <button
                            className="minor"
                            onClick={() => {
                              assign(s.name, 0);
                              close();
                            }}
                          >
                            Set origin
                          </button>
                        </div>
                      );
                    })}
                  </>
                )}
              </>
            )}
            {panel === "plus" && (
              <>
                {(!c.membership || plus) && (
                  <p>
                    Free trial on this device. No payment or automatic renewal.
                  </p>
                )}
                {!c.membership && (
                  <>
                    <div className="comparison">
                      <section>
                        <strong>Free</strong>
                        <p>
                          Planner, maps, station search, basic live tracking,
                          fares, saved trips and offline access.
                        </p>
                      </section>
                      <section>
                        <strong>RailMY+</strong>
                        <p>
                          Journey tracking, commute presets, local reminders,
                          travel insights, exports and personalisation.
                        </p>
                      </section>
                    </div>
                    <small>Planned pricing</small>
                    <div className="comparison">
                      {[
                        ["monthly", "RM3.90", "month"],
                        ["yearly", "RM34.90", "year"],
                      ].map(([id, price, period]) => (
                        <button
                          type="button"
                          className="priceOption"
                          key={id}
                          aria-pressed={choice === id}
                          onClick={() => setChoice(id)}
                        >
                          <strong>{price}</strong>
                          <small>per {period}</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {plus ? (
                  <>
                    <p>
                      Trial ends{" "}
                      {new Date(c.membership.ends).toLocaleDateString()} ·{" "}
                      {c.membership.plan}
                    </p>
                    <button
                      className="minor"
                      onClick={() =>
                        c.setMembership({ ...c.membership, cancelled: true })
                      }
                    >
                      End trial now
                    </button>
                  </>
                ) : c.membership ? (
                  <p>
                    Your free trial has ended. Paid plans are not available yet.
                  </p>
                ) : (
                  <button
                    className="primary"
                    onClick={() => c.setMembership(startTrial(choice))}
                  >
                    Start 14-day free trial
                  </button>
                )}
              </>
            )}
            {panel === "journey" && tracking && (
              <>
                <strong>
                  {tracking.from} → {tracking.to}
                </strong>
                <p role="status">
                  {c.notice ||
                    (tracking.status === "paused"
                      ? "Paused"
                      : tracking.status === "arrived"
                        ? "Arrived"
                        : w.nextStation
                          ? "Next · " + w.nextStation
                          : "Last train stop reached")}
                </p>
                <p>
                  {w.confirmedStation
                    ? "Last confirmed · " + w.confirmedStation
                    : "Waiting for first station confirmation"}
                </p>
                <p>
                  {w.remaining} stops left · {w.timing} arrival{" "}
                  {myTime.format(Date.parse(w.eta))} MYT
                  {tracking.status === "active" && minutes > 0
                    ? " · " + minutes + " min"
                    : ""}
                </p>
                <JourneyTerrain
                  journey={tracking.journey}
                  from={tracking.from}
                  to={tracking.to}
                  fix={c.tripFix}
                  status={c.gpsStatus}
                />
                {tracking.status === "active" &&
                  (w.nextStation || c.useGps) && (
                    <>
                      <label className="inlineOption">
                        <input
                          type="checkbox"
                          checked={c.useGps}
                          disabled={!plus}
                          onChange={(e) => c.setGpsTracking(e.target.checked)}
                        />{" "}
                        Use GPS to confirm stops while RailMY is open
                      </label>
                      <small>
                        Use manual confirmation if GPS is unavailable or a stop
                        was missed.
                      </small>
                      {w.nextStation && (
                        <button
                          className="minor"
                          onClick={() => c.setTracking(advance)}
                        >
                          Confirm {w.nextStation}
                        </button>
                      )}
                    </>
                  )}
                {tracking.status !== "arrived" && (
                  <button
                    className="minor"
                    onClick={() =>
                      c.setTracking((t) =>
                        t.status === "paused"
                          ? {
                              ...t,
                              status: "active",
                              pausedMs:
                                (t.pausedMs || 0) + Date.now() - t.pausedAt,
                              pausedAt: null,
                            }
                          : { ...t, status: "paused", pausedAt: Date.now() },
                      )
                    }
                  >
                    {tracking.status === "paused" ? "Resume" : "Pause"}
                  </button>
                )}
                {plus &&
                  tracking.status === "active" &&
                  w.confirmedStation &&
                  w.nextStation && (
                    <button
                      className="minor"
                      onClick={() => {
                        planCommute(
                          [w.confirmedStation, tracking.to],
                          new Date(Date.now() + 28800000)
                            .toISOString()
                            .slice(11, 16),
                          "Recommended",
                        );
                        close();
                      }}
                    >
                      Find alternatives from {w.confirmedStation}
                    </button>
                  )}
                {tracking.journey.finish.mode &&
                  !w.nextStation &&
                  tracking.status === "active" && (
                    <button
                      className="minor"
                      onClick={() =>
                        c.setTracking((t) => ({ ...t, status: "arrived" }))
                      }
                    >
                      Confirm final destination
                    </button>
                  )}
                <label>
                  Actual fare paid (RM, optional)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={expense}
                    onChange={(e) => setExpense(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  disabled={
                    expense !== "" &&
                    (!Number.isFinite(+expense) || +expense < 0)
                  }
                  onClick={() => {
                    c.finish(expense === "" ? null : +expense);
                    setExpense("");
                  }}
                >
                  End and save summary
                </button>
                <button
                  className="minor"
                  onClick={() =>
                    downloadFile(
                      "railmy-journey.ics",
                      calendarFile(
                        tracking.journey,
                        tracking.date,
                        tracking.from,
                        tracking.to,
                      ),
                      "text/calendar",
                    )
                  }
                >
                  Add to calendar
                </button>
                {plus && (
                  <>
                    <label className="inlineOption">
                      <input
                        type="checkbox"
                        checked={shareConsent}
                        onChange={(e) => consent(e.target.checked)}
                      />{" "}
                      Share destination and planned arrival. Exact location is
                      excluded.
                    </label>
                    {shareConsent && (
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "https://wa.me/?text=" +
                          encodeURIComponent(
                            "RailMY · " +
                              tracking.to +
                              " · " +
                              w.timing +
                              " arrival " +
                              myTime.format(Date.parse(w.eta)) +
                              " MYT",
                          )
                        }
                      >
                        Share arrival time on WhatsApp
                      </a>
                    )}
                  </>
                )}
              </>
            )}
            {panel === "commute" && (
              <>
                <p>Choose your usual stations and departure times.</p>
                {["home", "work", "university"].map((key) => (
                  <label key={key}>
                    {key}
                    <select
                      value={prefs[key] || ""}
                      onChange={(e) =>
                        setPrefs({ ...prefs, [key]: e.target.value })
                      }
                    >
                      <option value="">Choose a station</option>
                      {Object.entries(S)
                        .filter(([, s]) => !s.future)
                        .map(([n]) => (
                          <option key={n}>{n}</option>
                        ))}
                    </select>
                  </label>
                ))}
                <label>
                  Destination preset
                  <select
                    value={prefs.commuteTo || "work"}
                    onChange={(e) =>
                      setPrefs({ ...prefs, commuteTo: e.target.value })
                    }
                  >
                    <option value="work">Work</option>
                    <option value="university">University</option>
                  </select>
                </label>
                <label>
                  Morning departure
                  <input
                    type="time"
                    value={prefs.morning ?? "07:00"}
                    onChange={(e) =>
                      setPrefs({ ...prefs, morning: e.target.value })
                    }
                  />
                </label>
                <label>
                  Evening departure
                  <input
                    type="time"
                    value={prefs.evening ?? "17:30"}
                    onChange={(e) =>
                      setPrefs({ ...prefs, evening: e.target.value })
                    }
                  />
                </label>
                <label className="inlineOption">
                  <input
                    type="checkbox"
                    checked={isEvening}
                    onChange={(e) => setEvening(e.target.checked)}
                  />{" "}
                  Plan evening return
                </label>
                <label>
                  Preference
                  <select
                    value={commuteMode}
                    onChange={(e) => setCommuteMode(e.target.value)}
                  >
                    {modes.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="primary"
                  onClick={() => {
                    const ends = [prefs.home, prefs[prefs.commuteTo || "work"]];
                    const time = isEvening
                      ? prefs.evening || "17:30"
                      : prefs.morning || "07:00";
                    if (!ends[0] || !ends[1] || ends[0] === ends[1])
                      return inform("Choose two different stations.");
                    planCommute(
                      isEvening ? ends.reverse() : ends,
                      time,
                      commuteMode,
                    );
                    close();
                  }}
                >
                  Plan commute
                </button>
              </>
            )}
            {panel === "insights" && (
              <div className="travelReport">
                <label>
                  Month
                  <input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </label>
                <p>
                  <strong>{ringgit(total)}</strong> recorded across{" "}
                  {range.length} journeys ·{" "}
                  {range.reduce((n, h) => n + h.minutes, 0)} min tracked · ~
                  {distances.toFixed(1)} km along planned stops
                </p>
                <label>
                  Monthly budget (RM)
                  <input
                    type="number"
                    min="0"
                    value={prefs.budget ?? ""}
                    onChange={(e) =>
                      setPrefs({ ...prefs, budget: e.target.value })
                    }
                  />
                </label>
                {Number(prefs.budget) > 0 && (
                  <p>
                    {ringgit(Math.abs(+prefs.budget - total))}{" "}
                    {total > +prefs.budget ? "over budget" : "remaining"}
                  </p>
                )}
                <label>
                  Monthly pass quote (RM)
                  <input
                    type="number"
                    min="0"
                    value={prefs.pass ?? ""}
                    onChange={(e) =>
                      setPrefs({ ...prefs, pass: e.target.value })
                    }
                  />
                </label>
                {Number(prefs.pass) > 0 && (
                  <p>
                    {ringgit(Math.abs(total - +prefs.pass))}{" "}
                    {total > +prefs.pass
                      ? "potential difference in favour of the pass"
                      : "more for the pass"}{" "}
                    if all recorded trips are eligible and repeated.
                  </p>
                )}
                {daily.map(([day, sum]) => (
                  <div className="companionRow" key={day}>
                    <span>{day}</span>
                    <meter min="0" max={Math.max(1, total)} value={sum} />
                    <span>{ringgit(sum)}</span>
                  </div>
                ))}
                {range.map((h) => (
                  <div key={h.id} className="companionRow">
                    <span>
                      {h.from} → {h.to}
                      <small>
                        {h.date} · {h.outcome}
                      </small>
                    </span>
                    <span>
                      {h.expense == null
                        ? "Fare unrecorded"
                        : ringgit(h.expense)}
                    </span>
                  </div>
                ))}
                <div className="companionRow printHide">
                  <button
                    className="minor"
                    onClick={() =>
                      downloadFile(
                        "railmy-" + month + ".csv",
                        historyCsv(range),
                        "text/csv",
                      )
                    }
                  >
                    Export CSV
                  </button>
                  <button className="minor" onClick={() => window.print()}>
                    Print / Save PDF
                  </button>
                </div>
              </div>
            )}
            {panel === "settings" && (
              <>
                <div className="profileMenu">
                  {prefs.name?.trim() && (
                    <strong className="profileName">{prefs.name.trim()}</strong>
                  )}
                  {(prefs.favorites || []).length > 0 && (
                    <ProfileGroup
                      icon={Star}
                      title={ms ? "Stesen kegemaran" : "Favourite stations"}
                    >
                      {(prefs.favorites || []).map((n) => (
                        <div key={n} className="companionRow">
                          <button
                            className="minor"
                            onClick={() => {
                              assign(n, 0);
                              close();
                            }}
                          >
                            {n}
                          </button>
                          <button
                            className="minor"
                            aria-label={"Remove " + n}
                            onClick={() =>
                              setPrefs({
                                ...prefs,
                                favorites: prefs.favorites.filter(
                                  (s) => s !== n,
                                ),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </ProfileGroup>
                  )}
                  <ProfileGroup
                    icon={Settings2}
                    title={ms ? "Tetapan" : "Preferences"}
                  >
                    <small>
                      {ms
                        ? "Disimpan pada peranti ini sahaja."
                        : "Saved on this device only."}
                    </small>
                    <label>
                      {ms ? "Nama paparan" : "Display name"}
                      <input
                        value={prefs.name || ""}
                        maxLength={60}
                        onChange={(e) =>
                          setPrefs({ ...prefs, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      {ms ? "Bahasa menu profil" : "Profile menu language"}
                      <select
                        value={prefs.language}
                        onChange={(e) =>
                          setPrefs({ ...prefs, language: e.target.value })
                        }
                      >
                        <option value="en">English</option>
                        <option value="ms">Bahasa Melayu</option>
                      </select>
                    </label>
                    <label>
                      {ms ? "Tema" : "Theme"}
                      <select
                        value={prefs.theme}
                        onChange={(e) =>
                          setPrefs({ ...prefs, theme: e.target.value })
                        }
                      >
                        <option value="light">Light</option>
                        <option value="dark">Dark</option>
                        <option value="amoled">AMOLED</option>
                      </select>
                    </label>
                  </ProfileGroup>
                  {plus && (
                    <>
                      <button
                        className="profileItem"
                        onClick={() => open("commute")}
                      >
                        <CalendarClock />
                        {labels.commute}
                      </button>
                      <button
                        className="profileItem"
                        onClick={() => open("insights")}
                      >
                        <ChartColumn />
                        {labels.insights}
                      </button>
                      <button
                        className="profileItem"
                        onClick={async () => {
                          if (prefs.reminders) {
                            setPrefs({ ...prefs, reminders: false });
                            return;
                          }
                          if (!globalThis.Notification) {
                            inform(
                              "Notifications unsupported on this browser.",
                            );
                            return;
                          }
                          const result =
                            await Notification.requestPermission().catch(
                              () => null,
                            );
                          if (result === "granted") {
                            setPrefs({ ...prefs, reminders: true });
                            inform("Enabled while RailMY is open.");
                          } else
                            inform(
                              "Permission unavailable. On iPhone, open the installed app.",
                            );
                        }}
                      >
                        <Bell />
                        {prefs.reminders
                          ? ms
                            ? "Matikan peringatan"
                            : "Turn off reminders"
                          : ms
                            ? "Aktifkan peringatan"
                            : "Enable journey reminders"}
                      </button>
                    </>
                  )}
                  <button className="profileItem" onClick={() => open("plus")}>
                    <CirclePlus />
                    {plus
                      ? ms
                        ? "Urus RailMY+"
                        : "Manage RailMY+"
                      : "RailMY+"}
                  </button>
                  <TravelInfo ms={ms} />
                </div>
              </>
            )}
            {message && <p role="status">{message}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
