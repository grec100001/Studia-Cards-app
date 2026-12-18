import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url));
const manifest = JSON.parse(read("public/manifest.webmanifest"));
test("web app is scoped to its repository and opens without browser tabs", () => {
  const hostedManifest = "https://example.com/Studia-Cards-app/manifest.webmanifest";
  for (const field of ["id", "scope", "start_url"]) {
    assert.equal(new URL(manifest[field], hostedManifest).pathname, "/Studia-Cards-app/");
  }
  assert.equal(manifest.display, "standalone");
  assert.match(read("index.html").toString(), /rel="manifest" href="%BASE_URL%manifest\.webmanifest"/);
});
test("manifest ships correctly sized icons on the same host", () => {
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ["192x192","512x512"]);
  for (const icon of manifest.icons) {
    assert.match(icon.src, /^studia-icon-\d+\.png$/);
    const png = read("public/" + icon.src);
    assert.equal(png.subarray(1,4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), icon.sizes);
  }
});
test("downloadable HTML shortcut opens the official site without script or a .url extension", () => {
  const shortcut = read("public/studia-atalho.html").toString();
  const component = read("src/components/InstallWebApp.jsx").toString();
  assert.match(shortcut, /http-equiv="refresh" content="0; url=https:\/\/grec100001\.github\.io\/Studia-Cards-app\/"/);
  assert.match(shortcut, /href="https:\/\/grec100001\.github\.io\/Studia-Cards-app\/">Abrir Studia Cards/);
  assert.match(shortcut, /rel="icon".*studia-icon-192\.png/);
  assert.doesNotMatch(shortcut, /<script\b/i);
  assert.match(component, /download="Studia Cards\.html"/);
  assert.doesNotMatch(component, /InternetShortcut|Studia Cards\.url/);
});
