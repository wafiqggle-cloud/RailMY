import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

// Version the entire shell together, including lazy diagrams and worker logic.
export function writeWorker(dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name !== "sw.js")
    .map(
      (f) =>
        "/" + relative(dir, join(f.parentPath, f.name)).split(sep).join("/"),
    )
    .sort();
  const source = readFileSync(
    new URL("./service-worker.js", import.meta.url),
    "utf8",
  );
  const hash = createHash("sha256").update(source);
  for (const file of files)
    hash.update(file).update(readFileSync(join(dir, file)));
  const version = hash.digest("hex").slice(0, 16);
  writeFileSync(
    join(dir, "sw.js"),
    "const VERSION = " +
      JSON.stringify(version) +
      ", SHELL = " +
      JSON.stringify(files.map((f) => (f === "/index.html" ? "/" : f))) +
      ";\n" +
      source,
  );
}
