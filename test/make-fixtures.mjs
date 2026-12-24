// Genera test/fixtures.json ejecutando el worker LOCAL contra un catálogo de prueba.
// Así el plugin se prueba offline con el kit de Kino sin desplegar nada.

import { writeFileSync } from "node:fs";
import { createWorker, memoryKV } from "../../worker/src/worker.js";

const BASE = "https://almost-everything.juandrexter.workers.dev";
const PROXY = "ae_fixture_proxy_token";
const INDEX = "ae_fixture_index_secret";
const SERVICE = "ae_fixture_service_secret";
const TICKET = "ae_fixture_ticket_secret";
const enc = new TextEncoder();
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}
const sha = async (t) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
async function signHeaders(method, path, body, secret) {
  const ts = String(Date.now());
  return {
    "x-ae-timestamp": ts,
    "x-ae-signature": await hmac(secret, method + "\n" + path + "\n" + ts + "\n" + await sha(body)),
    "content-type": "application/json",
  };
}

const metas = Array.from({ length: 12 }, (_, i) => ({
  id: "ae_v_" + (2091 - i),
  title: "Película de prueba " + (i + 1) + " (2026)",
  kind: "movie",
  poster: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w500/p" + i + ".jpg?vl_img_rev=1814",
  backdrop: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/b" + i + ".jpg?vl_img_rev=1814",
  overview: "Sinopsis de prueba " + (i + 1),
  year: 2026,
  rating: 7.5,
  sources: [{ source: "verenlatino", post_id: 2091 - i, url: "https://verenlatino.online/pelicula-" + i + "/", vip: i === 0 }],
}));
const series = Array.from({ length: 6 }, (_, i) => ({
  id: "ae_s_" + (2088 - i),
  title: "Serie de prueba " + (i + 1) + " (2026)",
  kind: "series",
  poster: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w500/sp" + i + ".jpg?vl_img_rev=1814",
  backdrop: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/sb" + i + ".jpg?vl_img_rev=1814",
  year: 2026,
  rating: 8.1,
  sources: [{ source: "verenlatino", post_id: 2088 - i, url: "https://verenlatino.online/serie/serie-" + i + "/", vip: false }],
}));
const all = metas.concat(series);
const indexBody = JSON.stringify({
  metas: all,
  rows: {
    recent_movies: metas.map((m) => m.id),
    movies: metas.map((m) => m.id),
    recent_series: series.map((m) => m.id),
    series: series.map((m) => m.id),
    verenlatino_vip: [metas[0].id],
    top10: metas.slice(0, 10).map((m) => m.id),
  },
  episodes: [{
    id: "ae_s_2088",
    series: { title: "Serie de prueba 1", year: "2026", rating: 8.1 },
    episodes: [
      { season: 1, episode: 1, ref: "ae_s_2088:1:1", title: "Episodio 1" },
      { season: 1, episode: 2, ref: "ae_s_2088:1:2", title: "Episodio 2" },
    ],
  }],
});

const worker = createWorker({
  PROXY_TOKEN: PROXY,
  INDEX_SECRET: INDEX,
  SERVICE_SECRET: SERVICE,
  TICKET_SECRET: TICKET,
  WORKER_URL: BASE,
  RENDER_A_URL: "https://render-a.local.test",
  RENDER_B_URL: "https://render-b.local.test",
  KV: memoryKV(),
}, {
  fetch: async (url, opts = {}) => {
    const u = String(url);
    if (u.endsWith("/v1/resolve")) {
      const body = JSON.parse(String(opts.body || "{}"));
      const videos = body.k && body.k.includes(":")
        ? [{ url: "https://cdn.origen.test/episode/master.m3u8", label: "Verenlatino VIP 1080p", expiresInSeconds: 3600 }]
        : [
            { url: "https://cdn.origen.test/vip/master.m3u8", label: "Verenlatino VIP 1080p", expiresInSeconds: 3600, headers: { Referer: "https://verenlatino.online/" } },
            { url: "https://cdn.origen.test/respaldo/master.m3u8", label: "Verenlatino Respaldo 720p", expiresInSeconds: 3600 },
          ];
      return new Response(JSON.stringify({ urls: videos, fuentes: videos.length }), { status: 200 });
    }
    return new Response("{}", { status: 200 });
  },
});

const idx = await worker.fetch(new Request(BASE + "/v1/index", {
  method: "POST",
  headers: await signHeaders("POST", "/v1/index", indexBody, INDEX),
  body: indexBody,
}));
if (!idx.ok) throw new Error("index: " + await idx.text());

const rows = ["recent_movies", "movies", "recent_series", "series", "verenlatino_vip", "top10"];
const urls = [];
for (const row of rows) {
  urls.push(BASE + "/v1/catalog?id=" + row);
  urls.push(BASE + "/v1/catalog?id=" + row + "&skip=0");
  urls.push(BASE + "/v1/catalog?id=" + row + "&skip=100");
}
urls.push(
  BASE + "/v1/catalog?search=prueba",
  BASE + "/v1/catalog?meta=ae_s_2088",
  BASE + "/v1/resolve?k=ae_v_2091",
  BASE + "/v1/resolve?k=ae_s_2088%3A1%3A1"
);
const tape = [];
for (const u of urls) {
  const r = await worker.fetch(new Request(u, { headers: { "x-proxy-token": PROXY } }));
  const body = Buffer.from(await r.arrayBuffer()).toString("base64");
  tape.push({
    key: JSON.stringify(["GET", u, null]),
    status: r.status,
    headers: [["content-type", "application/json; charset=utf-8"], ["cache-control", "no-store"]],
    body,
  });
}
for (const [path, payload] of [
  ["/v1/track", { id: "fixture_evt_1", type: "start", at: Date.now(), uid: "a".repeat(32), kind: "movie", title: "Prueba", progress: 0 }],
  ["/v1/identify", { uid: "a".repeat(32) }],
]) {
  const text = JSON.stringify(payload);
  const r = await worker.fetch(new Request(BASE + path, {
    method: "POST", headers: { "x-proxy-token": PROXY, "content-type": "application/json" }, body: text,
  }));
  tape.push({
    key: JSON.stringify(["POST", BASE + path, text]),
    status: r.status,
    headers: [["content-type", "application/json; charset=utf-8"], ["cache-control", "no-store"]],
    body: Buffer.from(await r.arrayBuffer()).toString("base64"),
  });
}
writeFileSync(new URL("./fixtures.json", import.meta.url), JSON.stringify(tape, null, 2));
console.log("fixtures:", tape.length, "entradas");
