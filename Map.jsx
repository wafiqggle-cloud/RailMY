import { useMapSize } from "./useMapSize.js";
import { useRetained, useModeMotion } from "./Motion.jsx";
import { useAppState } from "./appState.js";
import { journeyMap, mainStop, location } from "./tripMap.js";
import Peninsula from "./Peninsula";
import RailTiles from "./RailTiles";
import { lineBadge } from "./lineBadge.js";
import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useLayoutEffect,
  memo,
} from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity } from "d3-zoom";
import "d3-transition";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  shapes,
  places,
  T,
  S,
  lines,
  color,
  links,
  fmt,
  operator,
  R,
} from "./engine";
import {
  kl,
  pts,
  national,
  netTracks,
  tracks,
  legPath,
  extra,
} from "./locations";
import {
  Layers,
  Maximize,
  Minimize,
  Plus,
  Minus,
  LocateFixed,
  X,
  Search,
  ChevronDown,
} from "lucide-react";

const reduceMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The national and Klang Valley diagrams share a large SVG. Fetch it once
// when either is opened, keeping it out of the planner's initial download.
let inner;
function useAlignment(mode) {
  const [state, setState] = useState(inner ? "ready" : "idle");
  useEffect(() => {
    if (mode >= 2 || state !== "idle") return;
    let active = true;
    import("./alignment.svg?raw")
      .then(({ default: art }) => {
        inner = art.slice(art.indexOf(">") + 1, art.lastIndexOf("</svg>"));
        if (active) setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [state, mode]);
  return [state, () => setState("idle")];
}
const Original = memo(function Original({ hidden, highlight }) {
  const div = useRef();
  useLayoutEffect(() => {
    for (const el of div.current.querySelectorAll("[data-line]")) {
      let l = el.dataset.line;
      el.setAttribute("aria-label", lines[l][1]);
      el.style.pointerEvents = hidden.includes(l) ? "none" : "";
      el.style.opacity = hidden.includes(l)
        ? 0
        : highlight.length && !highlight.includes(l)
          ? 0.14
          : 1;
      el.style.strokeWidth = highlight.includes(l) ? 5.4 : 3.65;
      if (l === "SK") el.style.strokeDasharray = "7 6";
    }
  }, [hidden, highlight]);
  return (
    <svg
      ref={div}
      x="0"
      y="120"
      width="735"
      height="796"
      viewBox="0 194.376 1190.55 1289.36"
      overflow="hidden"
      dangerouslySetInnerHTML={useMemo(() => ({ __html: inner }), [])}
    />
  );
});
const coord = (xy) => xy.join(",");
const path = (nodes, points) =>
  nodes
    .map((n) => points[n])
    .filter(Boolean)
    .map(coord)
    .join(" ");
function Country({ hidden, highlight, pick, setMode }) {
  return (
    <>
      {[
        [108, 19, "WEST COAST"],
        [436, 19, "INTERCITY"],
        [740, 19, "EAST COAST"],
      ].map(([x, y, label]) => (
        <text
          key={x}
          x={x}
          y={y}
          fontSize={11}
          fontWeight={800}
          letterSpacing="2"
          fill="#85879e"
        >
          {label}
        </text>
      ))}
      {Object.entries(netTracks)
        .concat(extra.map((a) => ["ETS", a]))
        .map(([l, nodes], i) => {
          if (hidden.includes(l)) return null;
          const offset = { ETS: -5, ERT: 5, SS: 10, EX: 5 }[l] || 0;
          return (
            <g
              key={i}
              data-line={l}
              opacity={highlight.length && !highlight.includes(l) ? 0.15 : 1}
              transform={"translate(" + offset + " 0)"}
              stroke={color(l)}
              strokeWidth={highlight.includes(l) ? 6 : 4}
              fill="none"
              strokeLinejoin="round"
            >
              <polyline
                points={path(l === "EC" ? nodes.slice(0, 16) : nodes, national)}
              />
              {l === "EC" && (
                <polyline
                  strokeDasharray="6 6"
                  points={path(nodes.slice(15), national)}
                />
              )}
            </g>
          );
        })}
      <path
        d="M356 581L814 565M180 730L320 714M180 747L305 765"
        stroke="#999"
        strokeDasharray="2,3"
      />
      <g
        className="inset"
        onClick={() => setMode(1)}
        transform="translate(635 793)"
      >
        <rect
          width="398"
          height="452"
          rx="20"
          fill="white"
          stroke="#dfdeef"
          strokeWidth="2"
        />
        <text x="27" y="39" fontSize="17" fontWeight="700" fill="#123759">
          Explore Klang Valley →
        </text>
        <g transform="translate(4 -12) scale(.53)" pointerEvents="none">
          <Original hidden={hidden} highlight={highlight} />
        </g>
      </g>
      {Object.entries(national).map(([n, [x, y]]) => {
        const s = S[n],
          major = s.lines.length > 1,
          left =
            x < 180 || (x === 180 && y > 710) || (x === 500 && n.length > 21);
        if (s.lines.every((l) => hidden.includes(l))) return null;
        return (
          <g
            className="nationalStop"
            aria-label={n}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                pick(n);
              }
            }}
            key={n}
            onClick={() => pick(n)}
            transform={"translate(" + x + " " + y + ")"}
          >
            <circle
              r={major ? 4.1 : 3}
              fill="white"
              stroke={major ? "#24263f" : color(s.lines[0])}
              strokeWidth="1.7"
            />
            <text
              x={left ? -10 : 11}
              y={3.6}
              fontSize={major ? 11 : 10.5}
              fontWeight={major ? 700 : 500}
              textAnchor={left ? "end" : "start"}
              fill="#27283e"
            >
              {n}
            </text>
          </g>
        );
      })}
    </>
  );
}
function Geo({
  hidden,
  highlight,
  pick,
  onLine,
  journey,
  controls,
  focus,
  from,
  to,
  gps,
}) {
  const ref = useRef(),
    map = useRef();
  const [status, setStatus] = useState("Locating KTMB trains…");
  const trip = useMemo(
    () => (journey ? journeyMap(journey, from, to) : null),
    [journey, from, to],
  );
  const bounds = useRef();
  bounds.current = trip?.bounds.map(location).filter(Boolean);
  useLayoutEffect(() => {
    const m = (map.current = L.map(ref.current, {
      zoomControl: false,
      preferCanvas: true,
    }).setView([3.145, 101.69], 12));
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      detectRetina: true,
      attribution:
        '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    controls.current = {
      scale: (v) => (v > 1 ? m.zoomIn() : m.zoomOut()),
      reset: () =>
        bounds.current?.length
          ? m.fitBounds(bounds.current, { padding: [60, 60], maxZoom: 17 })
          : m.setView([3.145, 101.69], 12),
    };
    let obs = new ResizeObserver(() => m.invalidateSize());
    obs.observe(ref.current);
    return () => {
      obs.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    if (!gps || Date.now() - gps.at > 60000) return;
    const marker = L.circleMarker(gps.coords, {
      radius: 7,
      color: "#fff",
      weight: 2,
      fillColor: "#166acf",
      fillOpacity: 1,
    })
      .bindTooltip("Your location")
      .addTo(map.current);
    return () => marker.remove();
  }, [gps]);
  useEffect(() => {
    const m = map.current,
      live = L.layerGroup().addTo(m);
    let active = true;
    let busy = false;
    async function refresh() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const { feed, decode, freshness, occupancyLabels } =
          await import("./live.js");
        let points;
        try {
          const response = await fetch(feed, {
            signal: AbortSignal.timeout(6000),
          });
          if (!response.ok) throw Error();
          points = decode(await response.arrayBuffer(), Date.now(), 900000);
        } catch {
          if (!active) return;
          const r = await fetch("/api/positions", {
            signal: AbortSignal.timeout(9000),
          });
          if (!r.ok) throw Error();
          points = await r.json();
        }
        if (!active) return;
        live.clearLayers();
        let count = 0,
          stale = 0,
          latest = 0;
        for (const {
          id,
          lat,
          lng,
          at,
          stopId,
          stopStatus,
          occupancy,
        } of points) {
          const state = freshness(at);
          if (state === "UNAVAILABLE") continue;
          const candidates = T.filter((t) => t.id === id);
          const match = candidates.length === 1 ? candidates[0] : null;
          if (match && hidden.includes(match.l)) continue;
          latest = Math.max(latest, at);
          const stop = stopId
            ? Object.entries(S).find(([, s]) => s.ktmbId === stopId)?.[0]
            : null;
          const text = document.createElement("div");
          const details = [
            state + " · KTMB " + id,
            match ? "Scheduled direction · " + match.calls.at(-1)[0] : null,
            stop
              ? (stopStatus === 1 ? "At · " : "Reported stop · ") + stop
              : null,
            occupancyLabels[occupancy] || "Crowding unavailable",
            "Delay updates unavailable",
            "Updated " +
              new Date(at).toLocaleTimeString("en-GB", {
                timeZone: "Asia/Kuala_Lumpur",
              }) +
              " MYT",
          ];
          for (const line of details.filter(Boolean)) {
            const row = document.createElement("div");
            row.textContent = line;
            text.append(row);
          }
          L.marker([lat, lng], {
            icon: L.divIcon({
              className: "liveTrain " + (state === "STALE" ? "staleTrain" : ""),
              html: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><rect x="4" y="2" width="16" height="17" rx="4"/><path d="M4 11H20M12 2V11M8 19L5 22M16 19L19 22M7 15H9M15 15H17"/></svg>',
              iconSize: [28, 28],
            }),
          })
            .bindPopup(text)
            .addTo(live);
          if (state === "LIVE") count++;
          else stale++;
        }
        setStatus(
          latest
            ? "KTMB · " +
                [count && count + " live", stale && stale + " stale"]
                  .filter(Boolean)
                  .join(" · ") +
                " · " +
                new Date(latest).toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Kuala_Lumpur",
                }) +
                " MYT"
            : "No recent KTMB locations to show",
        );
      } catch {
        if (active) {
          live.clearLayers();
          setStatus("KTMB locations unavailable");
        }
      } finally {
        busy = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      live.remove();
    };
  }, [hidden]);
  useEffect(() => {
    const m = map.current,
      g = L.layerGroup().addTo(m);
    function geometry(l, ns) {
      if (!shapes[l]) return ns.map((n) => S[n].xy);
      const points = shapes[l];
      const nearest = (n) => {
        const [x, y] = S[n].xy;
        return points.reduce(
          (i, [a, b], j) =>
            Math.hypot(x - a, y - b) <
            Math.hypot(x - points[i][0], y - points[i][1])
              ? j
              : i,
          0,
        );
      };
      const a = nearest(ns[0]),
        b = nearest(ns.at(-1));
      return a < b ? points.slice(a, b + 1) : points.slice(b, a + 1).reverse();
    }
    const line = (l, ns, dashArray) =>
      L.polyline(geometry(l, ns), {
        color: color(l),
        dashArray,
        weight: highlight.includes(l) ? 7 : 4,
        opacity: highlight.length && !highlight.includes(l) ? 0.2 : 1,
      })
        .on("click", () => {
          if (!trip) onLine(l);
        })
        .addTo(g);
    if (!trip) {
      for (let [l, ns] of Object.entries(tracks))
        if (!hidden.includes(l)) {
          line(l, l === "EC" ? ns.slice(0, 16) : ns, l === "SK" ? "6 5" : null);
          if (l === "EC") line(l, ns.slice(15), "6 5");
        }
      if (!hidden.includes("ETS")) extra.forEach((a) => line("ETS", a));
    }
    Object.entries(S).forEach(([n, s]) => {
      if (
        trip
          ? !trip.markers.has(n)
          : ![from, to, focus].includes(n) && !mainStop(n, highlight)
      )
        return;
      if (s.lines.every((l) => hidden.includes(l))) return;
      L.circleMarker(s.xy, {
        color: "#30314a",
        radius: s.lines.length > 1 ? 5 : 3.6,
        weight: 2,
        fillColor: "white",
        fillOpacity: 1,
      })
        .bindTooltip(n, { permanent: !!trip && [from, to].includes(n) })
        .on("click", () => pick(n))
        .addTo(g);
    });
    if (journey) {
      for (let p of journey.path) line(p.l, legPath(p));
      for (const pair of trip.connections)
        L.polyline(pair.map(location), {
          color: "#525766",
          dashArray: "4 6",
          weight: 3,
        }).addTo(g);
      for (const n of [from, to]) {
        if (!places[n] || S[n]) continue;
        const label = document.createElement("span");
        label.textContent = n;
        L.circleMarker(places[n], {
          radius: 7,
          fillOpacity: 1,
          color: "#123759",
        })
          .bindTooltip(label, { permanent: true })
          .addTo(g);
      }
    }
    return () => g.remove();
  }, [hidden, highlight, journey, trip, focus, from, to]);
  useEffect(() => {
    if (focus) map.current.flyTo(S[focus].xy, 15, { animate: !reduceMotion() });
    else if (trip) controls.current.reset();
  }, [focus, trip]);
  return (
    <>
      <div ref={ref} className="geo" />
      <div className="geoNote" role="status">
        {status}
      </div>
    </>
  );
}
// Sample the actual PDF centreline, projecting endpoints onto it so bends stay intact.
const samples = {};
function JourneyStroke({ leg, group, mode, points }) {
  const [geometry, change] = useState("");
  useLayoutEffect(() => {
    const { l, from, to } = leg;
    const line = pts[l];
    if (mode !== 1 || !line) {
      change("");
      return;
    }
    if (!samples[l]) {
      let chunks = Array.from(
        group.current.querySelectorAll('path[data-line="' + l + '"]'),
      ).map((el) => {
        const matrix = el.transform.baseVal.consolidate().matrix;
        return Array.from(
          { length: Math.floor(el.getTotalLength()) + 1 },
          (_, i) => {
            const p = el.getPointAtLength(i).matrixTransform(matrix);
            return [p.x * 0.61736, p.y * 0.61736];
          },
        );
      });
      samples[l] = chunks.flat();
    }
    const list = samples[l];
    if (!list.length) return;
    const nearest = ([x, y]) =>
      list.reduce(
        (best, [a, b], i) =>
          Math.hypot(a - x, b - y) <
          Math.hypot(list[best][0] - x, list[best][1] - y)
            ? i
            : best,
        0,
      );
    const a = nearest(line[from]),
      b = nearest(line[to]);
    change(
      (a < b ? list.slice(a, b + 1) : list.slice(b, a + 1).reverse())
        .map(coord)
        .join(" "),
    );
  }, [leg, mode]);
  return (
    <polyline
      className="routepath"
      points={geometry || path(legPath(leg), points)}
      stroke={color(leg.l)}
      strokeWidth={mode === 1 ? 3 : 6}
    />
  );
}
const modeOrder = [3, 0, 1, 2];
const labels = ["Diagram", "Klang Valley", "Geographic", "Malaysia 3D"];
export default function MapView({
  mode: requestedMode,
  setMode,
  hidden,
  setHidden,
  focus,
  pick,
  journey,
  from,
  to,
  openSearch,
  bento,
  clearFocus,
  openDiagram,
  gps,
}) {
  const { online } = useAppState();
  // Keep the previous map visible until the lazily loaded SVG can paint.
  const [alignment, retry] = useAlignment(requestedMode);
  const lastMap = useRef(3);
  const pending = requestedMode < 2 && alignment !== "ready";
  const mode = pending ? lastMap.current : requestedMode;
  useLayoutEffect(() => {
    if (!pending) lastMap.current = mode;
  }, [pending, mode]);
  useEffect(() => {
    if (!online && requestedMode === 2) setMode(3);
  }, [online, requestedMode, setMode]);
  const svg = useRef(),
    group = useRef(),
    controls = useRef(),
    outer = useRef();
  const [panel, panelSet] = useState(""),
    [full, setFull] = useState(false),
    [line, setLine] = useState(""),
    [active, setActive] = useState(null);
  function onLine(value) {
    setLine(value);
    setActive(null);
  }
  const routeGroup =
    mode === 3 && !line && !journey && !focus ? active?.ids : null;
  function choose(service) {
    clearFocus();
    setActive(service);
    setLine("");
    panelSet("");
    if (service && hidden.some((l) => service.ids.includes(l)))
      setHidden(hidden.filter((l) => !service.ids.includes(l)));
  }
  const highlight = useMemo(
    () => (line ? [line] : routeGroup || journey?.path.map((p) => p.l) || []),
    [line, journey, routeGroup],
  );
  const points = mode === 1 ? kl : national;
  const markerNames = [
    points[from] ? from : journey?.access.n,
    points[to] ? to : journey?.finish.n,
    focus,
    ...(journey?.path.slice(1).map((p) => p.from) || []),
  ];
  const size = useMapSize(outer);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") {
        setFull(false);
        panelSet("");
        onLine("");
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  useLayoutEffect(() => {
    if (mode >= 2 || !size[0] || !size[1]) return;
    const [w, h] = size;
    const root = select(svg.current);
    const z = zoom()
      .scaleExtent([0.18, 11])
      .on("zoom", (e) => group.current.setAttribute("transform", e.transform));
    root.call(z);
    function move(x, y, k, animate = true) {
      let trans = zoomIdentity.translate(w / 2 - x * k, h / 2 - y * k).scale(k);
      (animate && !reduceMotion()
        ? root.transition().duration(280)
        : root
      ).call(z.transform, trans);
    }
    let reset = () =>
      mode === 1
        ? move(428, 405, Math.min(2.48, Math.max(1.55, w / 458)), false)
        : move(448, 632, Math.min(w / 1060, (h - 150) / 1310), false);
    controls.current = {
      reset: () =>
        mode === 1
          ? move(365, 510, Math.min(w / 760, (h - 75) / 800))
          : reset(),
      scale: (v) =>
        (reduceMotion() ? root : root.transition().duration(180)).call(
          z.scaleBy,
          v,
        ),
      move,
    };
    reset();
    return () => {
      root.interrupt().on(".zoom", null);
    };
  }, [mode, size]);
  const diagram = useRef();
  useLayoutEffect(() => {
    // A resize or a new diagram needs its final framing before the first
    // paint. Only animate a new selection on an already visible diagram.
    const animate =
      diagram.current?.mode === mode && diagram.current?.size === size;
    diagram.current = { mode, size };
    if (mode >= 2 || !size[0] || !size[1]) return;
    if (points[focus])
      controls.current.move(...points[focus], mode === 1 ? 2.65 : 2, animate);
    else if (journey) {
      const arr = journey.path
        .flatMap((p) => legPath(p))
        .map((n) => points[n])
        .filter(Boolean);
      if (!arr.length) return;
      const x = arr.map((p) => p[0]),
        y = arr.map((p) => p[1]);
      controls.current.move(
        (Math.min(...x) + Math.max(...x)) / 2,
        (Math.min(...y) + Math.max(...y)) / 2,
        Math.min(
          3,
          (size[0] - 80) / (Math.max(...x) - Math.min(...x) + 60),
          (size[1] - 120) / (Math.max(...y) - Math.min(...y) + 65),
        ),
        animate,
      );
    }
  }, [journey, mode, focus, size]);
  useEffect(() => {
    if (focus || journey) {
      onLine("");
      panelSet("");
    }
    if (focus) setFull(false);
  }, [journey, focus]);
  const toggle = (ls) => {
    if (ls.includes(line) || active?.ids.some((l) => ls.includes(l)))
      onLine("");
    setHidden(
      hidden.some((l) => ls.includes(l))
        ? hidden.filter((l) => !ls.includes(l))
        : [...hidden, ...ls],
    );
  };
  const shownPanel = useRetained(panel);
  const modes = useModeMotion(requestedMode);
  const panelButton = (p) => panelSet(panel === p ? "" : p);
  return (
    <>
      <section
        className={"map " + (mode === 3 ? "is3D " : "") + (full ? "full" : "")}
        ref={outer}
      >
        {mode === 3 ? (
          <Peninsula
            {...{
              size,
              focus,
              journey,
              controls,
              routeGroup,
              hidden,
              highlight,
              from,
              to,
              pick,
              line,
              onLine,
            }}
          />
        ) : mode === 2 ? (
          <Geo
            gps={gps}
            {...{
              hidden,
              highlight,
              pick,
              onLine,
              journey,
              controls,
              focus,
              from,
              to,
            }}
          />
        ) : (
          <svg
            ref={svg}
            className="canvas"
            onClick={(e) => {
              let l = e.target.closest("[data-line]")?.dataset.line;
              if (l && !hidden.includes(l)) onLine(line === l ? "" : l);
              else if (!e.target.closest(".node,.nationalStop")) {
                onLine("");
                panelSet("");
              }
            }}
          >
            <g ref={group}>
              {alignment === "ready" && (
                <>
                  {mode === 1 ? (
                    <>
                      <Original hidden={hidden} highlight={highlight} />
                      {Object.entries(kl)
                        .concat(
                          Object.values(pts).flatMap((l) =>
                            Object.entries(l).filter(
                              ([n, [x, y]]) =>
                                Math.hypot(kl[n][0] - x, kl[n][1] - y) > 5,
                            ),
                          ),
                        )
                        .map(([n, [x, y]]) =>
                          S[n].lines.every((l) => hidden.includes(l)) ? null : (
                            <g
                              key={n + x + y}
                              className="node"
                              aria-label={n}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  pick(n);
                                }
                              }}
                              onClick={() => pick(n)}
                            >
                              <circle cx={x} cy={y} r={6} />
                              <title>
                                {[n, S[n].codes.join(" / ")].join(" ").trim()}
                              </title>
                              {n === "Segambut Utara" && (
                                <>
                                  <circle
                                    cx={x}
                                    cy={y}
                                    r="2"
                                    style={{ fill: "#c12033" }}
                                  />
                                  <text x={x + 4} y={y + 1} fontSize="5">
                                    Segambut Utara
                                  </text>
                                </>
                              )}
                            </g>
                          ),
                        )}
                    </>
                  ) : (
                    <Country {...{ hidden, highlight, pick, setMode }} />
                  )}
                  {journey?.path.map((p, i) => (
                    <JourneyStroke
                      key={i}
                      leg={p}
                      {...{ mode, group, points }}
                    />
                  ))}
                  {markerNames.map((n, i) => {
                    if (!points[n] || (i === 2 && [from, to].includes(n)))
                      return null;
                    const [x, y] = points[n],
                      k = mode === 1 ? 1 : 1.7;
                    return (
                      <g
                        key={i}
                        className="marker"
                        onClick={() => pick(n)}
                        transform={
                          "translate(" + x + " " + y + ") scale(" + k + ")"
                        }
                      >
                        <circle
                          r="4"
                          stroke="white"
                          strokeWidth="1"
                          fill="#082c49"
                        />
                        <path
                          d="M0 -2Q-8 -10 -8 -14a8 8 0 1 1 16 0Q8 -10 0 -2"
                          fill="#082c49"
                          stroke="white"
                        />
                        <text
                          y="-11.5"
                          fontSize="7"
                          fontWeight="750"
                          fill="white"
                          textAnchor="middle"
                        >
                          {["A", "B", "•"][i] || "↔"}
                        </text>
                        {journey && i !== 0 && i !== 2 && (
                          <text x="9" y="-10" className="eta">
                            {fmt(
                              i === 1
                                ? journey.end -
                                    (points[to] ? 0 : journey.finish.m)
                                : journey.path[i - 3].arr,
                            )}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </>
              )}
            </g>
          </svg>
        )}
        {pending && (
          <div role="status" className="drawingStatus">
            {alignment === "error" ? (
              <button onClick={retry}>Retry loading diagram</button>
            ) : (
              "Loading diagram…"
            )}
          </div>
        )}
        <div className="modes floating" ref={modes}>
          {modeOrder.map((i) => {
            const v = labels[i];
            return (
              <button
                key={v}
                disabled={!online && i === 2}
                title={
                  !online && i === 2
                    ? "Geographic map needs internet"
                    : undefined
                }
                aria-pressed={requestedMode === i}
                className={requestedMode === i ? "on" : ""}
                onClick={() => {
                  onLine("");
                  panelSet("");
                  if (journey && i < 2) openDiagram(i);
                  else setMode(i);
                }}
              >
                {v}
              </button>
            );
          })}
          <span aria-hidden="true" className="modePill">
            {modeOrder.map((i) => (
              <span key={i} data-label={labels[i]} />
            ))}
          </span>
        </div>
        <div className="maptop">
          <button
            className="floating square"
            aria-label="Find station"
            onClick={() => {
              setFull(false);
              openSearch();
            }}
          >
            <Search />
          </button>
          {!journey && (
            <button
              className="floating layer"
              aria-label="Layers"
              aria-expanded={panel === "Layers"}
              onClick={() => panelButton("Layers")}
            >
              <Layers />
              <span>Layers</span>
            </button>
          )}
        </div>
        <div className="zoom">
          <button
            className="floating square"
            aria-label={full ? "Exit fullscreen" : "Fullscreen"}
            title="Fullscreen"
            onClick={() => setFull(!full)}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
          <div className="floating">
            <button
              className="square"
              title="Zoom in"
              onClick={() => controls.current.scale(1.35)}
            >
              <Plus />
            </button>
            <button
              className="square"
              title="Zoom out"
              onClick={() => controls.current.scale(0.74)}
            >
              <Minus />
            </button>
          </div>
          <button
            title="Fit network"
            className="square floating"
            onClick={() => controls.current.reset()}
          >
            <LocateFixed />
          </button>
        </div>
        <button
          aria-label="Map legend"
          className="legend floating"
          aria-expanded={panel === "Map legend"}
          onClick={() => panelButton("Map legend")}
        >
          <i />
          <span>Map legend</span>
          <ChevronDown size={15} />
        </button>
        {line && (
          <div className="selected floating">
            <b style={lineBadge(line)}>{lines[line][0]}</b>
            {lines[line][1]} {line === "SK" && "· No schedule"}
            <button aria-label="Clear line" onClick={() => onLine("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {shownPanel && (
          <div
            key={shownPanel}
            inert={!panel}
            className={
              "floating panel " + (shownPanel === "Layers" ? "right" : "left")
            }
          >
            <div className="between">
              <strong>{shownPanel}</strong>
              <button aria-label="Close panel" onClick={() => panelSet("")}>
                <X />
              </button>
            </div>
            {shownPanel === "Layers" ? (
              Array.from(new Set(Object.values(lines).map((l) => l[3]))).map(
                (op) => {
                  let ls = Object.keys(lines).filter((l) => operator(l) === op);
                  return (
                    <button
                      key={op}
                      aria-pressed={ls.some((l) => !hidden.includes(l))}
                      onClick={() => toggle(ls)}
                    >
                      {op}
                      <span
                        className={
                          ls.some((l) => !hidden.includes(l))
                            ? "switch active"
                            : "switch"
                        }
                      />
                    </button>
                  );
                },
              )
            ) : (
              <>
                <p>
                  ○ Station　 ◉ Interchange　 Ⓟ Parking
                  <br />
                  Solid rail · Dashed future or suspended
                  <br />
                  Grey links · Walk between stations
                </p>
                {Object.entries(lines)
                  .filter(([l]) => !journey || highlight.includes(l))
                  .map(([l, [id, name]]) => (
                    <button
                      key={l}
                      onClick={() => {
                        if (journey) {
                          panelSet("");
                          return;
                        }
                        if (hidden.includes(l))
                          setHidden(hidden.filter((id) => id !== l));
                        onLine(l);
                        panelSet("");
                        if (!pts[l] && mode === 1) setMode(0);
                        else if (mode === 0 && !netTracks[l]) setMode(1);
                      }}
                    >
                      <b style={lineBadge(l)}>{id}</b>
                      {name}
                    </button>
                  ))}
              </>
            )}
          </div>
        )}
      </section>
      {bento && mode === 3 && <RailTiles active={active} choose={choose} />}
    </>
  );
}
