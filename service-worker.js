// VERSION and SHELL are generated after Vite writes the production bundle.
const prefix = "railmy-shell-";
const name = prefix + VERSION;
const paths = new Set(SHELL);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      try {
        // Cache.addAll is atomic. Do not mix an older HTML entry with a new bundle.
        await cache.addAll(
          SHELL.map(
            (path) =>
              new Request(new URL(path, self.location.origin), {
                cache: "reload",
              }),
          ),
        );
      } catch (error) {
        await caches.delete(name);
        throw error;
      }
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Network-only for live data, searches, tiles, tickets and hosting endpoints.
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const entry =
    req.mode === "navigate" && ["/", "/index.html"].includes(url.pathname);
  if (!entry && (url.pathname === "/" || !paths.has(url.pathname))) return;
  const key = entry ? "/" : url.pathname;
  event.respondWith(
    (async () => {
      const response = await caches.match(key, {
        cacheName: name,
        ignoreVary: true,
      });
      if (!response) return fetch(req);
      // WebKit requests partial audio even for short effects.
      const range = req.headers.get("range");
      if (!range || !key.endsWith(".mp3")) return response;
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match) return fetch(req);
      const data = await response.arrayBuffer();
      const start = Number(match[1]),
        length = data.byteLength;
      const end = Math.min(
        length - 1,
        match[2] ? Number(match[2]) : length - 1,
      );
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": "bytes */" + length },
        });
      return new Response(data.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": "audio/mpeg",
          "Accept-Ranges": "bytes",
          "Content-Length": String(end - start + 1),
          "Content-Range": "bytes " + start + "-" + end + "/" + length,
        },
      });
    })(),
  );
});
