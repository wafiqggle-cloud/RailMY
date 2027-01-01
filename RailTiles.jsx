import React from "react";
import { Check, ArrowUpRight } from "lucide-react";
import { S, lines, operator } from "./engine";

const services = [
  ["KTM ETS", "#e9e7fc", "#6046df", "#ee3e45"],
  ["ECRL", "#d5f4ed", "#007d7a", "#ffc83b"],
  ["KTM Intercity", "#fce9d1", "#9a4b10", "#ed7334"],
  ["Rapid KL", "#e0edff", "#135c9e", "#e23c45"],
].map(([name, tint, ink, trim]) => {
  const ids = Object.keys(lines).filter((l) => operator(l) === name);
  return {
    name,
    tint,
    ink,
    trim,
    ids,
    future: Object.values(S).filter(
      (s) => s.future && s.lines.some((l) => ids.includes(l)),
    ).length,
    count: Object.values(S).filter(
      (s) => !s.future && s.lines.some((l) => ids.includes(l)),
    ).length,
  };
});

// Side elevations share a track gauge, with a distinct cab for each service.
function RollingStock({ name, ink, trim }) {
  const metro = name === "Rapid KL",
    diesel = name === "KTM Intercity",
    express = name === "ECRL";
  return (
    <svg className="stock" viewBox="0 0 210 50" aria-hidden="true">
      <path d="M0 46H220" stroke={ink} strokeWidth="1.6" opacity=".55" />
      <path d="M15 42H220M10 49H220" stroke={ink} opacity=".2" />
      <g fill="#354558">
        <path d="M26 33h186v8H30zM64 9V5h35v4m16 0V6h23v3m26 0V5h32v4" />
        {[39, 50, 116, 127, 163, 174].map((x) => (
          <g key={x}>
            <circle cx={x} cy="41" r="4.7" />
            <circle cx={x} cy="41" r="2" fill="#9baabc" />
          </g>
        ))}
      </g>
      <path
        d={
          diesel
            ? "M12 38V23l5-13h114v28Z"
            : metro
              ? "M10 38V20Q10 9 22 9H144V38Z"
              : express
                ? "M6 36Q6 31 17 25L36 13Q44 9 58 9H144V38H11Z"
                : "M6 35Q7 27 26 16Q37 9 46 9H144V38H11Z"
        }
        fill="#fff"
        stroke="#637687"
        strokeWidth=".8"
      />
      <path
        d="M147 9h65v29h-65z"
        fill="white"
        stroke="#637687"
        strokeWidth=".8"
      />
      <path d="M144 11h3v26h-3z" fill="#435065" />
      <path d="M148 30h70v6h-70zM148 10h70v2h-70z" fill={ink} />
      <path d="M148 27h70v2h-70z" fill={trim} />
      {[157, 172, 187, 202].map((x) => (
        <rect
          key={x}
          x={x}
          y="16"
          width="12"
          height="8"
          rx="2"
          fill="#26384d"
        />
      ))}
      {diesel ? (
        <>
          <path fill="#17385c" d="M12 25l5-15h114v23H37L24 28H12z" />
          <path fill="#ffb126" d="M12 29V23l5-13h20v17l15 4h79v4H43l-14-6z" />
          <path d="M14 22l3-9h6v9zm12 0v-9h8v9z" fill="#162b3a" />
          <path
            stroke="#738297"
            strokeWidth="1.4"
            d="M47 15h67m-67 3h67m-67 3h67m-67 3h67"
          />
          <path d="M10 37h121" stroke="#c74829" strokeWidth="3" />
          <path d="M131 36h14" stroke="#273948" strokeWidth="4" />
        </>
      ) : (
        <>
          <path
            d={
              metro
                ? "M10 31V20Q10 9 22 9H144v3H32v18z"
                : express
                  ? "M7 34Q11 26 39 13Q42 9 58 9h86v3H64Q50 12 44 17L25 32z"
                  : "M6 35Q7 27 26 16Q37 9 46 9h98v3H49Q36 12 30 22L20 34Z"
            }
            fill={ink}
          />
          <path
            d={
              metro
                ? "M10 24V20Q10 12 18 12H26V24Z"
                : express
                  ? "M17 25L36 13L45 12L31 23Z"
                  : "M13 25Q22 16 37 12L29 22Z"
            }
            fill="#10253b"
          />
          <path d="M11 33L43 30H144V36H9Z" fill={ink} />
          <path d="M9 30L47 27H144V29H49L9 32Z" fill={trim} />
          {[60, 75, 90, 105, 120].map((x) => (
            <rect
              key={x}
              x={x}
              y="16"
              width="12"
              height="8"
              rx="2"
              fill="#233448"
            />
          ))}
          {(metro ? [35, 87, 130] : [44]).map((x) => (
            <g key={x}>
              <rect
                x={x}
                y="13"
                width="12"
                height="23"
                rx="1"
                fill={metro ? trim : "#becddb"}
              />
              <rect
                x={x + 2}
                y="16"
                width="8"
                height="9"
                rx="1"
                fill="#192d42"
              />
            </g>
          ))}
          <path d="M11 28h6" stroke="#fff7b5" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}
export default function RailTiles({ active, choose }) {
  return (
    <div className="railTiles" role="group" aria-label="Explore rail networks">
      {services.map((service) => {
        const { name, ink, tint, count } = service,
          selected = active === service;
        return (
          <button
            key={name}
            aria-pressed={selected}
            style={{ "--tone": ink, "--tint": tint }}
            onClick={() => choose(selected ? null : service)}
          >
            <strong>{name}</strong>
            <small>
              {count} stations
              {service.future ? " + " + service.future + " future" : ""}
            </small>
            {selected ? <Check /> : <ArrowUpRight />}
            <RollingStock {...service} />
          </button>
        );
      })}
    </div>
  );
}
