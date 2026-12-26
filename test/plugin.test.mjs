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

// Fixtures grabadas de las respuestas reales (verenlatino.online y api-play.cinebetix.com).
// El test corre 100% offline y sin el secreto sellado del worker.
const POSTER = "https://verenlatino.online/wp-content/uploads/tmdb-cache/w500/gQydLmgBPe0it7kKAIkIUjU4vCc.jpg?vl_img_rev=1814";
const BACKDROP = "https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/kPs586lfBhXyFoXHiwLktdiaBIf.jpg?vl_img_rev=1814";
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
  ],
};
const CATALOG_SERIES = {
  page: 1, total_pages: 2,
  items: Array.from({ length: 60 }, (_, i) => ({
    id: 2129 - i * 3, type: "series", title: "Serie " + (i + 1),
    poster: POSTER, backdrop: BACKDROP,
    url: "https://verenlatino.online/serie/el-oso/", human_vip_required: false,
  })),
};
const HOME_HTML = `<section class="hero-slider-container">
  <article class="hero-slide active" data-bg="https://verenlatino.online/wp-content/uploads/tmdb-cache/w1280/rObL4of4eFA8yWaN9pRFo9aOVNi.jpg.webp?vl_img_rev=1814">
    <img class="hero-movie-logo" alt="Avengers: Doomsday (2026)" src="x" />
    <a href="https://verenlatino.online/avengers-doomsday-2026/?autoplay=1" class="btn-cinema-play">▶</a>
  </article>
</section>
<h2 class="section-heading-clean">Últimos episodios estrenados 2026</h2>
<a href="https://verenlatino.online/serie/el-oso/temporada-4/episodio-8/">▶</a>
<a href="https://verenlatino.online/serie/el-oso/temporada-4/episodio-9/">▶</a>
<a href="https://verenlatino.online/serie/el-oso/temporada-4/episodio-10/">▶</a>`;

function serieList(offset) {
  return Array.from({ length: 24 }, (_, i) => ({
    id: 2129 - (offset + i) * 3,
    link: "https://verenlatino.online/serie/el-oso/",
    title: { rendered: "El Oso" },
  }));
}

async function fixtureFetch(url, opts = {}) {
  const u = String(url);
  const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { "content-type": "application/json" },
  });
  if (u.startsWith("https://verenlatino.online/wp-json/verenlatino/v1/catalog")) {
    if (u.includes("type=series")) {
      const per = Number(/[?&]per_page=(\d+)/.exec(u)?.[1] || 40);
      const page = Number(/[?&]page=(\d+)/.exec(u)?.[1] || 1);
      return json({ page, total_pages: Math.max(1, Math.ceil(CATALOG_SERIES.items.length / per)),
        items: CATALOG_SERIES.items.slice((page - 1) * per, page * per) });
    }
    return json(CATALOG_MOVIE);
  }
  if (u.startsWith("https://verenlatino.online/wp-json/wp/v2/search")) {
    if (u.includes("include=1969")) {
      return json([{ id: 1969, title: "Avengers: Doomsday (2026)", subtype: "post",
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
      ] });
    }
    return json({ success: false, data: "sin sesión" });
  }
  if (u === "https://verenlatino.online/" || u.startsWith("https://verenlatino.online/serie/el-oso")) {
    return new Response(HOME_HTML, { status: 200, headers: { "content-type": "text/html" } });
  }
  if (u.includes("api-play.cinebetix.com/api/vod/direct/check/movie/299534")) {
    const exp = 1798339105;
    return json({ available: true,
      streamUrl: `https://eu.cinebetix.com/api/vod/direct/movie/299534?exp=${exp}&bt=n&token=8c55fa6ff5f7cc2248f28631c4c2af2` });
  }
  if (u.includes("/api/vod/direct/check/")) return json({ available: false });
  if (u.includes("/api/vip/resolve") || u.includes("/api/bfhd/")) {
    return json({ success: false, code: "AUTH_REQUIRED" }, 401);
  }
  return json({ success: false }, 404);
}

async function pluginApi() {
  const { kino } = createKino(manifest, {
    secretsFile: resolve(dir, ".kino-secrets.json"),
    entryFile: resolve(dir, "plugin.js"),
    fetchImpl: fixtureFetch,
  });
  const { plugin } = await loadPlugin(resolve(dir, "plugin.js"), kino);
  return plugin;
}

test("validate: manifiesto y exports aceptados por el kit", () => {
  const r = spawnSync(process.execPath, ["sdk/validate.mjs", "."], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.ok((r.stdout + r.stderr).includes("Kino would accept this plugin"));
});

test("home: cinco filas de la portada con ids estables y carátulas", async () => {
  const rows = await (await pluginApi()).home();
  assert.equal(rows.length, 5);
  assert.equal(rows.map((r) => r.id).join(","),
    "vl_estrenos,vl_episodios,vl_top_peliculas,vl_top_series,vl_series");
  for (const r of rows) {
    assert.ok(r.items.length > 0, r.id);
    assert.ok(r.items.every((i) => /^[A-Za-z0-9._~-]{1,128}$/.test(i.id)), r.id);
    assert.ok(r.items.every((i) => i.poster && i.poster.startsWith("https://verenlatino.online/")), r.id);
  }
  assert.ok(rows[0].items.some((i) => i.id === "vl.movie.2176"));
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

test("browse: pagination con cursor de la fila de episodios", async () => {
  const p = await pluginApi();
  const first = await p.browse("vl_estrenos", null);
  assert.ok(first.items.length);
  assert.ok(first.next);
  const page2 = await p.browse("vl_episodios", "24");
  assert.equal(page2.items.length, 24);
  assert.equal(page2.next, "48");
  assert.ok(page2.items.every((i) => i.poster));
});

test("episodes: refs de temporada y episodio", async () => {
  const ep = await (await pluginApi()).episodes("vl.series.2129");
  assert.equal(ep.series.title, "El Oso");
  assert.ok(ep.episodes.length >= 2);
  assert.equal(ep.episodes[0].ref, "vl.series.2129.4.8");
});

test("resolve Verenlatino: receta JRLE con post_id y página de la ficha", async () => {
  const s = await (await pluginApi()).resolve("vl.movie.2176");
  assert.equal(s.external.protocol, "juanresolve-local");
  assert.equal(s.external.resolver, "com.juanresolve.localengine");
  const payload = JSON.parse(s.external.ref);
  assert.equal(payload.engine, "verenlatino");
  assert.equal(payload.post_id, "2176");
  assert.equal(payload.serie_id, "");
  assert.equal(payload.part, "1");
  assert.equal(payload.server, "nova");
  assert.equal(s.url, undefined);
});

test("resolve Verenlatino episodio: season_num y episode_num en la receta", async () => {
  const s = await (await pluginApi()).resolve("vl.series.2129.4.10");
  const payload = JSON.parse(s.external.ref);
  assert.equal(payload.post_id, "2129");
  assert.equal(payload.serie_id, "2129");
  assert.equal(payload.season_num, "4");
  assert.equal(payload.episode_num, "10");
});

test("resolve Bettix: mp4 firmado directo sin JRLE, caducidad del token", async () => {
  const s = await (await pluginApi()).resolve("btx.movie.299534");
  assert.ok(s.url.startsWith("https://eu.cinebetix.com/api/vod/direct/movie/299534?exp="));
  assert.equal(s.mime, "video/mp4");
  assert.ok(s.expiresInSeconds > 12000 && s.expiresInSeconds <= 14400);
  assert.equal(s.external, undefined);
});

test("resolve Bettix inexistente: not_found honesto", async () => {
  const p = await pluginApi();
  await assert.rejects(() => p.resolve("btx.movie.99999999"), (e) => e.code === "not_found");
});

test("screen y screenEvent: estado bajo el límite de 64 KB y hero con 5 imágenes", async () => {
  const p = await pluginApi();
  assert.equal((await p.screen({})).type.toLowerCase(), "scaffold");
  const out = await p.screenEvent({ name: "open", state: {}, arg: { tab: "inicio" } });
  const st = out.state || out;
  assert.ok(JSON.stringify(st).length < 64000);
  assert.ok(st.hero.length >= 1);
  assert.ok(st.hero.every((h) => h.image && h.ref && h.id));
});
