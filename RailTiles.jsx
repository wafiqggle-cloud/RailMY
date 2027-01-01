import React from "react";
import { Check, ArrowUpRight } from "lucide-react";
import { S, lines, operator } from "./engine";
import RollingStock from "./RollingStock.jsx";

const services = [
  ["KTM ETS", "#fff1cc", "#875207"],
  ["ECRL", "#d7edff", "#0754b7"],
  ["KTM Intercity", "#e1e9f2", "#1d4169"],
  ["Rapid KL", "#ffe2e5", "#ac1630"],
].map(([name, tint, ink]) => {
  const ids = Object.keys(lines).filter((l) => operator(l) === name);
  return {
    name,
    tint,
    ink,
    ids,
    future: Object.values(S).filter(
      (s) => s.future && s.lines.some((l) => ids.includes(l)),
    ).length,
    count: Object.values(S).filter(
      (s) => !s.future && s.lines.some((l) => ids.includes(l)),
    ).length,
  };
});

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
            <RollingStock name={name} />
          </button>
        );
      })}
    </div>
  );
}
