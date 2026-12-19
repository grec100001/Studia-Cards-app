import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const dist = new URL("../dist/", import.meta.url);
const template = await readFile(new URL("./service-worker.js", import.meta.url), "utf8");
async function walk(dir) {
  const parts = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(parts.map(part => part.isDirectory()
    ? walk(join(dir, part.name)) : join(dir, part.name)))).flat();
}
const directory = fileURLToPath(dist);
const files = (await walk(directory)).map(file => relative(directory, file).split("\\").join("/"))
  .filter(file => /\.(html|js|css|png|webp|jpg|jpeg|svg|ico|woff2?|webmanifest)$/i.test(file) && file !== "sw.js")
  .sort();
// The classic account script must match the HTML generation even while an
// older service worker is still active. Version its URL by the actual bytes.
const accountVersion = createHash("sha256").update(await readFile(new URL("conta.js", dist))).digest("hex").slice(0, 16);
for (const file of files.filter(file => file.endsWith(".html"))) {
  const url = new URL(file, dist);
  const page = await readFile(url, "utf8");
  await writeFile(url, page.replace(/conta\.js\?v=[^"]+/g, "conta.js?v=" + accountVersion));
}
const hash = createHash("sha256").update(template);
for (const file of files) hash.update(file).update(await readFile(new URL(file, dist)));
// Include the exact versioned URL used in index.html, too.
const html = await readFile(new URL("index.html", dist), "utf8");
const script = html.match(/src="[^"]*\/(conta\.js\?[^"]+)"/)?.[1];
if (script) files.push(script);
const manifestLink = html.match(/href="[^"]*\/(manifest\.webmanifest\?[^"]+)"/)?.[1];
if (manifestLink) files.push(manifestLink);
const version = hash.digest("hex").slice(0, 20);
await writeFile(new URL("sw.js", dist), template.replace("__BUILD_VERSION__", version)
  .replace("__PRECACHE_FILES__", JSON.stringify(files)));
