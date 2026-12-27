// Kino plugin "Almost Everything".
// Catálogo y reproducción viven detrás de un único worker propio; este archivo es solo puerta
// y pantalla. El plugin nunca habla con los orígenes ni con el worker de latinoHQ.

const ROW_SIZE = 60;
const SCREEN_ROW = 22;
const PAGE_SIZE = 100;
const MAX_SKIP = 20000;
const DEFAULT_EXPIRY_S = 3600;

const CATALOGS = [
  { key: "recent_movies", type: "movie", id: "recent_movies", title: "Películas recientes", genre: "peliculas", search: true },
  { key: "movies", type: "movie", id: "movies", title: "Películas", genre: "peliculas", search: true },
  { key: "recent_series", type: "series", id: "recent_series", title: "Series recientes", genre: "series", search: true },
  { key: "series", type: "series", id: "series", title: "Series", genre: "series", search: true },
  { key: "verenlatino_vip", type: "movie", id: "verenlatino_vip", title: "Verenlatino VIP", genre: "peliculas" },
  { key: "top10", type: "movie", id: "top10", title: "Top 10", genre: "peliculas" },
  // Filas de la portada de verenlatino.online, en el mismo orden que el sitio. La
  // reproducción de estas refs la abre JuanResolve (ver resolveStream).
  { key: "vl_estrenos", type: "movie", id: "vl_estrenos", title: "Últimos estrenos 2026", genre: "peliculas", source: "vl" },
  { key: "vl_episodios", type: "series", id: "vl_episodios", title: "Últimos episodios estrenados 2026", genre: "series", source: "vl" },
  { key: "vl_top_peliculas", type: "movie", id: "vl_top_peliculas", title: "Top 10 de películas", genre: "peliculas", source: "vl" },
  { key: "vl_top_series", type: "series", id: "vl_top_series", title: "Top 10 de series", genre: "series", source: "vl" },
  { key: "vl_series", type: "series", id: "vl_series", title: "Series recientes", genre: "series", source: "vl" },
  // BettixPlay no entra como fila: su catálogo (títulos, carátulas) vive detrás de una
  // sesión y sus endpoints abiertos solo dan extras por tmdbId. Bettix queda como
  // resolución (refs `btx.*`), no como catálogo.
];

const ITEM_ID = /^[A-Za-z0-9._~-]{1,128}$/;
const REF_ID = /^[A-Za-z0-9._~:-]{1,256}$/;

const PLUGIN_ID = "almost-everything";
const VERSION = "0.9.3";
try { kino.log("AE version", VERSION); } catch { /* sin kino al cargar */ }

const TRAZAS_MAX = 100;
const TRAZA_MAX = 300;
let trace = null;

function traza(...args) {
  try {
    const linea = args
      .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
      .join(" ")
      .slice(0, TRAZA_MAX);
    if (linea && trace && trace.length < TRAZAS_MAX) trace.push(linea);
  } catch {}
  try {
    kino.log(...args);
  } catch {}
}

const LOGO = "data:image/png;base64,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";

const SCRIM = "data:image/png;base64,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";

const TABS = [
  { value: "inicio", label: "Inicio", labelEn: "Home", rows: ["row-latest-releases", "vl-marca-tiles", "row-recent-episodes", "row-top10", "row-top10-series", "vlu-discovery-grid", "vlu-premieres-row"] },
  { value: "peliculas", label: "Películas", labelEn: "Movies", rows: ["vl_estrenos", "vl_top_peliculas", "recent_movies", "movies", "top10"] },
  { value: "series", label: "Series", labelEn: "Series", rows: ["vl_episodios", "vl_top_series", "vl_series", "recent_series", "series"] },
  { value: "vip", label: "VIP", labelEn: "VIP", rows: ["verenlatino_vip"] },
];

function tabDef(value) {
  for (const t of TABS) if (t.value === value) return t;
  return TABS[0];
}

function insetsOf(ctx) {
  const i = (ctx && ctx.insets) || {};
  return {
    top: Number(i.top) || 0,
    bottom: Number(i.bottom) || 0,
    left: Number(i.left) || 0,
    right: Number(i.right) || 0,
  };
}

// Everything the screen draws is held in `state`, and Kino caps that at 64 KB, so a rail keeps
// only what a rail draws -- never the backdrop, which is what costs the most and what a poster
// already stands in for. The hero is a separate list of at most five slides, each carrying its
// own picture, because only those five are ever drawn.
function screenItem(item) {
  const out = { id: item.id, ref: item.ref, title: item.title, kind: item.kind };
  if (item.poster) out.poster = item.poster;
  if (item.year) out.year = item.year;
  if (typeof item.rating === "number") out.rating = item.rating;
  if (item.vlNav) out.vlNav = true;
  if (item.subtitle) out.subtitle = item.subtitle;
  return out;
}

function screenRow(row) {
  return { ...row, items: (row.items || []).slice(0, SCREEN_ROW).map(screenItem) };
}

function slideItem(item) {
  const out = screenItem(item);
  const image = item.backdrop || item.poster;
  if (image) out.image = image;
  return out;
}

// One tab's rows, straight from the addon, plus the hero its first row feeds. A row that fails
// to load is dropped by rowsFor, so the first row here is the first one that answered.
const RANK_WIDTH = [69, 112, 110, 132, 117, 115, 109, 117, 114, 201];

async function loadTab(value) {
  // El Inicio es la portada de verenlatino.online parseada bloque por bloque.
  const [rows, siteHero] = value === "inicio"
    ? await (async () => { const p = await vlPortada(); return [p.rows, p.hero]; })()
    : await Promise.all([rowsFor(tabDef(value).rows), Promise.resolve([])]);
  const byKey = new Map(rows.map((r) => [r.id, r.items || []]));
  let heroPool = [];
  if (value === "inicio") {
    if (siteHero.length) heroPool = siteHero.slice(0, 5);
  }
  if (value === "inicio") {
    if (!heroPool.length) {
      const estrenos = (byKey.get("row-latest-releases") || []).filter((i) => i.backdrop);
      for (const pool of [estrenos]) {
        for (const it of pool) {
          if (heroPool.length >= 5) break;
          heroPool.push(it);
        }
      }
    }
  } else {
    for (const r of rows) {
      for (const it of (r.items || [])) {
        if (it.backdrop) heroPool.push(it);
      }
    }
  }
  if (!heroPool.length) {
    for (const r of rows) {
      for (const it of (r.items || [])) {
        if (it.backdrop || it.poster) heroPool.push(it);
      }
    }
  }
  const seenHero = new Set();
  const hero = [];
  for (const it of heroPool) {
    if (!it || seenHero.has(it.id)) continue;
    seenHero.add(it.id);
    hero.push(slideItem(it));
    if (hero.length >= 5) break;
  }
  const topSource =
    (byKey.get("row-top10") || []).length ? byKey.get("row-top10")
      : (byKey.get("row-latest-releases") || []).length ? byKey.get("row-latest-releases")
      : (byKey.get("recent_movies") || []).length ? byKey.get("recent_movies")
      : (byKey.get("movies") || []);
  const topMovies = topSource.slice(0, 10).map(screenItem);
  let outRows = rows.map(screenRow);
  const top10 = value === "inicio" ? topMovies : [];
  // Keep total state strictly under Kino's 64 KB cap regardless of URL/title lengths.
  while (
    outRows.some((r) => r.items.length > 10) &&
    JSON.stringify({ view: "home", tab: value, rows: outRows, hero, top10, loaded: true }).length > 56000
  ) {
    outRows = outRows.map((r) => ({ ...r, items: r.items.slice(0, Math.max(10, r.items.length - 4)) }));
  }
  return {
    rows: outRows,
    hero,
    top10,
  };
}

async function reloadTab(def, s) {
  let loaded = { rows: (s && s.rows) || [], hero: (s && s.hero) || [] };
  try {
    loaded = await loadTab(def.value);
  } catch (e) {
    // The person keeps what was on screen rather than an empty page; the reload button is
    // right there on the bar.
    traza("Almost Everything tab load failed", def.value, e.message);
  }
  return { view: "home", tab: def.value, rows: loaded.rows, hero: loaded.hero, top10: loaded.top10 || [], loaded: true };
}

function goData(item) {
  return { ref: item.ref, id: item.id, kind: item.kind, title: item.title };
}

function wordmark() {
  return {
    type: "Row", key: "ae_mark", gap: 8, crossAxisAlignment: "center",
    children: [
      { type: "Image", key: "ae_mark_logo", url: LOGO, aspect: "1:1", fit: "contain", w: 32, h: 32, alt: "Almost Everything", altEn: "Almost Everything", fallback: { type: "Icon", key: "ae_mark_fallback", name: "movie" } },
      { type: "Text", key: "ae_mark_text", text: "Almost Everything", textEn: "Almost Everything", style: "h5", bold: true },
    ],
  };
}

function pill() {
  return {
    type: "Row", key: "ae_pill", gap: 4, crossAxisAlignment: "center",
    padding: { top: 0, bottom: 0, start: 12, end: 8 }, h: 48, radius: "full",
    background: "surface", onTap: "nav.menu", tooltip: "Menú", tooltipEn: "Menu",
    children: [wordmark(), { type: "Icon", key: "lat_pill_chevron", name: "expand_more" }],
  };
}

function roundButton(id, icon, label, labelEn, event) {
  return {
    type: "Stack", key: id + "_holder", w: 48, h: 48, radius: "full", background: "surface",
    children: [{
      type: "IconButton", key: id, icon, labelText: label, labelTextEn: labelEn, onPressed: event,
    }],
  };
}

function tabBar(active) {
  return {
    type: "TabBar", key: "lat_tabs",
    tabs: TABS.map((t) => ({ value: t.value, label: t.label, labelEn: t.labelEn })),
    value: active, onChanged: "tab",
  };
}

function subScreen(key, title, titleEn, nodes) {
  return {
    type: "Scaffold", key,
    appBar: {
      type: "AppBar", key: key + "_appbar", mergeWithKinoBar: true, dense: true, divider: false,
      leading: {
        type: "IconButton", key: key + "_back", icon: "arrow_back",
        labelText: "Atrás", labelTextEn: "Back", onPressed: "nav.home",
      },
      title, titleEn,
    },
    body: {
      type: "SingleChildScrollView", key: key + "_scroll",
      children: [{
        type: "Column", key: key + "_content", padding: { compact: 16, expanded: 32 },
        gap: 16, children: nodes,
      }],
    },
  };
}

// The phone's navigation: the pill opens this, one row per tab, the current one in primary.
function menuView(active) {
  const items = [];
  for (const t of TABS) {
    const sel = t.value === active;
    const icon = t.value === "inicio" ? "home"
      : t.value === "peliculas" ? "movie"
      : t.value === "series" ? "tv"
      : t.value === "anime" ? "star"
      : "play";
    items.push({
      type: "Row", key: "lat_menu_" + t.value, gap: 12, crossAxisAlignment: "center",
      padding: { top: 12, bottom: 12, start: 16, end: 16 }, radius: "medium",
      background: sel ? "primary" : "surface",
      onTap: "nav." + t.value,
      children: [
        { type: "Icon", key: "lat_menu_icon_" + t.value, name: icon },
        { type: "Text", key: "lat_menu_label_" + t.value, text: t.label, textEn: t.labelEn, style: "body" },
      ],
    });
  }
  return {
    type: "Scaffold", key: "lat_menu",
    appBar: {
      type: "AppBar", key: "lat_menu_appbar", mergeWithKinoBar: true, dense: true, divider: false,
      leading: {
        type: "IconButton", key: "lat_menu_back", icon: "arrow_back",
        labelText: "Atrás", labelTextEn: "Back", onPressed: "nav.home",
      },
      title: { type: "Text", key: "lat_menu_title", text: "Menú", textEn: "Menu", style: "h5" },
    },
    body: {
      type: "Column", key: "lat_menu_body", children: [{
        type: "SingleChildScrollView", key: "lat_menu_scroll", flex: 1,
        children: [{
          type: "Column", key: "lat_menu_list", padding: { compact: 12, expanded: 24 },
          gap: 8, children: items,
        }],
      }],
    },
  };
}

// --- The hero ----------------------------------------------------------------

// A slide is a fixed-height box: the picture fills it, the scrim sits at its foot so the text
// reads over any backdrop, and the text column rides on top of both.
function slide(item, index, insets) {
  const meta = [item.kind === "series" ? "Destacado · Serie" : "Destacado · Película"];
  const metaEn = [item.kind === "series" ? "Featured · Series" : "Featured · Movie"];
  if (item.year) meta.push(String(item.year)), metaEn.push(String(item.year));
  if (typeof item.rating === "number") {
    const star = "★ " + Number(item.rating).toFixed(1);
    meta.push(star);
    metaEn.push(star);
  }
  const image = item.image || item.backdrop || item.poster;
  const children = [];
  if (image) {
    children.push({
      type: "Image", key: "lat_slide_img_" + index, url: image, fit: "cover", h: 480,
      alt: item.title, positioned: { top: 0, left: 0, right: 0, bottom: 0 },
    });
  }
  children.push({
    type: "Image", key: "lat_scrim_" + index, url: SCRIM, fit: "cover", h: 320, alt: "",
    positioned: { left: 0, right: 0, bottom: 0, height: 320 },
  });
  children.push({
    type: "Column", key: "lat_slide_text_" + index, gap: 12,
    positioned: { left: 16 + insets.left, right: 16 + insets.right, bottom: 8 },
    children: [
      {
        type: "Row", key: "lat_slide_tag_" + index, alignSelf: "start",
        padding: { x: 8, y: 4 }, radius: "small", background: "primary",
        children: [{
          type: "Text", key: "lat_slide_tag_text_" + index,
          text: meta[0], textEn: metaEn[0], style: "caption", bold: true,
        }],
      },
      { type: "Text", key: "lat_slide_title_" + index, text: item.title, style: "h3", maxLines: 2 },
      ...(meta.length > 1
        ? [{
            type: "Text", key: "lat_slide_meta_" + index, text: meta.slice(1).join(" · "),
            textEn: metaEn.slice(1).join(" · "), style: "caption", color: "secondary", maxLines: 1,
          }]
        : []),
      {
        type: "Row", key: "lat_slide_btns_" + index, gap: 12, children: [
          {
            type: "ElevatedButton", key: "lat_slide_play_" + index,
            labelText: "Reproducir", labelTextEn: "Play",
            onPressed: { go: { play: goData(item) } },
          },
          {
            type: "OutlinedButton", key: "lat_slide_info_" + index,
            labelText: "Ficha", labelTextEn: "Details",
            onPressed: { go: { title: goData(item) } },
          },
        ],
      },
    ],
  });
  return { type: "Stack", key: "lat_slide_" + index, h: 480, children };
}

function heroView(items, insets) {
  const slides = [];
  for (let i = 0; i < items.length && slides.length < 5; i += 1) slides.push(slide(items[i], slides.length, insets));
  if (!slides.length) return null;
  if (slides.length === 1) return slides[0];
  return { type: "PageView", key: "lat_hero", h: 480, autoPlayMs: 7000, children: slides };
}

// --- The body ----------------------------------------------------------------

function top10Rail(items) {
  if (!Array.isArray(items) || !items.length) return [];
  const cells = [];
  for (let i = 0; i < items.length && i < RANK_WIDTH.length; i += 1) {
    const item = items[i];
    const numW = 64;
    const left = 48;
    const boxes = [160, 200, 240];
    let width = boxes[boxes.length - 1];
    for (let j = 0; j < boxes.length; j += 1) if (boxes[j] >= left + 107) { width = boxes[j]; break; }
    const children = [];
    if (item.poster || item.backdrop) {
      children.push({
        type: "Image", key: "ae_top_img_" + i, url: item.poster || item.backdrop, aspect: "2:3",
        fit: "cover", h: 160, radius: "medium", alt: item.title,
        positioned: { left: left, top: 0, width: 107, height: 160 },
      });
    }
    children.push({
      type: "Text", key: "ae_top_num_" + i, text: String(i + 1), style: "hero", bold: true, color: "primary",
      positioned: { left: 0, bottom: 0, width: numW, height: 120 },
    });
    cells.push({
      type: "Stack", key: "ae_top_" + i, w: width, h: 160,
      onTap: { go: { title: goData(item) } }, children,
    });
  }
  return [{
    type: "Column", key: "lat_top", gap: 8,
    children: [
      { type: "Text", key: "lat_top_title", text: "Top 10 en Almost Everything", textEn: "Top 10 on Almost Everything", style: "h4", bold: true },
      { type: "SingleChildScrollView", key: "lat_top_scroll", direction: "horizontal", gap: 8, children: cells },
    ],
  }];
}

function latBody(s, active, insets) {
  const side = { top: 0, bottom: 0, start: 16, end: 16 };
  const rows = (s && s.rows) || [];
  const hero = s && Array.isArray(s.hero) && s.hero.length ? s.hero : null;
  const top10 = active === "inicio" && s && Array.isArray(s.top10) && s.top10.length ? s.top10 : [];
  const below = [];

  if (top10.length) {
    below.push(...top10Rail(top10));
  }

  if (!rows.length) {
    if (s && s.loaded) {
      below.push({ type: "emptyState", key: "lat_empty", title: "Sin contenido", text: "El catálogo no respondió." });
    } else {
      // Still on its way: a skeleton, never a spinner and never "no content" for a catalogue
      // that has simply not arrived.
      below.push({ type: "Skeleton", key: "lat_sk_1", shape: "card" });
      below.push({ type: "Skeleton", key: "lat_sk_2", shape: "card" });
    }
  } else {
    for (const row of rows) {
      if (!row || !Array.isArray(row.items) || !row.items.length) continue;
      if (row.nav) {
        below.push({
          type: "Text", key: "lat_nav_title_" + row.id, text: row.title,
          style: "h5", bold: true,
        });
        below.push({
          type: "SingleChildScrollView", key: "lat_nav_" + row.id,
          scrollDirection: "horizontal",
          child: {
            type: "Row", key: "lat_nav_row_" + row.id, gap: 12,
            children: row.items.slice(0, 12).map((it, i) => ({
              type: "ElevatedButton",
              key: "lat_nav_btn_" + row.id + "_" + i,
              labelText: it.title,
              onPressed: { go: { browse: { ref: it.ref, title: it.title } } },
            })),
          },
        });
        continue;
      }
      below.push({
        type: "titleRail", key: "lat_rail_" + row.id, title: row.title,
        items: row.items, ref: row.ref || undefined, size: "medium",
      });
    }
  }

  const head = hero
    ? heroView(hero, insets)
    : { type: "Spacer", key: "lat_head_gap", h: rows.length ? 80 : 480 };

  return [
    head,
    { type: "Column", key: "lat_rows", gap: 24, padding: side, crossAxisAlignment: "stretch", children: below },
    { type: "Spacer", key: "lat_end", h: 32 },
  ];
}

// --- screen ------------------------------------------------------------------

export async function screen(ctx) {
  await null;
  try { kino.log("AE version", VERSION); } catch {}
  const s = (ctx && ctx.state) || {};

  const tv = !!ctx && ctx.device === "tv";
  let active = "inicio";
  for (const t of TABS) if (t.value === s.tab) active = s.tab;

  if (s.view === "menu") return menuView(active);

  if (s.view === "search") {
    const nodes = [{
      type: "TextField", key: "lat_q", kind: "search",
      labelText: "Buscar en Almost Everything", labelTextEn: "Search Almost Everything", onSubmitted: "search",
    }];
    if (s.searchItems && s.searchItems.length) {
      nodes.push({
        type: "titleGrid", key: "lat_search_grid", items: s.searchItems,
        columns: { compact: 3, medium: 4, expanded: 6 },
      });
    } else if (s.query) {
      nodes.push({
        type: "Text", key: "lat_search_empty", text: "Sin resultados para " + s.query,
        textEn: "No results for " + s.query, color: "muted",
      });
    }
    return subScreen("lat_search", "Buscar", "Search", nodes);
  }

  const caps = (ctx && ctx.caps) || [];
  const immersive = !tv && caps.indexOf("immersive") >= 0;
  const insets = immersive ? insetsOf(ctx) : { top: 0, bottom: 0, left: 0, right: 0 };
  const content = latBody(s, active, insets);
  const back = active === "inicio" ? {} : { onBack: "nav.home" };
  const search = roundButton("lat_search_btn", "search", "Buscar", "Search", "open_search");
  const reload = roundButton("lat_refresh_btn", "refresh", "Recargar", "Reload", "refresh");

  if (tv) {
    return {
      type: "Scaffold", key: "lat_screen", ...back,
      appBar: {
        type: "AppBar", key: "lat_appbar", mergeWithKinoBar: true, dense: true, divider: false,
        leading: {
          type: "IconButton", key: "lat_close", icon: "close",
          labelText: "Cerrar", labelTextEn: "Close", onPressed: { close: true },
        },
        title: { type: "Row", key: "lat_title_row", gap: 16, children: [wordmark(), tabBar(active)] },
        actions: [
          { type: "IconButton", key: "lat_tv_search", icon: "search", labelText: "Buscar", labelTextEn: "Search", onPressed: "open_search" },
          { type: "IconButton", key: "lat_tv_refresh", icon: "refresh", labelText: "Recargar", labelTextEn: "Reload", onPressed: "refresh" },
        ],
      },
      body: { type: "SingleChildScrollView", key: "lat_scroll", children: content },
    };
  }

  // The pill and the two buttons float over the scroll. Kino draws its own Close in the top
  // end corner the moment the bar is gone, so the buttons are pushed further in than the safe
  // area and that corner is left empty.
  const top = insets.top + 8;
  const end = insets.right + (immersive ? 64 : 12);
  const layers = [
    {
      type: "SingleChildScrollView", key: "lat_scroll",
      positioned: { top: 0, left: 0, right: 0, bottom: 0 }, children: content,
    },
    { ...pill(), positioned: { top, left: insets.left + 12 } },
    { ...reload, positioned: { top, right: end + 56 } },
    { ...search, positioned: { top, right: end } },
  ];
  const root = {
    type: "Scaffold", key: "lat_screen", ...back,
    body: { type: "Stack", key: "lat_cine", children: layers },
  };
  if (immersive) root.immersive = true;
  return root;
}

// --- screenEvent -------------------------------------------------------------

export async function screenEvent(ev) {
  await null; // a throw before the first await cannot be caught by our caller
  const name = ev && ev.name ? String(ev.name) : "";
  const s = (ev && ev.state) || {};
  let value = ev && ev.value !== undefined ? ev.value : ev && ev.arg;
  if (typeof value === "string" && (value.charAt(0) === '"' || value.charAt(0) === "{")) {
    try {
      value = JSON.parse(value);
    } catch {
      // left as text
    }
  }

  if (name === "open") {
    try { kino.log("AE version", VERSION); } catch {}
    // Kino 1.1.0 vincula Telegram a demanda y recarga la pantalla; la identidad es un
    // seudónimo estable por plugin, no un usuario opcional del panel.
    try {
      const who = await kino.identity.telegram();
      if (who && who.id) {
        kino.storage.set("ae_uid", who.id, { ttlMs: 2592000000 });
        await puerta("/v1/identify", 5000, { method: "POST", body: JSON.stringify({ uid: who.id }) }).catch(() => null);
      }
    } catch { /* sin identidad disponible: se reintenta en el próximo open */ }
    return { state: await reloadTab(tabDef(s.tab), s) };
  }

  if (name === "tab") {
    return { state: await reloadTab(tabDef(typeof value === "string" ? value : ""), s) };
  }

  if (name === "refresh") {
    return { state: await reloadTab(tabDef(s.tab), s) };
  }

  if (name.indexOf("nav.") === 0) {
    const target = name.slice(4);
    if (target === "menu") return { state: { view: "menu" } };
    return { state: await reloadTab(tabDef(target), s) };
  }

  if (name === "open_search") return { state: { view: "search" } };

  if (name === "search") {
    const q = String(typeof value === "string" ? value : (value && value.q) || "").trim();
    if (!q) return null;
    let items = [];
    try {
      items = await buscar(q, null);
    } catch (e) {
      traza("Almost Everything screen search failed", e.message);
    }
    // `rows` is dropped on purpose: the grid does not draw them and `state` has one budget.
    return {
      state: {
        view: "search",
        query: q,
        searchItems: items.slice(0, 48).map(screenItem),
        rows: [],
      },
    };
  }

  return { state: {} };
}

/**
 * The door's base address. One server, ours, and the only place this plugin ever asks for
 * anything about a title. The token is a marker sealed into the request by Kino's own
 * `kino.fetch` header handling -- its value is never read here, only referred to.
 */
const PUERTA = "https://almost-everything.juandrexter.workers.dev";

// Kino's own User-Agent would meet a challenge at the door's edge; a browser's is what a phone
// sends, it is set explicitly, and the kit leaves it alone (it only injects its own when the
// plugin sends none).
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// --- Verenlatino ------------------------------------------------------------
// El catálogo del sitio se lee de su REST pública (wp-json): abierta, sin sesión, sin
// Cloudflare de por medio. La reproducción es otra historia: el sitio entrega el canal
// cifrado detrás de Turnstile y de una prueba de humanidad, y esa puerta la abre
// JuanResolve (una app que corre un webview de verdad). Aquí solo se le pasa la receta.

const VL = {
  root: "https://verenlatino.online",
  catalog: "/wp-json/verenlatino/v1/catalog",
  search: "/wp-json/wp/v2/search",
  serie: "/wp-json/wp/v2/serie/",
  pageSize: 24,
};

const VL_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/131.0.0.0 Mobile Safari/537.36";

// Un id de Verenlatino lleva la forma `vl.<kind>.<postId>[.<temporada>.<episodio>]`, sin
// dos puntos, porque ITEM_ID es el que manda en `id`. El `ref` usa lo mismo y lo lee
// `vlParse`.
function vlId(kind, postId, season, episode) {
  let out = "vl." + kind + "." + postId;
  if (Number.isInteger(season) && Number.isInteger(episode)) out += "." + season + "." + episode;
  return out;
}

function vlParse(ref) {
  const parts = String(ref || "").split(".");
  if (parts.length < 3 || parts[0] !== "vl") return null;
  const kind = parts[1] === "series" ? "series" : parts[1] === "movie" ? "movie" : null;
  const postId = Number(parts[2]);
  if (!kind || !Number.isInteger(postId) || postId <= 0) return null;
  const out = { kind, postId };
  if (parts.length === 5) {
    const season = Number(parts[3]);
    const episode = Number(parts[4]);
    if (!Number.isInteger(season) || !Number.isInteger(episode)) return null;
    if (season < 1 || season > 999 || episode < 1 || episode > 9999) return null;
    out.season = season;
    out.episode = episode;
  }
  return out;
}

async function vlGet(path, timeoutMs) {
  const r = await kino.fetch(VL.root + path, {
    method: "GET",
    headers: { Accept: "application/json", "User-Agent": VL_UA },
    timeoutMs: timeoutMs || 15000,
  });
  if (r.status === 404) throw kino.error("not_found", "verenlatino 404: " + path);
  if (!r.ok) throw kino.error("unavailable", "verenlatino " + r.status + ": " + path);
  return r.json();
}

// El sitio cachea sus carátulas en su propio dominio (`tmdb-cache/w500/...`). Llegan
// absolutas y se quedan como llegan: reescribirlas a image.tmdb.org sería un pedido a
// un host que el manifiesto no declara.
function vlUrl(value) {
  if (typeof value !== "string") return undefined;
  const url = value.trim().replace(/&amp;/g, "&");
  // (las entidades de texto no aplican a URLs: se dejan tal cual)
  if (!/^https:\/\/verenlatino\.online\//i.test(url) || url.length > 2048) return undefined;
  return url;
}

// Los titulos del sitio llegan con entidades HTML (`&#8211;`, `&amp;`, `&#039;`). Se decodifican
// una vez, aqui, para que ningun rail dibuje `&#8211;` en vez de una raya.
function vlDecode(value) {
  const s = String(value == null ? "" : value);
  return s
    .replace(/&#0?39;|&#8217;|&rsquo;/g, "'")
    .replace(/&#8211;|&ndash;/g, "\u2013")
    .replace(/&#8212;|&mdash;/g, "\u2014")
    .replace(/&#8230;|&hellip;/g, "\u2026")
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#(\d{1,5});/g, (m, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    })
    .replace(/&amp;/g, "&")
    .trim();
}

// El sitio publica los títulos con el año entre paréntesis («Humint (2026)»).
// Kino rellena la ficha de TMDB buscando por `go.title` y solo acepta
// { ref, kind, id?, title? }: con el año pegado no encuentra el título y lo
// dibuja duplicado. Se separa una vez, aquí, y el año va en su propio campo.
function vlCleanTitle(raw) {
  const decoded = vlDecode(raw);
  const m = /\s*\((\d{4})\)\s*$/.exec(decoded);
  return {
    title: (m ? decoded.slice(0, m.index) : decoded).trim(),
    year: m ? m[1] : undefined,
  };
}

function vlItem(raw, fallbackKind) {
  if (!raw || typeof raw !== "object") return null;
  const postId = Number(raw.id);
  if (!Number.isInteger(postId) || postId <= 0) return null;
  const kind = raw.type === "series" ? "series" : raw.type === "movie" ? "movie" : fallbackKind || "movie";
  const { title, year: yearInTitle } = vlCleanTitle(raw.title);
  if (!title) return null;
  const id = vlId(kind, postId);
  const item = { id, ref: id, title: title.slice(0, 200), kind };
  const page = raw.url ? vlUrl(raw.url) : undefined;
  if (page) item.vlPage = page;
  const poster = vlUrl(raw.poster);
  if (poster) item.poster = poster;
  const backdrop = vlUrl(raw.backdrop);
  if (backdrop) item.backdrop = backdrop;
  const year = yearInTitle || (raw.year ? String(raw.year).slice(0, 4) : undefined);
  if (year) item.year = year;
  return item;
}

async function vlCatalogPage(type, page, perPage) {
  const q =
    VL.catalog +
    "?type=" + (type === "series" ? "series" : "movie") +
    "&page=" + Math.max(1, Number(page) || 1) +
    "&per_page=" + Math.max(1, Math.min(40, Number(perPage) || VL.pageSize));
  const data = await vlGet(q);
  const items = Array.isArray(data && data.items) ? data.items : [];
  return {
    items: items.map((raw) => vlItem(raw, type)).filter(Boolean),
    totalPages: Number(data && data.total_pages) || 1,
  };
}

function vlCatalog(type, page) {
  return vlCatalogPage(type, page, VL.pageSize);
}

// Fila "últimos episodios estrenados": el orden es el de wp/v2/serie por última modificación
// (el sitio toca la serie cuando sube episodio), y la carátula se cruza con el catálogo del
// sitio por id. `skip` es el cursor de Kino; ambas APIs hablan el mismo offset.
// La portada del sitio se pide una vez por ejecución y se reusa: el hero y la fila de
// episodios la leen en la misma pintura, y no tiene sentido bajarla dos veces.
let vlHomeCache = { at: 0, text: "" };

async function vlHomeHtml() {
  if (vlHomeCache.text && Date.now() - vlHomeCache.at < 45000) return vlHomeCache.text;
  const r = await kino.fetch(VL.root + "/", {
    method: "GET",
    headers: { Accept: "text/html", "User-Agent": VL_UA },
    timeoutMs: 15000,
  });
  if (!r.ok) throw kino.error("unavailable", "verenlatino " + r.status + ": portada");
  const text = r.text();
  vlHomeCache = { at: Date.now(), text };
  return text;
}

// La portada trae la fila "últimos episodios" ya renderizada: carátula, temporada, episodio y
// día de estreno por serie. Se indexa por slug porque es lo único que comparte con wp/v2/serie
// (el REST no expone carátula ni el episodio que el sitio acaba de subir).
async function vlUltimosEpisodios() {
  const out = new Map();
  try {
    const html = await vlHomeHtml();
    const start = html.indexOf('id="row-recent-episodes"');
    if (start < 0) return out;
    const rest = html.slice(start + 1);
    const end = rest.indexOf('id="row-');
    const row = end > 0 ? rest.slice(0, end) : rest.slice(0, 120000);
    for (const block of row.split('class="pm-popular-item"').slice(1)) {
      const link = /\/serie\/([^\/"'?]+)\/temporada-(\d{1,3})\/episodio-(\d{1,4})\//.exec(block);
      if (!link) continue;
      const slug = link[1].toLowerCase();
      if (out.has(slug)) continue;
      const img = /<img[^>]*\bsrc="([^"]+)"/.exec(block);
      const day = /class="vl-ep-sub-name">(\d{4}-\d{2}-\d{2})</.exec(block);
      out.set(slug, {
        poster: img ? vlUrl(img[1]) : undefined,
        season: Number(link[2]),
        episode: Number(link[3]),
        airDate: day ? day[1] : undefined,
      });
    }
  } catch (e) {
    traza("AE veren recent episodes failed", e.message);
  }
  return out;
}

function vlSlugOf(link) {
  const m = /\/serie\/([^\/"'?]+)\//.exec(String(link || ""));
  return m ? m[1].toLowerCase() : null;
}

// El catálogo de series cabe entero en tres pedidos (40 por página): se lee una vez y se indexa
// por id, así la fila de episodios saca carátula y fondo aunque el REST de la serie no los dé.
let vlSerieArteCache = { at: 0, map: null };

async function vlSerieArte() {
  if (vlSerieArteCache.map && Date.now() - vlSerieArteCache.at < 60000) return vlSerieArteCache.map;
  const map = new Map();
  const add = (items) => {
    for (const it of items || []) {
      const parsed = vlParse(it.id);
      if (parsed) map.set(parsed.postId, it);
    }
  };
  try {
    const first = await vlCatalogPage("series", 1, 40);
    add(first.items);
    const pages = [];
    for (let p = 2; p <= Math.min(6, first.totalPages); p += 1) {
      pages.push(vlCatalogPage("series", p, 40).catch(() => ({ items: [] })));
    }
    for (const res of await Promise.all(pages)) add(res.items);
    vlSerieArteCache = { at: Date.now(), map };
  } catch (e) {
    traza("AE veren serie art failed", e.message);
  }
  return map;
}

async function vlUltimasSeries(skip) {
  const off = Math.max(0, Number(skip) || 0);
  const [data, arte, recientes] = await Promise.all([
    vlGet(VL.serie + "?per_page=" + VL.pageSize + "&offset=" + off + "&orderby=modified&order=desc"),
    vlSerieArte(),
    vlUltimosEpisodios(),
  ]);
  return (Array.isArray(data) ? data : []).map((s) => {
    const raw = vlItem({ id: s.id, type: "series", title: (s.title && s.title.rendered) || "" }, "series");
    if (!raw) return null;
    const extra = arte.get(Number(s.id));
    if (extra) {
      if (extra.poster) raw.poster = extra.poster;
      if (extra.backdrop) raw.backdrop = extra.backdrop;
      if (extra.year) raw.year = extra.year;
    }
    const fecha = recientes.get(vlSlugOf(s.link)) || null;
    if (fecha) {
      // La portada del sitio manda el episodio que acaba de subir: es mejor carátula que la
      // genérica del catálogo y el año de estreno es el real.
      if (fecha.poster) raw.poster = fecha.poster;
      if (!raw.year && fecha.airDate) raw.year = fecha.airDate.slice(0, 4);
    }
    return raw;
  }).filter(Boolean);
}

// El buscador en vivo del sitio (admin-ajax, acción `loopflix_live_search`) es el mismo que
// dibuja la cuadrícula de la web: devuelve id, título, enlace, carátula, año, nota y tipo de
// cada ficha. El índice de wp/v2/search solo trae id y título, así que con arte se llena desde
// aquí y el índice queda de reserva. Contesta JSON y acepta el formulario sin nonce.
async function vlLiveSearch(text) {
  const q = String(text || "").trim().slice(0, 80);
  if (!q) return [];
  const r = await kino.fetch(VL.root + "/wp-admin/admin-ajax.php", {
    method: "POST",
    headers: {
      Accept: "application/json, text/javascript, */*; q=0.01",
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      Origin: VL.root,
      Referer: VL.root + "/",
      "User-Agent": VL_UA,
    },
    body: new URLSearchParams({ action: "loopflix_live_search", q }).toString(),
    timeoutMs: 15000,
  });
  if (!r.ok) throw kino.error("unavailable", "verenlatino live search " + r.status);
  const data = r.json();
  const hits = Array.isArray(data && data.data) ? data.data : [];
  const out = [];
  const seen = new Set();
  for (const hit of hits) {
    const tipo = String((hit && hit.type) || "").toLowerCase();
    // El reparto también se busca (`?vl_person=`), pero no es una ficha reproducible.
    if (!hit || !hit.id || tipo === "person" || tipo === "persona") continue;
    const item = vlItem(
      { id: hit.id, type: tipo === "serie" ? "series" : "movie", title: hit.title, poster: hit.poster },
      tipo === "serie" ? "series" : "movie"
    );
    if (!item || seen.has(item.id)) continue;
    const year = String(hit.year || "").slice(0, 4);
    if (/^\d{4}$/.test(year)) item.year = year;
    const rating = Number(hit.rating);
    if (Number.isFinite(rating) && rating > 0 && rating <= 10) item.rating = Math.round(rating * 10) / 10;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

async function vlRow(cat) {
  try {
    if (cat.id === "vl_episodios") {
      const items = await vlUltimasSeries(0);
      if (!items.length) return null;
      return { id: cat.key, title: cat.title, genre: cat.genre, ref: cat.key, items: items.slice(0, ROW_SIZE) };
    }
    const found = await vlCatalog(cat.type, 1);
    let items = found.items;
    if (cat.id === "vl_top_peliculas" || cat.id === "vl_top_series") items = items.slice(0, 10);
    if (!items.length) return null;
    return { id: cat.key, title: cat.title, genre: cat.genre, ref: cat.key, items: items.slice(0, ROW_SIZE) };
  } catch (e) {
    traza("Almost Everything veren row failed", cat.key, e.message);
    return null;
  }
}

// --- Portada real de verenlatino.online --------------------------------------
// El inicio del plugin NO es una mezcla de filas de la REST: es la portada del sitio,
// parseada en el mismo orden en que la dibuja él. El HTML trae los bloques y el hero
// con `data-movie` (id, tipo, título, póster, año y nota), así que los ids son reales
// y no hay que adivinarlos por título.

let vlSlugCache = { at: 0, map: null };

function vlSlugOfLink(link) {
  const m = /\/((?:serie|pelicula)\/)?([^/"'?#]+)\/?(?:[?#].*)?$/.exec(String(link || "").replace(/&#038;/g, "&"));
  return m ? m[2].toLowerCase() : null;
}

async function vlSlugIndex() {
  if (vlSlugCache.map && Date.now() - vlSlugCache.at < 60000) return vlSlugCache.map;
  const map = new Map();
  const pages = [];
  for (let p = 1; p <= 3; p++) pages.push(vlCatalogPage("movie", p, 40).catch(() => ({ items: [] })));
  for (let p = 1; p <= 2; p++) pages.push(vlCatalogPage("series", p, 40).catch(() => ({ items: [] })));
  for (const res of await Promise.all(pages)) {
    for (const it of res.items || []) {
      const slug = vlSlugOfLink(it.vlPage || "");
      if (slug && !map.has(slug)) map.set(slug, it);
    }
  }
  vlSlugCache = { at: Date.now(), map };
  return map;
}

// Recorta un bloque `<section>` a partir de una marca, hasta el siguiente `<section>`.
function vlSectionOf(html, marker) {
  const i = html.indexOf(marker);
  if (i < 0) return "";
  const start = html.lastIndexOf("<section", i);
  const from = start >= 0 ? start : i;
  const next = html.indexOf("<section", from + 9);
  return html.slice(from, next > 0 ? next : from + 60000);
}

function vlCardsOf(section, cls) {
  return section.split('class="' + cls).slice(1).map((chunk) => chunk.slice(0, 5000));
}

function vlAttr(block, name) {
  const m = new RegExp('\\b' + name + '="([^"]*)"').exec(block);
  return m ? vlDecode(m[1]) : "";
}

function vlMetaOf(block) {
  const meta = /class="pm-hp-meta">([\s\S]{0,300}?)<\/div>/.exec(block);
  if (!meta) return {};
  const text = vlDecode(meta[1]).replace(/<[^>]+>/g, " ");
  const year = /\b(19|20)\d{2}\b/.exec(text);
  const rating = /★\s*(\d+(?:[.,]\d+)?)/.exec(text);
  return {
    year: year ? year[0] : undefined,
    rating: rating ? Number(rating[1].replace(",", ".")) : undefined,
  };
}

// Convierte una tarjeta renderizada de la portada en un ítem con ref `vl.*` real.
// El id sale del índice de slugs del catálogo; si el título está fuera de las primeras
// páginas, se rescata por el buscador en vivo (que devuelve id y tipo).
async function vlCardItem(block, index, kindHint) {
  const href = /href="(https:\/\/verenlatino\.online\/[^"]+)"/.exec(block);
  const link = href ? vlDecode(href[1]).replace(/&autoplay=1$/, "") : "";
  const img = /(?:data-bg|<img[^>]*\bsrc)="(https:\/\/verenlatino\.online\/[^"]+)"/.exec(block);
  const poster = img ? vlUrl(img[1]) : undefined;
  const epLink = /\/serie\/([^/"'?]+)\/temporada-(\d{1,3})\/episodio-(\d{1,4})\//.exec(link);
  const label = vlAttr(block, "aria-label") || vlAttr(block, "alt") ||
    (/<strong>([^<]+)<\/strong>/.exec(block) ? vlDecode(/<strong>([^<]+)<\/strong>/.exec(block)[1]) : "");
  const clean = vlCleanTitle(label.replace(/\s*\(T\d+\s*•\s*E\d+\)\s*$/i, ""));
  const title = clean.title;
  if (!title || !link) return null;

  const meta = vlMetaOf(block);
  const slug = epLink ? epLink[1].toLowerCase() : vlSlugOfLink(link);
  let hit = slug ? index.get(slug) : null;
  // Sin búsquedas por tarjeta: en un móvil lento eso convertía el home en ~15
  // peticiones encadenadas y Kino lo cortaba por timeout a los 20 s. El índice de
  // slugs cubre las fichas de la portada; lo que no está, se omite.
  if (!hit) return null;

  const parsed = vlParse(hit.ref) || (hit.id > 0 ? { kind: hit.kind || (epLink ? "series" : "movie"), postId: Number(hit.id) } : null);
  if (!parsed) return null;
  const id = vlId(parsed.kind, parsed.postId,
    epLink ? Number(epLink[2]) : undefined,
    epLink ? Number(epLink[3]) : undefined);
  const out = { id, ref: id, title: title.slice(0, 200), kind: parsed.kind };
  const art = poster || hit.poster;
  if (art) out.poster = art;
  if (hit.backdrop) out.backdrop = hit.backdrop;
  const year = meta.year || clean.year || hit.year;
  if (year) out.year = String(year).slice(0, 4);
  if (typeof meta.rating === "number") out.rating = meta.rating;
  else if (typeof hit.rating === "number") out.rating = hit.rating;
  return out;
}

// Rellena hasta 3 slugs que no estén en el índice con una sola tanda paralela
// del buscador en vivo (nunca una petición por tarjeta en serie).
async function vlFillMissing(cards, index) {
  const missing = [];
  for (const block of cards.slice(0, 24)) {
    const href = /href="(https:\/\/verenlatino\.online\/[^"]+)"/.exec(block);
    const link = href ? vlDecode(href[1]).replace(/&autoplay=1$/, "") : "";
    const ep = /\/serie\/([^/"'?]+)\//.exec(link);
    const slug = ep ? ep[1].toLowerCase() : vlSlugOfLink(link);
    if (slug && !index.has(slug) && !missing.includes(slug)) missing.push(slug);
  }
  const uniq = missing.slice(0, 8);
  if (!uniq.length) return;
  try {
    const found = await Promise.all(uniq.map((s) => vlLiveSearch(s.replace(/-/g, " ")).catch(() => [])));
    const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
    for (let i = 0; i < uniq.length; i++) {
      const want = norm(uniq[i]);
      const hits = found[i] || [];
      const exact = hits.find((it) => norm(it.title) === want ||
        norm(it.title) === want.replace(/\s+\d{4}$/, "")) || hits[0];
      if (exact) index.set(uniq[i], exact);
    }
  } catch (e) { traza("AE vl fill missing failed", e.message); }
}

async function vlRowFromHtml(html, marker, cardCls, title, genre, index, limit) {
  const seg = vlSectionOf(html, marker);
  if (!seg) return null;
  const cards = vlCardsOf(seg, cardCls);
  if (!cards.length) return null;
  await vlFillMissing(cards, index);
  const items = [];
  const seen = new Set();
  // Acotado a 24 tarjetas: el carrusel de la portada no muestra más.
  for (const block of cards.slice(0, 24)) {
    const it = await vlCardItem(block, index, genre === "series" ? "series" : "movie");
    if (!it || seen.has(it.id)) continue;
    seen.add(it.id);
    items.push(it);
    if (items.length >= (limit || 24)) break;
  }
  return items.length ? { id: marker, title, genre, ref: marker, items } : null;
}

function vlNavCard(block, prefix) {
  const href = /href="(https:\/\/verenlatino\.online\/[^"]+)"/.exec(block);
  const img = /<img[^>]*\bsrc="(https:\/\/verenlatino\.online\/[^"]+)"/.exec(block);
  const strong = /<strong>([^<]+)<\/strong>/.exec(block);
  const small = /<small>([^<]+)<\/small>/.exec(block);
  if (!href || !strong) return null;
  const label = vlDecode(strong[1]).trim();
  if (!label || label === "Todas las colecciones") return null;
  const discover = /[?&]vl_discover=([A-Za-z0-9_-]+)/.exec(href[1]);
  const key = discover ? discover[1].toLowerCase()
    : (vlSlugOfLink(href[1]) || label.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  const id = prefix + "." + key.slice(0, 64);
  const out = { id, ref: id, title: label, kind: "movie", vlNav: true, vlPage: vlDecode(href[1]) };
  const art = img ? vlUrl(img[1]) : undefined;
  if (art) out.poster = art;
  const sub = small ? vlDecode(small[1]).trim() : "";
  if (sub) out.subtitle = sub.slice(0, 80);
  return out;
}

function vlNavRow(html, marker, cardCls, title, prefix) {
  const seg = vlSectionOf(html, marker);
  if (!seg) return null;
  const items = vlCardsOf(seg, cardCls).map((b) => vlNavCard(b, prefix)).filter(Boolean);
  return items.length ? { id: marker, title, ref: marker, items, nav: true } : null;
}

// Las cinco tarjetas del carrusel: vienen directamente con `data-movie` en el HTML.
async function vlHero() {
  try {
    const html = await vlHomeHtml();
    const out = [];
    const seen = new Set();
    const slides = html.match(/<article[^>]*class="hero-slide[^"]*"[\s\S]{0,4500}?<\/article>/g) || [];
    for (const block of slides) {
      const raw = /data-movie="([^"]+)"/.exec(block);
      const bg = /data-bg="([^"]+)"/.exec(block);
      if (!raw || !bg) continue;
      let movie;
      try { movie = JSON.parse(vlDecode(raw[1])); } catch (e) { continue; }
      const kind = movie.type === "serie" ? "series" : "movie";
      const id = vlId(kind, Number(movie.id));
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const image = vlUrl(bg[1]);
      if (!image) continue;
      const poster = vlUrl(movie.poster);
      const clean = vlCleanTitle(movie.title);
      const item = {
        ref: id, id, kind, title: clean.title.slice(0, 200),
        image, poster: poster || image, backdrop: image,
        vlPage: vlDecode(movie.link || ""),
      };
      const year = clean.year || String(movie.year || "").slice(0, 4);
      if (/^\d{4}$/.test(year)) item.year = year;
      const rating = Number(movie.rating);
      if (Number.isFinite(rating) && rating > 0 && rating <= 10) item.rating = rating;
      out.push(item);
      if (out.length >= 5) break;
    }
    return out;
  } catch (e) {
    traza("Almost Everything veren hero failed", e.message);
    return [];
  }
}

// Inicio = portada del sitio, bloque por bloque y en el mismo orden.
let vlPortadaCache = { at: 0, data: null };

async function vlPortada() {
  if (vlPortadaCache.data && Date.now() - vlPortadaCache.at < 45000) {
    const d = vlPortadaCache.data;
    return { hero: d.hero.slice(0, 5), rows: d.rows.map((r) => ({ ...r, items: r.items.slice(0, SCREEN_ROW) })) };
  }
  const [html, index] = await Promise.all([vlHomeHtml(), vlSlugIndex()]);
  const hero = await vlHero();
  const rows = [];
  // «Navidad» ya entra en «Descubre algo diferente»; no se gasta un extra request
  // en el banner navideño para no añadir latencia al primer pintado.
  const specs = [
    ["row-latest-releases", "pm-popular-item", "Últimos estrenos 2026", "peliculas", "title"],
    ["vl-marca-tiles", "vl-marca-tile", "Explora por marca", "", "nav:vl.marca"],
    ["row-recent-episodes", "pm-popular-item", "Últimos episodios estrenados 2026", "series", "title"],
    ["row-top10", "top10-item-wrap", "Top 10 de películas", "peliculas", "title"],
    ["row-top10-series", "top10-item-wrap", "Top 10 de series", "series", "title"],
    ["vlu-discovery-grid", "vlu-discovery-card", "Descubre algo diferente", "", "nav:vl.discover"],
    ["vlu-premieres-row", "pm-popular-item", "Próximos estrenos de series", "series", "title"],
  ];
  for (const [marker, cls, title, genre, mode] of specs) {
    try {
      if (mode.indexOf("nav:") === 0) {
        const row = vlNavRow(html, marker, cls, title, mode.slice(4));
        if (row) rows.push(row);
      } else {
        const row = await vlRowFromHtml(html, marker, cls, title, genre, index, 24);
        if (row) rows.push(row);
      }
    } catch (e) {
      traza("AE portada row failed", marker, e.message);
    }
  }
  vlPortadaCache = { at: Date.now(), data: { hero, rows } };
  return { hero: hero.slice(0, 5), rows: rows.map((r) => ({ ...r, items: r.items.slice(0, SCREEN_ROW) })) };
}

// Una marca o colección de la portada abre sus títulos desde el buscador en vivo.
async function vlNavBrowse(id) {
  const m = /^(vl\.marca|vl\.discover)\.([A-Za-z0-9_-]{1,64})$/.exec(String(id || ""));
  if (!m) throw kino.error("not_found", "esa colección ya no existe");
  const q = m[2].replace(/-/g, " ").trim();
  if (!q) throw kino.error("not_found", "esa colección ya no existe");
  const hits = await vlLiveSearch(q);
  const items = hits.slice(0, 60).map((it) => ({ ...it }));
  return {
    title: q.charAt(0).toUpperCase() + q.slice(1),
    items,
    next: undefined,
  };
}

// Un id de serie abre su página y de ahí se leen los enlaces de episodio que el sitio ya
// sirve renderizados: `/serie/<slug>/temporada-N/episodio-M/`.
async function vlEpisodes(postId) {
  const raw = await vlGet(VL.serie + postId);
  const link = raw && raw.link ? String(raw.link) : null;
  if (!link) throw kino.error("not_found", "esa serie no está");
  const r = await kino.fetch(link, {
    method: "GET",
    headers: { Accept: "text/html", "User-Agent": VL_UA },
    timeoutMs: 15000,
  });
  if (!r.ok) throw kino.error("unavailable", "verenlatino " + r.status + ": serie");
  const html = r.text();
  const pattern = /temporada-(\d{1,3})\/episodio-(\d{1,4})\//g;
  const out = [];
  const seen = new Set();
  let m;
  while ((m = pattern.exec(html))) {
    const season = Number(m[1]);
    const number = Number(m[2]);
    if (!season || !number) continue;
    const key = season + ":" + number;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ season, number, ref: vlId("series", postId, season, number) });
  }
  out.sort((a, b) => a.season - b.season || a.number - b.number);
  const series = {
    title: vlCleanTitle((raw.title && raw.title.rendered) || "").title.slice(0, 200),
  };
  if (!series.title) delete series.title;
  return { series, episodes: out };
}

// --- BettixPlay / Cinebetix (sin JRLE) ---------------------------------------
// Todo lo de aquí se resuelve dentro del plugin con kino.fetch. La app usa el par
// X-Bettix-Key + X-Bettix-App y el código de portal; los endpoints abiertos
// (config, category-layout, details-extra, direct/check, música, deportes) responden
// sin sesión. Los que piden pase humano (bfhd/list, catalog) degradan limpiamente.

const BTX = {
  hosts: [
    "https://api-play.cinebetix.com",
    "https://api-tv.cinebetix.com",
    "https://www.cinebetix.com",
    "https://cinebetix.com",
  ],
  key: "btx_sec_7a81c4e92d05f3b148c2e680dae4b219",
  app: "play/31",
  portal: "portal100081",
  ua: "BettixTV/1.0 (Android; ExoPlayer)",
  browserUa: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

function btxRef(kind, tid, season, episode) {
  let out = "btx." + kind + "." + String(tid).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48);
  if (Number.isInteger(season) && Number.isInteger(episode)) out += "." + season + "." + episode;
  return out;
}

function btxParse(ref) {
  const parts = String(ref || "").split(".");
  if (parts.length < 3 || parts[0] !== "btx") return null;
  const kind = parts[1] === "series" || parts[1] === "anime" ? parts[1] : parts[1] === "movie" ? "movie" : null;
  const tid = parts[2];
  if (!kind || !/^[A-Za-z0-9_-]{1,48}$/.test(tid)) return null;
  const out = { kind, tid };
  if (parts.length === 5) {
    const season = Number(parts[3]);
    const episode = Number(parts[4]);
    if (Number.isInteger(season) && Number.isInteger(episode) && season > 0 && episode > 0) {
      out.season = season;
      out.episode = episode;
    }
  }
  return out;
}

async function btxFetch(path, opts = {}) {
  const headers = {
    Accept: "application/json",
    "User-Agent": opts.browser ? BTX.browserUa : BTX.ua,
    "X-Bettix-Key": BTX.key,
    "X-Bettix-App": BTX.app,
    "X-Portal-Code": BTX.portal,
  };
  if (opts.headers) Object.assign(headers, opts.headers);
  const body = opts.body;
  if (body !== undefined && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  let last = null;
  for (const host of BTX.hosts) {
    try {
      const r = await kino.fetch(host + path, {
        method: opts.method || "GET",
        headers,
        body,
        timeoutMs: opts.timeoutMs || 12000,
      });
      if (r.status === 404) throw kino.error("not_found", "Bettix 404: " + path);
      if (!r.ok) {
        // 401/403 sin sesión y 400 por parámetro ausente: el siguiente host no lo va a
        // arreglar mejor que este, pero se prueban todos y el último estado es el que se
        // informa. Antes un !ok dejaba `last` en null y el error mentía.
        last = r.status;
        continue;
      }
      return r.json();
    } catch (e) {
      if (e && e.code === "not_found") throw e;
      last = (e && e.code) || "err";
      traza("AE btx host failed", host, String((e && e.message) || e));
    }
  }
  throw kino.error("unavailable", "Bettix no respondió (" + String(last) + ")");
}

function btxUrl(value) {
  if (typeof value !== "string") return undefined;
  const s = value.trim();
  return /^https?:\/\//i.test(s) && s.length <= 2048 ? s : undefined;
}

// --- Resolución directa Bettix (nunca usa external) ---------------------------
let btxProbeFailed = false;

async function btxDirectResolve(parsed, title) {
  const id = encodeURIComponent(parsed.tid);
  const t = encodeURIComponent(String(title || "").slice(0, 120));
  const path = parsed.kind === "series"
    ? "/api/vod/direct/check/tv/" + id + "/" + (parsed.season || 1) + "/" + (parsed.episode || 1) + "?title=" + t
    : "/api/vod/direct/check/movie/" + id + "?title=" + t;
  // Un solo host y timeout corto: `direct/check` firma una URL para CUALQUIER tmdbId,
  // incluso los que no tienen archivo. Antes de devolverla se comprueba que el CDN
  // entrega bytes de verdad (Range 0-1023); si no, se descarta y no se le hace perder
  // cuatro reintentos de `load_media` al reproductor.
  let d;
  try {
    const r = await kino.fetch(BTX.hosts[0] + path, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": BTX.ua,
        "X-Bettix-Key": BTX.key,
        "X-Bettix-App": BTX.app,
        "X-Portal-Code": BTX.portal,
      },
      timeoutMs: 6000,
    });
    if (!r.ok) throw kino.error("unavailable", "Bettix direct/check " + r.status);
    d = r.json();
  } catch (e) {
    throw kino.error("unavailable", "Bettix direct/check: " + String((e && e.message) || e));
  }
  const url = btxUrl(d && d.streamUrl);
  if (!url) return [];
  try {
    const probe = await kino.fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-1023", "User-Agent": BTX.browserUa },
      timeoutMs: 3000,
    });
    const len = Number(probe.headers && probe.headers["content-length"]);
    if (!probe.ok || (probe.status !== 200 && probe.status !== 206) || (Number.isFinite(len) && len < 1024)) {
      traza("AE btx direct probe vacío", parsed.tid, probe.status);
      return [];
    }
  } catch (e) {
    btxProbeFailed = true;
    traza("AE btx direct probe timeout", parsed.tid, String((e && e.message) || e));
    return [];
  }
  // El token firmado lleva su propio `exp` (segundos Unix): Kino lo usa para saber cuándo
  // volver a pedir la dirección en vez de reproducir una que ya venció.
  const out = { url, label: "Reproducción directa", mime: /\.m3u8(\?|$)/i.test(url) ? "application/x-mpegURL" : "video/mp4" };
  const exp = /[?&]exp=(\d{9,12})/.exec(url);
  if (exp) {
    const left = Number(exp[1]) * 1000 - Date.now();
    if (Number.isFinite(left) && left > 0) out.expiresInSeconds = Math.max(60, Math.min(86400, Math.round(left / 1000)));
  }
  if (!out.expiresInSeconds) out.expiresInSeconds = DEFAULT_EXPIRY_S;
  return [out];
}

// Solo la etapa abierta y verificada: `direct/check` con las cabeceras de la app.
// VIP 4K, Full FHD, unlimplay y serveranime devuelven 401/AUTH_REQUIRED sin sesión
// Bettix; ejecutarlos en cada resolve costaba 12-24 s y terminaba en timeout de Kino.
// Cuando se añadan fuentes nuevas, entran aquí como etapas adicionales.
async function btxResolve(parsed, title) {
  const stages = [
    ["Reproducción directa", () => btxDirectResolve(parsed, title)],
  ];
  const all = [];
  for (const [label, fn] of stages) {
    try {
      const got = await fn();
      for (const s of got) {
        if (s && s.url && !all.some((x) => x.url === s.url)) {
          all.push({ ...s, label: s.label || label });
        }
      }
    } catch (e) {
      // 401/403 son lo esperado sin sesión Bettix: se anota solo lo que no sea eso.
      if (!/\((401|403)\)/.test(String((e && e.message) || ""))) {
        traza("AE btx stage failed", label, String((e && e.message) || e));
      }
    }
  }
  // Un sondeo lento del CDN NO aborta el resolve: las fuentes latino siguen
  // corriendo en paralelo y pueden tener una copia 4K/1080p del mismo título.
  if (!all.length) return null;
  const stream = { ...all[0] };
  if (all.length > 1) stream.alternatives = all.slice(1, 9);
  return stream;
}


/**
 * One call to the door. `timeoutMs` is always set, because Kino's own default would let a dead
 * server hold a resolve for as long as it likes.
 */
async function puerta(path, timeoutMs, opts = {}) {
  const headers = {
    Accept: "application/json",
    "User-Agent": UA,
    "X-Proxy-Token": kino.secret("proxyToken"),
    ...(opts.headers || {}),
  };
  const r = await kino.fetch(PUERTA + path, {
    method: opts.method || "GET",
    headers,
    body: opts.body,
    timeoutMs: timeoutMs || 12000,
  });
  if (r.status === 404) throw kino.error("not_found", "puerta 404: " + path);
  if (!r.ok) throw kino.error("unavailable", "puerta " + r.status + ": " + path);
  const body = r.json();
  if (!body || typeof body !== "object") throw kino.error("unavailable", "puerta sin JSON: " + path);
  return body;
}

// The catalogue arrives already shaped: the door stores Kino items, so there is no Stremio
// dialect to translate here and nothing about a title's origin to keep. Only the fields a title
// is drawn with cross this boundary; every other key in the payload is dropped on arrival.

function listaDe(data) {
  return data && Array.isArray(data.metas) ? data.metas : [];
}

function itemDe(bruto) {
  if (!bruto || typeof bruto !== "object") return null;
  const id = String(bruto.id || bruto.ref || "").trim();
  if (!ITEM_ID.test(id)) return null;
  const item = {
    id,
    ref: id,
    title: String(bruto.title || id).slice(0, 200),
    kind: bruto.kind === "series" ? "series" : "movie",
  };
  const linea = (v, n) => (typeof v === "string" && v ? v.slice(0, n) : undefined);
  const poster = linea(bruto.poster, 2048);
  if (poster) item.poster = poster;
  const fondo = linea(bruto.backdrop, 2048);
  if (fondo) item.backdrop = fondo;
  const resumen = linea(bruto.overview, 2000);
  if (resumen) item.overview = resumen;
  const original = linea(bruto.originalTitle, 200);
  if (original) item.originalTitle = original;
  const anio =
    typeof bruto.year === "number" && Number.isFinite(bruto.year)
      ? String(Math.trunc(bruto.year)).slice(0, 4)
      : linea(bruto.year, 4);
  if (anio) item.year = anio;
  if (typeof bruto.rating === "number" && bruto.rating > 0 && bruto.rating <= 10) item.rating = bruto.rating;
  if (bruto.ids && typeof bruto.ids === "object") {
    const ids = {};
    if (typeof bruto.ids.imdb === "string" && bruto.ids.imdb) ids.imdb = bruto.ids.imdb.slice(0, 20);
    if (Number.isInteger(bruto.ids.tmdb)) ids.tmdb = bruto.ids.tmdb;
    if (Object.keys(ids).length) item.ids = ids;
  }
  return item;
}

// One page of one row. `skip` is Kino's own cursor, so the door returns exactly the slice the
// person asked to see and the plugin never holds more than a page.
async function paginaDe(cat, skip) {
  const q =
    "/v1/catalog?id=" + encodeURIComponent(cat.id) +
    (skip ? "&skip=" + skip : "");
  return listaDe(await puerta(q, 15000)).map(itemDe).filter(Boolean);
}

export async function home() {
  await null;
  const p = await vlPortada();
  return p.rows;
}

// One Home row. Extracted so `home` and `section` read from the same place: a row that renders
// differently between the two is a bug nobody sees until someone compares them.
async function rowFor(cat) {
  if (cat.source === "vl") return vlRow(cat);
  try {
    const items = (await paginaDe(cat, 0)).slice(0, ROW_SIZE);
    if (!items.length) return null;
    return { id: cat.key, title: cat.title, genre: cat.genre, ref: cat.key, items };
  } catch (e) {
    // One dead row must not cost the person the rest of Home.
    traza("Almost Everything row failed", cat.key, e.message);
    return null;
  }
}

async function rowsFor(keys) {
  const cats = keys.map((k) => CATALOGS.find((c) => c.key === k)).filter(Boolean);
  return (await Promise.all(cats.map(rowFor))).filter(Boolean);
}

// The Kinora section: its own tabs, its own banner, and the rows Home shows grouped by what the
// person came for. `hero.image` is a real backdrop from the newest release, so the banner turns
// over with the catalogue instead of pointing at a file that goes stale.
// The section's tabs are the screen's tabs without Inicio: one list, one source of truth.
const SECTION_TABS = TABS.filter((t) => t.value !== "inicio").map((t) => ({
  id: t.value,
  label: t.label,
  rows: t.rows,
}));

const HERO_TEXT =
  "Estrenos, clásicos y series latinas en reproducción directa. Sin descargas, sin esperas, en la calidad que traiga la fuente.";

async function heroBanner() {
  const blank = { title: "Almost Everything", text: HERO_TEXT };
  try {
    const items = (await vlHero()).concat(await paginaDe(CATALOGS[0], 0));
    const pick = items.find((i) => i.backdrop) || items.find((i) => i.poster);
    if (!pick) return blank;
    return {
      title: pick.title,
      text: HERO_TEXT,
      image: pick.backdrop || pick.poster,
      // The hero's two buttons go to the title's own page, so it needs to be able to name it.
      ref: pick.ref,
      kind: pick.kind,
    };
  } catch (e) {
    // The banner is decoration: a dead hero costs the section nothing but its picture.
    traza("Almost Everything hero failed", e.message);
    return blank;
  }
}

export async function section({ tab }) {
  await null;
  const def = SECTION_TABS.find((t) => t.id === tab) || SECTION_TABS[0];
  const [hero, rows] = await Promise.all([heroBanner(), rowsFor(def.rows)]);
  return {
    tabs: SECTION_TABS.map((t) => ({ id: t.id, label: t.label })),
    tab: def.id,
    hero,
    rows,
  };
}

// One search, one call. The door holds the index and ranks nothing: the closest titles come
// back first from here, and the rest stay in the list because a series may rightly be listed
// under a title another language does not share.
async function buscar(text, hints) {
  const q =
    "/v1/catalog?search=" + encodeURIComponent(String(text).slice(0, 80)) +
    (hints && hints.type === "series" ? "&type=series" : hints && hints.type === "movie" ? "&type=movie" : "");
  let found = [];
  try {
    found = listaDe(await puerta(q, 15000)).map(itemDe).filter(Boolean);
  } catch (e) {
    traza("Almost Everything search failed", e.message);
  }
  // El buscador del propio sitio primero: sus fichas llegan con carátula, año y nota.
  const seen = new Set(found.map((f) => f.id));
  let site = [];
  try {
    site = await vlLiveSearch(text);
  } catch (e) {
    traza("Almost Everything veren live search failed", e.message);
  }
  for (const item of site) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    found.push(item);
  }
  // Sin buscador en vivo queda el índice de WordPress: abierto, sin sesión, y sirve el título
  // aunque no la carátula; así una búsqueda nunca vuelve vacía por un solo endpoint caído.
  if (!site.length) {
    try {
      const raw = await vlGet(
        VL.search + "?search=" + encodeURIComponent(String(text).slice(0, 80)) +
          "&per_page=20&subtype[]=post&subtype[]=serie"
      );
      for (const hit of Array.isArray(raw) ? raw : []) {
        const kind = hit && (hit.subtype === "serie" || hit.type === "serie") ? "series" : "movie";
        const id = vlId(kind, Number(hit && hit.id));
        if (!hit || !hit.id || seen.has(id)) continue;
        seen.add(id);
        const clean = vlCleanTitle(hit.title);
        if (!clean.title) continue;
        const item = { id, ref: id, title: clean.title.slice(0, 200), kind };
        if (clean.year) item.year = clean.year;
        found.push(item);
      }
    } catch (e) {
      traza("Almost Everything veren search failed", e.message);
    }
  }
  const titles = [text, ...(hints && hints.titles ? hints.titles : [])].filter(Boolean);
  return kino.rank.sortBySimilarity(found, titles, (item) => item.title).slice(0, 100);
}

export async function search(query) {
  await null;
  const text = String(query.q || "").trim();
  if (!text) return [];
  return buscar(text, {
    type: query.type,
    titles: [query.originalTitle, ...(query.altTitles || [])],
  });
}

export async function browse(ref, cursor) {
  await null;
  if (/^vl\.(marca|discover)\./.test(String(ref || ""))) return vlNavBrowse(ref);
  const cat = CATALOGS.find((c) => c.key === ref);
  if (!cat) {
    // «Ver más» de un bloque de la portada: sirve los títulos de ese bloque.
    const portada = await vlPortada();
    const row = portada.rows.find((r) => r.id === ref);
    if (row && !row.nav) return { items: row.items };
    throw kino.error("not_found", "esa fila ya no existe");
  }
  const skip = cursor === null || cursor === undefined ? 0 : Number(cursor);
  if (!Number.isInteger(skip) || skip < 0 || skip > MAX_SKIP) throw kino.error("not_found", "página inválida");
  if (cat.source === "vl") {
    // El cursor de una fila de Verenlatino es el número de página del sitio, no un `skip`.
    const page = skip > 0 ? Math.floor(skip / VL.pageSize) + 1 : 1;
    if (cat.id === "vl_episodios") {
      const items = await vlUltimasSeries(skip);
      const next = items.length >= VL.pageSize ? String(skip + items.length) : undefined;
      return next ? { items, next } : { items };
    }
    const found = await vlCatalog(cat.type, page);
    const next = page < found.totalPages ? String(page * VL.pageSize) : undefined;
    return next ? { items: found.items, next } : { items: found.items };
  }
  const raw = await paginaDe(cat, skip);
  const items = raw.slice(0, PAGE_SIZE);
  const next = raw.length >= PAGE_SIZE ? String(skip + items.length) : undefined;
  return next ? { items, next } : { items };
}

function airDate(released) {
  const text = String(released || "");
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : undefined;
}

export async function episodes(ref) {
  await null;
  const id = String(ref || "").trim();
  const vl = vlParse(id);
  if (vl && vl.kind === "series") return vlEpisodes(vl.postId);
  const btx = btxParse(id);
  if (btx && btx.kind === "series") {
    // Sin sesión Bettix no entrega el listado de episodios (details-extra solo da rating,
    // duración, fondos y reparto). Inventar una temporada de 24 episodios sería una lista
    // que no reproduce: mejor una lista vacía y el aviso del reproductor.
    traza("AE btx episodes sin sesión " + id);
    throw kino.error("not_found", "Bettix no lista episodios sin sesión; abre la serie en la app.");
  }
  if (!ITEM_ID.test(id)) throw kino.error("not_found", "id inválido");
  const data = await puerta("/v1/catalog?meta=" + encodeURIComponent(id), 15000);
  const meta = data && data.series && typeof data.series === "object" ? data.series : {};
  const videos = Array.isArray(data && data.episodes) ? data.episodes : [];
  const salida = [];
  const vista = new Set();
  for (const v of videos) {
    const season = Number(v && v.season);
    const number = Number(v && v.episode);
    if (!Number.isInteger(season) || !Number.isInteger(number)) continue;
    if (season < 1 || season > 999 || number < 1 || number > 99999) continue;
    const key = season + ":" + number;
    if (vista.has(key)) continue;
    vista.add(key);
    const episode = { season, number, ref: id + ":" + season + ":" + number };
    if (v.title) episode.title = String(v.title).slice(0, 200);
    if (v.overview) episode.overview = String(v.overview).slice(0, 2000);
    if (typeof v.thumbnail === "string" && v.thumbnail.length <= 2048) episode.still = v.thumbnail;
    const day = airDate(v.released);
    if (day) episode.airDate = day;
    salida.push(episode);
  }
  salida.sort((a, b) => a.season - b.season || a.number - b.number);
  const serie = {};
  if (meta.name) serie.title = String(meta.name).slice(0, 200);
  if (typeof meta.poster === "string") serie.poster = meta.poster;
  if (typeof meta.background === "string") serie.backdrop = meta.background;
  if (typeof meta.description === "string") serie.overview = meta.description.slice(0, 2000);
  if (meta.releaseInfo || meta.year) serie.year = String(meta.releaseInfo || meta.year).slice(0, 4);
  if (typeof meta.imdbRating === "number" && meta.imdbRating > 0) serie.rating = meta.imdbRating;
  return { series: serie, episodes: salida };
}


/**
 * One title, answered by the door.
 *
 * The plugin asks for a ref and gets back addresses to play. It does not know, and cannot ask,
 * which server produced them or how they were found -- that is the door's own business and it is
 * never written here. A title the door has nothing for comes back as an empty list, and an empty
 * list is a sentence the person can read, not an error.
 */
// Identificador estable del cliente (Kino identity → ae_uid en storage). Se envía al
// worker en /v1/identify, /v1/track y dentro del ref que recibe JRLE, para poder
// atribuir reproducciones y logs a la misma persona sin guardar datos personales.
async function clientUid() {
  let uid = null;
  try { uid = kino.storage.get("ae_uid"); } catch { /* sin storage */ }
  if (typeof uid === "string" && /^[a-f0-9]{8,64}$/i.test(uid)) return uid.toLowerCase();
  try {
    if (kino.identity && typeof kino.identity.telegram === "function") {
      const res = await kino.identity.telegram();
      const id = res && typeof res.id === "string" ? res.id.trim().toLowerCase() : "";
      if (/^[a-f0-9]{8,64}$/.test(id)) {
        try { kino.storage.set("ae_uid", id); } catch { /* sin storage */ }
        try {
          await puerta("/v1/identify", 6000, { method: "POST", body: JSON.stringify({ uid: id }) });
        } catch (e) { traza("AE identify failed", e.message); }
        return id;
      }
    }
  } catch (e) { traza("AE clientUid identity failed", e.message); }
  return null;
}

// El catálogo de verenlatino.online no publica tmdbId. Se traduce el postId a un
// título (wp/v2/search?include=) y de ahí a tmdbId por kino.meta (Kino ya busca
// en TMDB) o, si no hay meta, por el endpoint abierto de Bettix. Verenlatino NO
// participa en la reproducción: solo dio el nombre del título.
async function vlTmdbOf(vlRef) {
  let hit = null;
  try {
    const raw = await vlGet(VL.search + "?include=" + vlRef.postId + "&per_page=1", 8000);
    hit = Array.isArray(raw) ? raw[0] : null;
  } catch (e) { traza("AE vl title lookup failed", vlRef.postId); }
  if (!hit || !hit.title) return null;
  const rawTitle = vlDecode(String(hit.title));
  const kind = (hit.subtype === "serie" || hit.type === "serie") ? "series" : "movie";
  const title = rawTitle.replace(/\s*\(\d{4}\)\s*$/, "").trim().slice(0, 200);
  const yearMatch = /\((\d{4})\)\s*$/.exec(rawTitle);
  const year = yearMatch ? Number(yearMatch[1]) : undefined;
  if (!title) return null;

  try {
    if (typeof kino.meta === "function" && kino.meta.byTitle === true) {
      const ans = await kino.meta({ type: kind, title, year });
      const tmdb = ans && ans.ids && Number(ans.ids.tmdb);
      if (Number.isInteger(tmdb) && tmdb > 0) return { tmdb, title, kind, year };
    }
  } catch (e) { traza("AE meta byTitle failed", title, e.message); }

  try {
    const d = await btxFetch("/api/vod/details-extra?title=" + encodeURIComponent(title), { timeoutMs: 8000 });
    const tmdb = Number(d && ((d.data && d.data.tmdbId) || d.tmdbId));
    if (Number.isInteger(tmdb) && tmdb > 0) return { tmdb, title, kind, year };
  } catch (e) { traza("AE btx title lookup failed", title); }
  return null;
}

// Hand-off a JuanResolve Local Engine para fuentes que lo necesiten. El plugin le
// pasa el uid del cliente y el token sellado del worker para que JRLE reporte cada
// paso (start, progress, result, error) a /v1/jrle/log. Nunca se incluye una URL
// de verenlatino.online ni el secreto se reenvía dentro del `ref` del log.
// Log de INTENTO de reproducción: solo se llama desde resolve() cuando Kino nos pide
// reproducir un título de este plugin. No es tracking: no envía progreso, ni lo que la
// persona ve en otros plugins, ni hábitos de visionado. Lleva el uid estable del cliente
// y el título que se intentó resolver, para el panel de intentos del worker.
async function sendResolveLog(info) {
  try {
    let token = "";
    if (typeof kino.secret === "function") token = String(kino.secret("proxyToken") || "");
    if (!token) return;
    const uid = await clientUid();
    const body = JSON.stringify({
      id: String(info.id || "").slice(0, 128) || undefined,
      at: Number(info.at) || Date.now(),
      uid: uid || undefined,
      clientId: uid || undefined,
      title: info.title ? String(info.title).slice(0, 200) : undefined,
      year: info.year ? Number(info.year) : undefined,
      kind: info.kind ? String(info.kind).slice(0, 16) : undefined,
      tmdb: info.tmdb ? Number(info.tmdb) : undefined,
      ref: info.ref ? String(info.ref).slice(0, 256) : undefined,
      status: String(info.status || "info").slice(0, 16),
      code: info.code ? String(info.code).slice(0, 48) : undefined,
      message: info.message ? String(info.message).slice(0, 300) : undefined,
      url: info.url ? String(info.url).slice(0, 300) : undefined,
      ms: Number.isFinite(Number(info.ms)) ? Math.round(Number(info.ms)) : undefined,
      diagnostic: info.latinoNote ? String(info.latinoNote).slice(0, 120) : undefined,
      source: "plugin",
    });
    // Directo al Cloudflare Worker, NO a api-play.cinebetix.com (el host que
    // está dando timeouts en el teléfono y dejaba el panel sin logs).
    await kino.fetch("https://almost-everything.juandrexter.workers.dev/v1/resolve/log", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": BTX.ua,
        "X-Proxy-Token": token,
      },
      body,
      timeoutMs: 6000,
    });
  } catch (e) {
    traza("AE resolve log failed", String((e && e.message) || e));
  }
}

async function resolveStream(ref, info) {
  const target = String(ref || "").trim();
  if (!target || !REF_ID.test(target)) {
    traza("AE resolve ref_invalido");
    throw kino.error("not_found", "ref inválido");
  }

  // Las tarjetas de marca y colección abren una fila, no un reproductor.
  if (/^vl\.(marca|discover)\./.test(target)) {
    throw kino.error("not_found", "Abre esta colección desde la fila para ver sus títulos.");
  }

  // BettixPlay: reproducción directa desde el plugin, sin JRLE ni tracking.
  const btxRefParsed = btxParse(target);
  if (btxRefParsed) {
    traza("AE resolve btx " + target);
    info.kind = btxRefParsed.kind;
    info.tmdb = /^\d+$/.test(btxRefParsed.tid) ? Number(btxRefParsed.tid) : undefined;
    info.season = btxRefParsed.season;
    info.episode = btxRefParsed.episode;
    return btxResolve(btxRefParsed, "");
  }

  // verenlatino.online es SOLO catálogo. Un ref `vl.*` se traduce a tmdbId por
  // título (kino.meta / Bettix) y se resuelve con Bettix u otras fuentes directas,
  // sin pasar por la web ni mandar post_id a JRLE.
  let vlRef = vlParse(target);
  if (!vlRef && /^https:\/\/verenlatino\.online\//i.test(target)) {
    try {
      const found = await vlPostBySearch(target.split("/").filter(Boolean).pop() || "");
      if (found && found.id > 0) vlRef = { kind: found.kind, postId: found.id };
    } catch (e) { traza("AE vl url lookup failed", target); }
  }
  if (vlRef) {
    info.kind = vlRef.kind;
    info.season = vlRef.season;
    info.episode = vlRef.episode;
    const mapped = await vlTmdbOf(vlRef);
    if (mapped) {
      info.title = mapped.title;
      info.year = mapped.year;
      info.tmdb = mapped.tmdb;
      const parsed = btxParse(btxRef(mapped.kind, mapped.tmdb, vlRef.season, vlRef.episode));
      return await btxResolve(parsed, mapped.title);
    }
    throw kino.error("not_found", "No se pudo identificar este título para reproducirlo.");
  }

  const t0 = Date.now();
  traza("AE resolve start " + target);
  let data;
  try {
    data = await puerta("/v1/resolve?k=" + encodeURIComponent(target), 20000);
  } catch (e) {
    traza("AE resolve err " + target + " code=" + ((e && e.code) || "err") + " ms=" + (Date.now() - t0));
    if (e && e.code === "not_found") throw e;
    throw kino.error("unavailable", "Sin conexión con el servidor. Inténtalo de nuevo.");
  }

  const crudos = Array.isArray(data.urls) ? data.urls : [];
  const out = [];
  for (const u of crudos) {
    if (!u || typeof u.url !== "string" || !/^https?:\/\//i.test(u.url)) continue;
    const entry = {
      url: u.url,
      label: String(u.label || "Servidor").slice(0, 48),
    };
    const expira = Number(u.expiresInSeconds);
    entry.expiresInSeconds = Number.isFinite(expira) && expira > 0 ? Math.min(86400, Math.round(expira)) : DEFAULT_EXPIRY_S;
    if (u.headers && typeof u.headers === "object") {
      const h = {};
      for (const k of ["Referer", "User-Agent"]) {
        if (typeof u.headers[k] === "string" && u.headers[k].length <= 512) h[k] = u.headers[k];
      }
      if (Object.keys(h).length) entry.headers = h;
    }
    out.push(entry);
    if (out.length >= 9) break;
  }

  traza(
    "AE resolve " + target +
      " fuentes=" + out.length +
      (out[0] ? " top=" + out[0].label : "") +
      " ms=" + (Date.now() - t0)
  );

  if (!out.length) throw kino.error("not_found", "Esta fuente ya no tiene este título.");

  const stream = { ...out[0] };
  if (out.length > 1) stream.alternatives = out.slice(1, 9);
  return stream;
}

// --- Motor de fuentes latino HD + puerta kino-resolver -------------------
// Portado de xuper-plugin/kino-plugin-latino 2.9.0 (src/sources/*,
// src/resolve-door.js, src/resolver.js): 11 fuentes latino 1080p/4K y
// resolución de embeds por kino.plugins.call("resolver", "resolve"). Sin JRLE.

var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name12 in all)
    __defProp(target, name12, { get: all[name12], enumerable: true });
};

// src/util/time.js
async function waitFor(kino, ms, done = () => false) {
  const end = Date.now() + ms;
  while (!done()) {
    const left = end - Date.now();
    if (left <= 0) return;
    await kino.sleep(Math.min(250, left));
  }
}
async function within(kino, promise, ms, fallback) {
  let settled = false;
  const guarded2 = Promise.resolve(promise).then((v) => {
    settled = true;
    return { v };
  }, (e) => {
    settled = true;
    return { e };
  });
  const r = await Promise.race([guarded2, waitFor(kino, ms, () => settled).then(() => null, () => null)]);
  return r || { v: fallback, late: true };
}
async function bounded(kino, run, ms, what) {
  await null;
  if (!(ms > 0)) throw kino.error("timeout", `${what}: no time left`);
  const r = await within(kino, Promise.resolve().then(run), ms, void 0);
  if (r.late) throw kino.error("timeout", `${what}: over ${Math.round(ms)} ms`);
  if (r.e) throw r.e;
  return r.v;
}
var LIMIT_MS = {
  search: 15e3,
  scopedSearch: 6e3,
  home: 2e4,
  section: 2e4,
  browse: 2e4,
  categories: 2e4,
  episodes: 2e4,
  details: 2e4,
  resolve: 2e4,
  action: 3e4,
  settingsStatus: 1e4,
  validateSettings: 2e4,
  panel: 2e4,
  panelAction: 2e4,
  playerEvent: 5e3
};
var BROWSER_RESOLVE_MS = 45e3;
function callDeadline(kino, call) {
  const limit = call === "resolve" && kino && kino.browser ? BROWSER_RESOLVE_MS : LIMIT_MS[call] || 15e3;
  const margin = limit <= 6e3 ? 1e3 : 1500;
  const end = Date.now() + limit - margin;
  return { end, left: () => Math.max(0, end - Date.now()) };
}

// src/util/titles.js
function plainTitle(text6) {
  return String(text6 || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}
var EPISODES = /\b(episod|cap[ií]tul|temporada|season)/i;
function withoutSeriesScreenings(items) {
  const series = /* @__PURE__ */ new Map();
  for (const i of items) {
    if (i.kind !== "series") continue;
    const key = plainTitle(i.title);
    const year2 = Number(i.year) || null;
    if (!series.has(key) || year2 && year2 < series.get(key)) series.set(key, year2);
  }
  if (!series.size) return items;
  return items.filter((i) => {
    if (i.kind !== "movie" || !series.has(plainTitle(i.title))) return true;
    const first = series.get(plainTitle(i.title));
    const year2 = Number(i.year) || null;
    if (first && year2 && year2 < first) return true;
    const sameYear = first && year2 && year2 === first;
    return !(sameYear || !i.overview || EPISODES.test(i.overview));
  });
}

// src/tmdb.js
var IMG = "https://image.tmdb.org/t/p/";
var TMDB_MS = 6e3;
async function tmdb(kino, path, params, { untilMs, maxMs = TMDB_MS } = {}) {
  await null;
  if (typeof kino.tmdb !== "function") throw kino.error("unavailable", "kino.tmdb missing (Kino older than 0.9.53)");
  const ms = Math.min(maxMs, untilMs == null ? TMDB_MS : untilMs - Date.now());
  return bounded(kino, () => kino.tmdb(path, params), ms, "tmdb " + path.split("/").slice(0, 2).join("/"));
}
var year = (d) => typeof d === "string" && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null;
var img = (size, p) => p ? IMG + size + p : null;
function translated(translations, country) {
  const list13 = translations && translations.translations || [];
  const hit = list13.find((t2) => t2.iso_3166_1 === country && t2.iso_639_1 === (country === "US" ? "en" : "es") && t2.data && (t2.data.title || t2.data.name));
  return hit ? hit.data.title || hit.data.name : "";
}
async function titleContext(kino, { kind, tmdbId, season = null, episode = null }, { untilMs } = {}) {
  const d = await tmdb(kino, `/${kind === "tv" ? "tv" : "movie"}/${tmdbId}`, { language: "es-MX", append_to_response: "external_ids,translations" }, { untilMs });
  const original = d.original_title || d.original_name || d.title || d.name || "";
  const esMX = d.title || d.name || original;
  return {
    kind: kind === "tv" ? "tv" : "movie",
    tmdbId: Number(tmdbId),
    imdbId: d.external_ids && d.external_ids.imdb_id || d.imdb_id || null,
    year: year(d.release_date || d.first_air_date),
    // A series' last year on air (null for a film or when TMDB does not say): episode pages are judged against the run.
    lastYear: kind === "tv" ? year(d.last_air_date) : null,
    titles: {
      esMX,
      esES: translated(d.translations, "ES") || esMX,
      en: translated(d.translations, "US") || original,
      original
    },
    season: kind === "tv" ? season ?? null : null,
    episode: kind === "tv" ? episode ?? null : null
  };
}
var SEARCH_TMDB_MS = 9e3;
var SEARCH_RETRY_MIN_MS = 4e3;
var RETRYABLE = /* @__PURE__ */ new Set(["timeout", "network"]);
async function searchTitles(kino, query, { untilMs, onFirstFailure } = {}) {
  if (typeof query !== "string" || !query.trim()) return [];
  const ask = (maxMs) => tmdb(kino, "/search/multi", { query, language: "es-MX" }, { untilMs, maxMs });
  const end = untilMs == null ? Date.now() + 14e3 : untilMs;
  let r;
  try {
    r = await ask(Math.min(SEARCH_TMDB_MS, end - Date.now() - 1e3));
  } catch (e) {
    if (onFirstFailure) onFirstFailure(e);
    if (!(e && RETRYABLE.has(e.code)) || end - Date.now() < SEARCH_RETRY_MIN_MS) throw e;
    r = await ask(Math.min(SEARCH_TMDB_MS, end - Date.now() - 500));
  }
  const items = [];
  for (const x of r && r.results || []) {
    if (x.media_type !== "movie" && x.media_type !== "tv") continue;
    const title = x.title || x.name;
    if (!title) continue;
    const movie = x.media_type === "movie";
    const ref = (movie ? "m:" : "s:") + x.id;
    const item3 = {
      id: (movie ? "m-" : "s-") + x.id,
      // Kino's item ids allow no ":"
      ref,
      title,
      kind: movie ? "movie" : "series",
      year: String(year(x.release_date || x.first_air_date) ?? ""),
      poster: img("w342", x.poster_path),
      originalTitle: x.original_title || x.original_name || title,
      ids: { tmdb: x.id }
    };
    if (x.backdrop_path) item3.backdrop = img("w780", x.backdrop_path);
    if (x.overview) item3.overview = x.overview;
    if (typeof x.vote_average === "number" && x.vote_average > 0 && x.vote_average <= 10) item3.rating = Math.round(x.vote_average * 10) / 10;
    items.push(item3);
  }
  return withoutSeriesScreenings(items);
}
var CHUNK = 20;
async function episodeList(kino, tmdbId, { untilMs } = {}) {
  const s = await tmdb(kino, `/tv/${tmdbId}`, { language: "es-MX" }, { untilMs });
  const runtime = s.episode_run_time && s.episode_run_time[0] || s.last_episode_to_air && s.last_episode_to_air.runtime || null;
  const numbers = (s.seasons || []).map((x) => x.season_number).filter((n) => n > 0);
  const episodes2 = [];
  let failure = null;
  let okChunks = 0;
  for (let i = 0; i < numbers.length; i += CHUNK) {
    const chunk = numbers.slice(i, i + CHUNK);
    let r;
    try {
      r = await tmdb(kino, `/tv/${tmdbId}`, { language: "es-MX", append_to_response: chunk.map((n) => "season/" + n).join(",") }, { untilMs });
    } catch (e) {
      failure = e;
      continue;
    }
    okChunks++;
    for (const n of chunk) {
      for (const e of r["season/" + n] && r["season/" + n].episodes || []) {
        if (!(e.episode_number >= 1)) continue;
        const item3 = { season: n, number: e.episode_number, ref: `e:${tmdbId}:${n}:${e.episode_number}`, title: e.name || "", still: img("w300", e.still_path), overview: e.overview || "" };
        if (e.air_date) item3.airDate = e.air_date;
        if (e.runtime) item3.runtimeMinutes = e.runtime;
        episodes2.push(item3);
      }
    }
  }
  if (failure && !okChunks) throw failure;
  return { series: { rating: typeof s.vote_average === "number" ? s.vote_average : null, runtimeMinutes: runtime }, episodes: episodes2 };
}
var SUMMARY_CAST = 5;
async function summaryOf(kino, kind, tmdbId, { untilMs } = {}) {
  if (typeof kino.tmdb !== "function") return null;
  try {
    const d = await tmdb(kino, `/${kind === "tv" ? "tv" : "movie"}/${tmdbId}`, { language: "es-MX", append_to_response: "credits" }, { untilMs });
    if (!d || typeof d !== "object") return null;
    const rating = typeof d.vote_average === "number" && d.vote_average > 0 ? Math.round(d.vote_average * 10) / 10 : null;
    return {
      poster: img("w342", d.poster_path),
      rating,
      genres: (d.genres || []).map((g) => g && g.name).filter(Boolean),
      overview: typeof d.overview === "string" ? d.overview.trim() : "",
      cast: (d.credits && d.credits.cast || []).map((c) => c && c.name).filter(Boolean).slice(0, SUMMARY_CAST)
    };
  } catch (e) {
    try {
      kino.log("[latino]", "summary", e && e.code || "error");
    } catch (_) {
    }
    return null;
  }
}

// src/sources/lamovie.js
var lamovie_exports = {};
__export(lamovie_exports, {
  HOSTS: () => HOSTS2,
  ORIGIN: () => ORIGIN,
  byGenre: () => byGenre,
  id: () => id,
  kinds: () => kinds,
  latest: () => latest,
  list: () => list,
  name: () => name,
  post: () => post,
  search: () => latinoSearch,
  seasonList: () => seasonList
});

// src/util/servers.js
var HLS_MIME = "application/vnd.apple.mpegurl";
var HOSTS = {
  voe: ["voe.sx"],
  streamwish: ["hlswish.com", "streamwish.com", "streamwish.to", "strwish.com", "wishembed.com", "filelions.com", "hglink.to", "vibuxer.com"],
  vidhide: ["vidhide.com", "vidhidepro.com", "vidhideplus.com", "vidhidefast.com", "dintezuvio.com", "minochinos.com", "filelions.to", "morencius.com"],
  goodstream: ["goodstream.one"],
  nupload: ["nupload.me", "nupload.my"],
  vimeos: ["vimeos.net", "vimeos.zip"],
  fastream: ["fastream.to"],
  okru: ["ok.ru"],
  mixdrop: ["mixdrop.ag", "mixdrop.co", "mixdrop.to", "mixdrop.club", "mixdrop.ps", "mixdrop.sx", "mixdrop.my"],
  lulustream: ["lulustream.com", "luluvdo.com", "luluvid.to", "luluvdoo.com"],
  wolfstream: ["wolfstream.tv", "aparat.cam"]
};
function serverFromHost(url) {
  let host2;
  try {
    host2 = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  for (const [id12, list13] of Object.entries(HOSTS)) {
    if (list13.some((h) => host2 === h || host2.endsWith("." + h))) return id12;
  }
  if (/voe/i.test(host2)) return "voe";
  if (/vidhide/i.test(host2)) return "vidhide";
  if (/stream\.?wish|wish|filelion/i.test(host2)) return "streamwish";
  if (/vimeos/i.test(host2)) return "vimeos";
  if (/fastream/i.test(host2)) return "fastream";
  if (/goodstream/i.test(host2)) return "goodstream";
  if (/mi+x+dro{1,2}ps?|m1xdrop|mxdrop|mdbekjwqa/i.test(host2)) return "mixdrop";
  if (/lulu(?:vdo|stream|vid)/i.test(host2)) return "lulustream";
  if (/wolfstream|aparat\.cam/i.test(host2)) return "wolfstream";
  return null;
}

// src/util/slug.js
function slugify(title) {
  return String(title || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// src/util/lang.js
function normLang(text6) {
  const s = String(text6 || "").toLowerCase();
  if (/\b(sub|subs|vose|subtitulado|subtitulada)\b/.test(s)) return "sub";
  if (/\b(lat|latino|latam|mx|mex|col|es-mx)\b/.test(s)) return "lat";
  if (/\b(cast|castellano|esp|español|espanol|es-es|spain)\b/.test(s)) return "esp";
  if (/(?:^|[^a-z0-9ñ])(españa|espana)(?:$|[^a-z0-9ñ])/.test(s)) return "esp";
  return null;
}

// src/util/quality.js
function qualityOf(text6) {
  const s = String(text6 || "").toLowerCase();
  const p = /(?<!\d)(2160|1440|1080|720|576|480|360|240)p/.exec(s);
  if (p) return p[1] + "p";
  if (/\b(4k|uhd)\b/.test(s)) return "2160p";
  if (/\b(fhd|full\s?hd|fullhd)\b/.test(s)) return "1080p";
  if (/\bhd\b/.test(s)) return "720p";
  return null;
}

// src/sources/wpapi.js
var MAX_PROBES = 6;
async function getJson(req, url) {
  const r = await req(url);
  if (!r.ok) return null;
  try {
    return JSON.parse(r.text());
  } catch (_) {
    return null;
  }
}
var siteError = (message) => Object.assign(new Error(message), { code: "unavailable", siteFailure: true });
async function getJsonStrict(req, url) {
  const r = await req(url);
  if (r.status === 429 || r.status >= 500) throw siteError("site answered " + r.status);
  if (!r.ok) return null;
  try {
    return JSON.parse(r.text());
  } catch (_) {
    throw siteError("site answered no JSON");
  }
}
function yearMatches(found, wanted) {
  if (!wanted || !found) return true;
  return Math.abs(Number(found) - Number(wanted)) <= 1;
}
function episodeYearOk(found, title) {
  if (!title || !title.year || found == null) return true;
  const first = Number(title.year);
  const last = Number(title.lastYear) || (/* @__PURE__ */ new Date()).getFullYear();
  const y = Number(found);
  return y >= first - 1 && y <= Math.max(first, last) + 1;
}
var yearIn = (text6) => {
  const m = /\((\d{4})\)/.exec(String(text6 || ""));
  return m ? Number(m[1]) : null;
};
async function firstHit(candidates, probe2, max = MAX_PROBES) {
  for (const c of candidates.slice(0, max)) {
    try {
      const hit = await probe2(c);
      if (hit) return hit;
    } catch (e) {
      if (e && e.local) return null;
      throw e;
    }
  }
  return null;
}
function titleSlugs(titles, year2, { withYear = true, plain = true } = {}) {
  const base = [];
  for (const t2 of [titles.esMX, titles.esES, titles.original, titles.en]) {
    const s = slugify(t2);
    if (s && !base.includes(s)) base.push(s);
  }
  return [...withYear && year2 ? base.map((s) => `${s}-${year2}`) : [], ...plain ? base : []];
}
function episodeMissing(seasonFound = null) {
  return Object.defineProperty([], "missing", { value: { seasonFound: seasonFound === true ? true : seasonFound === false ? false : null } });
}
var missingOf = (out) => Array.isArray(out) && out.missing && typeof out.missing === "object" ? out.missing : null;
async function orEmpty(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e && e.local) return [];
    throw e;
  }
}
function hostLabel(url) {
  try {
    const parts2 = new URL(url).hostname.replace(/^www\./, "").split(".");
    return parts2.length > 1 ? parts2[parts2.length - 2] : parts2[0];
  } catch (_) {
    return "";
  }
}
function toEmbeds(source, rows3) {
  const out = [];
  for (const row of rows3 || []) {
    const embedUrl = row && row.url;
    if (typeof embedUrl !== "string" || !/^https?:\/\//i.test(embedUrl)) continue;
    const lang = normLang(row.lang);
    if (!lang) continue;
    const known = serverFromHost(embedUrl);
    const label4 = String(row.server || "").trim().toLowerCase();
    const server = known || (label4 && label4 !== "online" ? label4 : hostLabel(embedUrl));
    out.push({ source, lang, server, embedUrl, quality: qualityOf(row.quality) });
  }
  return out;
}
var tvKind = (kind) => kind === "tv" || kind === "series";
var postTypeOf = (kind) => tvKind(kind) ? "tvshows" : "movies";
var PLACEHOLDER = /a[uú]n no hemos a[ñn]adido/i;
var ENTITIES = { amp: "&", quot: '"', "#039": "'", apos: "'", lt: "<", gt: ">", nbsp: " " };
function cleanText(s) {
  const text6 = String(s || "").replace(/<[^>]*>/g, " ").replace(/&(amp|quot|#039|apos|lt|gt|nbsp);/g, (_, e) => ENTITIES[e]).replace(/\s+/g, " ").trim();
  return PLACEHOLDER.test(text6) ? "" : text6;
}
function siteRef(prefix, postId, kind, slug2, year2) {
  const clean = String(slug2 || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 200);
  return `${prefix}:${postId}:${kind}:${clean}` + (/^\d{4}$/.test(year2 || "") ? ":" + year2 : "");
}
var LANG_ORDER = ["lat", "esp", "sub"];
var qualityRank = (q) => Number(/^(\d+)p$/.exec(q || "")?.[1] || 0);
var namesQuality = (name12) => /\d|4k|uhd|full\s?hd|fhd/i.test(name12 || "") ? qualityOf(name12) : null;
function toItem(post3, { prefix, base, tables = {} }) {
  const tv2 = post3.type === "tvshows" || post3.type === "animes";
  const kind = tv2 ? "tv" : "movie";
  const y = /^\d{4}/.test(post3.release_date || "") ? post3.release_date.slice(0, 4) : "";
  const title = cleanText(post3.title).replace(/\s*\(\d{4}\)\s*$/, "");
  const item3 = {
    id: `${prefix}-${post3._id}`,
    ref: siteRef(prefix, post3._id, kind, post3.slug, y),
    title,
    kind: tv2 ? "series" : "movie",
    year: y,
    overview: cleanText(post3.overview)
  };
  const img5 = (p) => p ? /^https?:/.test(p) ? p : base + p : null;
  const poster = img5(post3.images && post3.images.poster);
  const backdrop = img5(post3.images && post3.images.backdrop);
  if (poster) item3.poster = poster;
  if (backdrop) item3.backdrop = backdrop;
  const original = cleanText(post3.original_title);
  if (original && original !== title) item3.originalTitle = original;
  const rating = Number(post3.rating);
  if (rating > 0 && rating <= 10) item3.rating = Math.round(rating * 10) / 10;
  const minutes = Math.round(Number(post3.runtime));
  if (!tv2 && minutes >= 1 && minutes <= 1e3) item3.runtimeMinutes = minutes;
  const ids = (v) => Array.isArray(v) ? v.map(String) : [];
  item3.genreSlugs = [...new Set(ids(post3.genres).map((g) => (tables.genres || {})[g]).filter(Boolean))];
  const langs = new Set(ids(post3.lang).map((l) => (tables.langs || {})[l]).filter(Boolean));
  item3.langs = LANG_ORDER.filter((l) => langs.has(l));
  const best = ids(post3.quality).map((q) => namesQuality((tables.qualities || {})[q])).filter(Boolean).sort((a, b) => qualityRank(b) - qualityRank(a))[0];
  if (best) item3.quality = best;
  return item3;
}
var bySlug = (table) => Object.fromEntries(Object.entries(table).map(([slug2, id12]) => [String(id12), slug2]));
function parseSiteRef(ref) {
  const m = /^(lm|hs):(\d{1,12}):(movie|tv)(?::([a-z0-9-]{0,200}))?(?::(\d{4}))?$/.exec(String(ref || ""));
  return m ? { prefix: m[1], postId: m[2], kind: m[3], slug: m[4] || "", year: m[5] ? Number(m[5]) : null } : null;
}
function genreId(genre, table) {
  if (genre == null) return null;
  if (/^\d+$/.test(String(genre))) return Number(genre);
  const s = slugify(genre);
  return table[ALIASES[s] || s] ?? null;
}
var ALIASES = {
  action: "accion",
  comedy: "comedia",
  horror: "terror",
  thriller: "suspense",
  mystery: "misterio",
  adventure: "aventura",
  animation: "animacion",
  crime: "crimen",
  documentary: "documental",
  family: "familia",
  fantasy: "fantasia",
  history: "historia",
  music: "musica",
  war: "belica",
  "science-fiction": "ciencia-ficcion",
  "sci-fi": "ciencia-ficcion"
};

// src/sources/lamovie.js
var id = "lamovie";
var name = "LaMovie";
var kinds = ["movie", "tv"];
var HOSTS2 = ["lamovie.org"];
var SITE = "https://lamovie.org";
var ORIGIN = SITE;
var API = SITE + "/wp-api/v1";
var IMAGES = SITE + "/wp-content/uploads";
var GENRES = {
  drama: 17,
  comedia: 18,
  suspense: 33,
  accion: 32,
  animacion: 520,
  terror: 96,
  crimen: 180,
  aventura: 130,
  romance: 115,
  familia: 398,
  misterio: 97,
  "ciencia-ficcion": 131,
  fantasia: 229,
  "sci-fi-fantasy": 704,
  "action-adventure": 705,
  documental: 164,
  historia: 165,
  musica: 8,
  belica: 3056,
  western: 674,
  kids: 703,
  "war-politics": 786,
  reality: 12485
};
var LANG_TERMS = { 58651: "lat", 58653: "esp", 58655: "sub" };
var QUALITY_TERMS = {
  495: "Full HD",
  496: "Dual 1080p",
  88953: "HD 720p",
  58679: "BDRip",
  58681: "HDTV",
  59268: "Dual 720p",
  649: "HD",
  58683: "WEB-DL 720p",
  53691: "DVDRip",
  58680: "BDRip 1080p IMAX",
  12703: "HD1080p",
  58678: "WEB-DL 1080p",
  88954: "4K Ultra HD",
  49673: "1080P",
  88459: "dual_1080p",
  91529: "480p",
  69831: "WEB-DL 4k",
  82756: "4K HDR",
  80922: "WEB-DL 4k HDR",
  80332: "REMUX 1080p",
  87134: "HD 1080P",
  88875: "hdcam",
  58682: "BRRip 1080p IMAX"
};
var TABLES = { genres: bySlug(GENRES), langs: LANG_TERMS, qualities: QUALITY_TERMS };
var item = (p) => toItem(p, { prefix: "lm", base: IMAGES, tables: TABLES });
var pageId = (html) => {
  const m = /rel=['"]shortlink['"]\s+href=['"][^'"]*\?p=(\d+)['"]/.exec(html);
  return m ? m[1] : null;
};
async function findPostId(title, req) {
  const tv2 = title.kind === "tv";
  const slugs = titleSlugs(title.titles, title.year);
  const probes = [];
  for (const f of tv2 ? ["series", "animes"] : ["peliculas"]) {
    for (const slug2 of slugs) probes.push({ url: `${SITE}/${f}/${slug2}/`, withYear: !!title.year && slug2.endsWith("-" + title.year) });
  }
  return firstHit(probes, async ({ url, withYear }) => {
    const r = await req(url, { headers: { "Accept-Language": "es-MX,es;q=0.9" } });
    if (!r.ok) return null;
    const html = r.text();
    const found = yearIn((/<meta property="og:title" content="([^"]*)"/.exec(html) || [])[1] || (/<title>([^<]*)<\/title>/.exec(html) || [])[1]);
    if (found == null && !withYear) return null;
    if (!yearMatches(found, title.year)) return null;
    return pageId(html);
  }, tv2 ? 8 : 6);
}
var seasonNumbers = (list13) => Array.isArray(list13) ? [...new Set(list13.map(Number).filter((n) => Number.isInteger(n) && n >= 1))] : null;
async function episodeLookup(seriesId, season, episode, req) {
  const j = await getJson(req, `${API}/single/episodes/list?_id=${seriesId}&season=${season}&page=1&postsPerPage=100`);
  if (!j || !j.data) return null;
  const posts = j.data.posts || [];
  const hit = posts.find((p) => Number(p.season_number) === Number(season) && Number(p.episode_number) === Number(episode));
  if (hit) return { id: hit._id, seasonFound: true };
  const seasons = seasonNumbers(j.data.seasons);
  const listed = posts.some((p) => Number(p.season_number) === Number(season));
  return { id: null, seasonFound: listed || (seasons && seasons.length ? seasons.includes(Number(season)) : null) };
}
async function list(title, { req }) {
  const postId = await findPostId(title, req);
  if (!postId) return [];
  return orEmpty(async () => {
    let target = postId;
    if (title.kind === "tv") {
      if (title.season == null || title.episode == null) return [];
      const found = await episodeLookup(postId, title.season, title.episode, req);
      if (!found) return [];
      if (!found.id) return episodeMissing(found.seasonFound);
      target = found.id;
    }
    const j = await getJson(req, `${API}/player?postId=${target}`);
    return toEmbeds(id, j && j.data && j.data.embeds);
  });
}
async function seasonList(title, { req }) {
  const postId = await findPostId(title, req);
  if (!postId) return req.exhausted && req.exhausted() ? null : { found: false };
  const j = await getJson(req, `${API}/single/episodes/list?_id=${postId}&season=1&page=1&postsPerPage=1`);
  const seasons = j && j.data ? seasonNumbers(j.data.seasons) : null;
  return seasons && seasons.length ? { found: true, seasons } : null;
}
async function listing(kind, page4, extraFilter, { req }) {
  const type = postTypeOf(kind);
  const filter = encodeURIComponent(JSON.stringify(extraFilter));
  const url = `${API}/listing/${type}?filter=${filter}&page=${page4 || 1}&orderBy=latest&order=desc&postType=${type}&postsPerPage=24`;
  const j = await getJsonStrict(req, url);
  if (!j || !j.data) throw siteError("listing missing");
  return (j.data.posts || []).map(item);
}
async function post({ postId, kind, slug: slug2 }, { req }) {
  if (kind !== "movie" || !slug2) return null;
  const j = await getJsonStrict(req, `${API}/single/movies?slug=${encodeURIComponent(slug2)}`);
  const d = j && !j.error && j.data;
  return d && String(d._id) === String(postId) ? item(d) : null;
}
var latest = (kind, page4, ctx) => listing(kind, page4, {}, ctx);
async function byGenre(genre, kind, page4, ctx) {
  const gid = genreId(genre, GENRES);
  return gid == null ? [] : listing(kind, page4, { genres: [gid] }, ctx);
}
async function latinoSearch(q, { req }) {
  const j = await getJsonStrict(req, `${API}/search?postType=any&q=${encodeURIComponent(q)}&postsPerPage=12`);
  const posts = j && j.data && j.data.posts || [];
  return posts.filter((p) => p && p._id != null && ["movies", "tvshows", "animes"].includes(p.type)).map(item);
}

// src/sources/hackstore.js
var hackstore_exports = {};
__export(hackstore_exports, {
  HOSTS: () => HOSTS3,
  ORIGIN: () => ORIGIN2,
  byGenre: () => byGenre2,
  id: () => id2,
  kinds: () => kinds2,
  latest: () => latest2,
  list: () => list2,
  name: () => name2,
  post: () => post2
});
var id2 = "hackstore";
var name2 = "HackStore";
var kinds2 = ["movie", "tv"];
var HOSTS3 = ["hackstore2.com"];
var SITE2 = "https://hackstore2.com";
var ORIGIN2 = SITE2;
var API2 = SITE2 + "/api/rest";
var IMAGES2 = SITE2 + "/wp-content/uploads";
var GENRES2 = {
  accion: 96,
  "action-adventure": 4179,
  animacion: 71,
  aventura: 72,
  belica: 1094,
  "ciencia-ficcion": 293,
  comedia: 25,
  crimen: 24,
  documental: 3118,
  drama: 114,
  familia: 50,
  fantasia: 51,
  historia: 375,
  kids: 5008,
  misterio: 115,
  musica: 1968,
  reality: 11652,
  romance: 26,
  "sci-fi-fantasy": 4178,
  suspense: 116,
  terror: 270,
  "war-politics": 7925,
  western: 1184
};
var item2 = (p) => toItem(p, { prefix: "hs", base: IMAGES2, tables: { genres: bySlug(GENRES2) } });
var yearOf = (date) => /^\d{4}/.test(date || "") ? Number(date.slice(0, 4)) : null;
async function findPostId2(title, req) {
  const tv2 = title.kind === "tv";
  if (tv2 && (title.season == null || title.episode == null)) return null;
  const slugs = tv2 ? titleSlugs(title.titles, null).map((s) => `${s}-temporada-${title.season}-episodio-${title.episode}`) : titleSlugs(title.titles, title.year, { plain: !title.year });
  return firstHit(slugs, async (slug2) => {
    const j = await getJson(req, `${API2}/single?post_name=${slug2}&post_type=${tv2 ? "episodes" : "movies"}`);
    const d = j && !j.error && j.data;
    if (!d) return null;
    if (tv2) return yearMatches(yearOf(d.serie && d.serie.release_date), title.year) && d.episode ? d.episode._id : null;
    return yearMatches(yearOf(d.release_date), title.year) ? d._id : null;
  });
}
async function list2(title, { req }) {
  const postId = await findPostId2(title, req);
  if (!postId) return [];
  return orEmpty(async () => {
    const j = await getJson(req, `${API2}/player?post_id=${postId}`);
    return toEmbeds(id2, j && j.data);
  });
}
async function listing2(kind, page4, genre, { req }) {
  let url = `${API2}/listing?post_type=${postTypeOf(kind)}&page=${page4 || 1}&order=latest`;
  if (genre != null) url += `&genres=${genre}`;
  const j = await getJsonStrict(req, url);
  if (!j || !j.data) throw siteError("listing missing");
  return (j.data.posts || []).map(item2);
}
async function post2({ postId, kind, slug: slug2 }, { req }) {
  if (!slug2) return null;
  const j = await getJsonStrict(req, `${API2}/single?post_name=${encodeURIComponent(slug2)}&post_type=${kind === "tv" ? "tvshows" : "movies"}`);
  const d = j && !j.error && j.data;
  return d && String(d._id) === String(postId) ? item2(d) : null;
}
var latest2 = (kind, page4, ctx) => listing2(kind, page4, null, ctx);
async function byGenre2(genre, kind, page4, ctx) {
  const gid = genreId(genre, GENRES2);
  return gid == null ? [] : listing2(kind, page4, gid, ctx);
}

// src/sources/cinecalidad.js
var cinecalidad_exports = {};
__export(cinecalidad_exports, {
  HOSTS: () => HOSTS4,
  ORIGIN: () => ORIGIN3,
  id: () => id3,
  kinds: () => kinds3,
  list: () => list3,
  name: () => name3,
  options: () => options,
  slugCandidates: () => slugCandidates
});
var id3 = "cinecalidad";
var name3 = "CineCalidad";
var kinds3 = ["movie"];
var HOSTS4 = ["www.cinecalidad.vg"];
var SITE3 = "https://www.cinecalidad.vg";
var ORIGIN3 = SITE3;
var MAX_INTERMEDIATE = 2;
var isOwn = (url) => /^https?:\/\/([^/]+\.)?cinecalidad\.[a-z]+\//i.test(url);
var decode = (b64) => {
  try {
    return atob(b64);
  } catch (_) {
    return "";
  }
};
function pageYear(html) {
  for (const m of html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)) {
    const y = yearIn(m[1]);
    if (y != null) return y;
  }
  return null;
}
function slugCandidates(titles) {
  const base = titleSlugs(titles, null);
  return [...base, ...base.map((s) => s + "-2"), ...base.map((s) => s + "-3")];
}
async function findPage(title, req) {
  return firstHit(slugCandidates(title.titles), async (slug2) => {
    const r = await req(`${SITE3}/pelicula/${slug2}/`, { headers: { "Accept-Language": "es-MX,es;q=0.9" } });
    if (!r.ok) return null;
    const html = r.text();
    const found = pageYear(html);
    if (found == null && title.year) return null;
    return yearMatches(found, title.year) ? html : null;
  }, 6);
}
function options(html) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*\bdata-src="([A-Za-z0-9+/=]{16,})"[^>]*>([\s\S]*?)<\/a>/g)) {
    const url = decode(m[1]);
    if (/^https?:\/\//i.test(url)) out.push({ url, label: m[2].replace(/<[^>]+>/g, "").trim() });
  }
  return out;
}
async function resolveIntermediate(url, req) {
  const r = await req(url, { headers: { Referer: SITE3 + "/" } });
  if (!r.ok) return null;
  const html = r.text();
  const btn = /<a\b[^>]*id=["']btn_enlace["'][^>]*>/i.exec(html);
  const href = btn && /href=["']([^"']+)["']/i.exec(btn[0]);
  const frame = /<iframe\b[^>]*\bsrc=["'](https?:\/\/[^"']+)["']/i.exec(html);
  const found = href && href[1] || frame && frame[1];
  return found && /^https?:\/\//i.test(found) ? found : null;
}
async function list3(title, { req }) {
  if (title.kind !== "movie") return [];
  const html = await findPage(title, req);
  if (!html) return [];
  const rows3 = [];
  let followed = 0;
  for (const o of options(html)) {
    let url = o.url;
    if (isOwn(url)) {
      if (followed >= MAX_INTERMEDIATE) continue;
      followed++;
      try {
        url = await resolveIntermediate(url, req);
      } catch (e) {
        if (e && e.code === "host_not_allowed") {
          if (e.local) followed--;
          continue;
        }
        if (e && e.local) break;
        throw e;
      }
      if (!url) continue;
    }
    rows3.push({ url, lang: "latino", server: o.label });
  }
  return toEmbeds(id3, rows3);
}

// src/sources/seriesmetro.js
var seriesmetro_exports = {};
__export(seriesmetro_exports, {
  HOSTS: () => HOSTS5,
  ORIGIN: () => ORIGIN4,
  id: () => id4,
  kinds: () => kinds4,
  list: () => list4,
  name: () => name4,
  options: () => options2
});
var id4 = "seriesmetro";
var name4 = "SeriesMetro";
var kinds4 = ["movie", "tv"];
var HOSTS5 = ["www3.seriesmetro.net"];
var SITE4 = "https://www3.seriesmetro.net";
var ORIGIN4 = SITE4;
var MAX_OPTIONS = 8;
var AT_ONCE = 3;
var yearOnPage = (html) => {
  const m = /<span class="year[^"]*fa-calendar[^"]*">(\d{4})<\/span>/.exec(html);
  return m ? Number(m[1]) : null;
};
var accepted = (html, title, episode = false) => {
  const found = yearOnPage(html);
  if (found == null) return !title.year;
  return episode ? episodeYearOk(found, title) : yearMatches(found, title.year);
};
function options2(html) {
  const labels = {};
  for (const m of html.matchAll(/href="#options-(\d+)"[\s\S]*?<span class="server">([\s\S]*?)<\/span>/g)) labels[m[1]] = m[2].replace(/\s+/g, " ").trim();
  const out = [];
  for (const m of html.matchAll(/<div id="options-(\d+)"[\s\S]*?<iframe[^>]*?(?:data-src|src)="([^"]*trembed=[^"]*)"/g)) {
    const url = m[2].replace(/&#0?38;|&amp;/g, "&");
    if (url.startsWith(SITE4 + "/") && labels[m[1]] != null) out.push({ url, label: labels[m[1]] });
  }
  return out;
}
var splitLabel = (label4) => {
  const i = label4.lastIndexOf("-");
  return i < 0 ? { server: "", lang: label4 } : { server: label4.slice(0, i).trim(), lang: label4.slice(i + 1).trim() };
};
async function embedRows(page4, req) {
  const opts = options2(page4).slice(0, MAX_OPTIONS);
  const failures = [];
  const one = async (o) => {
    try {
      const r = await req(o.url, { headers: { Referer: SITE4 + "/" } });
      if (!r.ok) return null;
      const m = /<iframe[^>]*\bsrc=["'](https?:\/\/[^"']+)["']/i.exec(r.text());
      return m ? { url: m[1], ...splitLabel(o.label) } : null;
    } catch (e) {
      if (e && e.local) return null;
      failures.push(e);
      return null;
    }
  };
  const rows3 = [];
  for (let i = 0; i < opts.length; i += AT_ONCE) rows3.push(...await Promise.all(opts.slice(i, i + AT_ONCE).map(one)));
  const ok = rows3.filter(Boolean);
  if (!ok.length && opts.length && failures.length === opts.length) throw failures[0];
  return ok;
}
async function movieHit(title, req) {
  return firstHit(titleSlugs(title.titles, null), async (slug2) => {
    const r = await req(`${SITE4}/pelicula/${slug2}/`);
    if (!r.ok) return null;
    const html = r.text();
    return html.includes("trembed=") && accepted(html, title) ? html : null;
  }, 4);
}
async function episodeHit(title, req, onMissing = () => {
}) {
  return firstHit(titleSlugs(title.titles, null), async (slug2) => {
    const r = await req(`${SITE4}/serie/${slug2}/`);
    if (!r.ok) return null;
    const post3 = /data-post="(\d+)"/.exec(r.text());
    if (!post3) return null;
    const list13 = await req(`${SITE4}/wp-admin/admin-ajax.php`, {
      method: "POST",
      headers: { Referer: `${SITE4}/serie/${slug2}/` },
      body: { form: { action: "action_select_season", season: String(title.season), post: post3[1] } }
    });
    if (!list13.ok) return null;
    const wantS = Number(title.season), wantE = Number(title.episode);
    let href = null;
    let seasonSeen = false;
    for (const m of list13.text().matchAll(/href="([^"]+\/capitulo\/[^"]+)"/g)) {
      const n = /temporada-(\d+)-capitulo-(\d+)/i.exec(m[1]);
      if (!n || Number(n[1]) !== wantS) continue;
      seasonSeen = true;
      if (Number(n[2]) === wantE) {
        href = m[1];
        break;
      }
    }
    if (!href) {
      onMissing(seasonSeen);
      return null;
    }
    const ep = await req(href, { headers: { Referer: `${SITE4}/serie/${slug2}/` } });
    if (!ep.ok) return null;
    const html = ep.text();
    return html.includes("trembed=") && accepted(html, title, true) ? html : null;
  }, 3);
}
async function list4(title, { req }) {
  const tv2 = title.kind === "tv";
  if (tv2 && (title.season == null || title.episode == null)) return [];
  let missing = null;
  const page4 = await (tv2 ? episodeHit(title, req, (seasonFound) => {
    if (!missing || seasonFound) missing = { seasonFound };
  }) : movieHit(title, req));
  if (!page4) return missing ? episodeMissing(missing.seasonFound) : [];
  return orEmpty(async () => toEmbeds(id4, await embedRows(page4, req)));
}

// src/sources/seriesflix.js
var seriesflix_exports = {};
__export(seriesflix_exports, {
  HOSTS: () => HOSTS6,
  ORIGIN: () => ORIGIN5,
  id: () => id5,
  kinds: () => kinds5,
  list: () => list5,
  name: () => name5,
  rows: () => rows,
  seasonCheck: () => seasonCheck
});
var id5 = "seriesflix";
var name5 = "Seriesflix";
var kinds5 = ["tv"];
var HOSTS6 = ["seriesflixhd.homes"];
var SITE5 = "https://seriesflixhd.homes";
var ORIGIN5 = SITE5;
var decode2 = (b64) => {
  try {
    return atob(b64);
  } catch (_) {
    return "";
  }
};
function unwrap(url) {
  const m = /^https?:\/\/[^/]+\/iframe\/?\?url=([^&]+)/i.exec(url);
  if (!m) return url;
  try {
    const inner = decodeURIComponent(m[1]);
    return /^https?:\/\//i.test(inner) ? inner : url;
  } catch (_) {
    return url;
  }
}
function rows(html) {
  const out = [];
  for (const block of html.split('<div class="drpdn">').slice(1)) {
    const lang = (/<span>([A-ZÁÉÍÓÚÑ ]+)<span>Idioma<\/span>/.exec(block) || [])[1];
    if (!lang) continue;
    for (const m of block.matchAll(/data-url="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)) {
      const url = unwrap(decode2(m[1]));
      if (!/^https?:\/\//i.test(url)) continue;
      const info = ((/<span>[^<]*<span>([^<]*)<\/span><\/span>/.exec(m[2]) || [])[1] || "").split("\u2022");
      out.push({ url, lang, quality: (info[0] || "").trim(), server: (info[1] || "").trim() });
    }
  }
  return out;
}
async function episodePage(title, slug2, season, episode, req) {
  const r = await req(`${SITE5}/episodio/${slug2}-${season}x${episode}`);
  if (!r.ok) return null;
  const page4 = r.text();
  const y = /<span class="Date">(\d{4})<\/span>/.exec(page4);
  if (!y && title.year) return null;
  return !title.year || episodeYearOk(Number(y[1]), title) ? page4 : null;
}
async function list5(title, { req }) {
  if (title.kind !== "tv" || title.season == null || title.episode == null) return [];
  const html = await firstHit(titleSlugs(title.titles, null), (slug2) => episodePage(title, slug2, title.season, title.episode, req), 4);
  if (!html) return [];
  return orEmpty(async () => toEmbeds(id5, rows(html)));
}
var AT_ONCE2 = 3;
async function seasonCheck(title, seasons, { req }) {
  if (title.kind !== "tv") return { found: false };
  const slug2 = await firstHit(titleSlugs(title.titles, null), async (s) => await episodePage(title, s, 1, 1, req) ? s : null, 4);
  if (!slug2) return req.exhausted && req.exhausted() ? null : { found: false };
  const has2 = {};
  const one = async (n) => {
    if (Number(n) === 1) {
      has2[n] = true;
      return;
    }
    try {
      const r = await req(`${SITE5}/episodio/${slug2}-${n}x1`, { retry: false });
      has2[n] = r.ok ? true : r.status === 404 ? false : null;
    } catch (e) {
      if (!(e && e.local)) throw e;
      has2[n] = null;
    }
  };
  for (let i = 0; i < seasons.length; i += AT_ONCE2) await Promise.all(seasons.slice(i, i + AT_ONCE2).map(one));
  return { found: true, has: has2 };
}

// src/sources/embed69.js
var embed69_exports = {};
__export(embed69_exports, {
  HOSTS: () => HOSTS7,
  ORIGIN: () => ORIGIN6,
  decryptLink: () => decryptLink,
  hasEpisode: () => hasEpisode,
  id: () => id6,
  kinds: () => kinds6,
  list: () => list6,
  name: () => name6,
  solvePow: () => solvePow
});

// src/sources/anubis.js
var API3 = "/.within.website/x/cmd/anubis/api/pass-challenge";
function anubisChallenge(html) {
  const m = /<script id="anubis_challenge"[^>]*>([\s\S]*?)<\/script>/.exec(String(html || ""));
  if (!m) return null;
  let j;
  try {
    j = JSON.parse(m[1]);
  } catch (_) {
    return null;
  }
  const c = j && j.challenge, r = j && j.rules;
  if (!c || typeof c.randomData !== "string" || typeof c.id !== "string" || !r) return null;
  const difficulty = Number(r.difficulty);
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 6) return null;
  return { data: c.randomData, id: c.id, difficulty };
}
function solveAnubis(kino, data, difficulty) {
  const zeros = "0".repeat(difficulty);
  for (let nonce = 0; nonce < 2e7; nonce++) {
    const hash = kino.crypto.hash("sha256", data + nonce);
    if (hash.startsWith(zeros)) return { hash, nonce };
  }
  return null;
}
async function passAnubis(kino, req, url, opts) {
  const started = Date.now();
  let r = await req(url, opts);
  let html = r.ok ? await r.text() : "";
  const ch = r.ok ? anubisChallenge(html) : null;
  if (ch) {
    const sol = solveAnubis(kino, ch.data, ch.difficulty);
    if (sol) {
      const origin = new URL(url).origin;
      const elapsed = Math.max(1e3, Date.now() - started);
      const pass = `${origin}${API3}?id=${encodeURIComponent(ch.id)}&response=${sol.hash}&nonce=${sol.nonce}&redir=${encodeURIComponent(url)}&elapsedTime=${elapsed}`;
      try {
        const rp = await req(pass, opts);
        if (rp && typeof rp.text === "function") await rp.text();
      } catch (_) {
      }
      r = await req(url, opts);
      html = r.ok ? await r.text() : "";
    }
  }
  return { ok: r.ok, status: r.status, html };
}
async function getThroughAnubis(kino, req, url, opts) {
  const res = await passAnubis(kino, req, url, opts);
  return res.ok ? res.html : null;
}

// src/sources/embed69.js
var id6 = "embed69";
var name6 = "Embed69";
var kinds6 = ["movie", "tv"];
var HOSTS7 = ["embed69.org"];
var SITE6 = "https://embed69.org";
var ORIGIN6 = SITE6;
var HEADERS = { Referer: "https://sololatino.net/" };
var POW_CAP = 1e5;
function solvePow(kino, challenge, difficulty, cap = POW_CAP) {
  const zeros = "0".repeat(difficulty);
  for (let n = 0; n <= cap; n++) if (kino.crypto.hash("sha256", challenge + n).startsWith(zeros)) return n;
  return null;
}
function decryptLink(kino, keyHex, b64) {
  const raw = atob(b64);
  let ivHex = "";
  for (let i = 0; i < 16; i++) ivHex += raw.charCodeAt(i).toString(16).padStart(2, "0");
  return kino.crypto.decrypt("aes-256-cbc", { key: keyHex, keyEncoding: "hex", iv: ivHex, ivEncoding: "hex", data: btoa(raw.slice(16)) });
}
var quoted = (html, name12) => {
  const m = new RegExp(name12 + "\\s*=\\s*'([^']*)'").exec(html);
  return m ? m[1] : null;
};
async function list6(title, { kino: kino, req }) {
  if (!title.imdbId) return [];
  const tv2 = title.kind === "tv";
  if (tv2 && (title.season == null || title.episode == null)) return [];
  const path = tv2 ? `${title.imdbId}-${Number(title.season)}x${String(title.episode).padStart(2, "0")}` : title.imdbId;
  return orEmpty(async () => {
    const html = await getThroughAnubis(kino, req, `${SITE6}/f/${path}`, { headers: HEADERS });
    if (html == null) return [];
    const data = /let\s+dataLink\s*=\s*(\[.+\]);/.exec(html);
    const challenge = quoted(html, "LINK_CHALLENGE"), salt = quoted(html, "LINK_SALT");
    if (!data || !challenge || salt == null) return [];
    let langs;
    try {
      langs = JSON.parse(data[1]);
    } catch (_) {
      return [];
    }
    const keyHex = kino.crypto.hash("sha256", challenge + salt);
    const rows3 = [];
    for (const l of langs) {
      for (const e of l && l.sortedEmbeds || []) {
        if (!e || e.servername === "download" || typeof e.link !== "string") continue;
        try {
          rows3.push({ url: decryptLink(kino, keyHex, e.link).replace(/`/g, "").trim(), lang: l.video_language, server: e.servername });
        } catch (_) {
        }
      }
    }
    return toEmbeds(id6, rows3);
  });
}
async function hasEpisode(title, season, episode, { kino: kino, req }) {
  if (!title.imdbId) return false;
  let res;
  try {
    res = await passAnubis(kino, req, `${SITE6}/f/${title.imdbId}-${Number(season)}x${String(episode).padStart(2, "0")}`, { headers: HEADERS, retry: false });
  } catch (e) {
    if (e && e.local) return null;
    throw e;
  }
  if (res.status === 404) return false;
  if (!res.ok) return null;
  if (/let\s+dataLink\s*=\s*\[/.test(res.html)) return true;
  return /^\s*\{\s*"error"\s*:/.test(res.html) ? false : null;
}

// src/sources/zoowomaniacos.js
var zoowomaniacos_exports = {};
__export(zoowomaniacos_exports, {
  HOSTS: () => HOSTS8,
  ORIGIN: () => ORIGIN7,
  id: () => id7,
  kinds: () => kinds7,
  list: () => list7,
  name: () => name7,
  overlap: () => overlap,
  pick: () => pick,
  playerRows: () => playerRows
});
var id7 = "zoowomaniacos";
var name7 = "Zoowomaniacos";
var kinds7 = ["movie"];
var HOSTS8 = ["zoowomaniacos.org"];
var SITE7 = "https://zoowomaniacos.org";
var ORIGIN7 = SITE7;
var AJAX = { Referer: SITE7 + "/", Origin: SITE7, "X-Requested-With": "XMLHttpRequest" };
var MAX_SEARCHES = 1;
var THRESHOLD = 0.8;
var tokens = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
function overlap(a, b) {
  const x = tokens(a), y = tokens(b);
  if (!x.length || !y.length) return 0;
  const common = x.filter((t2) => y.includes(t2)).length;
  return common / Math.max(x.length, y.length);
}
var parts = (a2) => [a2, ...String(a2).split(/\s+-\s+|[()]/)].filter((p) => p.trim());
function pick(rows3, titles, year2) {
  let best = null, bestScore = 0;
  for (const row of rows3) {
    if (!row || !row.a1 || !yearMatches(row.a4, year2)) continue;
    const score = Math.max(...titles.flatMap((t2) => parts(row.a2 || "").map((p) => overlap(t2, p))), 0);
    if (score >= THRESHOLD && score > bestScore) {
      best = row;
      bestScore = score;
    }
  }
  return best;
}
var MEDIA = /^https?:\/\/(?:www\.)?archive\.org\/.+\.(?:mp4|mkv|avi)(?:\?.*)?$/i;
function playerRows(html, lang) {
  const urls = [...new Set([...html.matchAll(/src=["'](https?:\/\/[^"']+)["']/g)].map((m) => m[1]))];
  const rows3 = urls.filter((u) => u.includes("ok.ru/videoembed/")).map((url) => ({ url, lang, server: "okru" }));
  const direct = urls.filter((u) => MEDIA.test(u)).map((embedUrl) => ({ source: id7, lang: normLang(lang), server: "direct", embedUrl, quality: null }));
  return { embeds: toEmbeds(id7, rows3), direct };
}
async function list7(title, { req }) {
  if (title.kind !== "movie") return [];
  const wanted = [], seen = /* @__PURE__ */ new Set();
  for (const t2 of [title.titles.original, title.titles.esMX, title.titles.en, title.titles.esES]) {
    const k = tokens(t2).join(" ");
    if (k && !seen.has(k)) {
      seen.add(k);
      wanted.push(t2);
    }
  }
  return orEmpty(async () => {
    let row = null;
    for (const q of wanted.slice(0, MAX_SEARCHES)) {
      const r = await req(`${SITE7}/alternativo3/server.php`, {
        method: "POST",
        headers: AJAX,
        body: { form: { start: "0", length: "20", metodo: "ObtenerListaTotal", "search[value]": q } }
      });
      if (!r.ok) continue;
      let data;
      try {
        data = JSON.parse(r.text()).data;
      } catch (_) {
        continue;
      }
      row = Array.isArray(data) ? pick(data, wanted, title.year) : null;
      if (row) break;
    }
    if (!row) return [];
    const p = await req(`${SITE7}/testplayer.php?id=${encodeURIComponent(row.a1)}`, { headers: { Referer: SITE7 + "/" } });
    if (!p.ok) return [];
    const html = p.text();
    const lang = /castellano/i.test(html) ? "esp" : /latino/i.test(html) ? "lat" : "sub";
    const { embeds, direct } = playerRows(html, lang);
    return [...embeds, ...direct];
  });
}

// src/sources/deepflix.js
var deepflix_exports = {};
__export(deepflix_exports, {
  HOSTS: () => HOSTS9,
  ORIGIN: () => ORIGIN8,
  id: () => id8,
  kinds: () => kinds8,
  list: () => list8,
  name: () => name8,
  streamPath: () => streamPath
});
var id8 = "deepflix";
var name8 = "DeepFlix";
var kinds8 = ["movie", "tv"];
var HOSTS9 = ["mg.homelabx.qzz.io"];
var SITE8 = "https://mg.homelabx.qzz.io";
var ORIGIN8 = SITE8;
function streamPath(title) {
  if (!title || !/^tt\d{5,12}$/.test(String(title.imdbId || ""))) return null;
  if (title.kind === "tv") {
    if (title.season == null || title.episode == null) return null;
    const s = Number(title.season), e = Number(title.episode);
    if (!Number.isInteger(s) || !Number.isInteger(e) || s < 0 || e < 1) return null;
    return `series/${title.imdbId}:${s}:${e}`;
  }
  return `movie/${title.imdbId}`;
}
async function list8(title, { req }) {
  const path = streamPath(title);
  if (!path) return [];
  return orEmpty(async () => {
    const r = await req(`${SITE8}/stream/${path}.json`);
    if (!r.ok) return [];
    let streams;
    try {
      streams = JSON.parse(r.text()).streams;
    } catch (_) {
      return [];
    }
    if (!Array.isArray(streams)) return [];
    const out = [];
    for (const s of streams) {
      const url = s && s.url;
      if (typeof url !== "string" || !url.startsWith(SITE8 + "/resolve/")) continue;
      if (out.some((e) => e.embedUrl === url)) continue;
      out.push({ source: id8, lang: "lat", server: "direct", embedUrl: url, quality: null });
    }
    return out;
  });
}

// src/sources/pelisplus.js
var pelisplus_exports = {};
__export(pelisplus_exports, {
  HOSTS: () => HOSTS10,
  ORIGIN: () => ORIGIN9,
  id: () => id9,
  kinds: () => kinds9,
  list: () => list9,
  matches: () => matches,
  name: () => name9,
  results: () => results,
  rows: () => rows2
});
var id9 = "pelisplus";
var name9 = "PelisPlusHD";
var kinds9 = ["movie", "tv"];
var HOSTS10 = ["ww6.pelisplushd.to", "pelisplushd.la", "www.pelisplushd.la"];
var SITE9 = "https://ww6.pelisplushd.to";
var ORIGIN9 = SITE9;
var HEADERS2 = { Referer: SITE9 + "/", "Accept-Language": "es-MX,es;q=0.9" };
var MAX_SEARCHES2 = 2;
var MAX_PAGES = 2;
var attr = (tag, name12) => (new RegExp(`\\b${name12}="([^"]*)"`, "i").exec(tag) || [])[1] || "";
var resultTitle = (t2) => t2.replace(/^VER\s+/i, "").replace(/\s+Online\b.*$/i, "").trim();
function results(html, kind) {
  const dir = kind === "tv" ? "/serie/" : "/pelicula/";
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*class="Posters-link"[^>]*>/g)) {
    const href = attr(m[0], "href");
    if (!href.startsWith(dir)) continue;
    const t2 = resultTitle(attr(m[0], "data-title"));
    out.push({ url: new URL(href, SITE9).href, title: t2.replace(/\s*\(\d{4}\)\s*$/, ""), year: yearIn(t2) });
  }
  return out;
}
function matches(list13, title) {
  const wanted = new Set(Object.values(title.titles || {}).map(slugify).filter(Boolean));
  return list13.filter((r) => wanted.has(slugify(r.title)) && yearMatches(r.year, title.kind === "tv" ? null : title.year));
}
function rows2(html) {
  const out = [];
  for (const m of html.matchAll(/<li\b[^>]*\bdata-url="(https?:\/\/[^"]+)"[^>]*>/g)) out.push({ url: m[1], lang: attr(m[0], "data-name"), server: "" });
  const names = {};
  for (const m of html.matchAll(/<li\b[^>]*\bdata-id="(\d+)"[^>]*>([\s\S]*?)<\/li>/g)) names[m[1]] = m[2].replace(/<[^>]+>/g, " ").trim();
  for (const m of html.matchAll(/<span\b[^>]*\blid="(\d+)"[^>]*\burl="(https?:\/\/[^"]+)"/g)) out.push({ url: m[2], lang: "Latino", server: names[m[1]] || "" });
  return out;
}
var pageYear2 = (html) => yearIn((/<title>([^<]*)<\/title>/i.exec(html) || [])[1]);
async function page(url, req) {
  const r = await req(url, { headers: HEADERS2 });
  return r.ok ? r.text() : null;
}
async function list9(title, { req }) {
  const tv2 = title.kind === "tv";
  if (tv2 && (title.season == null || title.episode == null)) return [];
  const terms = [...new Set([title.titles && title.titles.esMX, title.titles && title.titles.original].filter(Boolean))].slice(0, MAX_SEARCHES2);
  return orEmpty(async () => {
    for (const term of terms) {
      const html = await page(`${SITE9}/search?s=${encodeURIComponent(term)}`, req);
      const found = html ? matches(results(html, title.kind), title).slice(0, MAX_PAGES) : [];
      for (const hit of found) {
        const own = await page(hit.url, req);
        if (!own || !yearMatches(pageYear2(own), title.year)) continue;
        const body = tv2 ? await page(`${hit.url}/temporada/${Number(title.season)}/capitulo/${Number(title.episode)}`, req) : own;
        if (!body) continue;
        return toEmbeds(id9, rows2(body).filter((r) => normLang(r.lang)));
      }
    }
    return [];
  });
}

// src/sources/pelispanda.js
var pelispanda_exports = {};
__export(pelispanda_exports, {
  HOSTS: () => HOSTS11,
  ORIGIN: () => ORIGIN10,
  id: () => id10,
  kinds: () => kinds10,
  list: () => list10,
  name: () => name10,
  pick: () => pick2,
  queries: () => queries
});
var id10 = "pelispanda";
var name10 = "PelisPanda";
var kinds10 = ["movie", "tv"];
var HOSTS11 = ["pelispanda.org"];
var SITE10 = "https://pelispanda.org";
var ORIGIN10 = SITE10;
var API4 = SITE10 + "/wp-json/wpreact/v1";
var HEADERS3 = { Referer: SITE10 + "/", "Accept-Language": "es-MX,es;q=0.9" };
var TYPES = { movie: ["pelicula"], tv: ["serie", "anime"] };
function queries(titles) {
  const out = [];
  for (const t2 of [titles && titles.esMX, titles && titles.original, titles && titles.esES]) {
    const q = String(t2 || "").trim();
    if (q && !out.some((o) => o.toLowerCase() === q.toLowerCase())) out.push(q);
  }
  return out.slice(0, 2);
}
function pick2(results3, title) {
  const types = TYPES[title.kind] || [];
  return (Array.isArray(results3) ? results3 : []).find((r) => r && r.slug && String(r.tmdb_id) === String(title.tmdbId) && types.includes(r.type)) || null;
}
async function list10(title, { req }) {
  const tv2 = title.kind === "tv";
  if (!title.tmdbId || tv2 && (title.season == null || title.episode == null)) return [];
  return orEmpty(async () => {
    let match = null;
    for (const q of queries(title.titles)) {
      const j = await getJson(req, `${API4}/search?query=${encodeURIComponent(q)}`);
      match = pick2(j && j.results, title);
      if (match) break;
    }
    if (!match) return [];
    const data = await getJson(req, `${API4}/${tv2 ? "serie" : "movie"}/${encodeURIComponent(match.slug)}/related`);
    let embeds = data && Array.isArray(data.embeds) ? data.embeds : [];
    if (tv2) embeds = embeds.filter((e) => e && Number(e.season) === Number(title.season) && Number(e.episode) === Number(title.episode));
    return toEmbeds(id10, embeds.filter((e) => e && typeof e.url === "string").map((e) => ({ url: e.url, lang: e.lang || "Latino", quality: e.quality, server: "" })));
  });
}

// src/sources/tioplus.js
var tioplus_exports = {};
__export(tioplus_exports, {
  HOSTS: () => HOSTS12,
  ORIGIN: () => ORIGIN11,
  id: () => id11,
  kinds: () => kinds11,
  list: () => list11,
  matches: () => matches2,
  name: () => name11,
  players: () => players,
  results: () => results2
});
var id11 = "tioplus";
var name11 = "TioPlus";
var kinds11 = ["movie", "tv"];
var HOSTS12 = ["tioplus.app"];
var SITE11 = "https://tioplus.app";
var ORIGIN11 = SITE11;
var HEADERS4 = { Referer: SITE11 + "/", "Accept-Language": "es-MX,es;q=0.9" };
var SKIP = /^(netu|plus|vidg)\b/i;
var MAX_PLAYERS = 3;
var searchTerm = (t2) => String(t2 || "").split(/\s*[:(]/)[0].trim();
function results2(html, kind) {
  const dir = kind === "tv" ? "/serie/" : "/pelicula/";
  const out = [];
  for (const m of html.matchAll(/<a class='itemA' href="([^"]+)">([\s\S]*?)<\/a>/g)) {
    if (!m[1].startsWith(SITE11 + dir)) continue;
    const h2 = ((/<h2>([^<]*)<\/h2>/.exec(m[2]) || [])[1] || "").trim();
    out.push({ url: m[1], title: h2.replace(/\s*\(\d{4}\)\s*$/, ""), year: yearIn(h2) });
  }
  return out;
}
function matches2(list13, title) {
  const wanted = new Set(Object.values(title.titles || {}).map(slugify).filter(Boolean));
  return list13.filter((r) => wanted.has(slugify(r.title)) && yearMatches(r.year, title.year));
}
function players(html) {
  const out = [];
  for (const tab of html.split(/<button\b[^>]*class='[^']*\bbutton\b[^']*'/).slice(1)) {
    const lang = (/>([^<]{3,40})<svg/.exec(tab) || [])[1] || "";
    for (const m of tab.matchAll(/<li\b[^>]*\bdata-server="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)) {
      const label4 = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      out.push({ value: m[1], name: label4.split(/\s+-\s+/)[0].trim(), lang: lang.trim() });
    }
  }
  return out;
}
async function page2(url, req, referer) {
  const r = await req(url, { headers: referer ? { ...HEADERS4, Referer: referer } : HEADERS4 });
  return r.ok ? r.text() : null;
}
async function list11(title, { req }) {
  const tv2 = title.kind === "tv";
  if (tv2 && (title.season == null || title.episode == null)) return [];
  const t2 = title.titles || {};
  const terms = [...new Set([t2.esMX, t2.original].map(searchTerm).filter(Boolean))];
  return orEmpty(async () => {
    let body = null, at4 = null;
    for (const q of terms) {
      const html = await page2(`${SITE11}/search/${encodeURIComponent(q + " ")}`, req);
      const hit = html && matches2(results2(html, title.kind), title)[0];
      if (!hit) continue;
      at4 = tv2 ? `${hit.url}/season/${Number(title.season)}/episode/${Number(title.episode)}` : hit.url;
      body = await page2(at4, req);
      if (!body) continue;
      const y = yearIn((/<title>([^<]*)<\/title>/i.exec(body) || [])[1]);
      if (tv2 ? episodeYearOk(y, title) : yearMatches(y, title.year)) break;
      body = null;
    }
    if (!body) return [];
    const wanted = players(body).filter((p) => normLang(p.lang) && !SKIP.test(p.name)).slice(0, MAX_PLAYERS);
    const rows3 = [];
    for (const p of wanted) {
      try {
        const html = await page2(`${SITE11}/player/${btoa(p.value)}`, req, at4);
        const url = html && (/location\.href\s*=\s*['"](https?:\/\/[^'"]+)['"]/.exec(html) || [])[1];
        if (url) rows3.push({ url, lang: p.lang, server: p.name });
      } catch (e) {
        if (!(e && e.local)) throw e;
        break;
      }
    }
    return toEmbeds(id11, rows3);
  });
}

// src/sources/index.js
var SOURCES = [lamovie_exports, hackstore_exports, cinecalidad_exports, seriesmetro_exports, seriesflix_exports, embed69_exports, zoowomaniacos_exports, deepflix_exports, pelisplus_exports, pelispanda_exports, tioplus_exports];
var sourceById = (id12) => SOURCES.find((s) => s.id === id12) || null;

// src/resolve-door.js
var RESOLVER_ALIAS = "resolver";
var RESOLVER_REPO = "xuper-plugin/kino-plugin-kino-resolver";
var CAPTURE_MS = 18e3;
function headersOf(s) {
  const out = {};
  if (s.referer) out.Referer = s.referer;
  const h = s.headers;
  if (Array.isArray(h)) for (const x of h) {
    if (x && x.name) out[x.name] = String(x.value);
  }
  else if (h && typeof h === "object") for (const [k, v] of Object.entries(h)) {
    if (v != null) out[k] = String(v);
  }
  return out;
}
function pickBest(streams) {
  return streams.find((s) => s && s.url && (s.kind === "hls" || /\.m3u8(\?|$)/i.test(s.url))) || streams.find((s) => s && s.url) || null;
}
async function captureStreams(kino, embedUrl, referer) {
  const b = kino && kino.browser;
  if (!b || typeof b.capture !== "function") return [];
  const opts = { timeoutMs: CAPTURE_MS };
  if (referer) opts.headers = { Referer: referer };
  let cap;
  try {
    cap = await b.capture(embedUrl, opts);
  } catch {
    return [];
  }
  const out = [];
  for (const m of cap && cap.media || []) {
    if (!m || !m.url) continue;
    out.push({ url: m.url, kind: /\.m3u8(\?|$)/i.test(m.url) ? "hls" : "mp4", server: "browser", headers: m.headers || {} });
  }
  return out;
}
async function resolveViaHelper(e, kino, source) {
  const embedUrl = e.embedUrl;
  const referer = source && source.ORIGIN ? String(source.ORIGIN).replace(/\/+$/, "") + "/" : void 0;
  let res = null;
  try {
    res = await kino.plugins.call(RESOLVER_ALIAS, "resolve", { url: embedUrl, referer });
  } catch (err) {
    if (kino && kino.log) kino.log("[latino]", "resolver", err && err.code || "call_failed");
  }
  let streams = res && Array.isArray(res.streams) ? res.streams.slice() : [];
  const subtitles = res && Array.isArray(res.subtitles) ? res.subtitles.filter((x) => x && x.lang && x.url) : [];
  if (!streams.length && !(res && res.error === "dead")) streams = await captureStreams(kino, embedUrl, referer);
  const s = pickBest(streams);
  if (!s) return null;
  const headers = headersOf(s);
  return {
    url: s.url,
    ...s.kind === "hls" || /\.m3u8(\?|$)/i.test(s.url) ? { mime: HLS_MIME } : {},
    ...Object.keys(headers).length ? { headers } : {},
    ...subtitles.length ? { subtitles } : {}
  };
}
async function resolverInstalled(kino) {
  try {
    await kino.plugins.call(RESOLVER_ALIAS, "normalizeHost", { url: "https://probe.invalid/" });
    return true;
  } catch (err) {
    return (err && err.code) !== "provider_missing";
  }
}

// kino-plugin.json
var kino_plugin_default = { id: "latino", name: "Latino", version: "2.9.0", apiVersion: 31, recommends: ["xuper-plugin/kino-plugin-kino-resolver"], consumes: { resolver: { repo: "xuper-plugin/kino-plugin-kino-resolver", door: "resolver", calls: ["resolve", "normalizeHost", "rank"] }, imdb: { repo: "kinotvapp/kino-plugin-imdb-api", door: "imdb", calls: ["fromTmdb", "trailer"] } }, panel: { label: "Latino", labelEn: "Latino", iconFile: "panel-icon.png" }, entry: "plugin.js", icon: "icon.png", description: "Pel\xEDculas y series en espa\xF1ol latino, castellano o subtituladas desde varias fuentes, y una lista de canales de eventos deportivos en vivo", author: "xuper-plugin", homepage: "https://github.com/xuper-plugin/kino-plugin-latino", hosts: ["lamovie.org", "hackstore2.com", "www.cinecalidad.vg", "cinecalidad.vg", "www3.seriesmetro.net", "seriesmetro.net", "seriesflixhd.homes", "seriesflixhd.boats", "seriesflixhd.pw", "seriesflixhd.casa", "seriesflixhd.best", "embed69.org", "mg.homelabx.qzz.io", "image.tmdb.org", "zoowomaniacos.org", "goodstream.one", "*.goodstream.one", "vimeos.net", "*.vimeos.net", "vimeos.zip", "*.vimeos.zip", "hlswish.com", "*.hlswish.com", "streamwish.com", "*.streamwish.com", "streamwish.to", "*.streamwish.to", "strwish.com", "*.strwish.com", "wishembed.com", "*.wishembed.com", "filelions.com", "*.filelions.com", "hglink.to", "*.hglink.to", "vibuxer.com", "*.vibuxer.com", "vidhide.com", "*.vidhide.com", "vidhidepro.com", "*.vidhidepro.com", "dintezuvio.com", "*.dintezuvio.com", "minochinos.com", "*.minochinos.com", "filelions.to", "*.filelions.to", "morencius.com", "*.morencius.com", "fastream.to", "*.fastream.to", "voe.sx", "*.voe.sx", "ok.ru", "*.ok.ru", "archive.org", "*.archive.org", "nupload.me", "*.nupload.me", "nupload.my", "*.nupload.my", "ww6.pelisplushd.to", "www.pelisplushd.la", "pelisplushd.la", "pelispanda.org", "tioplus.app", "vidhidefast.com", "*.vidhidefast.com", "vidhideplus.com", "*.vidhideplus.com", "callistanise.com", "*.callistanise.com", "raw.githubusercontent.com", "imdb-video.media-imdb.com"], capabilities: ["search", "home", "browse", "episodes", "resolve", "scopedSearch", "download", "channels", "screen"], fetchHosts: "any", streamHosts: "any", categories: ["movies", "series"], color: "#C62828", section: { label: "Latino", labelEn: "Latino" }, theme: { accent: "#BA2D2A", onAccent: "#FFFFFF", background: "#0B0707", surface: "#1A1212", highlight: "#F4C7C3" }, browser: true, telemetry: true, settings: [{ key: "langSection", type: "section", label: "Idioma y calidad", labelEn: "Language and quality", hint: "Qu\xE9 copia se abre primero cuando un t\xEDtulo tiene varias.", hintEn: "Which copy opens first when a title has several." }, { key: "preferred", type: "select", label: "Idioma preferido", labelEn: "Preferred language", default: "lat", options: [{ value: "lat", label: "Latino", labelEn: "Latin Spanish" }, { value: "esp", label: "Castellano", labelEn: "Spain Spanish" }, { value: "sub", label: "Subtitulado", labelEn: "Subtitled" }], hint: "Lo que cambies en el panel manda hasta que uses Restablecer all\xED.", hintEn: "Set in the player panel, it wins until you use Reset there." }, { key: "maxQuality", type: "select", label: "Calidad m\xE1xima", labelEn: "Maximum quality", default: "auto", options: [{ value: "auto", label: "Autom\xE1tica", labelEn: "Automatic" }, { value: "1080p", label: "Hasta 1080p", labelEn: "Up to 1080p" }, { value: "720p", label: "Hasta 720p", labelEn: "Up to 720p" }, { value: "480p", label: "Hasta 480p (ahorra datos)", labelEn: "Up to 480p (saves data)" }], hint: "Lo que cambies en el panel manda hasta que uses Restablecer all\xED.", hintEn: "Set in the player panel, it wins until you use Reset there." }, { key: "srcSection", type: "section", label: "Fuentes", labelEn: "Sources", hint: "Apaga una fuente si te da problemas.", hintEn: "Turn a source off if it gives you trouble." }, { key: "src_lamovie", type: "toggle", label: "LaMovie", labelEn: "LaMovie", default: true }, { key: "src_hackstore", type: "toggle", label: "HackStore", labelEn: "HackStore", default: true }, { key: "src_cinecalidad", type: "toggle", label: "CineCalidad", labelEn: "CineCalidad", default: true }, { key: "src_seriesmetro", type: "toggle", label: "SeriesMetro", labelEn: "SeriesMetro", default: true }, { key: "src_seriesflix", type: "toggle", label: "Seriesflix", labelEn: "Seriesflix", default: true }, { key: "src_embed69", type: "toggle", label: "Embed69", labelEn: "Embed69", default: true }, { key: "src_zoowomaniacos", type: "toggle", label: "Zoowomaniacos", labelEn: "Zoowomaniacos", default: true }, { key: "liveSection", type: "section", label: "En vivo", labelEn: "Live" }, { key: "liveSports", type: "toggle", label: "Eventos deportivos en vivo", labelEn: "Live sports events", default: true, hint: "Partidos y canales deportivos, al d\xEDa. Salen en En vivo.", hintEn: "Matches and sports channels, updated daily. Shown in Live." }, { key: "homeSection", type: "section", label: "Inicio", labelEn: "Home" }, { key: "homeRows", type: "toggle", label: "Filas en Inicio", labelEn: "Rows on Home", default: true, hint: "Muestra los estrenos de Latino en el Inicio de Kino.", hintEn: "Shows Latino's new releases on Kino's Home." }, { key: "toolsSection", type: "section", label: "Estado", labelEn: "Status", hint: "Cada fuente dice si respondi\xF3 en su \xFAltima consulta.", hintEn: "Each source says whether it answered its last request." }, { key: "health", type: "status", label: "Fuentes", labelEn: "Sources" }, { key: "probe", type: "action", label: "Probar fuentes ahora", labelEn: "Test the sources now" }, { key: "clearCache", type: "action", label: "Borrar cach\xE9", labelEn: "Clear cache" }, { key: "resetPrefs", type: "action", label: "Restablecer preferencias", labelEn: "Reset preferences", confirm: "\xBFVolver a los valores de f\xE1brica de Latino?", confirmEn: "Go back to Latino's default settings?" }], liveStreamHosts: "any", screen: { orientation: "portrait", label: "Latino", labelEn: "Latino", icon: "movie", menuOpens: "screen", opensFrom: ["menu", "settings"], settingsButton: { label: "Abrir Latino", labelEn: "Open Latino" }, settingsIn: "both" }, provides: { catalog: { summary: "Titles this plugin finds, for the author's other plugins", calls: { search: { in: { q: "string", type: "string?", tmdb: "number?" }, out: "Item[]" }, episodes: { in: { ref: "string" }, out: "Episode[]" } }, types: { Item: { id: "string", ref: "string", title: "string", kind: "string", poster: "string?", backdrop: "string?", year: "string?", overview: "string?", tmdb: "number?" }, Episode: { season: "number", number: "number", ref: "string", title: "string?" } } } }, bundles: ["xuper-plugin/kino-plugin-kino-resolver", "kinotvapp/kino-plugin-imdb-api"], enhancements: { "40": { capabilities: ["trailer"] } } };

// src/util/hosts.js
function hostMatcher(entries) {
  const exact = /* @__PURE__ */ new Set();
  const suffixes = [];
  for (const raw of entries || []) {
    const h = String(typeof raw === "string" ? raw : raw && raw.host || "").toLowerCase();
    if (!h) continue;
    if (h.startsWith("*.")) suffixes.push(h.slice(1));
    else exact.add(h);
  }
  return (host2) => {
    const h = String(host2 || "").toLowerCase();
    return exact.has(h) || suffixes.some((s) => h.length > s.length && h.endsWith(s));
  };
}
var hostDeclared = hostMatcher(kino_plugin_default.hosts);
function urlDeclared(url) {
  let host2;
  try {
    host2 = new URL(url).hostname;
  } catch (_) {
    return false;
  }
  return hostDeclared(host2);
}

// src/util/http.js
var LAT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var RETRY_STATUS = /* @__PURE__ */ new Set([408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 524]);
var SLOW_ATTEMPT_MS = 3e3;
var fetchAllowed = (kino, url) => kino && kino.fetchAnyHost === true || urlDeclared(url);
var requestPool = (n) => ({ left: n });
function makeRequester(kino, { budget = 12, deadline = Date.now() + 8e3, pools = [], concurrency = Infinity, maxMs = 8e3 } = {}) {
  let used = 0;
  let active = 0;
  const waiting = [];
  const acquire = () => active < concurrency ? (active++, Promise.resolve()) : new Promise((r) => waiting.push(r));
  const release = () => {
    const next = waiting.shift();
    if (next) next();
    else active--;
  };
  function makeLocalError(code, message) {
    const e = kino.error(code, message);
    e.local = true;
    return e;
  }
  async function once(url, opts, timing = {}) {
    if (!fetchAllowed(kino, url)) throw makeLocalError("host_not_allowed", "host not declared: " + hostOf(url));
    await acquire();
    try {
      if (used >= budget) throw makeLocalError("unavailable", "budget spent at " + url);
      if (pools.some((p) => p.left <= 0)) throw makeLocalError("unavailable", "call allowance spent at " + url);
      const left = deadline - Date.now();
      if (left <= 0) throw makeLocalError("unavailable", "deadline before " + url);
      used++;
      for (const p of pools) p.left--;
      const headers = { "User-Agent": LAT_UA, ...opts.headers || {} };
      const { retry, ...rest } = opts;
      const sentAt = Date.now();
      try {
        return await kino.fetch(url, { ...rest, headers, timeoutMs: Math.min(maxMs, left) });
      } finally {
        timing.spentMs = Date.now() - sentAt;
      }
    } finally {
      release();
    }
  }
  let degraded = false;
  const roomToRetry = () => used < budget && !pools.some((p) => p.left <= 0) && deadline - Date.now() > 600;
  async function send(url, opts = {}) {
    const timing = {};
    try {
      const r = await once(url, opts, timing);
      if (opts.retry === false || !RETRY_STATUS.has(r.status)) return r;
      if (roomToRetry() && timing.spentMs < SLOW_ATTEMPT_MS) {
        await kino.sleep(600);
        return once(url, opts);
      }
      return r;
    } catch (e) {
      if (opts.retry === false || e && (e.local || e.code === "host_not_allowed")) throw e;
      if (roomToRetry() && !(timing.spentMs >= SLOW_ATTEMPT_MS)) {
        await kino.sleep(600);
        return once(url, opts);
      }
      throw e;
    }
  }
  async function req(url, opts = {}) {
    const r = await send(url, opts);
    if (r && (r.status === 429 || r.status >= 500)) degraded = true;
    return r;
  }
  req.degraded = () => degraded;
  req.used = () => used;
  req.exhausted = () => used >= budget || deadline - Date.now() <= 0 || pools.some((p) => p.left <= 0);
  req.left = () => Math.max(0, deadline - Date.now());
  return req;
}
var hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch (_) {
    return String(url).slice(0, 80);
  }
};

// src/i18n.js
var WORDS = {
  es: {
    notFound: "No encontr\xE9 este t\xEDtulo en espa\xF1ol.",
    seasonMissing: "Latino todav\xEDa no tiene la temporada {season} de {title} en espa\xF1ol.",
    episodeMissing: "Latino todav\xEDa no tiene el cap\xEDtulo {episode} de la temporada {season} de {title} en espa\xF1ol.",
    notInSpanish: "no disponible en espa\xF1ol",
    sourcesDown: "Las fuentes en espa\xF1ol no responden ahora.",
    tmdbDown: "TMDB no responde ahora. Intenta de nuevo en un rato.",
    noPlayable: "Encontr\xE9 el t\xEDtulo, pero ninguna copia abri\xF3. Intenta de nuevo en un rato.",
    needResolver: "Para reproducir, abre Latino desde el men\xFA e instala el motor de reproducci\xF3n que te pedir\xE1.",
    copyFailed: "Esta copia no abri\xF3. Prueba con otro servidor.",
    lat: "Latino",
    esp: "Castellano",
    sub: "Subtitulado",
    direct: "Directo",
    keepOneSource: "Deja al menos una fuente encendida.",
    healthOk: "ok",
    healthFail: "falla",
    healthNone: "sin datos",
    healthOff: "apagada",
    probeDone: "Prob\xE9 las fuentes con un t\xEDtulo de prueba: {ok} responden, {fail} fallan.",
    probeNoTmdb: "No pude consultar TMDB para la prueba. Intenta de nuevo en un rato.",
    probeNone: "No hay fuentes encendidas para probar.",
    cacheCleared: "Listo: borr\xE9 {n} datos guardados.",
    cacheClearedOne: "Listo: borr\xE9 1 dato guardado.",
    prefsReset: "Restablec\xED tus preferencias.",
    rowMovies: "Estrenos en latino",
    rowSeries: "Series en latino",
    rowHackstore: "Reci\xE9n agregadas",
    rowHackstoreSeries: "Series reci\xE9n agregadas",
    panelTitle: "Latino",
    tabCopy: "Esta copia",
    tabSummary: "Resumen",
    tabAvail: "Disponibilidad",
    tabPrefs: "Preferencias",
    tabFail: "Si falla",
    tabError: "No se pudo cargar esta pesta\xF1a",
    nowPlaying: "Reproduciendo ahora",
    copyLang: "Idioma: {v}",
    copyQuality: "Calidad: {v}",
    copyServer: "Servidor: {v}",
    copySite: "Fuente: {v}",
    copyManual: "Cambiaste de copia: la elegida sola era {v}",
    copyChosen: "Elegida entre {n} copias",
    copyChosenOne: "Elegida entre 1 copia",
    copyNoInfo: "Todav\xEDa no s\xE9 qu\xE9 copia suena.",
    statResolution: "Imagen {v}",
    statNetwork: "Red {v}",
    statStalls: "Cortes en esta sesi\xF3n: {v}",
    netWifi: "Wi-Fi",
    netEthernet: "cable",
    netCellular: "datos m\xF3viles",
    netOther: "otra red",
    availNoTmdb: "Este t\xEDtulo no tiene ficha para revisar",
    availPartial: "Respuesta parcial: algunas fuentes no contestaron",
    availSeasons: "Temporadas sin versi\xF3n en espa\xF1ol: {v}",
    availNone: "Ninguna fuente contest\xF3 con copias de este t\xEDtulo",
    prefPreferred: "Idioma preferido",
    prefMaxQuality: "Calidad m\xE1xima",
    langLat: "Latino",
    langEsp: "Castellano",
    langSub: "Subtitulado",
    qAuto: "Autom\xE1tica",
    qUpTo: "Hasta {v}",
    qUpTo480: "Hasta 480p (ahorra datos)",
    prefAvoid: "Evitar {v}",
    prefAvoidHint: "Pasa al final de la lista, no se borra",
    prefReset: "Restablecer preferencias",
    prefResetConfirm: "\xBFVolver a tus ajustes de siempre?",
    prefApplies: "Se aplica al abrir la pr\xF3xima copia",
    prefSaved: "Listo: se aplica en la pr\xF3xima copia",
    nextEp: "Siguiente: T{s} \xB7 E{e}{tail}",
    nextSeason: "Siguiente: temporada {s}, E{e}{tail}",
    nextEnd: "Fin de la temporada {s}",
    nextSpanish: "en espa\xF1ol en {v}",
    nextSubOnly: "solo subtitulado",
    nextNone: "no encontrado en espa\xF1ol",
    nextChecking: "comprobando\u2026",
    prefNow: "Ahora: {v}",
    prefFirst: "{v} primero",
    prefUpTo: "hasta {v}",
    prefAutoQ: "calidad autom\xE1tica",
    prefAvoidList: "evitar: {v}",
    failTips: "Si una copia no abre: prueba otra desde el men\xFA Servidor, revisa tu Wi-Fi o int\xE9ntalo m\xE1s tarde.",
    availNoEpisode: "sin este cap\xEDtulo",
    availNoTitle: "sin esta pel\xEDcula",
    availSeasonGone: "Esta temporada no tiene versi\xF3n en espa\xF1ol",
    prefWins: "Lo que cambies aqu\xED manda sobre Ajustes hasta que uses Restablecer (abajo)",
    failAllGood: "Todo bien: en esta sesi\xF3n no ha fallado ninguna copia",
    failTimeout: "El servidor tard\xF3 en contestar",
    failNetwork: "No hubo conexi\xF3n con el servidor",
    failNotFound: "El servidor ya no tiene esta copia",
    failUnavailable: "El servidor no est\xE1 disponible ahora",
    failGeneric: "La copia no abri\xF3",
    failTried: "Copias probadas: {v}",
    failHowTo: "Abre el men\xFA Servidor del reproductor para elegir otra copia",
    failReport: "Avisar de esta copia",
    failReportConfirm: "Se enviar\xE1 un aviso t\xE9cnico sin datos personales",
    failReported: "Listo: se env\xEDa el aviso si tienes los reportes activados",
    failAlready: "Ya avis\xE9 de esta copia en las \xFAltimas 12 horas",
    failReportOff: "El aviso no est\xE1 activo en Ajustes",
    stallsHint: "Se ha cortado {n} veces: mira la pesta\xF1a Si falla",
    sumRating: "Calificaci\xF3n {v}",
    sumCast: "Reparto: {v}",
    tabHome: "Inicio",
    tabMovies: "Pel\xEDculas",
    tabSeries: "Series",
    seriesGenre: "Series de {g}",
    badge_2160p: "4K",
    g_accion: "Acci\xF3n",
    g_comedia: "Comedia",
    g_drama: "Drama",
    g_terror: "Terror",
    g_suspense: "Suspenso",
    g_animacion: "Animaci\xF3n",
    g_crimen: "Crimen",
    g_aventura: "Aventura",
    g_romance: "Romance",
    g_familia: "Familia",
    g_misterio: "Misterio",
    "g_ciencia-ficcion": "Ciencia ficci\xF3n",
    g_fantasia: "Fantas\xEDa",
    "g_sci-fi-fantasy": "Ciencia ficci\xF3n y fantas\xEDa",
    "g_action-adventure": "Acci\xF3n y aventura",
    g_documental: "Documental",
    g_historia: "Historia",
    g_musica: "M\xFAsica",
    g_belica: "B\xE9lica",
    g_western: "Del Oeste",
    g_kids: "Infantil",
    "g_war-politics": "Guerra y pol\xEDtica",
    g_reality: "Reality"
  },
  en: {
    notFound: "I couldn't find this title in Spanish.",
    seasonMissing: "Latino doesn't have season {season} of {title} in Spanish yet.",
    episodeMissing: "Latino doesn't have episode {episode} of season {season} of {title} in Spanish yet.",
    notInSpanish: "not available in Spanish",
    sourcesDown: "The Spanish sources aren't answering right now.",
    tmdbDown: "TMDB isn't answering right now. Try again in a while.",
    noPlayable: "I found the title, but no copy opened. Try again in a while.",
    needResolver: "To play, open Latino from the menu and install the playback engine it asks for.",
    copyFailed: "This copy didn't open. Try another server.",
    lat: "Latin Spanish",
    esp: "Spain Spanish",
    sub: "Subtitled",
    direct: "Direct",
    keepOneSource: "Keep at least one source on.",
    healthOk: "ok",
    healthFail: "fails",
    healthNone: "no data",
    healthOff: "off",
    probeDone: "Tested the sources with a sample title: {ok} answer, {fail} fail.",
    probeNoTmdb: "I couldn't reach TMDB for the test. Try again in a while.",
    probeNone: "No sources are on to test.",
    cacheCleared: "Done: cleared {n} saved items.",
    cacheClearedOne: "Done: cleared 1 saved item.",
    prefsReset: "Your preferences are back to the defaults.",
    rowMovies: "New in Latin Spanish",
    rowSeries: "Series in Latin Spanish",
    rowHackstore: "Just added",
    rowHackstoreSeries: "Series just added",
    panelTitle: "Latino",
    tabCopy: "This copy",
    tabSummary: "Summary",
    tabAvail: "Availability",
    tabPrefs: "Preferences",
    tabFail: "If it fails",
    tabError: "This tab couldn't load",
    nowPlaying: "Playing now",
    copyLang: "Language: {v}",
    copyQuality: "Quality: {v}",
    copyServer: "Server: {v}",
    copySite: "Source: {v}",
    copyManual: "You switched copies: the automatic pick was {v}",
    copyChosen: "Chosen from {n} copies",
    copyChosenOne: "Chosen among 1 copy",
    copyNoInfo: "I don't know yet which copy is playing.",
    statResolution: "Picture {v}",
    statNetwork: "Network {v}",
    statStalls: "Stalls this session: {v}",
    netWifi: "Wi-Fi",
    netEthernet: "wired",
    netCellular: "mobile data",
    netOther: "other network",
    availNoTmdb: "This title has no page to check",
    availPartial: "Partial answer: some sources did not reply",
    availSeasons: "Seasons without a Spanish version: {v}",
    availNone: "No source answered with copies of this title",
    prefPreferred: "Preferred language",
    prefMaxQuality: "Maximum quality",
    langLat: "Latin Spanish",
    langEsp: "Castilian",
    langSub: "Subtitled",
    qAuto: "Automatic",
    qUpTo: "Up to {v}",
    qUpTo480: "Up to 480p (saves data)",
    prefAvoid: "Avoid {v}",
    prefAvoidHint: "Moves to the end of the list, never removed",
    prefReset: "Reset preferences",
    prefResetConfirm: "Go back to your usual settings?",
    prefApplies: "Applies when the next copy opens",
    prefSaved: "Done: applies on the next copy",
    nextEp: "Next: S{s} \xB7 E{e}{tail}",
    nextSeason: "Next: season {s}, E{e}{tail}",
    nextEnd: "End of season {s}",
    nextSpanish: "in Spanish on {v}",
    nextSubOnly: "subtitled only",
    nextNone: "not found in Spanish",
    nextChecking: "checking\u2026",
    prefNow: "Now: {v}",
    prefFirst: "{v} first",
    prefUpTo: "up to {v}",
    prefAutoQ: "automatic quality",
    prefAvoidList: "avoid: {v}",
    failTips: "If a copy won't open: try another from the Server menu, check your Wi-Fi or try again later.",
    availNoEpisode: "no copy of this episode",
    availNoTitle: "no copy of this film",
    availSeasonGone: "This season has no Spanish version",
    prefWins: "What you change here beats Settings until you use Reset (below)",
    failAllGood: "All good: no copy has failed in this session",
    failTimeout: "The server took too long to answer",
    failNetwork: "There was no connection to the server",
    failNotFound: "The server no longer has this copy",
    failUnavailable: "The server isn't available right now",
    failGeneric: "The copy didn't open",
    failTried: "Copies tried: {v}",
    failHowTo: "Open the player's Server menu to pick another copy",
    failReport: "Report this copy",
    failReportConfirm: "A technical notice with no personal data will be sent",
    failReported: "Done: the notice is sent if you have reports turned on",
    failAlready: "I already reported this copy in the last 12 hours",
    failReportOff: "Reporting isn't turned on in Settings",
    stallsHint: 'Playback has stalled {n} times: see the "If it fails" tab',
    sumRating: "Rating {v}",
    sumCast: "Cast: {v}",
    tabHome: "Home",
    tabMovies: "Movies",
    tabSeries: "Series",
    seriesGenre: "{g} series",
    badge_2160p: "4K",
    g_accion: "Action",
    g_comedia: "Comedy",
    g_drama: "Drama",
    g_terror: "Horror",
    g_suspense: "Thriller",
    g_animacion: "Animation",
    g_crimen: "Crime",
    g_aventura: "Adventure",
    g_romance: "Romance",
    g_familia: "Family",
    g_misterio: "Mystery",
    "g_ciencia-ficcion": "Science fiction",
    g_fantasia: "Fantasy",
    "g_sci-fi-fantasy": "Sci-fi and fantasy",
    "g_action-adventure": "Action and adventure",
    g_documental: "Documentary",
    g_historia: "History",
    g_musica: "Music",
    g_belica: "War",
    g_western: "Western",
    g_kids: "Kids",
    "g_war-politics": "War and politics",
    g_reality: "Reality"
  }
};
function langOf(kino = globalThis.kino) {
  return String(kino && kino.lang || "").toLowerCase().startsWith("en") ? "en" : "es";
}
function t(key, kino = globalThis.kino) {
  const words = WORDS[langOf(kino)];
  return words[key] ?? WORDS.es[key] ?? key;
}
function tf(key, vars, kino = globalThis.kino) {
  return t(key, kino).replace(/\{(\w+)\}/g, (m, k) => vars && vars[k] != null ? String(vars[k]) : m);
}
var both = (key, vars) => {
  const one = (lang) => tf(key, vars && Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === "function" ? v(lang) : v])), { lang });
  return { es: one("es"), en: one("en") };
};
var has = (key) => Object.prototype.hasOwnProperty.call(WORDS.es, key);
var KEYS = { es: Object.keys(WORDS.es), en: Object.keys(WORDS.en) };

// src/panel/state.js
var PREFS_KEY = "pp:prefs";
var LAST_PREFIX = "pp:last:";
var LATEST_KEY = "pp:latest";
var EVENTS_KEY = "pp:ev";
var LAST_TTL_MS = 6 * 3600 * 1e3;
var EVENTS_TTL_MS = 12 * 3600 * 1e3;
var MAX_EVENTS = 20;
var MAX_ALTERNATIVES = 5;
function readJson(kino, key) {
  try {
    const v = JSON.parse(kino.storage.get(key) || "null");
    return v && typeof v === "object" && v.v === 1 ? v : null;
  } catch (_) {
    return null;
  }
}
function writeJson(kino, key, value, ttlMs) {
  try {
    kino.storage.set(key, JSON.stringify({ v: 1, ...value }), ttlMs ? { ttlMs } : void 0);
  } catch (_) {
  }
}
var serverIds = () => Object.keys(SERVER_LABEL);
var isStr = (x) => typeof x === "string";
function readPrefs(kino) {
  const p = readJson(kino, PREFS_KEY);
  const out = { avoid: [] };
  if (!p) return out;
  if (LANGS.includes(p.preferred)) out.preferred = p.preferred;
  if (QUALITIES.includes(p.maxQuality)) out.maxQuality = p.maxQuality;
  if (Array.isArray(p.avoid)) {
    const known = serverIds();
    out.avoid = [...new Set(p.avoid.filter((s) => isStr(s) && known.includes(s)))];
  }
  return out;
}
function writePrefs(kino, patch = {}) {
  const next = { ...readPrefs(kino), ...patch && typeof patch === "object" ? patch : {} };
  for (const k of Object.keys(next)) if (next[k] === null || next[k] === void 0) delete next[k];
  writeJson(kino, PREFS_KEY, next);
}
function clearPrefs(kino) {
  try {
    kino.storage.remove(PREFS_KEY);
  } catch (_) {
  }
}
function writeLast(kino, ref, rec) {
  if (!isStr(ref) || !ref || !rec || typeof rec !== "object") return;
  writeJson(kino, LATEST_KEY, { ref }, LAST_TTL_MS);
  writeJson(kino, LAST_PREFIX + ref, {
    at: Number(rec.at) || 0,
    total: Number(rec.total) || 0,
    order: isStr(rec.order) ? rec.order : "",
    chosen: isStr(rec.chosen) ? rec.chosen : "",
    alternatives: Array.isArray(rec.alternatives) ? rec.alternatives.filter(isStr).slice(0, MAX_ALTERNATIVES) : []
  }, LAST_TTL_MS);
}
function readLatest(kino) {
  const l = readJson(kino, LATEST_KEY);
  return l && isStr(l.ref) ? readLast(kino, l.ref) : null;
}
function readLast(kino, ref) {
  if (!isStr(ref) || !ref) return null;
  const r = readJson(kino, LAST_PREFIX + ref);
  if (!r || !isStr(r.chosen) || !Array.isArray(r.alternatives)) return null;
  return { at: Number(r.at) || 0, total: Number(r.total) || 0, order: isStr(r.order) ? r.order : "", chosen: r.chosen, alternatives: r.alternatives.filter(isStr) };
}
function pushEvent(kino, ev) {
  if (!ev || typeof ev !== "object" || !isStr(ev.type)) return;
  const rec = { t: Number(ev.t) || Date.now(), type: ev.type };
  if (isStr(ev.kind)) rec.kind = ev.kind;
  if (isStr(ev.label)) rec.label = ev.label;
  if (isStr(ev.ref) && ev.ref) rec.ref = ev.ref;
  writeJson(kino, EVENTS_KEY, { events: [...readEvents(kino), rec].slice(-MAX_EVENTS) }, EVENTS_TTL_MS);
}
function readEvents(kino, ref) {
  const r = readJson(kino, EVENTS_KEY);
  if (!r || !Array.isArray(r.events)) return [];
  const want = isStr(ref) ? ref : "";
  return r.events.filter((e) => e && isStr(e.type) && Number.isFinite(e.t) && (isStr(e.ref) ? e.ref : "") === want).slice(-MAX_EVENTS);
}
var REPORTED_PREFIX = "pp:rep:";
function markReported(kino, ref) {
  writeJson(kino, REPORTED_PREFIX + (isStr(ref) ? ref : ""), { at: Date.now() }, EVENTS_TTL_MS);
}
function wasReported(kino, ref) {
  return !!readJson(kino, REPORTED_PREFIX + (isStr(ref) ? ref : ""));
}

// src/settings.js
function bool(v, fallback) {
  if (v === true || v === "true") return true;
  if (v === false || v === "false") return false;
  return fallback;
}
function readSettings(kino) {
  const get = (key) => {
    try {
      return kino && kino.config ? kino.config.get(key) : void 0;
    } catch (_) {
      return void 0;
    }
  };
  const enabled = {};
  for (const s of SOURCES) {
    const v = bool(get("src_" + s.id), void 0);
    if (v !== void 0) enabled[s.id] = v;
  }
  const prefs = readPrefs(kino);
  const base = normalizeSettings({ preferred: prefs.preferred ?? get("preferred"), maxQuality: prefs.maxQuality ?? get("maxQuality"), enabled });
  return { ...base, homeRows: bool(get("homeRows"), true), liveSports: bool(get("liveSports"), true), avoid: prefs.avoid };
}
var sourceOn = (settings, id12) => settings.enabled[id12] !== false;

// src/health.js
var KEY = "health";
var DOWN_AFTER = 3;
var OFFLINE_RUN = 3;
var MAX_LINE = 200;
function readHealth(kino) {
  try {
    const h = JSON.parse(kino.storage.get(KEY) || "{}");
    return h && typeof h === "object" && !Array.isArray(h) ? h : {};
  } catch (_) {
    return {};
  }
}
function recordRun(kino, results3) {
  try {
    const h = readHealth(kino);
    const at4 = Date.now();
    const offline = results3.length >= OFFLINE_RUN && results3.every((r) => !r.ok);
    for (const { id: id12, ok } of results3) {
      const before = h[id12] || {};
      const fails = ok ? 0 : (Number.isFinite(before.fails) ? before.fails : 0) + 1;
      let reported = !ok && before.reported === true;
      if (!ok && fails >= DOWN_AFTER && !reported && !offline) {
        try {
          kino.log.report("latino:source_down", id12);
        } catch (_) {
        }
        reported = true;
      }
      h[id12] = { ok: !!ok, fails, at: at4, ...reported ? { reported: true } : {} };
    }
    kino.storage.set(KEY, JSON.stringify(h));
  } catch (_) {
  }
}
function healthLine(kino, health = readHealth(kino)) {
  const settings = readSettings(kino);
  const parts2 = SOURCES.map((s) => {
    const h = health[s.id];
    const state = !sourceOn(settings, s.id) ? "healthOff" : !h ? "healthNone" : h.ok ? "healthOk" : "healthFail";
    return `${s.name} ${t(state, kino)}`;
  });
  return parts2.join(" \xB7 ").slice(0, MAX_LINE);
}

// src/std/rank.js
var NEVER_OFFER = /waaw|netu|hqq\./i;
function offered(url, score) {
  if (NEVER_OFFER.test(String(url || ""))) return false;
  return !(typeof score === "number" && score < 0);
}
async function scoresFromResolver(kino, urls) {
  if (!Array.isArray(urls) || urls.length === 0) return null;
  try {
    const r = await kino.plugins.call("resolver", "rank", { urls: urls.slice(0, 64).map(String) });
    const s = r && Array.isArray(r.scores) ? r.scores : null;
    return s && s.length === Math.min(urls.length, 64) ? s : null;
  } catch (_) {
    return null;
  }
}

// src/resolver.js
var canCapture = (kino) => !!(kino && kino.browser);
var LANGS = ["lat", "esp", "sub"];
var QUALITIES = ["auto", "2160p", "1080p", "720p", "480p"];
var SERVER_TIER = {
  direct: 0,
  vimeos: 0,
  voe: 0,
  fastream: 0,
  goodstream: 0,
  nupload: 0,
  mixdrop: 0,
  lulustream: 0,
  wolfstream: 0,
  streamtape: 0,
  vidoza: 0,
  uqload: 0,
  supervideo: 0,
  mp4upload: 0,
  streamlare: 0,
  streamvid: 0,
  streamhide: 0,
  vidmoly: 0,
  okru: 1,
  streamwish: 2,
  vidhide: 2,
  filemoon: 2,
  doodstream: 2,
  waaw: 2
};
var HEIGHT = (q) => {
  const m = /^(\d{3,4})p$/.exec(q || "");
  return m ? Number(m[1]) : null;
};
// Prioridad real de calidad: 2160p (4K) primero, luego 1440p, 1080p, 720p...
// El orden es ascendente, así que se devuelve -altura.
var qualityOrder = (q) => {
  const h = HEIGHT(q);
  return h == null ? 1 : -h;
};
var MAX_REF = 512;
var SERVER_LABEL = { goodstream: "GoodStream", vimeos: "Vimeos", streamwish: "StreamWish", vidhide: "VidHide", fastream: "Fastream", voe: "VOE", okru: "OkRu", nupload: "Nupload", mixdrop: "MixDrop", lulustream: "LuluStream", wolfstream: "WolfStream" };
var KNOWN_QUALITIES = ["2160p", "1440p", "1080p", "720p", "576p", "480p", "360p", "240p"];
var NETWORK_CODES = /* @__PURE__ */ new Set(["network", "timeout", "unavailable", "rate_limited"]);
var PHASE_MS = 9e3;
var SOURCE = { budget: 12, deadlineMs: 8e3, concurrency: 2 };
var EXTRACT = { budget: 6, deadlineMs: 6e3, tries: 2 };
var VOE_ATTEMPT_MS = 14e3;
var MIN_PHASE_MS = 3e3;
var CALL_MS = 18500;
var BROWSER_CALL_MS = BROWSER_RESOLVE_MS - 1500;
var MAX_COPIES = 8;
var CALL_REQUESTS = 54;
var PHASE_REQUESTS = 36;
var PANEL_CALL_REQUESTS = 27;
var EARLY = { ms: 6000, copies: 6 };
var CACHE_TTL_MS = 18e5;
var FALLBACK_MS = 13e3;
var MIN_FALLBACK_MS = 9500;
var FALLBACK_RESERVE_MS = 1500;
function normalizeSettings(s = {}) {
  const v = s && typeof s === "object" ? s : {};
  return {
    preferred: LANGS.includes(v.preferred) ? v.preferred : "lat",
    maxQuality: QUALITIES.includes(v.maxQuality) ? v.maxQuality : "auto",
    enabled: { ...v.enabled && typeof v.enabled === "object" ? v.enabled : {} }
  };
}
var isOn = (enabled, id12) => (enabled || {})[id12] !== false;
var cacheKey = (title, prefix = "emb:") => `${prefix}${title.kind}:${title.tmdbId}:${title.season ?? ""}:${title.episode ?? ""}`;
var validEmbed = (e) => e && typeof e === "object" && typeof e.source === "string" && LANGS.includes(e.lang) && typeof e.server === "string" && typeof e.embedUrl === "string" && /^https?:\/\//i.test(e.embedUrl) && (e.quality == null || typeof e.quality === "string");
function readCache(kino, key) {
  try {
    const c = JSON.parse(kino.storage.get(key) || "null");
    if (!c || c.v !== 1 || !Array.isArray(c.done) || !Array.isArray(c.embeds) || !c.embeds.every(validEmbed)) return null;
    return c;
  } catch (_) {
    return null;
  }
}
function writeCache(kino, key, done, embeds, ttlMs = CACHE_TTL_MS) {
  try {
    kino.storage.set(key, JSON.stringify({ v: 1, done, embeds }), { ttlMs });
  } catch (_) {
  }
}
async function askSource(kino, source, title, start, pools, deadlineMs = SOURCE.deadlineMs) {
  try {
    const req = makeRequester(kino, { budget: SOURCE.budget, deadline: start + deadlineMs, pools, concurrency: SOURCE.concurrency, maxMs: source.REQUEST_MS || 8e3 });
    const out = await source.list(title, { kino: kino, req });
    const embeds = (Array.isArray(out) ? out : []).filter(validEmbed);
    return { embeds, failed: null, degraded: req.degraded(), missing: embeds.length ? null : missingOf(out) };
  } catch (e) {
    const code = e && e.code || e && e.name || "error";
    kino.log("[latino]", source.id, code);
    return { embeds: [], failed: code, missing: null };
  }
}
async function collect(kino, title, { enabled, sources = SOURCES, phaseMs = PHASE_MS, fresh = false, skip = [], cachePrefix = "emb:", ttlMs, call = requestPool(CALL_REQUESTS), enough = null, fallbackPass = false } = {}) {
  const start = Date.now();
  const phase = requestPool(Math.min(PHASE_REQUESTS, call.left));
  const pools = [call, phase];
  const active = sources.filter((s) => isOn(enabled, s.id) && (!s.kinds || s.kinds.includes(title.kind)) && (fallbackPass ? s.fallback === true : !s.fallback));
  const key = cacheKey(title, cachePrefix);
  const cached = fresh ? null : readCache(kino, key);
  const done = new Set(cached ? cached.done : []);
  const bySource = /* @__PURE__ */ new Map();
  for (const e of cached ? cached.embeds : []) {
    if (!bySource.has(e.source)) bySource.set(e.source, []);
    bySource.get(e.source).push(e);
  }
  const toAsk = active.filter((s) => !done.has(s.id) && !skip.includes(s.id));
  let down = toAsk.length > 0 && active.every((s) => toAsk.includes(s));
  let missing = null;
  const failed = [];
  if (toAsk.length) {
    const answers = /* @__PURE__ */ new Map();
    let pending = toAsk.length;
    let allIn;
    const allAnswered = new Promise((r) => {
      allIn = r;
    });
    for (const s of toAsk) askSource(kino, s, title, start, pools, fallbackPass ? Math.max(phaseMs, SOURCE.deadlineMs) : SOURCE.deadlineMs).then((r) => {
      answers.set(s.id, r);
      if (--pending === 0) allIn();
    });
    const sofar = () => [...bySource.values(), ...[...answers.values()].map((r) => r.embeds)].flat();
    let early = false;
    const timeUp = waitFor(kino, Math.max(0, start + phaseMs - Date.now()), () => pending === 0 || (early = !!enough && Date.now() - start >= EARLY.ms && enough(sofar())));
    await Promise.race([allAnswered, timeUp.catch(() => {
    })]);
    phase.left = 0;
    const cut4 = (s) => early && !answers.has(s.id);
    recordRun(kino, toAsk.filter((s) => !cut4(s)).map((s) => ({ id: s.id, ok: !!answers.get(s.id) && !answers.get(s.id).failed })));
    for (const s of toAsk) {
      const r = answers.get(s.id);
      if (cut4(s)) {
        down = false;
        done.add(s.id);
        continue;
      }
      if (!r) {
        kino.log("[latino]", s.id, "late");
        failed.push(s.id);
        continue;
      }
      if (!r.failed || !NETWORK_CODES.has(r.failed)) down = false;
      if (r.failed) {
        failed.push(s.id);
        continue;
      }
      if (r.degraded) failed.push(s.id);
      if (r.missing) missing = { seasonFound: !!(missing && missing.seasonFound) || r.missing.seasonFound === true };
      done.add(s.id);
      bySource.set(s.id, r.embeds.map((e) => ({ ...e, source: s.id })));
    }
  }
  const order = sources.map((s) => s.id);
  const rank2 = (id12) => {
    const i = order.indexOf(id12);
    return i < 0 ? order.length : i;
  };
  const everything = [...bySource.keys()].sort((a, b) => rank2(a) - rank2(b)).flatMap((id12) => bySource.get(id12));
  const seen = /* @__PURE__ */ new Set();
  const unique = everything.filter((e) => seen.has(e.embedUrl) ? false : (seen.add(e.embedUrl), true));
  if (toAsk.length && unique.length) writeCache(kino, key, [...done], unique, ttlMs);
  const on = new Set(active.map((s) => s.id));
  const embeds = unique.filter((e) => on.has(e.source));
  return { embeds, down: down && embeds.length === 0, missing: embeds.length ? null : missing, failed, cached: !!cached, key, answered: active.filter((s) => done.has(s.id) && !failed.includes(s.id)).map((s) => s.id), asked: toAsk.map((s) => s.id), contributed: new Set(unique.map((e) => e.source)) };
}
async function listEmbeds(kino, title, options3 = {}) {
  return (await collect(kino, title, options3)).embeds;
}
var NEG_TTL_MS = 10 * 60 * 1e3;
var negKey = (title, prefix = "emb:") => prefix.replace(/emb:$/, "embn:") + cacheKey(title, prefix).slice(prefix.length);
function readNeg(kino, key) {
  try {
    const n = JSON.parse(kino.storage.get(key) || "null");
    return n && n.v === 1 && Array.isArray(n.skip) && Array.isArray(n.failed) ? n : null;
  } catch (_) {
    return null;
  }
}
async function listEmbedsDetailed(kino, title, options3 = {}) {
  const key = negKey(title, options3.cachePrefix);
  const neg = options3.fresh ? null : readNeg(kino, key);
  const r = await collect(kino, title, neg ? { ...options3, skip: neg.skip } : options3);
  const failed = [.../* @__PURE__ */ new Set([...neg ? neg.failed : [], ...r.failed])];
  const quiet = r.asked.filter((id12) => r.failed.includes(id12) || !r.contributed.has(id12));
  if (quiet.length) {
    const skip = [.../* @__PURE__ */ new Set([...neg ? neg.skip : [], ...quiet])];
    try {
      kino.storage.set(key, JSON.stringify({ v: 1, skip, failed }), { ttlMs: NEG_TTL_MS });
    } catch (_) {
    }
  }
  const answered = [.../* @__PURE__ */ new Set([...r.answered, ...neg ? neg.skip.filter((id12) => !neg.failed.includes(id12)) : []])];
  return { embeds: r.embeds, failed, answered };
}
function pickLanguage(embeds, preferred) {
  const have = new Set((embeds || []).map((e) => e.lang));
  for (const l of [preferred, ...LANGS]) if (l && have.has(l)) return l;
  return null;
}
var isDirect = (e) => e.server === "direct" || e.server.startsWith("direct-");
var serverOf = (e) => isDirect(e) ? "direct" : serverFromHost(e.embedUrl) || e.server;
function rank(embeds, { maxQuality = "auto", avoid = [], scores = null } = {}) {
  const cap = HEIGHT(maxQuality);
  const avoided = new Set(Array.isArray(avoid) ? avoid : []);
  const key = (e, i) => {
    const h = HEIGHT(e.quality);
    const server = isDirect(e) ? -1e3 : scores && typeof scores[i] === "number" ? -scores[i] : SERVER_TIER[serverOf(e)] ?? 3;
    // La resolución manda sobre el tier del servidor: una copia 4K va antes
    // que una 1080p aunque venga de un hoster de segundo nivel.
    return [avoided.has(serverOf(e)) ? 2 : cap && h && h > cap ? 1 : 0, qualityOrder(e.quality), server];
  };
  return (embeds || []).map((e, i) => ({ e, i, k: key(e, i) })).sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i).map((x) => x.e);
}
function label(kino, e, sourceName) {
  const id12 = serverOf(e);
  const server = id12 === "direct" ? t("direct", kino) : SERVER_LABEL[id12] || e.server;
  const q = e.quality ? " " + e.quality : "";
  const full = `${t(e.lang, kino)} \xB7 ${sourceName} \xB7 ${server}${q}`;
  return full.length <= 48 ? full : `${t(e.lang, kino)} \xB7 ${server}${q}`.slice(0, 48);
}
function mimeOf(url) {
  let path;
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch (_) {
    return void 0;
  }
  if (path.endsWith(".m3u8")) return HLS_MIME;
  const ext = (/\.(mp4|mkv|avi|webm)$/.exec(path) || [])[1];
  return ext ? { mp4: "video/mp4", mkv: "video/x-matroska", avi: "video/x-msvideo", webm: "video/webm" }[ext] : void 0;
}
function directStream(e, source) {
  if (e.server !== "direct") {
    const p = source && source.DIRECT && source.DIRECT[e.server.slice("direct-".length)];
    if (!p) return null;
    const mime2 = mimeOf(e.embedUrl) || p.mime;
    return { url: e.embedUrl, ...mime2 ? { mime: mime2 } : {}, headers: { "User-Agent": LAT_UA, ...p.headers } };
  }
  const origin = source && source.ORIGIN;
  if (!origin) return null;
  const mime = mimeOf(e.embedUrl);
  return { url: e.embedUrl, ...mime ? { mime } : {}, headers: { "User-Agent": LAT_UA, Referer: origin.replace(/\/+$/, "") + "/" } };
}
async function defaultExtract(e, req, kino, source) {
  if (isDirect(e)) return directStream(e, source);
  return resolveViaHelper(e, kino, source);
}
defaultExtract.accepts = (e) => isDirect(e) || /^https?:\/\//i.test(e.embedUrl || "");
var callLimitMs = (kino) => kino && kino.browser ? BROWSER_CALL_MS : CALL_MS;
var attemptMs = (kino, e) => canCapture(kino) ? VOE_ATTEMPT_MS : EXTRACT.deadlineMs;
async function attempt(kino, extract, e, source, untilMs, pools = []) {
  const deadline = Math.min(Date.now() + attemptMs(kino, e), untilMs);
  const req = makeRequester(kino, { budget: EXTRACT.budget, deadline, pools });
  const r = await within(kino, Promise.resolve().then(() => extract(e, req, kino, source)), Math.max(0, Math.min(deadline + 500, untilMs) - Date.now()), null);
  if (r.e) kino.log("[latino]", e.source, serverOf(e), r.e && r.e.code || "extract_failed");
  else if (r.late) kino.log("[latino]", e.source, serverOf(e), "late");
  const s = r.v;
  const ok = s && typeof s.url === "string" && s.url ? s : null;
  if (!ok && !r.e && !r.late) kino.log("[latino]", e.source, serverOf(e), "no stream");
  return ok;
}
function toStream(kino, s, e, sourceName) {
  const out = { url: s.url };
  if (s.mime) out.mime = s.mime;
  out.headers = { "User-Agent": LAT_UA, ...s.headers && typeof s.headers === "object" ? s.headers : {} };
  out.label = label(kino, e, sourceName);
  const subs = Array.isArray(s.subtitles) ? s.subtitles.filter((x) => x && x.lang && x.url) : [];
  if (subs.length) out.subtitles = subs;
  if (Number.isFinite(s.durationMs) && s.durationMs > 0) out.durationMs = Math.round(s.durationMs);
  return out;
}
var hasSubs = (s) => Array.isArray(s.subtitles) && s.subtitles.length > 0;
function b64url(text6) {
  const bytes = new TextEncoder().encode(text6);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s) {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch (_) {
    return null;
  }
}
function lazyRef(e) {
  return ["x", e.source, b64url(e.embedUrl), e.lang, e.server, KNOWN_QUALITIES.includes(e.quality) ? e.quality : "-"].join("|");
}
function readRef(ref) {
  if (typeof ref !== "string" || ref.length > 512) return null;
  const parts2 = ref.split("|");
  if (parts2.length !== 5 && parts2.length !== 6 || parts2[0] !== "x") return null;
  const [, source, enc, lang, server, q = "-"] = parts2;
  if (q !== "-" && !KNOWN_QUALITIES.includes(q)) return null;
  const embedUrl = unb64url(enc);
  if (!/^[a-z0-9]+$/.test(source) || !LANGS.includes(lang) || !/^[\w .-]{1,40}$/.test(server)) return null;
  if (!embedUrl || !/^https?:\/\//i.test(embedUrl)) return null;
  try {
    new URL(embedUrl);
  } catch (_) {
    return null;
  }
  return { source, lang, server, embedUrl, quality: q === "-" ? null : q };
}
async function resolveLazy(kino, ref, { sources = SOURCES, extract = defaultExtract, untilMs } = {}) {
  const fail = (detail) => kino.error("not_found", detail, { userMessage: t("copyFailed", kino) });
  const e = readRef(ref);
  if (!e) throw fail("bad copy ref");
  const source = sources.find((s2) => s2.id === e.source);
  const accepts = extract.accepts || (() => true);
  if (!accepts(e) || isDirect(e) && !source) throw fail("copy not playable: " + e.source + "/" + e.server);
  const s = await attempt(kino, extract, e, source, untilMs ?? Date.now() + attemptMs(kino, e));
  if (!s) throw fail("copy did not open: " + e.source + "/" + serverOf(e));
  return toStream(kino, s, e, source ? source.name : e.source);
}
async function resolveTitle(kino, title, settings, { sources = SOURCES, extract = defaultExtract, phaseMs = PHASE_MS, callMs, ref } = {}) {
  const ms = Math.min(callMs ?? Infinity, callLimitMs(kino));
  const until = Date.now() + ms;
  const set = normalizeSettings(settings);
  const phase = Math.min(phaseMs, ms, Math.max(MIN_PHASE_MS, ms - 7e3));
  const call = requestPool(CALL_REQUESTS);
  const sourceOf = (e) => sources.find((s) => s.id === e.source);
  const profiled = (e) => !e.server.startsWith("direct-") || !!((sourceOf(e) || {}).DIRECT || {})[e.server.slice("direct-".length)];
  const accepts = (e) => (extract.accepts || (() => true))(e) && profiled(e);
  const enough = (es) => new Set(es.filter((e) => e.lang === set.preferred && accepts(e)).map((e) => e.embedUrl)).size >= EARLY.copies;
  let { embeds, down, missing, cached, key } = await collect(kino, title, { enabled: set.enabled, sources, phaseMs: phase, call, enough });
  let playable = embeds.filter(accepts);
  if (!playable.length) {
    const fbSources = sources.filter((s) => s.fallback);
    const fbLeft = until - Date.now() - FALLBACK_RESERVE_MS;
    if (fbSources.length && fbLeft >= MIN_FALLBACK_MS) {
      const fb = await collect(kino, title, { enabled: set.enabled, sources: fbSources, phaseMs: Math.min(FALLBACK_MS, fbLeft), call, cachePrefix: "fb:", fallbackPass: true });
      if (fb.embeds.length) {
        embeds = fb.embeds;
        playable = embeds.filter(accepts);
        down = false;
        missing = null;
      } else if (fb.asked.length) {
        down = down && fb.down;
      }
    }
  }
  const lang = pickLanguage(playable, set.preferred);
  if (!lang) {
    if (down) throw kino.error("unavailable", "every source failed", { userMessage: t("sourcesDown", kino) });
    if (missing && title.kind === "tv" && !embeds.length) {
      const what = missing.seasonFound ? "episode" : "season";
      throw kino.error("not_found", `no playable embed (0 listed): series found, ${what} missing`, { userMessage: missingMessage(kino, title, missing) });
    }
    throw kino.error("not_found", `no playable embed (${embeds.length} listed)`, { userMessage: t("notFound", kino) });
  }
  const inLangAll = playable.filter((e) => e.lang === lang && offered(e.embedUrl || "") && offered(e.server || ""));
  const allScores = await scoresFromResolver(kino, inLangAll.map((e) => e.embedUrl || e.server || ""));
  const keep2 = inLangAll.map((e, i) => offered("", allScores ? allScores[i] : null));
  const inLang = inLangAll.filter((_, i) => keep2[i]);
  const scores = allScores ? allScores.filter((_, i) => keep2[i]) : null;
  const pool = rank(inLang, { maxQuality: set.maxQuality, avoid: settings && settings.avoid, scores });
  const nameOf = (e) => (sourceOf(e) || {}).name || e.source;
  const failed = /* @__PURE__ */ new Set();
  let main = null;
  let tries = 0;
  for (const e of pool) {
    if (tries >= EXTRACT.tries || until - Date.now() < 1500) break;
    tries++;
    const s = await attempt(kino, extract, e, sourceOf(e), until, [call]);
    if (!s) {
      failed.add(e);
      continue;
    }
    if (!main || lang === "sub" && !hasSubs(main.s) && hasSubs(s)) main = { e, s };
    if (lang !== "sub" || hasSubs(s)) break;
  }
  const rest = pool.filter((e) => !failed.has(e) && (!main || e !== main.e));
  if (!main) {
    const first = rest.shift();
    const s = first && until - Date.now() >= 1500 ? await attempt(kino, extract, first, sourceOf(first), until, [call]) : null;
    if (s) {
      noteChoice(kino, ref, { total: pool.length, order: set.preferred, chosen: label(kino, first, nameOf(first)), rest: rest.map((e) => label(kino, e, nameOf(e))) });
      return withCopies(kino, toStream(kino, s, first, nameOf(first)), rest, nameOf);
    }
    if (cached) {
      try {
        kino.storage.remove(key);
      } catch (_) {
      }
    }
    if (!await resolverInstalled(kino)) throw kino.error("unavailable", "resolver missing", { userMessage: t("needResolver", kino) });
    throw kino.error("not_found", `no copy opened (${tries + (first ? 1 : 0)} tried)`, { userMessage: t("noPlayable", kino) });
  }
  noteChoice(kino, ref, { total: pool.length, order: set.preferred, chosen: label(kino, main.e, nameOf(main.e)), rest: rest.map((e) => label(kino, e, nameOf(e))) });
  return withCopies(kino, toStream(kino, main.s, main.e, nameOf(main.e)), rest, nameOf);
}
function noteChoice(kino, ref, { total, order, chosen, rest }) {
  if (!ref) return;
  try {
    writeLast(kino, ref, { at: Date.now(), total, order, chosen, alternatives: rest.slice(0, 5) });
  } catch (_) {
  }
}
function missingMessage(kino, title, missing) {
  const names = title.titles || {};
  const name12 = (langOf(kino) === "en" ? names.en || names.original || names.esMX : names.esMX || names.original || names.en) || "";
  const vars = { season: title.season, episode: title.episode, title: name12 };
  return tf(missing && missing.seasonFound ? "episodeMissing" : "seasonMissing", vars, kino);
}
function withCopies(kino, stream, rest, nameOf) {
  const alternatives = rest.map((e) => ({ label: label(kino, e, nameOf(e)), ref: lazyRef(e) })).filter((a) => a.ref.length <= MAX_REF).slice(0, MAX_COPIES);
  return alternatives.length ? { ...stream, alternatives } : stream;
}


async function resolveLatino(info) {
  if (!info || !info.tmdb || typeof kino.plugins !== "object") return null;
  const title = {
    kind: info.kind === "series" ? "tv" : "movie",
    tmdbId: Number(info.tmdb),
    season: info.season,
    episode: info.episode,
    title: info.title,
    year: info.year,
  };
  try {
    // Puerta `resolver` de xuper-plugin/kino-plugin-kino-resolver:
    // 11 fuentes latino 1080p/4K + captura de respaldo, sin JRLE ni Nuvio.
    const out = await resolveTitle(kino, title, { preferred: "lat", maxQuality: "2160p" },
      { phaseMs: 7000, callMs: 18000 });
    info.latinoNote = out && out.url ? "resolver_ok" : "resolver_sin_copia";
    return out;
  } catch (e) {
    info.latinoNote = String((e && e.code) || (e && e.message) || "resolver_error").slice(0, 120);
    traza("AE resolve latino falló", info.latinoNote);
    return null;
  }
}

// Un solo intento de reproducción = un solo log al worker (sin tracking de visionado).
export async function resolve(ref) {
  trace = [];
  btxProbeFailed = false;
  const t0 = Date.now();
  const info = { ref: String(ref || "").slice(0, 256), at: Date.now() };
  try {
    const [btx, lat] = await Promise.allSettled([resolveStream(ref, info), resolveLatino(info)]);
    const btxStream = btx.status === "fulfilled" ? btx.value : null;
    const latStream = lat.status === "fulfilled" ? lat.value : null;
    const resScore = (s) => {
      const text = String((s && s.label) || "") + " " + String((s && s.url) || "");
      if (/\b(2160|4k|uhd)\b/i.test(text)) return 4;
      if (/\b1440p\b/i.test(text)) return 3;
      if (/\b1080p\b|\bfhd\b/i.test(text)) return 2;
      if (/\b720p\b/i.test(text)) return 1;
      return 0;
    };
    const order = [];
    if (latStream && latStream.url) order.push(latStream);
    if (btxStream && btxStream.url) order.push(btxStream);
    order.sort((a, b) => resScore(b) - resScore(a));
    if (!order.length) {
      const err = (btx.status === "rejected" && btx.reason) || (lat.status === "rejected" && lat.reason);
      if (err) throw err;
      if (btxProbeFailed) throw kino.error("not_found", "Bettix no respondió a tiempo y ninguna fuente latino tiene este título.");
      throw kino.error("not_found", "Ninguna fuente tiene este título disponible.");
    }
    const stream = { ...order[0] };
    const alts = [];
    for (const s of order.slice(1)) {
      if (s.url !== stream.url) alts.push({ url: s.url, label: s.label || "Alternativa", headers: s.headers, mime: s.mime });
      for (const a of (s.alternatives || [])) {
        if (a && a.url && a.url !== stream.url && !alts.some((x) => x.url === a.url)) alts.push(a);
      }
    }
    if (alts.length) stream.alternatives = alts.slice(0, 8);
    await sendResolveLog({ ...info, status: "ok", url: stream.url, ms: Date.now() - t0 });
    return stream;
  } catch (e) {
    await sendResolveLog({
      ...info,
      status: "error",
      code: btxProbeFailed ? "btx_probe_timeout" : String((e && e.code) || "error"),
      message: String((e && e.message) || e).slice(0, 300),
      ms: Date.now() - t0,
    });
    throw e;
  }
}
