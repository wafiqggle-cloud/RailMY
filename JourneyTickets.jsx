import React, { useState, useEffect } from "react";
import { Check, Copy, Ticket, WifiOff } from "lucide-react";
import { salesNotice, journeyTickets, combinedBooking } from "./tickets.js";

export default function JourneyTickets({ path, date, seat, online }) {
  const tickets = journeyTickets(path, date, seat);
  const combo = combinedBooking(path);
  const [index, setIndex] = useState(0);
  const ticket = tickets[index] || tickets[0];
  if (!ticket) return null;
  return (
    <section className="railTicket" aria-label="Tickets">
      {tickets.length > 1 && (
        <>
          <div
            className="ticketChoices"
            role="group"
            aria-label="Choose ticket"
          >
            {tickets.map((t, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={ticket === t}
                onClick={() => setIndex(i)}
              >
                <span>{i + 1}</span>
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}
      <TicketDetails key={ticket.text} ticket={ticket} online={online} />
      {online && combo && (
        <div className="bundle">
          <a href={combo} target="_blank" rel="noopener noreferrer">
            <Ticket />
            Check ERL + KTMB bundle
          </a>
          <small>
            Check if you can buy both tickets together for {path[0].from} to{" "}
            {path[1].to}.
          </small>
        </div>
      )}
    </section>
  );
}

function TicketDetails({ ticket, online }) {
  const {
    service,
    from,
    to,
    seatLabel,
    when,
    hint,
    fares,
    line,
    departure,
    text,
    href,
  } = ticket;
  const [copied, setCopied] = useState("");
  const [notice, setNotice] = useState(() =>
    salesNotice(departure, Date.now(), line),
  );
  useEffect(() => {
    const refresh = () => setNotice(salesNotice(departure, Date.now(), line));
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [departure, line]);
  useEffect(() => {
    if (!copied || copied.manual) return;
    const timer = setTimeout(() => setCopied(""), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copyDetails(value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ value });
    } catch {
      setCopied({ value, manual: true });
    }
  }
  const success = (value) => copied?.value === value && !copied.manual;
  const action = notice ? "Check other departures" : ticket.action;
  function station(value) {
    return (
      <button
        type="button"
        className="ticketStop"
        onClick={() => copyDetails(value)}
        aria-label={(success(value) ? "Copied " : "Copy station ") + value}
        title={"Copy " + value}
      >
        {value} {success(value) ? <Check /> : <Copy />}
      </button>
    );
  }
  return (
    <div className="ticketBody">
      <div className="between">
        <strong>{service}</strong>
        <button
          type="button"
          onClick={() => copyDetails(text)}
          aria-live="polite"
        >
          {success(text) ? (
            <>
              <Check />
              Copied
            </>
          ) : (
            <>
              <Copy />
              Copy details
            </>
          )}
        </button>
      </div>
      <div className="ticketPair">
        {station(from)} to {station(to)}
      </div>
      <time dateTime={departure}>{when}</time>
      {seatLabel && " · " + seatLabel}
      {copied?.manual && (
        <label>
          {" "}
          Select and copy
          <textarea
            readOnly
            autoFocus
            key={copied.value}
            rows={copied.value === text ? 4 : 1}
            onFocus={(e) => e.target.select()}
            value={copied.value}
          />
        </label>
      )}
      {notice && <p role="status">{notice}</p>}
      {!href ? (
        <div className="gateInfo">
          <strong>At the station</strong>
          <small>{hint}</small>
        </div>
      ) : online ? (
        <>
          <a
            className="primary"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={action + " · " + from + " to " + to + " · " + service}
          >
            <Ticket /> {action}
          </a>
          <small>
            {hint}{" "}
            {fares && (
              <a href={fares} target="_blank" rel="noopener noreferrer">
                Fares and timetable
              </a>
            )}
          </small>
        </>
      ) : (
        <p className="ticketOffline" role="status">
          <WifiOff size={17} />
          Connect to buy tickets online.
        </p>
      )}
    </div>
  );
}
