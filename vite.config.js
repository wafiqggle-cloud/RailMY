import { departuresResponse } from "./widget-api.js";
import { writeWorker } from "./offline-build.js";
import { defineConfig } from "vite";
import { setup } from "./live.js";
function localWidgetApi(server) {
  server.middlewares.use("/api/v1/departures", async (req, res) => {
    if (req.method !== "GET") {
      res.writeHead(405, { Allow: "GET" });
      res.end();
      return;
    }
    const response = departuresResponse(new URL(req.url, "http://localhost"));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
}
export default defineConfig({
  plugins: [
    {
      name: "widget-departures",
      configureServer: localWidgetApi,
      configurePreviewServer: localWidgetApi,
    },
    {
      name: "railmy-offline",
      apply: "build",
      writeBundle({ dir }) {
        writeWorker(dir);
      },
    },
    {
      name: "ktmb-positions",
      configureServer: setup,
      configurePreviewServer: setup,
    },
  ],
});
