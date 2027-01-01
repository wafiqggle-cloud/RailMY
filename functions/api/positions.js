import { decode, feed } from "../../live.js";

export async function onRequestGet() {
  try {
    const upstream = await fetch(feed, {
      signal: AbortSignal.timeout(8000),
      cf: { cacheTtl: 25, cacheEverything: true },
    });
    if (!upstream.ok) throw new Error("KTMB feed unavailable");
    return Response.json(
      decode(await upstream.arrayBuffer(), Date.now(), 900000),
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return Response.json([], {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
