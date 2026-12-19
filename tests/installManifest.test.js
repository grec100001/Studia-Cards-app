import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url));
const manifest = JSON.parse(read("public/manifest.webmanifest"));
test("web app is scoped to its repository and opens without browser tabs", () => {
  const hostedManifest = "https://example.com/Studia-Cards-app/manifest.webmanifest";
  for (const field of ["scope", "start_url"]) {
    assert.equal(new URL(manifest[field], hostedManifest).pathname, "/Studia-Cards-app/");
  }
  assert.equal(new URL(manifest.id, new URL(manifest.start_url, hostedManifest).origin).pathname, "/Studia-Cards-app/");
  assert.equal(manifest.display, "fullscreen");
  assert.match(read("index.html").toString(), /rel="manifest" href="%BASE_URL%manifest\.webmanifest\?v=raio3"/);
});
test("manifest ships correctly sized icons on the same host", () => {
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ["192x192","512x512"]);
  for (const icon of manifest.icons) {
    assert.match(icon.src, /^studia-raio-glow-\d+\.png\?v=3$/);
    const png = read("public/" + icon.src.split("?")[0]);
    assert.equal(png.subarray(1,4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), icon.sizes);
  }
});
test("installation uses browser-provided web app installation instead of downloading a shortcut", () => {
  const component = read("src/components/InstallWebApp.jsx").toString();
  assert.match(component, /beforeinstallprompt/);
  assert.match(component, /prompt\.prompt\(\)/);
  assert.match(component, /navigator\.install\(\{ manifest \}\)/);
  assert.doesNotMatch(component, /busy \|\| installed \|\| fullscreen/);
  assert.doesNotMatch(component, /await navigator\.install[^\n]+\n\s*setInstalled\(true\)/);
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

test("welcome dialog offers F11 guidance without persistent footer clutter", () => {
  const app = read("src/App.jsx").toString();
  const options = read("src/components/CollectionOptions.jsx").toString();
  const account = read("public/conta.js").toString();
  assert.doesNotMatch(app, /F11|FullscreenHint/);
  assert.match(app, /Studia Cards — Repetição Espaçada/);
  assert.match(options, /Bem-vindo!/);
  assert.match(options, /Para uma melhor visualização em tela cheia, pressione/);
  assert.match(options, /max-w-lg max-h/);
  assert.match(options, /text-gray-400 md:block/);
  assert.match(options, /F11/);
  assert.match(options, /document\.documentElement\.requestFullscreen\(\)/);
  assert.match(account, /studia-cards:boas-vindas:/);
  assert.match(account, /Bem-vindo, /);
});
test("compact layout adapts to visible height without globally hiding overflow", () => {
  const app = read("src/App.jsx").toString();
  const css = read("src/index.css").toString();
  const home = read("src/pages/Home.jsx").toString();
  assert.match(app, /app-shell flex flex-col/);
  assert.match(app, /app-main/);
  assert.match(css, /min-height: 100dvh/);
  assert.match(css, /max-height: 800px/);
  assert.match(home, /home-layout/);
  assert.doesNotMatch(app, /overflow-y-hidden|h-screen overflow-hidden/);
});

test("lightning wordmark and app icons share the new brand without changing PWA scope", () => {
  const app = read("src/App.jsx").toString();
  const html = read("index.html").toString();
  const icon = read("public/studia-raio-glow.svg").toString();
  assert.match(icon, /<path d="M14 2 3.5 13/);
  assert.match(icon, /<linearGradient/);
  assert.match(icon, /<feGaussianBlur/);
  assert.doesNotMatch(icon, /<rect|<image|<text/);
  assert.match(app, /studia-raio-glow\.svg/);
  assert.match(app, /Studia <span className="studia-brand-accent">Cards/);
  assert.doesNotMatch(app, /studia-fundo|studia-mapa/);
  assert.match(html, /rel="icon" type="image\/svg\+xml" href="%BASE_URL%studia-raio-glow\.svg\?v=3"/);
  assert.match(html, /rel="apple-touch-icon" href="%BASE_URL%studia-raio-glow-192\.png\?v=3"/);
  assert.match(html, /rel="icon" type="image\/png" sizes="32x32" href="%BASE_URL%studia-raio-glow-32\.png\?v=3"/);
  const favicon = read("public/studia-raio-glow-32.png");
  assert.equal(favicon.readUInt32BE(16), 32);
  assert.equal(favicon.readUInt32BE(20), 32);
  assert.doesNotMatch(html, /studia-mapa|studia-icon-raio/);
  assert.equal(manifest.id, "/Studia-Cards-app/");
});
