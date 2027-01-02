// Timetables use Malaysia civil time, even when the device uses another zone.
export function malaysiaClock(timestamp = Date.now()) {
  const iso = new Date(timestamp + 8 * 3600000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

// An explicit time is the earliest point at which the passenger can set off.
// A date on its own means the first feasible journey on that date.
export function departureWindow(date, time, timestamp = Date.now()) {
  const current = malaysiaClock(Math.ceil(timestamp / 60000) * 60000);
  if (!date && !time) return current;
  const day = date || malaysiaClock(timestamp).date;
  if (
    day < current.date ||
    (day === current.date && time && time < current.time)
  ) {
    return { ...current, adjusted: true };
  }
  return {
    date: day,
    time: time || (day === current.date ? current.time : "00:00"),
  };
}

// Begin access, walking and boarding before the train leaves. For a service
// based on intervals, include the expected wait already used by the router.
export function leaveBy(journey) {
  const first = journey.path[0];
  if (!first) return journey.start;
  const wait = Math.min(
    first.wait,
    first.buffer + Math.ceil((first.headway || 0) / 2),
  );
  return first.dep - wait - first.walk - journey.access.m;
}

export function journeyTime(minutes, date) {
  const instant = new Date(Date.parse(date + "T00:00:00Z") + minutes * 60000);
  const clock = instant.toISOString().slice(11, 16);
  if (minutes < 1440) return clock;
  return (
    clock +
    " · " +
    instant.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
  );
}

// Keep the earliest arrival visible even if it involves a long layover.
// Offer a later start only when it reduces total waiting and travel time.
export function transferAdvice(journey, options) {
  const waits = (j) => j.path.slice(1).reduce((m, p) => m + p.wait, 0);
  const longWait = (j) => j.path.slice(1).find((p) => p.wait - p.buffer >= 60);
  const transfer = longWait(journey);
  if (!transfer) return null;
  const waiting = waits(journey);
  const alternative = options.find(
    (j) =>
      leaveBy(j) >= leaveBy(journey) &&
      j.end - leaveBy(j) < journey.end - leaveBy(journey) &&
      !longWait(j) &&
      waits(j) < waiting,
  );
  return { transfer, alternative };
}
