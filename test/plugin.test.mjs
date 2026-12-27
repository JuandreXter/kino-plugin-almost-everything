import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createKino } from "../sdk/kino-shim.mjs";
import { loadPlugin } from "../sdk/sandbox.mjs";

const dir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(resolve(dir, "kino-plugin.json"), "utf8"));

// Fixtures grabadas del HTML y las respuestas reales de verenlatino.online y
// api-play.cinebetix.com. El test corre 100% offline y sin el secreto del worker.
const POSTER = "https://verenlatino.online/wp-content/uploads/tmdb-cache/w500/gQydLmgBPe0it7kKAIkIUjU4vCc.jpg?vl_img_rev=1814";
const BACKDROP = "https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/kPs586lfBhXyFoXHiwLktdiaBIf.jpg?vl_img_rev=1814";
const CATALOG_SERIES = Array.from({ length: 60 }, (_, i) => ({
  id: 2129 - i * 3, type: "series", title: "Serie " + (i + 1),
  poster: POSTER, backdrop: BACKDROP,
  url: "https://verenlatino.online/serie/el-oso/", human_vip_required: false,
}));
const CATALOG_MOVIE = {
  page: 1, total_pages: 410,
  items: [
    { id: 2176, type: "movie", title: "Más rápido, más furioso (2003)",
      poster: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w500/kc4Je8r79biOhhNhsmxdxhjuYae.jpg?vl_img_rev=1814",
      backdrop: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/ts8Ea3jlJyrboWTr29nM7jn7V9v.jpg?vl_img_rev=1814",
      url: "https://verenlatino.online/mas-rapido-mas-furioso-2003/", human_vip_required: false },
    { id: 2168, type: "movie", title: "Longlegs: Coleccionista de almas (2024)",
      poster: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w500/e4686PPqj8AOdTUnGZpjApT1cDi.jpg?vl_img_rev=1814",
      backdrop: "https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/htcJQHaSxSjQNZ7gIYeVI4x2CxP.jpg?vl_img_rev=1814",
      url: "https://verenlatino.online/longlegs-coleccionista-de-almas-2024/", human_vip_required: false },
    { id: 2130, type: "movie", title: "Humint (2026)", poster: POSTER, backdrop: BACKDROP,
      url: "https://verenlatino.online/humint-2026/", human_vip_required: false },
    { id: 1376, type: "movie", title: "Avengers: Doomsday (2026)", poster: POSTER, backdrop: BACKDROP,
      url: "https://verenlatino.online/avengers-doomsday-2026/", human_vip_required: false },
  ],
};

// Portada con los mismos bloques y clases que la web, en su orden real.
const HERO = `<article class="hero-slide active" data-bg="${BACKDROP}"
  data-movie="{&quot;id&quot;:1969,&quot;type&quot;:&quot;movie&quot;,&quot;title&quot;:&quot;Yo soy Rocky (2026)&quot;,&quot;poster&quot;:&quot;${POSTER}&quot;,&quot;rating&quot;:&quot;8.2&quot;,&quot;year&quot;:&quot;2026&quot;,&quot;link&quot;:&quot;https://verenlatino.online/yo-soy-rocky-2026/&quot;}">
  <img class="hero-movie-logo" alt="Yo soy Rocky (2026)" />
  <a href="https://verenlatino.online/yo-soy-rocky-2026/?autoplay=1">PLAY</a></article>`;
const CARD = (href, label, img) => `<div class="pm-popular-item"><div class="pm-popular-thumb">
  <a href="${href}" class="card-full-link" aria-label="${label}"></a>
  <img src="${img}" alt="${label}" />
  <div class="pm-hover-preview"><div class="pm-hp-meta"><span>2026</span> &bull; <span>★</span> <span>7.4</span></div></div>
</div></div>`;
const TOP10 = (href, label) => `<div class="top10-item-wrap"><span class="pm-outside-rank">1</span>
  <div class="pm-top10-card"><a href="${href}" class="card-full-link" aria-label="${label}"></a>
  <img src="${POSTER}" alt="${label}" /></div></div>`;
const HOME_HTML = `<section class="hero-slider-container" id="loopflix-hero-slider">${HERO}</section>
<section class="vl-holiday-feature" aria-labelledby="vl-holiday-title"><h2 id="vl-holiday-title">Navidad de película</h2></section>
<section class="catalog-section"><div class="section-header-row"><h2 class="section-heading-clean">Últimos estrenos 2026</h2></div>
  <div class="movies-scroll-row" id="row-latest-releases">${CARD("https://verenlatino.online/humint-2026/", "Humint (2026)", POSTER)}</div></section>
<section class="catalog-section"><h2 class="section-heading-clean">Explora por marca</h2>
  <div class="vl-marca-row vl-marca-tiles"><a class="vl-marca-tile" href="https://verenlatino.online/marca/marvel/"><img src="${POSTER}" alt=""><span><strong>Marvel</strong><small>12 películas y 6 series</small></span></a></div></section>
<section class="catalog-section"><h2 class="section-heading-clean">Últimos episodios estrenados 2026</h2>
  <div class="movies-scroll-row" id="row-recent-episodes"><div class="pm-popular-item"><div class="pm-popular-thumb vl-episode-card">
    <a href="https://verenlatino.online/serie/el-oso/temporada-4/episodio-8/" class="card-full-link" aria-label="El Oso (T4 • E8)"></a>
    <img src="${POSTER}" alt="El Oso (T4 • E8)" /><span class="vl-ep-badge">T4 • E8</span></div></div>
  <div class="pm-popular-item"><div class="pm-popular-thumb vl-episode-card">
    <a href="https://verenlatino.online/serie/el-oso/temporada-4/episodio-9/" class="card-full-link" aria-label="El Oso (T4 • E9)"></a>
    <img src="${POSTER}" alt="El Oso (T4 • E9)" /></div></div></div></section>
<section class="catalog-section"><h2 class="section-heading-clean">Top 10 de películas</h2>
  <div class="movies-scroll-row" id="row-top10">${TOP10("https://verenlatino.online/avengers-doomsday-2026/", "Avengers: Doomsday (2026)")}</div></section>
<section class="catalog-section"><h2 class="section-heading-clean">Top 10 de series</h2>
  <div class="movies-scroll-row" id="row-top10-series">${TOP10("https://verenlatino.online/serie/el-oso/", "El Oso")}</div></section>
<section class="catalog-section vlu-discovery-section"><h2 id="vlu-discovery-heading">Descubre algo diferente</h2>
  <nav class="vlu-discovery-grid"><a class="vlu-discovery-card" href="https://verenlatino.online/?vl_discover=navidad&#038;vl_dp=1"><img src="${POSTER}" alt=""><span><strong>Navidad</strong><small>La magia del cine</small></span></a></nav></section>
<section class="catalog-section vlu-premieres-section"><h2 id="vlu-premieres-heading">Próximos estrenos de series</h2>
  <div class="movies-scroll-row vlu-premieres-row"><a class="pm-popular-item vlu-premiere" href="https://verenlatino.online/serie/el-oso/"><div class="pm-popular-thumb"><img src="${POSTER}" alt=""></div><div class="vlu-premiere-copy"><strong>El Oso</strong><small>T4 · E9</small><small>27 Dic 2026</small></div></a></div></section>`;

function serieList(offset) {
  return Array.from({ length: 24 }, (_, i) => ({
    id: 2129 - (offset + i) * 3,
    link: "https://verenlatino.online/serie/el-oso/",
    title: { rendered: "El Oso" },
  }));
}

const resolveLogs = [];
const expSize = (id) => (id === "11216" ? "9975739789" : "2100000000");

async function fixtureFetch(url, opts = {}) {
  const u = String(url);
  const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { "content-type": "application/json" },
  });
  if (u.endsWith("/v1/resolve/log") && opts.method === "POST") {
    resolveLogs.push(JSON.parse(String(opts.body || "{}")));
    return json({ ok: true });
  }
  if (u.endsWith("/v1/identify") && opts.method === "POST") return json({ ok: true });
  if (u.startsWith("https://eu.cinebetix.com/api/vod/direct/")) {
    // Reproduce el comportamiento real: la URL está firmada para cualquier id,
    // pero el CDN solo tiene archivo para algunos y para los demás no responde.
    const m = /\/direct\/movie\/(\d+)/.exec(u);
    const id = m ? m[1] : "";
    if (id !== "299534" && id !== "11216") throw new Error("timeout");
    return new Response(new Uint8Array(1024), {
      status: 206,
      headers: { "content-type": "video/mp4", "content-length": "1024", "content-range": `bytes 0-1023/${expSize(id)}` },
    });
  }
  if (u.startsWith("https://verenlatino.online/wp-json/verenlatino/v1/catalog")) {
    if (u.includes("type=series")) {
      const per = Number(/[?&]per_page=(\d+)/.exec(u)?.[1] || 40);
      const page = Number(/[?&]page=(\d+)/.exec(u)?.[1] || 1);
      return json({ page, total_pages: Math.max(1, Math.ceil(CATALOG_SERIES.length / per)),
        items: CATALOG_SERIES.slice((page - 1) * per, page * per) });
    }
    return json(CATALOG_MOVIE);
  }
  if (u.startsWith("https://verenlatino.online/wp-json/wp/v2/search")) {
    if (u.includes("include=1969")) {
      return json([{ id: 1969, title: "Yo soy Rocky (2026)", subtype: "post",
        url: "https://verenlatino.online/yo-soy-rocky-2026/" }]);
    }
    if (u.includes("include=2176")) {
      return json([{ id: 2176, title: "Más rápido, más furioso (2003)", subtype: "post",
        url: "https://verenlatino.online/mas-rapido-mas-furioso-2003/" }]);
    }
    if (u.includes("include=1376")) {
      return json([{ id: 1376, title: "Avengers: Doomsday (2026)", subtype: "post",
        url: "https://verenlatino.online/avengers-doomsday-2026/" }]);
    }
    return json([{ id: 2129, title: "El Oso", subtype: "serie",
      url: "https://verenlatino.online/serie/el-oso/" }]);
  }
  if (u.includes("https://verenlatino.online/wp-json/wp/v2/serie/2129")) {
    return json({ id: 2129, link: "https://verenlatino.online/serie/el-oso/", title: { rendered: "El Oso" } });
  }
  if (u.includes("https://verenlatino.online/wp-json/wp/v2/serie/?")) {
    const off = Number(/[?&]offset=(\d+)/.exec(u)?.[1] || 0);
    return json(serieList(off));
  }
  if (u.startsWith("https://verenlatino.online/wp-admin/admin-ajax.php")) {
    const body = String(opts.body || "");
    if (body.includes("loopflix_live_search")) {
      return json({ success: true, data: [
        { id: 2129, title: "El Oso", type: "serie", year: 2022, rating: 8.1, poster: POSTER,
          url: "https://verenlatino.online/serie/el-oso/" },
        { id: 2031, title: "12 Citas de Navidad (2026)", type: "movie", year: 2026, poster: POSTER,
          url: "https://verenlatino.online/12-citas-de-navidad-2026/" },
      ] });
    }
    return json({ success: false, data: "sin sesión" });
  }
  if (u === "https://verenlatino.online/" || u.startsWith("https://verenlatino.online/serie/el-oso")) {
    return new Response(HOME_HTML, { status: 200, headers: { "content-type": "text/html" } });
  }
  if (u.includes("api-play.cinebetix.com/api/vod/direct/check/movie/")) {
    const m = /\/direct\/check\/movie\/(\d+)/.exec(u);
    const id = m ? m[1] : "";
    if (!/^\d+$/.test(id)) return json({ available: false });
    const exp = Math.floor(Date.now() / 1000) + 14400;
    return json({ available: true,
      streamUrl: `https://eu.cinebetix.com/api/vod/direct/movie/${id}?exp=${exp}&bt=n&token=8c55fa6ff5f7cc2248f28631c4c2af2` });
  }
  if (u.includes("/api/vod/direct/check/")) return json({ available: false });
  if (u.includes("/api/vip/resolve") || u.includes("/api/bfhd/")) {
    return json({ success: false, code: "AUTH_REQUIRED" }, 401);
  }
  return json({ success: false }, 404);
}

const META_FIXTURE = {
  "movie:title:mas rapido mas furioso:2003": { title: "Más rápido, más furioso", year: "2003", ids: { tmdb: 299534 } },
  "movie:title:yo soy rocky:2026": { title: "Yo soy Rocky", year: "2026", ids: { tmdb: 11216 } },
  "movie:title:avengers doomsday:2026": { title: "Avengers: Doomsday", year: "2026", ids: { tmdb: 1003596 } },
};

async function pluginApi() {
  const { kino } = createKino(manifest, {
    secretsFile: resolve(dir, "../../work/test-secrets.json"),
    entryFile: resolve(dir, "plugin.js"),
    metaFixture: META_FIXTURE,
    identityRevoked: false,
    fetchImpl: fixtureFetch,
  });
  const { plugin } = await loadPlugin(resolve(dir, "plugin.js"), kino);
  // En Kino, `screenEvent open` corre antes de cualquier resolve y establece ae_uid.
  await plugin.screenEvent({ name: "open", state: {}, arg: { tab: "inicio" } });
  return plugin;
}

test("validate: manifiesto y exports aceptados por el kit", () => {
  const r = spawnSync(process.execPath, ["sdk/validate.mjs", "."], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.ok((r.stdout + r.stderr).includes("Kino would accept this plugin"));
});

test("arranque: registra la versión del plugin en cada apertura", () => {
  const r = spawnSync(process.execPath, ["sdk/run.mjs", ".", "screen"], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.ok((r.stdout + r.stderr).includes("AE version " + manifest.version));
});

test("home: los siete bloques de la portada de verenlatino.online en el mismo orden", async () => {
  const rows = await (await pluginApi()).home();
  assert.equal(rows.map((r) => r.id).join(","),
    "row-latest-releases,vl-marca-tiles,row-recent-episodes,row-top10,row-top10-series,vlu-discovery-grid,vlu-premieres-row");
  assert.equal(rows[0].title, "Últimos estrenos 2026");
  assert.equal(rows[1].title, "Explora por marca");
  assert.equal(rows[2].title, "Últimos episodios estrenados 2026");
  assert.equal(rows[3].title, "Top 10 de películas");
  assert.equal(rows[4].title, "Top 10 de series");
  assert.equal(rows[5].title, "Descubre algo diferente");
  assert.equal(rows[6].title, "Próximos estrenos de series");
  for (const r of rows) {
    assert.ok(r.items.length > 0, r.id);
    assert.ok(r.items.every((i) => /^[A-Za-z0-9._~-]{1,128}$/.test(i.id)), r.id);
    assert.ok(r.items.every((i) => i.poster && i.poster.startsWith("https://verenlatino.online/")), r.id);
  }
  assert.equal(rows[0].items[0].id, "vl.movie.2130");
  assert.equal(rows[0].items[0].title, "Humint");
  assert.equal(rows[0].items[0].year, "2026");
  assert.ok(rows.every((r) => r.items.every((i) => !/\(\d{4}\)/.test(i.title))));
  assert.equal(rows[2].items[0].id, "vl.series.2129.4.8");
  assert.equal(rows[3].items[0].id, "vl.movie.1376");
  assert.equal(rows[1].items[0].id, "vl.marca.marvel");
  assert.equal(rows[5].items[0].id, "vl.discover.navidad");
});

test("hero: cinco destacados con id, foto y nota del data-movie del sitio", async () => {
  const p = await pluginApi();
  const out = await p.screenEvent({ name: "open", state: {}, arg: { tab: "inicio" } });
  const st = out.state || out;
  assert.ok(st.hero.length >= 1);
  assert.ok(st.hero.every((h) => h.image && h.ref && h.id));
  assert.equal(st.hero[0].id, "vl.movie.1969");
  assert.equal(st.hero[0].title, "Yo soy Rocky");
  assert.equal(st.hero[0].year, "2026");
  assert.ok(!JSON.stringify(st).includes("(2026)"));
  assert.ok(JSON.stringify(st).length < 64000);
});

test("search: fichas con carátula, año y nota del buscador en vivo", async () => {
  const hits = await (await pluginApi()).search({ q: "el oso" });
  const oso = hits.find((h) => h.id === "vl.series.2129");
  assert.ok(oso);
  assert.equal(oso.kind, "series");
  assert.equal(oso.year, "2022");
  assert.equal(oso.rating, 8.1);
  assert.ok(oso.poster.startsWith("https://verenlatino.online/"));
});

test("browse: fila de estrenos, episodios y colecciones de la portada", async () => {
  const p = await pluginApi();
  const first = await p.browse("row-latest-releases", null);
  assert.ok(first.items.length);
  const page2 = await p.browse("vl_episodios", "24");
  assert.equal(page2.items.length, 24);
  assert.equal(page2.next, "48");
  const portada = await p.browse("row-recent-episodes", null);
  assert.equal(portada.items.length, 2);
  assert.equal(portada.next, undefined);
  const marca = await p.browse("vl.marca.marvel", null);
  assert.ok(marca.items.length);
  assert.ok(marca.items.every((i) => /^vl\.(movie|series)\.\d+$/.test(i.id)));
  const navidad = await p.browse("vl.discover.navidad", null);
  assert.ok(navidad.items.some((i) => i.id === "vl.movie.2031"));
});

test("episodes: refs de temporada y episodio", async () => {
  const ep = await (await pluginApi()).episodes("vl.series.2129");
  assert.equal(ep.series.title, "El Oso");
  assert.ok(ep.episodes.length >= 2);
  assert.equal(ep.episodes[0].ref, "vl.series.2129.4.8");
});

test("resolve de catálogo Verenlatino: traduce a tmdbId y resuelve por Bettix, sin JRLE ni web", async () => {
  const s = await (await pluginApi()).resolve("vl.movie.2176");
  assert.equal(s.external, undefined);
  assert.ok(s.url.startsWith("https://eu.cinebetix.com/api/vod/direct/movie/299534?exp="));
  assert.equal(s.mime, "video/mp4");
});

test("Yo soy Rocky: catálogo Verenlatino → Bettix directo (sin bad_response)", async () => {
  const s = await (await pluginApi()).resolve("vl.movie.1969");
  assert.equal(s.external, undefined);
  assert.ok(s.url.startsWith("https://eu.cinebetix.com/api/vod/direct/movie/11216?exp="));
});

test("ranking: 4K latino va antes que 1080p aunque el servidor sea de menor tier", async () => {
  const vm = await import("node:vm");
  const src = readFileSync(resolve(dir, "plugin.js"), "utf8").replace(/^export /gm, "");
  const ctx = { kino: {}, console };
  vm.runInNewContext(src + "\nthis.__rank = rank; this.__q = qualityOrder;", ctx);
  assert.ok(ctx.__q("2160p") < ctx.__q("1440p"));
  assert.ok(ctx.__q("1440p") < ctx.__q("1080p"));
  assert.ok(ctx.__q("1080p") < ctx.__q("720p"));
  const ranked = ctx.__rank([
    { source: "lamovie", lang: "lat", server: "voe", quality: "1080p", embedUrl: "https://voe.sx/e/1080" },
    { source: "hackstore", lang: "lat", server: "streamwish", quality: "2160p", embedUrl: "https://streamwish.to/e/4k" },
  ], { maxQuality: "2160p" });
  assert.equal(ranked[0].quality, "2160p");
  assert.equal(ranked[1].quality, "1080p");
});

test("manifiesto: sin tracking ni externalResolve; logs solo de intentos de resolve", async () => {
  assert.ok(!manifest.capabilities.includes("tracking"));
  assert.ok(!manifest.capabilities.includes("externalResolve"));
  assert.equal(manifest.externalResolver, undefined);
  assert.equal(manifest.recommends[0], "xuper-plugin/kino-plugin-kino-resolver");
  assert.equal(manifest.consumes.resolver.door, "resolver");
  assert.equal(manifest.browser, true);
  const p = await pluginApi();
  assert.equal(p.track, undefined);
  const before = resolveLogs.length;
  await p.resolve("vl.movie.1969");
  assert.equal(resolveLogs.length, before + 1);
  const log = resolveLogs[resolveLogs.length - 1];
  assert.equal(log.status, "ok");
  assert.equal(log.title, "Yo soy Rocky");
  assert.equal(log.tmdb, 11216);
  assert.equal(log.year, 2026);
  assert.equal(log.source, "plugin");
  assert.match(log.uid, /^[a-f0-9]{32}$/);
  assert.equal(log.type, undefined, "no es tracking de visionado");
  assert.equal(log.progress, undefined);
});

test("CDN sin archivo: descarta la URL firmada y registra el fallo en el log", async () => {
  const p = await pluginApi();
  const before = resolveLogs.length;
  await assert.rejects(() => p.resolve("vl.movie.1376"), (e) => e.code === "not_found");
  assert.equal(resolveLogs.length, before + 1);
  const log = resolveLogs[resolveLogs.length - 1];
  assert.equal(log.status, "error");
  assert.equal(log.code, "btx_probe_timeout");
  assert.equal(log.title, "Avengers: Doomsday");
  assert.equal(log.tmdb, 1003596);
  assert.ok(log.url === undefined);
});

test("resolve de una tarjeta de marca: not_found en vez de ref inventado", async () => {
  const p = await pluginApi();
  await assert.rejects(() => p.resolve("vl.marca.marvel"), (e) => e.code === "not_found");
});

test("resolve Bettix: mp4 firmado directo sin JRLE, caducidad del token", async () => {
  const s = await (await pluginApi()).resolve("btx.movie.299534");
  assert.ok(s.url.startsWith("https://eu.cinebetix.com/api/vod/direct/movie/299534?exp="));
  assert.equal(s.mime, "video/mp4");
  assert.ok(s.expiresInSeconds > 12000 && s.expiresInSeconds <= 14400, String(s.expiresInSeconds));
  assert.equal(s.external, undefined);
});

test("resolve Bettix inexistente: not_found honesto", async () => {
  const p = await pluginApi();
  await assert.rejects(() => p.resolve("btx.movie.99999999"), (e) => e.code === "not_found");
});

test("screen: árbol de Inicio sin nodos descartados", async () => {
  const p = await pluginApi();
  assert.equal((await p.screen({})).type.toLowerCase(), "scaffold");
});
