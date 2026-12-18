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
test("installation uses browser-provided web app installation instead of downloading a shortcut", () => {
  const component = read("src/components/InstallWebApp.jsx").toString();
  assert.match(component, /beforeinstallprompt/);
  assert.match(component, /prompt\.prompt\(\)/);
  assert.match(component, /navigator\.install\(\)/);
  assert.match(component, /Instalar Studia Cards/);
  assert.match(component, /Firefox:.*barra de endereços/);
  assert.match(component, /Abra em uma janela própria\./);
  assert.match(component, /Disponível sem internet/);
  assert.match(component, /Requer conexão/);
  assert.match(component, /Primeiro acesso e atualização do aplicativo/);
  assert.match(component, /Sincronização na nuvem/);
  assert.match(component, /✓/);
  assert.match(component, /✕/);
  assert.doesNotMatch(component, /A sincronização na nuvem precisa de internet/);
  assert.doesNotMatch(component, /download=|downloadFile|InternetShortcut|studia-atalho\.html/);
});

test("desktop fullscreen hint is informational and preserves the footer", () => {
  const app = read("src/App.jsx").toString();
  assert.match(app, /<kbd[^>]*>F11<\/kbd>/);
  assert.match(app, /Tela cheia/);
  assert.match(app, /Pressione F11 novamente/);
  assert.match(app, /hidden.*md:inline-flex/);
  assert.match(app, /Studia Cards — Repetição Espaçada/);
});
