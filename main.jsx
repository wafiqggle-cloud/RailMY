import { stationSearch, validPlace, validTrip } from "./stationSearch.js";
import {
  departureWindow,
  leaveBy,
  journeyTime,
  malaysiaClock,
  transferAdvice,
} from "./journeyTime.js";
import { lineBadge } from "./lineBadge.js";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  TrainFront,
  Navigation,
  UserRound,
  ArrowRight,
  Route,
  Map as MapIcon,
  ArrowUpDown,
  MapPin,
  CalendarDays,
  Clock3,
  Bookmark,
  Search,
  ChevronDown,
  X,
  ArrowLeft,
  ExternalLink,
  Footprints,
  Globe2,
} from "lucide-react";
import "@fontsource-variable/inter";
import {
  S,
  plan,
  compare,
  fare,
  valueAlternative,
  filters,
  fmt,
  duration,
  lines,
  color,
  operator,
  places,
  upcoming,
  nearby,
  booking,
  today,
  links,
} from "./engine";
import { kl } from "./locations";
import { expressStops } from "./tripMap.js";
import MapView from "./Map";
import "./style.css";
import "./bento.css";
import "./motion.css";
import "./app.css";
import "./companion.css";
import "./planner.css";
import "./phone.css";
import Companion, { useCompanion } from "./Companion.jsx";
import JourneyMapPopup, { JourneyTerrain } from "./JourneyMapPopup.jsx";
import JourneyTickets from "./JourneyTickets";
import { AppTools } from "./AppTools";
import { useAppState } from "./appState";
import { bindMotion, dismissDialog } from "./motion.js";
import { Fold, useTabMotion } from "./Motion.jsx";
const boardStations = Object.keys(S)
  .filter(
    (n) =>
      S[n].lines.some((l) => !["Rapid KL", "ERL"].includes(operator(l))) &&
      !S[n].future,
  )
  .sort();
function useMalaysiaMinute() {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60000));
  useEffect(() => {
    let timer;
    const update = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      setMinute(Math.floor(Date.now() / 60000));
      timer = setTimeout(update, 60000 - (Date.now() % 60000));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return minute;
}

const priorities = {
  Recommended: "Balanced",
  "Earliest arrival": "Arrive first",
  "Low fare": "Low fare",
};
const money = (amount) => "RM " + amount.toFixed(2);

function FareChoice({ journey, results, choose, sort }) {
  const other = valueAlternative(journey, results);
  const considered =
    sort === "Low fare" ? results.filter((j) => j.withinHour) : results;
  const priced = considered.filter((j) => j.fare != null).length;
  const difference =
    other && (journey.fare ?? journey.erlFare) - (other.fare ?? other.erlFare);
  const delay = other && other.end - journey.end;
  return (
    <>
      {(sort === "Cheapest" || sort === "Low fare") &&
        priced < considered.length && (
          <p className="fareNote">
            {priced
              ? "Only complete fares are ranked by price."
              : considered.some((j) => j.partialRank != null)
                ? "Comparing the ERL fare only. Other fares may change the total."
                : "No comparable fares. Showing earliest arrivals."}
          </p>
        )}
      {other && (
        <button className="fareChoice" onClick={() => choose(other)}>
          <span>
            <strong>
              {journey.fare == null && "ERL only · "}
              {difference < 0
                ? money(-difference) + " more"
                : "Save " + money(difference)}
            </strong>
            <span>
              {delay === 0
                ? "Same arrival"
                : duration(Math.abs(delay)) +
                  (delay < 0 ? " earlier" : " later")}
              {other.path.length > 1
                ? " via " + other.path[0].to
                : other.path.length
                  ? " · Direct"
                  : " · Walk"}
            </span>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

function TimingAdvice({ journey, date, minute, refresh, results, choose }) {
  const advice = transferAdvice(journey, results);
  const by = leaveBy(journey);
  const remaining = Date.parse(date + "T00:00:00+08:00") / 60000 + by - minute;
  const first = journey.path[0];
  const station = first && !journey.access.mode && !first.walk;
  return (
    <div className="timingAdvice">
      <Clock3 aria-hidden="true" />
      {remaining < 0 ? (
        <div>
          Suggested start time has passed.
          <button className="minor" onClick={refresh}>
            Find the next journey
          </button>
        </div>
      ) : (
        <div>
          <strong>
            {station ? "Be at " + first.from + " by " : "Leave by "}
            {journeyTime(by, date)}
          </strong>
          <small>
            {remaining === 0
              ? "Now"
              : remaining >= 1440
                ? "MYT"
                : "In " + duration(remaining)}
            {first && (
              <>
                {" "}
                · {first.estimate ? "Est. departure" : "Departure"}{" "}
                {journeyTime(first.dep, date)}
              </>
            )}
          </small>
          {advice && (
            <>
              <small>
                {duration(advice.transfer.wait)} at {advice.transfer.from} for
                waiting and boarding.
              </small>
              {advice.alternative && (
                <button
                  className="minor"
                  onClick={() => choose(advice.alternative)}
                >
                  Shorter wait · arrive{" "}
                  {journeyTime(advice.alternative.end, date)}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
function Departures({ date, time, station, change, hidden }) {
  const [detail, expand] = useState(null);
  const [expanded, more] = useState(false);
  React.useLayoutEffect(() => {
    expand(null);
    more(false);
  }, [station, date]);
  // Fit the board beside the map on laptops without hiding later services.
  const boardSize = () =>
    window.innerWidth <= 780 || window.innerHeight >= 844
      ? 5
      : window.innerHeight >= 796
        ? 4
        : 3;
  const [limit, setLimit] = useState(boardSize);
  useEffect(() => {
    const onResize = () => setLimit(boardSize());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const all =
    date && time
      ? upcoming(station, date, time).filter(({ t }) => !hidden.includes(t.l))
      : [];
  const renderRow = ({ t, d, i, day }) => {
    const key = station + t.l + t.id + d,
      active = detail === key;
    return (
      <React.Fragment key={key}>
        <button
          className="boardRow"
          aria-expanded={active}
          onClick={() => expand(active ? null : key)}
        >
          <time>{fmt(d)}</time>
          <span>{t.calls.at(-1)[0]}</span>
          <code>
            {t.l === "EC" && <span>{t.kind} </span>}
            {t.id}
          </code>
        </button>
        <Fold open={active}>
          {() => (
            <div className="calls">
              <strong>
                {lines[t.l][1]} {t.kind}
              </strong>
              {t.calls.slice(i + 1).map(([n, a]) => (
                <div key={n}>
                  <time>{fmt(a + day * 1440)}</time>
                  {n}
                </div>
              ))}
            </div>
          )}
        </Fold>
      </React.Fragment>
    );
  };
  const rows = all.slice(0, expanded ? all.length : limit);
  const estimated = rows.some((row) => row.estimated);
  return (
    <section className="departures">
      <div className="between boardTitle">
        <h2>Departures</h2>
        <label>
          <span>{station}</span>
          <ChevronDown />
          <select
            aria-label="Departure station"
            value={station}
            onChange={(e) => {
              expand(null);
              more(false);
              change(e.target.value);
            }}
          >
            {boardStations.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="board">
        <div className="boardRow col">
          <span>Time</span>
          <span>Destination</span>
          <span>Train</span>
        </div>
        {all.slice(0, limit).map(renderRow)}
        <Fold open={expanded}>{() => all.slice(limit).map(renderRow)}</Fold>
        {!rows.length && (
          <p>
            No more fixed departures for this date. Try another time or station.
          </p>
        )}
      </div>
      <div className="boardCaption">
        <span>
          {estimated ? "Estimated" : "Scheduled"} ·{" "}
          {date === today() ? "Today" : date} MYT
        </span>
        {all.length > limit && (
          <button
            aria-expanded={expanded}
            onClick={() => {
              more(!expanded);
              expand(null);
            }}
          >
            {expanded ? "Show less" : "View all"} <ChevronDown />
          </button>
        )}
      </div>
    </section>
  );
}
function Dialog({ title, close, children }) {
  const ref = useRef(null);
  const dismiss = () => dismissDialog(ref.current, close);
  // Safari reduces the visual viewport, not the layout viewport, for the keyboard.
  React.useLayoutEffect(() => {
    const sheet = ref.current;
    const viewport = window.visualViewport;
    if (!viewport || !sheet.querySelector(".query")) return;
    const resize = () => {
      sheet.style.setProperty("--visible-height", viewport.height + "px");
      sheet.style.setProperty("--visible-top", viewport.offsetTop + "px");
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, []);
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector(".query input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="dialog"
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          dismiss();
      }}
    >
      <div className="between">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={dismiss}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Badge({ l }) {
  return (
    <b className="badge" style={lineBadge(l)}>
      {lines[l][0]}
    </b>
  );
}
function Find({ choose, which, close }) {
  const { online } = useAppState();
  const [q, set] = useState(""),
    [message, msg] = useState(""),
    [addresses, update] = useState([]);
  const results = stationSearch(q);
  const options = useRef(null);
  React.useLayoutEffect(() => {
    options.current.scrollTop = 0;
  }, [q]);
  const request = useRef(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  function edit(text) {
    request.current?.abort();
    request.current = null;
    set(text);
    msg("");
    update([]);
  }
  async function lookup() {
    if (!online || q.trim().length < 4 || message.includes("…")) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    request.current = controller;
    msg("Searching OpenStreetMap…");
    try {
      const r = await fetch(
        "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=my&limit=4&q=" +
          encodeURIComponent(q.trim()),
        { signal: controller.signal },
      );
      if (!r.ok) throw Error();
      const data = await r.json();
      if (controller.signal.aborted) return;
      const rows = data.filter((p) =>
        validPlace(p.display_name, [+p.lat, +p.lon]),
      );
      rows.forEach((p) => {
        if (!Object.hasOwn(places, p.display_name))
          places[p.display_name] = [+p.lat, +p.lon];
      });
      update(rows.map((p) => p.display_name));
      msg(
        rows.length
          ? "© OpenStreetMap contributors"
          : "No address found. Try a nearby station.",
      );
    } catch {
      if (request.current === controller)
        msg("Address lookup unavailable. Try a station or local landmark.");
    } finally {
      clearTimeout(timeout);
    }
  }
  return (
    <Dialog
      title={["Choose origin", "Choose destination", "Find a station"][which]}
      close={close}
    >
      <div className="query">
        <Search />
        <input
          autoFocus
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Station, city, address or landmark"
          placeholder="Station, city, address or landmark"
          value={q}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (addresses.length) choose(addresses[0]);
              else if (results.length) choose(results[0]);
              else if (q.length > 3) lookup();
            }
          }}
        />
        {q && (
          <button
            aria-label="Clear search"
            onClick={(e) => {
              e.currentTarget.previousElementSibling.focus();
              edit("");
            }}
          >
            <X />
          </button>
        )}
      </div>
      {!q && <small className="suggested">Popular stations and places</small>}
      <div className="options" ref={options}>
        {!addresses.length && !results.length && !message && (
          <p role="status">No matching station or place</p>
        )}
        {[...new Set([...addresses, ...results])].map((n) => (
          <button key={n} onClick={() => choose(n)}>
            {S[n] ? <TrainFront /> : <MapPin />}
            <span>
              {n}
              <small>
                {S[n]?.future
                  ? "No passenger service"
                  : S[n]
                    ? [...new Set(S[n].lines.map(operator))].join(" · ")
                    : nearby(n)
                        .map((p) => p.n + " · " + p.m + " min")
                        .join(" / ") || "No nearby station"}
              </small>
            </span>
            {S[n]?.codes.slice(0, 2).map((c) => (
              <small key={c}>{c}</small>
            ))}
          </button>
        ))}
      </div>
      {q.trim().length > 3 && (
        <button
          disabled={!online || message.includes("…")}
          className="minor"
          onClick={lookup}
        >
          <Globe2 />
          {online
            ? "Search addresses on OpenStreetMap"
            : "Address search needs internet"}
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </Dialog>
  );
}
function Card({
  j,
  active,
  choose,
  from,
  to,
  date,
  seat,
  children,
  routeIndex,
}) {
  const { online } = useAppState();
  const [expandedFor, setExpandedFor] = useState(null);
  const more = expandedFor === j;
  if (expandedFor && !more) setExpandedFor(null);
  const reboard = j.path.find((p) => p.reboard);
  const access = (p, n) =>
    p.mode && (
      <p>
        {p.mode} · {n === to ? p.n : n} → {n === to ? n : p.n}{" "}
        {p.m > 0 && " · ~" + duration(p.m)}{" "}
        <a
          href={
            "https://www.google.com/maps/dir/?api=1&origin=" +
            encodeURIComponent(n === to ? p.n : n) +
            "&destination=" +
            encodeURIComponent(n === to ? n : p.n) +
            (p.mode === "Walk" ? "&travelmode=walking" : "")
          }
          target="_blank"
          rel="noreferrer"
        >
          Directions ↗
        </a>
      </p>
    );
  return (
    <article className={active ? "current" : ""}>
      <button
        className="card"
        aria-expanded={active ? more : undefined}
        onClick={() => {
          choose(j);
          if (active) setExpandedFor(more ? null : j);
        }}
      >
        <div className="tripClock">
          <strong>
            {fmt(j.start % 1440)}
            {j.start >= 1440 && <sup>+{Math.floor(j.start / 1440)}</sup>}
          </strong>
          <span>
            {duration(j.end - j.start)}
            <i />
          </span>
          <strong>
            {fmt(j.end % 1440)}
            {j.end >= 1440 && <sup>+{Math.floor(j.end / 1440)}</sup>}
          </strong>
        </div>
        <div className="chips">
          {j.path
            .filter((p) => !p.reboard)
            .map((p, i) => (
              <span key={i}>
                <Badge l={p.l} />
                {p.l === "EC"
                  ? "ECRL " + p.kind + " " + p.id
                  : p.id || lines[p.l][1]}
              </span>
            ))}
        </div>
        <small>
          {!j.path.length
            ? "Walk only"
            : j.transfers
              ? j.transfers + " transfer" + (j.transfers === 1 ? "" : "s")
              : "Direct"}{" "}
          {j.path.length > 0 && (
            <>
              {" "}
              · {j.tickets} {j.tickets === 1 ? "ticket" : "tickets"}
            </>
          )}
          {!!j.walk && <> · {j.walk} min walk</>}
        </small>
        <small>
          {j.fare != null
            ? money(j.fare) + (j.path.length ? " per adult" : "")
            : j.erlFare != null
              ? "ERL " + money(j.erlFare) + " + " + j.unpriced + " fare unknown"
              : "Check fare with operator"}{" "}
          ·{" "}
          {j.path.some((p) => p.estimate) || j.finish.mode || j.access.mode
            ? "Estimated"
            : "Scheduled"}
        </small>
        {reboard && (
          <small className="reboardNote">
            Exit the gates at {reboard.from}. Buy a second ticket, re-enter and
            board a later KLIA Transit train.
          </small>
        )}
        <div className="between accent">
          {!active ? "Select journey" : more ? "Hide details" : "View journey"}
          <ChevronDown size={16} />
        </div>
      </button>
      <Fold key={"steps-" + routeIndex} open={more}>
        {() => (
          <div className="steps">
            {access(j.access, from)}
            {j.path.map((p, i) => (
              <div key={i}>
                {p.walk > 0 &&
                  ["Terminal Bersepadu Gombak", "Gombak"].includes(p.from) && (
                    <p className="notice">
                      Confirm the walking link at Gombak. The 15 minute
                      allowance is an estimate.
                    </p>
                  )}
                {!i && p.walk > 0 && (
                  <p>
                    Walk {p.walk} min to {p.from}.
                  </p>
                )}
                {i > 0 && (
                  <p>
                    {p.type} · {p.walk} min walk to {p.from} · {p.wait} min for
                    boarding and waiting ({p.buffer} min minimum)
                  </p>
                )}
                {!i && p.buffer > 0 && (
                  <p>Arrive at least {p.buffer} min before boarding.</p>
                )}
                <div className="leg" style={{ borderColor: color(p.l) }}>
                  <strong>
                    {fmt(p.dep)}　{p.from}
                  </strong>
                  <p>
                    {lines[p.l][1]} {p.kind} {p.id}
                    {p.direction &&
                      p.direction !== p.to &&
                      " towards " + p.direction}
                    {fare(p) != null && " · " + money(fare(p))} ·{" "}
                    {p.estimate ? "Estimated" : "Scheduled"}
                  </p>
                  <details>
                    <summary>
                      {p.stops.length - 1} stops · {duration(p.arr - p.dep)}
                    </summary>
                    <p>{p.stops.join(" → ")}</p>
                  </details>
                  <strong>
                    {fmt(p.arr)}　{p.to}
                  </strong>
                </div>
                {p.l === "EC" && <p>Economy / Business · Dynamic fare</p>}
              </div>
            ))}
            {access(j.finish, to)}
            <p>
              Check operator changes before travel. Transfers are estimated.
            </p>
          </div>
        )}
      </Fold>
      {children}
      {active && j.path.length > 0 && (
        <JourneyTickets
          key={routeIndex}
          path={j.path}
          date={date}
          seat={seat}
          online={online}
        />
      )}
    </article>
  );
}
function OtherTrips({ children }) {
  const [expanded, expand] = useState(false);
  return (
    <details
      className="otherTrips"
      onToggle={(e) => {
        if (e.currentTarget.open) expand(true);
      }}
    >
      <summary>Compare other journeys</summary>
      {expanded && children}
    </details>
  );
}
function stored(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value &&
      typeof value === "object" &&
      Array.isArray(value) === Array.isArray(fallback)
      ? value
      : fallback;
  } catch {
    return fallback;
  }
}
function App() {
  const minute = useMalaysiaMinute();
  const clock = malaysiaClock(minute * 60000);
  const companion = useCompanion();
  const [temporary, setTemporary] = useState(false);
  const pane = useRef();
  const [station, changeStation] = useState("KL Sentral");

  const [seat, setSeat] = useState("Any");
  const [ecrl, setEcrl] = useState("Any");
  const [tab, nav] = useState(() => {
      const view = new URLSearchParams(location.search).get("view");
      return view === "map" ? 1 : view === "saved" ? 2 : 0;
    }),
    [mode, setMode] = useState(3),
    [hidden, setHidden] = useState([]),
    [focus, setFocus] = useState(""),
    [modal, open] = useState(null),
    [ends, setEnds] = useState(["", ""]),
    [customDate, setDate] = useState(""),
    [customTime, setTime] = useState(""),
    [searched, setSearched] = useState(null),
    [error, warn] = useState(""),
    [results, show] = useState(null),
    [journey, select] = useState(null),
    [priority, setPriority] = useState(filters[0]),
    [sort, order] = useState(filters[0]),
    [saved, save] = useState(() => stored("railmy", []).filter(validTrip));
  React.useLayoutEffect(() => {
    if (pane.current) {
      pane.current.scrollTop = 0;
      pane.current.parentElement.scrollTop = 0;
    }
  }, [results, tab]);
  // Pin the service date while results are open, including across midnight.
  const { date, time } = results
    ? searched
    : {
        date: customDate || clock.date,
        time:
          customTime ||
          (customDate && customDate > clock.date ? "00:00" : clock.time),
      };
  const [from, to] = ends;
  const navRef = useTabMotion(tab);
  const close = () => {
    if (journey && modal === "station") setFocus("");
    open(null);
  };
  function pick(n) {
    setFocus(n);
    open("station");
  }
  function clear() {
    show(null);
    select(null);
    warn("");
    setFocus("");
  }
  function assign(n, i) {
    clear();
    close();
    nav(0);
    setSeat("Any");
    const nextEnds = ends.map((s, index) => (index === i ? n : s));
    if (!nextEnds.some((k) => S[k]?.lines.includes("EC"))) setEcrl("Any");
    if (i === 0 && boardStations.includes(n)) changeStation(n);
    setEnds(nextEnds);
    if (S[n] && !S[n].future) {
      setFocus(n);
      if (mode < 2) setMode(kl[n] ? 1 : 0);
    }
  }
  function search(pair = ends, resetTime = false, excluded = hidden) {
    clear();
    if (!pair[0] || !pair[1]) {
      open(pair[0] ? 1 : 0);
      return;
    }
    if (pair[0] === pair[1]) return warn("Choose two different stops.");
    const requested = resetTime
      ? departureWindow()
      : departureWindow(customDate, customTime);
    if (resetTime || requested.adjusted) {
      setDate("");
      setTime("");
    }
    setSearched(requested);
    nav(0);
    setEnds(pair);
    if (boardStations.includes(pair[0])) changeStation(pair[0]);
    if (pair !== ends) setSeat("Any");
    const preference = results && pair === ends ? sort : priority;
    order(preference);
    const kind = pair === ends ? ecrl : "Any";
    if (pair !== ends) setEcrl("Any");
    const list = plan(
      ...pair,
      requested.date,
      requested.time,
      excluded,
      pair === ends ? seat : "Any",
      kind,
      preference,
    );
    show(list);
    select(list[0]);
    if (mode < 2 && list.length) setMode(3);
  }
  const key = ends.join("|");
  function bookmark(k) {
    let next = saved.includes(k) ? saved.filter((n) => n !== k) : [...saved, k];
    save(next);
    try {
      localStorage.setItem("railmy", JSON.stringify(next));
      localStorage.setItem(
        "places",
        JSON.stringify(
          Object.fromEntries(
            next
              .flatMap((pair) => pair.split("|"))
              .filter((n) => places[n])
              .map((n) => [n, places[n]]),
          ),
        ),
      );
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  const current = S[focus];
  const stationRows =
    modal === "station" && current
      ? upcoming(focus, date, time).filter(({ t }) => !hidden.includes(t.l))
      : [];
  return (
    <>
      <header>
        <button
          aria-label="RailMY home"
          className="brand"
          onClick={() => {
            clear();
            nav(0);
            setMode(3);
            setEcrl("Any");
            setSeat("Any");
            setEnds(["", ""]);
            setDate("");
            setTime("");
            changeStation("KL Sentral");
            setHidden([]);
          }}
        >
          <img src="/railmy.svg" alt="" width="43" height="30" />
          Rail<span>MY</span>
        </button>
        <nav aria-label="RailMY" ref={navRef}>
          {["Journey planner", "Network map", "Saved trips"].map((text, i) => {
            return (
              <button
                key={i}
                aria-current={tab === i ? "page" : undefined}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  if (i === 0 && journey && mode < 2) setMode(3);
                  nav(i);
                }}
              >
                {[<Route />, <MapIcon />, <Bookmark />][i]}
                {text}
                {tab === i && <span className="tabLine" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>
        <time className="localClock">
          {clock.time} <span>MYT</span>
        </time>
        <AppTools Dialog={Dialog} />
        <button
          className="appTools railAccount"
          aria-label={companion.prefs.language === "ms" ? "Profil" : "Profile"}
          onClick={() => companion.open("settings")}
        >
          <UserRound />
          <span>
            {companion.prefs.language === "ms" ? "Profil" : "Profile"}
          </span>
          {companion.plus && (
            <b className="plusBadge" aria-label="RailMY+">
              +
            </b>
          )}
        </button>
      </header>
      <main
        className={tab === 1 ? "wide" : tab === 0 && !results ? "bento" : ""}
      >
        {tab !== 1 && (
          <aside ref={pane}>
            <div className="inner">
              {temporary && (
                <p role="status">
                  Storage unavailable. Changes to saved trips will last only in
                  this tab.
                </p>
              )}
              {tab === 2 ? (
                <>
                  <h1>Saved trips</h1>
                  {!saved.length ? (
                    <div className="emptySaved">
                      <Bookmark />
                      <h2>No saved trips yet</h2>
                      <p>
                        Tap the bookmark on a journey to find it here next time.
                      </p>
                      <button className="primary" onClick={() => nav(0)}>
                        Plan a journey <ArrowRight />
                      </button>
                    </div>
                  ) : (
                    saved.map((k) => (
                      <div key={k} className="between saved">
                        <button onClick={() => search(k.split("|"), true)}>
                          <span className="tripTitle">
                            {k.split("|").map((n) => (
                              <span key={n}>{n}</span>
                            ))}
                          </span>
                        </button>
                        <button
                          aria-label={"Remove " + k.split("|").join(" to ")}
                          title="Remove saved trip"
                          onClick={() => bookmark(k)}
                        >
                          <X />
                        </button>
                      </div>
                    ))
                  )}
                </>
              ) : results ? (
                <>
                  <div className="between">
                    <button className="minor" onClick={clear}>
                      <ArrowLeft />
                      Edit search
                    </button>
                    <button
                      onClick={() => bookmark(key)}
                      title={
                        saved.includes(key) ? "Remove saved trip" : "Save trip"
                      }
                    >
                      <Bookmark
                        fill={saved.includes(key) ? "currentColor" : "none"}
                      />
                    </button>
                  </div>
                  <h1 className="tripTitle">
                    <span>{from}</span>
                    <span>{to}</span>
                  </h1>
                  <p>
                    {new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      timeZone: "UTC",
                    })}{" "}
                    · From {time} MYT
                    {searched.adjusted && " · Past time updated to now"}
                  </p>
                  {hidden.length > 0 && (
                    <button
                      className="minor restoreLines"
                      onClick={() => {
                        setHidden([]);
                        search(ends, false, []);
                      }}
                    >
                      Search again with all lines
                    </button>
                  )}
                  {results.length ? (
                    <>
                      <select
                        aria-label="Sort journeys"
                        value={sort}
                        onChange={(e) => {
                          order(e.target.value);
                          select(
                            [...results].sort((a, b) =>
                              compare(a, b, e.target.value),
                            )[0],
                          );
                        }}
                      >
                        {filters.map((x) => (
                          <option key={x} value={x}>
                            {x === "Low fare"
                              ? "Low fare · up to 1h later"
                              : priorities[x] || x}
                          </option>
                        ))}
                      </select>
                      <TimingAdvice
                        journey={journey}
                        date={date}
                        minute={minute}
                        results={results}
                        choose={select}
                        refresh={() => search(ends, true)}
                      />
                      <Card
                        j={journey}
                        routeIndex={results.indexOf(journey)}
                        {...{ from, to, date, seat }}
                        active
                        choose={select}
                      >
                        <FareChoice
                          journey={journey}
                          results={results}
                          choose={select}
                          sort={sort}
                        />
                      </Card>
                      {journey && (
                        <button
                          className="primary"
                          onClick={() => open("journey-map")}
                        >
                          <MapPin size={18} /> Journey map
                        </button>
                      )}
                      {results.length > 1 && (
                        <OtherTrips key={"other" + results.indexOf(journey)}>
                          {[...results]
                            .filter((j) => j !== journey)
                            .sort((a, b) => compare(a, b, sort))
                            .slice(0, 23)
                            .map((j) => (
                              <Card
                                key={results.indexOf(j)}
                                {...{ j, from, to }}
                                active={false}
                                choose={(next) => {
                                  select(next);
                                  setFocus("");
                                  if (pane.current) {
                                    pane.current.scrollTop = 0;
                                    pane.current.parentElement.scrollTop = 0;
                                  }
                                }}
                              />
                            ))}
                        </OtherTrips>
                      )}
                    </>
                  ) : (
                    <p role="status">
                      {ecrl === "Express" &&
                        "No Express connection found. Try All ECRL. "}
                      No journeys found. Try an earlier time, another date or
                      check hidden lines.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="plannerHeading">
                    <h1>Plan a journey</h1>
                    <button
                      className="minor nearbyAction"
                      aria-label="Nearby stations"
                      onClick={() => companion.open("location")}
                    >
                      <Navigation aria-hidden="true" /> Nearby
                    </button>
                  </div>
                  <div className="fields">
                    {["From", "To"].map((label, i) => (
                      <button
                        aria-label={label}
                        key={label}
                        onClick={() => open(i)}
                      >
                        {i ? (
                          <MapPin className="pin" />
                        ) : (
                          <span className="start" />
                        )}
                        <div>
                          <label>{label}</label>
                          <span className={ends[i] ? "filled" : ""}>
                            {ends[i] || (i ? "Destination" : "Starting point")}
                          </span>
                        </div>
                      </button>
                    ))}
                    <button
                      aria-label="Swap stations"
                      title="Swap stations"
                      className="swap"
                      onClick={() => {
                        clear();
                        setEnds([to, from]);
                        if (boardStations.includes(to)) changeStation(to);
                      }}
                    >
                      <ArrowUpDown size={18} />
                    </button>
                  </div>
                  <div className="datetime">
                    {[true, false].map((d) => (
                      <label key={String(d)}>
                        {d ? <CalendarDays /> : <Clock3 />}
                        <span>
                          {d
                            ? date === today()
                              ? "Today"
                              : new Date(date + "T00:00").toLocaleDateString(
                                  "en-GB",
                                  { day: "numeric", month: "short" },
                                )
                            : customTime || "Auto"}
                        </span>
                        <ChevronDown size={15} />
                        <input
                          aria-label={d ? "Travel date" : "Departure time"}
                          type={d ? "date" : "time"}
                          value={d ? date : time}
                          min={d ? clock.date : undefined}
                          onClick={(e) => e.target.showPicker?.()}
                          onChange={(e) => {
                            if (d) setDate(e.target.value);
                            else {
                              setTime(e.target.value);
                              if (e.target.value && !customDate)
                                setDate(clock.date);
                            }
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  <div
                    className="tripPriority"
                    role="group"
                    aria-label="Journey priority"
                  >
                    {Object.entries(priorities).map(([value, label]) => (
                      <button
                        key={value}
                        aria-pressed={priority === value}
                        onClick={() => setPriority(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {(customDate || customTime) && (
                    <div className="autoTime">
                      <span>
                        {customTime
                          ? "Leave after " + customTime + " MYT"
                          : date > clock.date
                            ? "From midnight MYT"
                            : "From now MYT"}
                      </span>
                      <button
                        className="minor"
                        onClick={() => {
                          setTime("");
                          setDate("");
                        }}
                      >
                        Reset to now
                      </button>
                    </div>
                  )}
                  {ends.some((n) => S[n]?.lines.includes("EC")) && (
                    <div className="serviceChoice">
                      <div role="group" aria-label="ECRL service">
                        {["Any", "Express", "Transit"].map((kind) => (
                          <button
                            key={kind}
                            aria-pressed={ecrl === kind}
                            onClick={() => setEcrl(kind)}
                          >
                            {kind === "Any" ? "All ECRL" : kind}
                          </button>
                        ))}
                      </div>
                      {ecrl === "Express" && (
                        <small>
                          {ends.some(
                            (n) =>
                              S[n]?.lines.includes("EC") &&
                              !expressStops.has(n),
                          )
                            ? "Express skips this station. Choose Transit or All ECRL."
                            : "Express stops at " +
                              [...expressStops].join(" · ")}
                        </small>
                      )}
                    </div>
                  )}
                  {ends.some((n) =>
                    S[n]?.lines.some((l) => ["ETS", "EC"].includes(l)),
                  ) && (
                    <select
                      aria-label="Seat preference"
                      style={{ marginBottom: 14 }}
                      value={seat}
                      onChange={(e) => setSeat(e.target.value)}
                    >
                      <option value="Any">Any seat class</option>
                      <option value="Standard">Standard / Economy</option>
                      <option value="Business">
                        Business · Platinum or ECRL
                      </option>
                    </select>
                  )}
                  {hidden.length > 0 && (
                    <button
                      className="minor restoreLines"
                      onClick={() => setHidden([])}
                    >
                      {hidden.length} {hidden.length === 1 ? "line" : "lines"}{" "}
                      hidden · Show all
                    </button>
                  )}
                  <button className="primary" onClick={() => search()}>
                    Find journeys <ArrowRight />
                  </button>
                  {error && <p role="alert">{error}</p>}
                </>
              )}
            </div>
            {tab === 0 && !results && (
              <Departures
                {...{ date, time, station, hidden }}
                change={changeStation}
              />
            )}
          </aside>
        )}
        <MapView
          bento={tab === 0 && !results}
          clearFocus={() => setFocus("")}
          setHidden={(list) => {
            setHidden(list);
            if (results) clear();
          }}
          openDiagram={(i) => {
            setFocus("");
            setMode(i);
            nav(1);
          }}
          journey={tab === 0 ? journey : null}
          {...{ mode, setMode, hidden, focus, pick, from, to }}
          gps={
            companion.tripFix ??
            (companion.clock - companion.gps?.at <= 60000
              ? companion.gps
              : null)
          }
          openSearch={() => open(2)}
        />
      </main>
      <Companion
        JourneyTerrain={JourneyTerrain}
        c={companion}
        Dialog={Dialog}
        assign={assign}
        planCommute={(pair, departure, preference) => {
          const requested = departureWindow(today(), departure);
          const list = plan(
            ...pair,
            requested.date,
            requested.time,
            [],
            "Any",
            "Any",
            preference,
          );
          setSearched(requested);
          nav(0);
          setEnds(pair);
          setDate(requested.adjusted ? "" : requested.date);
          setTime(requested.adjusted ? "" : requested.time);
          setSeat("Any");
          setEcrl("Any");
          setHidden([]);
          setFocus("");
          warn("");
          order(preference);
          show(list);
          select(list[0]);
          setMode(3);
        }}
      />
      {typeof modal === "number" && (
        <Find
          which={modal}
          choose={(n) => {
            if (S[n]?.future || (modal === 2 && S[n])) {
              if (mode < 2) setMode(kl[n] ? 1 : 0);
              pick(n);
            } else assign(n, modal === 2 ? 1 : modal);
          }}
          close={close}
        />
      )}
      {modal === "journey-map" && journey && (
        <Dialog title="Journey map" close={close}>
          <JourneyMapPopup journey={journey} from={from} to={to} />
          <button
            className="minor optionalTracking"
            onClick={() => {
              close();
              companion.start(journey, date, from, to);
            }}
          >
            {companion.plus ? "Track journey" : "Track journey · RailMY+"}
          </button>
        </Dialog>
      )}
      {modal === "station" && current && (
        <Dialog title={focus} close={close}>
          <p>
            {[...current.codes, current.state].filter(Boolean).join(" · ")}{" "}
            {current.future ? "No passenger service" : ""}
          </p>
          {current.lines.map((l) => (
            <div key={l} className="stationLine">
              <Badge l={l} />
              {lines[l][1]}
              {l === "EC" && !current.future
                ? expressStops.has(focus)
                  ? " · Express / Transit"
                  : " · Transit"
                : ""}{" "}
              <a
                aria-label={"Visit " + lines[l][1]}
                target="_blank"
                rel="noreferrer"
                href={booking(l)}
              >
                <ExternalLink size={16} />
              </a>
            </div>
          ))}
          {links
            .filter((a) => a.includes(focus))
            .map(([a, b, m]) => (
              <p key={a}>
                <Footprints size={14} /> Walk to {a === focus ? b : a} · ~{m}{" "}
                min
              </p>
            ))}
          {!current.future && (
            <button
              className="minor"
              onClick={() => {
                const favorites = companion.prefs.favorites || [];
                companion.setPrefs({
                  ...companion.prefs,
                  favorites: favorites.includes(focus)
                    ? favorites.filter((n) => n !== focus)
                    : [...favorites, focus],
                });
              }}
            >
              {(companion.prefs.favorites || []).includes(focus)
                ? "Remove favourite station"
                : "Save favourite station"}
            </button>
          )}
          {!current.future && (
            <details>
              <summary>
                Departures · {date} from {time}
              </summary>
              <p>Check availability and service updates with the operator.</p>
              {stationRows.slice(0, 20).map(({ t, d, estimated }) => (
                <p key={t.l + t.id}>
                  {fmt(d)} · {t.kind} {t.id} → {t.calls.at(-1)[0]}
                  {estimated ? " (estimated)" : ""}
                </p>
              ))}
              {!stationRows.length && (
                <p>
                  No more scheduled departures for the visible lines on this
                  date.
                </p>
              )}
              {current.lines.some((l) =>
                ["ERL", "Rapid KL"].includes(operator(l)),
              ) && <p>Use Find journeys for estimated departure times.</p>}
            </details>
          )}
          {["Terminal Bersepadu Gombak", "Gombak"].includes(focus) && (
            <p className="notice">
              Check the walking link locally before travelling.
            </p>
          )}
          {current.url && (
            <a href={current.url} target="_blank" rel="noreferrer">
              Operator’s location ↗
            </a>
          )}
          {!current.future && (
            <div className="stationActions">
              <button onClick={() => assign(focus, 0)}>Set origin</button>
              <button onClick={() => assign(focus, 1)}>Set destination</button>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
for (const [name, coords] of Object.entries(stored("places", {}))) {
  if (validPlace(name, coords) && !Object.hasOwn(places, name))
    places[name] = coords;
}
const root = document.getElementById("root");
const unbindMotion = bindMotion(root);
if (import.meta.hot) import.meta.hot.dispose(unbindMotion);
createRoot(root).render(<App />);
