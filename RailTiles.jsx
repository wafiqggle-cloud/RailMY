import { dismissDialog } from "./motion.js";
import React, { useRef } from "react";
import { Check, ArrowUpRight, X, Layers } from "lucide-react";
import { S, R, lines, operator, color } from "./engine.js";
import { lineBadge } from "./lineBadge.js";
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

const rapid = services.find((s) => s.name === "Rapid KL");
// Termini and badge colours come from the same snapshot as the map.
const rapidLines = ["KGL", "PYL", "KJ", "SA", "AG", "PH", "MR", "BRT"].map(
  (id) => {
    const [number, label] = lines[id];
    const prefix = ["PYL", "KGL"].includes(id)
      ? "MRT "
      : ["BRT", "MR"].includes(id)
        ? ""
        : "LRT ";
    return {
      name: prefix + label,
      ids: [id],
      number,
      tint: color(id) + "19",
      terminals: [R[id][0], R[id].at(-1)],
    };
  },
);

export function RapidChoices({ active, select, dismiss }) {
  return (
    <>
      <div className="fleetHeading">
        <div>
          <h2 id="fleetTitle">Rapid KL</h2>
          <p>Choose a line to see it on the map.</p>
        </div>
        <button aria-label="Close" onClick={dismiss}>
          <X />
        </button>
      </div>
      <div className="fleetOptions">
        {rapidLines.map((service) => {
          const [id] = service.ids;
          return (
            <button
              key={id}
              aria-pressed={active === service}
              onClick={() => select(service)}
              style={{ "--wash": service.tint }}
            >
              <span className="fleetName">
                <b style={lineBadge(id)}>{service.number}</b>
                {service.name}
                {active === service && <Check size={15} />}
              </span>
              <RollingStock moving name={id} />
              <span className="fleetEnds">{service.terminals.join(" – ")}</span>
            </button>
          );
        })}
      </div>
      <footer className="fleetActions">
        <button onClick={() => select(rapid)} aria-pressed={active === rapid}>
          <Layers />
          All Rapid KL lines
        </button>
        {(active === rapid || rapidLines.includes(active)) && (
          <button onClick={() => select(null)}>Clear selection</button>
        )}
      </footer>
    </>
  );
}

export default function RailTiles({ active, choose }) {
  const picker = useRef(null);
  const current = rapidLines.includes(active) ? active : null;
  function dismiss() {
    const modal = picker.current;
    dismissDialog(modal, () => modal.close());
  }
  return (
    <>
      <div
        className="railTiles"
        role="group"
        aria-label="Explore rail networks"
      >
        {services.map((service) => {
          const { name, ink, tint, count } = service;
          const isRapid = service === rapid;
          const route = isRapid ? current : null;
          const selected = active === service || !!route;
          return (
            <button
              key={name}
              aria-pressed={selected}
              aria-haspopup={isRapid ? "dialog" : undefined}
              style={{
                "--tone": ink,
                "--tint": route ? color(route.ids[0]) + "22" : tint,
              }}
              onClick={() => {
                if (isRapid) {
                  picker.current.showModal();
                  picker.current.scrollTop = 0;
                } else choose(selected ? null : service);
              }}
            >
              <strong>{name}</strong>
              <small>
                {isRapid
                  ? (route?.name ??
                    (active === rapid
                      ? count + " stations"
                      : rapidLines.length + " lines"))
                  : count + " stations"}
                {service.future ? " + " + service.future + " future" : ""}
              </small>
              {selected ? <Check /> : <ArrowUpRight />}
              <RollingStock moving={!isRapid} name={route?.ids[0] || name} />
            </button>
          );
        })}
      </div>
      <dialog
        ref={picker}
        className="fleetPicker"
        aria-labelledby="fleetTitle"
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dismiss();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.stopPropagation();
        }}
      >
        <div className="fleetContent">
          <RapidChoices
            active={active}
            dismiss={dismiss}
            select={(service) => {
              picker.current.close();
              choose(service);
            }}
          />
        </div>
      </dialog>
    </>
  );
}
