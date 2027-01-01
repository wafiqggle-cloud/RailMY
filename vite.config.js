import { writeWorker } from "./offline-build.js";
import { defineConfig } from "vite";
import { setup } from "./live.js";
export default defineConfig({
  plugins: [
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
