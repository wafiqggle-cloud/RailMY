// Only accept a fresh measurement from the current foreground watch.
export function watchJourneyGps(onFix, onStatus) {
  const geo = navigator.geolocation;
  if (!geo) {
    onStatus("GPS unavailable");
    return () => {};
  }
  let handle,
    expiry,
    generation = 0;
  function stop() {
    generation++;
    if (handle !== undefined) geo.clearWatch(handle);
    handle = undefined;
    clearTimeout(expiry);
  }
  function refresh() {
    stop();
    onFix(null);
    if (document.hidden) return;
    onStatus("Waiting for GPS…");
    const current = generation;
    const stale = () => {
      if (current !== generation) return;
      onFix(null);
      onStatus("GPS stale · Waiting for a fresh position");
    };
    handle = geo.watchPosition(
      ({ coords, timestamp }) => {
        if (current !== generation) return;
        clearTimeout(expiry);
        const age = Date.now() - timestamp;
        if (!Number.isFinite(age) || age < -5000 || age >= 30000)
          return stale();
        onStatus("");
        onFix({
          coords: [coords.latitude, coords.longitude],
          accuracy: coords.accuracy,
          at: timestamp,
        });
        expiry = setTimeout(stale, 30000 - age);
      },
      ({ code }) => {
        if (current !== generation) return;
        if (code === 1) {
          stop();
          document.removeEventListener("visibilitychange", refresh);
        } else clearTimeout(expiry);
        onFix(null);
        onStatus(
          code === 1 ? "GPS permission denied" : "GPS signal unavailable",
        );
      },
      { maximumAge: 5000, timeout: 15000 },
    );
  }
  refresh();
  document.addEventListener("visibilitychange", refresh);
  return () => {
    stop();
    document.removeEventListener("visibilitychange", refresh);
  };
}
