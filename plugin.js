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
const VERSION = "0.7.0";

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
  { value: "inicio", label: "Inicio", labelEn: "Home", rows: ["vl-holiday-feature", "row-latest-releases", "vl-marca-tiles", "row-recent-episodes", "row-top10", "row-top10-series", "vlu-discovery-grid", "vlu-premieres-row"] },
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
  for (const type of ["movie", "series"]) {
    for (let p = 1; p <= 3; p++) {
      pages.push(vlCatalogPage(type, p, 40).catch(() => ({ items: [] })));
    }
  }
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
  if (!hit) {
    try {
      const found = await vlLiveSearch(title);
      hit = found.find((x) => x.kind === (kindHint || (epLink ? "series" : "movie"))) || found[0] || null;
    } catch (e) { traza("AE portada card lookup failed", title); }
  }
  if (!hit) {
    try { hit = await vlPostBySearch(title); } catch (e) { traza("AE portada wp lookup failed", title); }
  }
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

async function vlRowFromHtml(html, marker, cardCls, title, genre, index, limit) {
  const seg = vlSectionOf(html, marker);
  if (!seg) return null;
  const cards = vlCardsOf(seg, cardCls);
  if (!cards.length) return null;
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
  // El banner «Navidad de película» de la portada abre la colección navideña del sitio.
  try {
    const navidad = (await vlLiveSearch("navidad")).slice(0, 12);
    if (navidad.length) {
      rows.push({ id: "vl-holiday-feature", title: "Navidad de película", genre: "peliculas",
        ref: "vl.discover.navidad", items: navidad });
    }
  } catch (e) { traza("AE portada navidad failed", e.message); }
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
async function btxVipResolve(parsed, title) {
  const qs = new URLSearchParams();
  if (/^\d+$/.test(parsed.tid)) qs.set("tmdbId", parsed.tid);
  qs.set("title", String(title || "").slice(0, 120));
  qs.set("isSeries", parsed.kind === "series" ? "true" : "false");
  qs.set("quality", "4K");
  qs.set("forceMax4k", "true");
  if (parsed.season) qs.set("season", String(parsed.season));
  if (parsed.episode) qs.set("episode", String(parsed.episode));
  const d = await btxFetch("/api/vip/resolve?" + qs, { timeoutMs: 14000 });
  const list = Array.isArray(d) ? d : (Array.isArray(d && d.urls) ? d.urls : (Array.isArray(d && d.streams) ? d.streams : []));
  const score = (v) => {
    const s = JSON.stringify(v || "").toLowerCase();
    if (/4k|2160|bettix_vip_4k/.test(s)) return 4;
    if (/1080|fhd|bettix_vip_1080p|bettix_fullhd/.test(s)) return 3;
    if (/720|hd/.test(s)) return 2;
    return 1;
  };
  const bad = (v) => /\bcam\b|\bts\b|sample|trailer|preview/i.test(JSON.stringify(v || ""));
  return list.filter((v) => v && !bad(v)).sort((a, b) => score(b) - score(a)).map((v) => {
    const url = btxUrl(typeof v === "string" ? v : (v.url || v.stream || v.link));
    if (!url) return null;
    return {
      url,
      label: String((v && (v.label || v.quality || v.variant)) || "Bettix VIP").slice(0, 48),
      mime: /\.m3u8(\?|$)/i.test(url) || /hls/i.test(JSON.stringify(v)) ? "application/x-mpegURL" : "video/mp4",
    };
  }).filter(Boolean);
}

async function btxBfhdResolve(parsed, title) {
  const qs = new URLSearchParams();
  if (/^\d+$/.test(parsed.tid)) qs.set("tmdbId", parsed.tid);
  qs.set("tipo", parsed.kind === "series" ? "tv" : "movie");
  if (title) qs.set("title", String(title).slice(0, 120));
  const hit = await btxFetch("/api/bfhd/by-tmdb?" + qs, { timeoutMs: 10000 });
  const id = hit && (hit.id || hit.bfhdId);
  if (!id) return [];
  const p = new URLSearchParams({ id: String(id) });
  if (parsed.season) p.set("episode", String(parsed.episode || 1));
  const play = await btxFetch("/api/bfhd/play?" + p, { timeoutMs: 12000 });
  const list = Array.isArray(play && play.qualities) ? play.qualities : [];
  const out = [];
  for (const q of list) {
    const url = btxUrl(q.url || q.urlVps);
    if (!url) continue;
    const subs = Array.isArray(play.subtitles) ? play.subtitles.map((s) => ({
      url: BTX.hosts[0] + "/api/bfhd/sub?id=" + encodeURIComponent(String(play.id || id)) +
        "&episode=" + encodeURIComponent(String(s.ep ?? parsed.episode ?? 0)) +
        "&i=" + encodeURIComponent(String(s.i)),
      label: String(s.name || s.lang || "Subtítulos").slice(0, 48),
      language: String(s.lang || "es").slice(0, 12),
      kind: "subtitles",
    })).slice(0, 6) : undefined;
    out.push({
      url,
      label: String(q.label || (q.height ? q.height + "p" : "Bettix Full FHD")).slice(0, 48),
      mime: "video/mp4",
      subtitles: subs,
    });
  }
  return out;
}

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
      timeoutMs: 8000,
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
      timeoutMs: 6000,
    });
    const len = Number(probe.headers && probe.headers["content-length"]);
    if (!probe.ok || (probe.status !== 200 && probe.status !== 206) || (Number.isFinite(len) && len < 1024)) {
      traza("AE btx direct probe vacío", parsed.tid, probe.status);
      return [];
    }
  } catch (e) {
    traza("AE btx direct probe falló", parsed.tid, String((e && e.message) || e));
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

// Stages, in the order that was measured against the live API on 2026-12-24:
//   direct/check   open with only the app headers, returns a signed eu.cinebetix.com URL
//   VIP 4K         needs the app's own API key (401 with ours, kept for when it is set)
//   Full FHD       needs a Bettix session (AUTH_REQUIRED)
//   Yandex Rescuer retired by the worker itself (410 legacy_client_access_retired)
//   Portal Magis   dropped: it answered a made-up URL for any id, which is not a source
async function btxResolve(parsed, title) {
  const stages = [
    ["Reproducción directa", () => btxDirectResolve(parsed, title)],
    ["VIP 4K", () => btxVipResolve(parsed, title)],
    ["Bettix Full FHD", () => btxBfhdResolve(parsed, title)],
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
  if (!all.length) throw kino.error("not_found", "Bettix no tiene este título disponible.");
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
    if (kino.meta && kino.meta.byTitle === true) {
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
      source: "plugin",
    });
    await kino.fetch(BTX.hosts[0] + "/v1/resolve/log", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": BTX.ua,
        "X-Proxy-Token": token,
      },
      body,
      timeoutMs: 5000,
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

// Un solo intento de reproducción = un solo log al worker (sin tracking de visionado).
export async function resolve(ref) {
  trace = [];
  const t0 = Date.now();
  const info = { ref: String(ref || "").slice(0, 256), at: Date.now() };
  try {
    const stream = await resolveStream(ref, info);
    await sendResolveLog({ ...info, status: "ok", url: stream.url, ms: Date.now() - t0 });
    return stream;
  } catch (e) {
    await sendResolveLog({
      ...info,
      status: "error",
      code: String((e && e.code) || "error"),
      message: String((e && e.message) || e).slice(0, 300),
      ms: Date.now() - t0,
    });
    throw e;
  }
}
