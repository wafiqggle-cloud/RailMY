import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeWorker } from "./offline-build.js";
import { createScene, duration } from "./intro/train.js";

test("Standalone manifest and square install icons", () => {
  const m = JSON.parse(readFileSync("public/manifest.webmanifest"));
  assert.equal(m.start_url, "/");
  assert.equal(m.scope, "/");
  assert.equal(m.display, "standalone");
  assert.deepEqual(
    m.shortcuts.map((x) => x.url),
    ["/?view=map", "/?view=saved"],
  );
  for (const { src, sizes } of [
    ...m.icons,
    { src: "/apple-touch-icon.png", sizes: "180x180" },
  ]) {
    const png = readFileSync("public" + src);
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), sizes);
  }
  assert(m.icons.some((x) => x.purpose === "maskable"));
});
test("V3 train stops at 1.2s while rear smoke disperses and rail stays fixed", () => {
  const node = () => ({
    children: [],
    appendChild(x) {
      this.children.push(x);
    },
    setAttribute(k, v) {
      this[k] = v;
    },
  });
  const nodes = { rail: node() };
  const frame = createScene({
    ownerDocument: { createElementNS: node },
    getElementById: (id) => (nodes[id] ??= node()),
  });
  assert.equal(duration, 2.6);
  let last = -Infinity;
  for (let n = 0; n <= 156; n++) {
    frame(n / 60);
    const [s, , , , x] = nodes.train.transform
      .slice(7, -1)
      .split(" ")
      .map(Number);
    const nose = x + 1195 * s;
    if (n <= 72) assert(nose > last);
    if (n >= 72) assert.equal(nose, 1195);
    last = nose;
    const smoke = nodes.haze.children.some((x) => Number(x.opacity) > 0);
    if (n <= 66 || n === 156) assert(!smoke);
    if (n === 88) assert(smoke);
    assert.equal(nodes.rail.transform, undefined);
  }
});
function boot(dir, cacheFail = false) {
  writeWorker(dir);
  const events = {},
    stores = new Map([
      ["unrelated", new Map()],
      ["railmy-shell-old", new Map()],
    ]);
  const origin = "https://test.invalid";
  const self = {
    location: { origin },
    clients: { claim() {} },
    addEventListener: (key, fn) => (events[key] = fn),
  };
  const caches = {
    async open(key) {
      const items = new Map();
      stores.set(key, items);
      return {
        async addAll(requests) {
          for (const req of requests) {
            const { pathname } = new URL(req.url);
            assert.equal(req.cache, "reload");
            if (cacheFail) throw Error("no storage");
            items.set(
              pathname,
              readFileSync(
                join(dir, pathname === "/" ? "/index.html" : pathname),
              ),
            );
          }
        },
      };
    },
    keys: () => Array.from(stores.keys()),
    delete: (key) => stores.delete(key),
    match: (key, opts) => {
      const data = stores.get(opts.cacheName)?.get(key);
      return data ? new Response(data) : undefined;
    },
  };
  vm.runInNewContext(readFileSync(join(dir, "sw.js"), "utf8"), {
    self,
    URL,
    Request,
    Response,
    caches,
    fetch() {
      throw Error("network disabled");
    },
  });
  const invoke = (type, request) => {
    let task;
    events[type]({
      request,
      waitUntil: (p) => (task = p),
      respondWith: (p) => (task = p),
    });
    return task;
  };
  const get = (path, mode = "cors", range) =>
    invoke("fetch", {
      method: "GET",
      url: new URL(path, origin).href,
      mode,
      headers: new Headers(range ? { range } : {}),
    });
  return { stores, get, invoke };
}
test("Offline boot, shortcuts, streamed audio and updates without caching live data", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "railmy-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "index.html"), "planner");
  writeFileSync(join(dir, "assets/diagram.js"), "svg");
  writeFileSync(join(dir, "assets/test.mp3"), "abcdefg");
  const { stores, get, invoke } = boot(dir);
  await invoke("install");
  await invoke("activate");
  assert(stores.has("unrelated") && !stores.has("railmy-shell-old"));
  for (const path of ["/", "/index.html", "/?view=saved", "/?view=map"])
    assert.equal(await (await get(path, "navigate")).text(), "planner");
  assert.equal(await (await get("/assets/diagram.js")).text(), "svg");
  const part = await get("/assets/test.mp3", "cors", "bytes=1-2");
  assert.equal(part.status, 206);
  assert.equal(await part.text(), "bc");
  assert.equal((await get("/assets/test.mp3", "cors", "bytes=7-")).status, 416);
  for (const path of [
    "/api/positions",
    "https://other.invalid/assets/diagram.js",
    "/auth",
    "/sw.js",
  ])
    assert.equal(get(path), undefined);
  const before = readFileSync(join(dir, "sw.js"), "utf8");
  writeFileSync(join(dir, "assets/diagram.js"), "updated");
  const failed = boot(dir, true);
  assert.notEqual(readFileSync(join(dir, "sw.js"), "utf8"), before);
  await assert.rejects(failed.invoke("install"), /no storage/);
  assert.equal(failed.stores.size, 2);
  assert(failed.stores.has("railmy-shell-old"));
});
