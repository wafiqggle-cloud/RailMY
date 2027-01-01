import { useSyncExternalStore } from "react";

const listeners = new Set();
const standalone = matchMedia("(display-mode: standalone)");
const unsupported = !("serviceWorker" in navigator) || !window.isSecureContext;
let state = {
  online: navigator.onLine,
  installed: standalone.matches || !!navigator.standalone,
  canInstall: false,
  offline: unsupported ? "unavailable" : "preparing",
  update: false,
};
let prompt, registration;
let lastRefresh = Date.now();
// A standalone window can remain open across multiple timetable releases.
document.addEventListener("visibilitychange", () => {
  if (
    document.hidden ||
    !navigator.onLine ||
    !registration ||
    Date.now() - lastRefresh < 3600000
  )
    return;
  lastRefresh = Date.now();
  registration.update().catch(() => {});
});
function patch(change) {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const useAppState = () => useSyncExternalStore(subscribe, () => state);

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  prompt = e;
  patch({ canInstall: true });
});
window.addEventListener("appinstalled", () => {
  prompt = null;
  patch({ installed: true, canInstall: false });
});
standalone.addEventListener("change", () =>
  patch({ installed: standalone.matches }),
);
window.addEventListener("offline", () => patch({ online: false }));
window.addEventListener("online", () => {
  patch({ online: true });
  if (registration) registration.update().catch(() => {});
  else registerOffline();
});
export async function installApp() {
  if (!prompt) return;
  const offer = prompt;
  prompt = null;
  patch({ canInstall: false });
  await offer.prompt();
  const result = await offer.userChoice;
  return result.outcome;
}
export function applyUpdate() {
  if (!registration?.waiting) return location.reload();
  navigator.serviceWorker.addEventListener(
    "controllerchange",
    () => location.reload(),
    { once: true },
  );
  registration.waiting.postMessage("activate");
}
export async function registerOffline() {
  if (unsupported || !import.meta.env.PROD) {
    patch({ offline: "unavailable" });
    return;
  }
  patch({ offline: "preparing" });
  try {
    registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    const check = () => {
      const installed = registration.waiting;
      if (registration.active) patch({ offline: "ready", update: !!installed });
      else if (!registration.installing && !installed)
        patch({ offline: "unavailable" });
    };
    const observe = () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", check);
      check();
    };
    registration.addEventListener("updatefound", observe);
    observe();
    navigator.serviceWorker.ready.then(check);
  } catch {
    patch({ offline: "unavailable" });
  }
}
registerOffline();
