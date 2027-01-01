import { booking, fmt, lines, operator, startsTicket } from "./engine.js";

const regions = {
  BC: "Komuter Klang Valley",
  PK: "Komuter Klang Valley",
  PB: "Komuter Utara",
  IP: "Komuter Utara",
  SS: "Shuttle Selatan",
  PG: "Shuttle Selatan",
};
const north = [
  "Alor Setar",
  "Bukit Mertajam",
  "Butterworth",
  "Ipoh",
  "Sungai Petani",
];
const airport = [
  "KLIA T1",
  "KLIA T2",
  "Putrajaya Sentral",
  "Bandar Tasik Selatan",
  "Salak Tinggi",
];

// Only offer the joint purchase form for adjacent eligible legs via KL Sentral.
// Two tickets still apply. The operator determines availability.
export function combinedBooking(path) {
  if (path.length !== 2) return null;
  const [a, b] = path;
  if (
    a.to !== "KL Sentral" ||
    b.from !== a.to ||
    Math.floor(a.dep / 1440) !== Math.floor(b.dep / 1440)
  )
    return null;
  const pair =
    (a.l === "ETS" &&
      operator(b.l) === "ERL" &&
      north.includes(a.from) &&
      airport.includes(b.to)) ||
    (b.l === "ETS" &&
      operator(a.l) === "ERL" &&
      north.includes(b.to) &&
      airport.includes(a.from));
  return pair
    ? "https://www.kliaekspres.com/products-fares/interrail-tickets-for-erl-ktmb/"
    : null;
}

function offer(legs, seat) {
  const { l, kind, id } = legs[0];
  const op = operator(l);
  const href = booking(l);
  if (l === "EC")
    return {
      label: "ECRL",
      service: "ECRL " + kind + " " + id,
      seatLabel:
        { Standard: "Economy", Business: "Business" }[seat] || "Any class",
      action: "Book on ECRL",
      hint: "Enter these details on ECRL’s site to check fares and seats.",
      href,
    };
  if (l === "ETS") {
    const platinum = id.startsWith("EP"),
      gold = id.startsWith("EG");
    const category = platinum ? " Platinum" : gold ? " Gold" : "";
    const seatLabel =
      gold || seat === "Standard"
        ? "Standard"
        : platinum && seat === "Business"
          ? "Business"
          : "Any class";
    return {
      label: "ETS",
      service: "ETS" + category + " " + id,
      seatLabel,
      action: "Book ETS on KTMB",
      hint: "Choose ETS/Intercity and enter these stations and date. Check the train number and available classes.",
      href,
    };
  }
  if (l === "ST")
    return {
      label: "Tebrau",
      service: "Shuttle Tebrau " + id,
      action: "Book Shuttle Tebrau",
      hint: "Select the direction and date on KTMB’s Shuttle Tebrau page. Have your passport ready.",
      href,
    };
  if (op === "KTM Intercity")
    return {
      label: "Intercity",
      service: lines[l][1] + " " + id,
      action: "Book Intercity on KTMB",
      hint: "Select ETS/Intercity on KTMB, then enter these stations and date. Confirm the train number.",
      href,
    };
  if (op === "KTM Komuter") {
    const region = regions[l] || lines[l][1];
    return {
      label: region === "Shuttle Selatan" ? "Selatan" : "Komuter",
      service: region + " " + id,
      action: "Get tickets on KTMB",
      hint:
        "Open Komuter and choose " +
        region +
        ". Enter the stations and travel date.",
      href,
    };
  }
  if (op === "ERL") {
    const service = lines[l][1];
    return {
      label: service,
      service,
      action: "Book " + service,
      hint: "Choose Train Tickets, enter these stations and date, then check the service before paying.",
      fares:
        "https://www.kliaekspres.com/products-fares/" +
        (l === "EX" ? "klia-ekspres" : "klia-transit") +
        "/",
      href,
    };
  }
  if (op === "Rapid KL") {
    const bus = legs.some((leg) => leg.l === "BRT");
    return {
      label: "Rapid KL",
      service: "Rapid KL · " + legs.map((leg) => lines[leg.l][1]).join(" / "),
      hint: bus
        ? "Use a supported cashless payment card at the BRT gates."
        : "Buy a single-journey token at the station or use a Touch ’n Go card at the gates.",
    };
  }
  throw Error("No ticket instructions for " + l);
}

// Use the boarding date of each ticket, even when its train leaves after midnight.
// Only public operator entry points are used. Route details stay on this device.
export function journeyTickets(path, date, seat) {
  const groups = [];
  path.forEach((leg, i) => {
    if (startsTicket(leg, i, path)) groups.push([]);
    groups.at(-1).push(leg);
  });
  return groups.map((legs) => {
    const leg = legs[0],
      spec = offer(legs, seat);
    const day = new Date(date + "T00:00:00Z");
    day.setUTCDate(day.getUTCDate() + Math.floor(leg.dep / 1440));
    const isoDate = day.toISOString().slice(0, 10);
    const displayDate = day.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    const time = fmt(leg.dep % 1440);
    const departure = isoDate + "T" + time + ":00+08:00";
    const station = (name) =>
      operator(leg.l) === "ERL" && name === "Putrajaya Sentral"
        ? "Putrajaya & Cyberjaya"
        : name;
    const from = station(leg.from),
      to = station(legs.at(-1).to);
    const when =
      displayDate +
      " · " +
      time +
      " MYT" +
      (leg.estimate ? " (estimated)" : "");
    const text = [spec.service, from + " → " + to, when, spec.seatLabel]
      .filter(Boolean)
      .join("\n");
    return { ...spec, line: leg.l, from, to, time, when, departure, text };
  });
}

// ECRL FAQ section 5.2 gives a 20-minute purchase limit. Other operators differ.
export function salesNotice(departure, now = Date.now(), line = "EC") {
  const remaining = Date.parse(departure) - now;
  if (remaining <= 0) return "The planned departure has passed.";
  if (line === "EC" && remaining < 20 * 60000)
    return "Under 20 minutes to departure. ECRL ticket sales may have closed.";
  return "";
}
