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
];

const ITEM_ID = /^[A-Za-z0-9._~-]{1,128}$/;
const REF_ID = /^[A-Za-z0-9._~:-]{1,256}$/;

const PLUGIN_ID = "almost-everything";
const VERSION = "0.1.0";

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

const LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAA87SURBVHhe7ZsJdFRVmsfr7VUVAkkIiyzNJknYlBGx6dCIEiHQAgkJa7CNiAgCc1oBMYMj9AgEwpKEQBJCZIeIIOp0Yw8jMOP0cTnOObLN6cNgcxg72KLIAA0oYJb/fN+tVKVS9SobIW/A953zO1V133fve+/733e3d8tBdpa4ZGMJHHvHdQI2lsCxF0qYHbS583DsbQEsxBbAYmwBLMYWwGJsASzGFsBibAEsxhbAYmwBLMYWwGJsASzGFsBibAEsxhbAYmwBLMYWwGJsASzGFqC+yA4Vj2jPYqTrtxisv4A4ZQQi5M6mvg3AFqC+9JZ/hZIwYKsLKHYChW5gtes6XnR/hMeN+QiX2pvmqwNbgPoSJXXBPP2PWKafQ7ZxDUUkwk4SZAdRpAMrXBcx1rkShtTCNH8IbAEaikJNUYTUAffLQzBKz8AC7WMhwFZ6It4gFun/TccSTPOaYAvQEFTJCVnSaqZLDvSh/uBF9RDeICH4ycgj4pU5Nf3MsQWoL33V0cgMK8Vi918wN/yPGONcge7qL4UAwoc+h6vzkG+Uo4j6iU3EEPU3QeUE8NMTIELuhDh1OOK1WRhjrMJU906kO/fiKWMPxhvFGOH8LR7QUoWff74kdSX2c7tPgd1ObKHmZgO1/7ONQ7hfG+rz6yWPxAbjBjbRsULyi6PO27+cAO59AdrKMYjXn8cz+m68op3AMvU8VmmXkaVfwSrjKvKMShQb1JlScLcTRfQ9nwKXafwNU7Rt1N53EeVw5zpYnSGEeEH9F+S4rmEL+W8m3/xwINF41XfOPvKTKHJXiidhedg3CJNa+44FcG8K0E7uhaHKXKSpxZim7cVEPR9D1TmIkYehtaM7XI6W0BwGVCLMEYV2UhweUicgXd2NPK0S+RTYXBKCA7jM+AYd5YeCztFa7oKx6lKsN25hEwtBIqQ41/uOj1IWi+HqG/QkpOrV6QHcOwK4HZHi8R+uZdDoZDEGyJMRTcE2860NHt0s1/6KDRS8Na4yFNDnAuMEdcCGqX9X+RFkOr/yiNCC2n19tkiXHAqNiE5hI5cT9gNa0cgpMC9x9wsQ7mhL7WwCBspPIU4ajhaONqZ+DaGn/DjV7HKs1SuwWi/HBmrve6iPmvoy7aReNDe4jGLyy27xPSIUT/8xSJ4mRkXcIT+mvRSUj7h7BTAkN9pLsegiDUCko2aHedvQiGaBcZREoNrrpFENBXaANsXct4rByvMopkBvoSYnyVgh0txSJJZp/yv6mDn6kaA8xN38BEgmaU3H8+oB0XzkUGfKfUKsUvvkSpYUvKb/WXTKi51/pgmbZ74wV/sPIUCmdpEqTVhgvv8fAvTo0QOJiSMwYkQ1iYmJiI2NDfLr27cv4uLiEBsXQ8SK74HECjzH+JPLqT7mTSf80nv16oV+/fpBMyhw9AS8YvxJPAE5NLnKcl6lzjoabdq0EX7+eR588EGEh4eL65usbUQJCbCR8rVR7hdpCcpC7NSoH1H/E1pwP2K9APNemocbN27AzH788UdkZGT4fKdOTRPplZWVTQ7biePHoTtVdJQeQp6rAtnUB2wiAdKU7UKU4yeOC7/KigpfntJzpYiKihLX11X+OVboZzBD3U+jLLfvurtLg8Roy/vbD2sFGDlypLiJumz06NG+PLt3765KbXp77DHPhCpd2ydqcZ5eiQKaJ4Q7umD46KFVXjVt0qRJvmtj5Kqmp55YJ0B0dDTOnz8vbiKwNvrDduHCBbRt21bki4hohXPnzol0M//GwLZy5UpR/v3K46LNz6HgbyURxiirPbWfng42/zwHDx6scU+NwDoB3n33XXET/oEIBduBA7/35X3iiSdEGpuZf0NgO3TokAiyQRO016gJ2UCB5xXOV7Rj4nzzF74o/Pzz3Lx5Ez179vRdUyOxRoBZs2aJm/APRF2wzZ7tmeQw2WvXijQzM8tvBtvJkyfRKqKlKHOa9i6KqMPMp+Cv1i5Tu90R/Qf2RVlZufD15mFbsmSJ71pug+YXoDeNHLydbmBAaoPtJuXr06ePKEfXdZw8cVKkN9ZOnz6NDh09M9QkbbWYzRZQ8PP0W+jiiEeP3p1x9erVKu9q4ydGo/P731cjaV4BFEXB559/Lm7CLMh1wXb06FGoqirK69SpE1JSUjBu3Dgf/Ds11UuqKePHj8eECRPQtp1n1jzKeB3FNIHiGWuu8T3NrEeI9P79++OZ9HRMIP+JEyeKDpcHDrIs++7pNmleAbKoo2MLFdxAC+XHzY9Z+Y3hSSMTm1p43vVm6V+jmxRv6neHaD4BEhISRPDYQgV27969mDFjBkqqhpqh/Ni4IzY7T0OYaBSJ14i8DJ2hfYbWUsMX726T5hEgKioSX9UydGQr3rSpRp7CggKRHsr/66//iqjIyBp56otLisAs4w/i5QrX/MlKgalfM9A8AnDNZgsVzC+++AIul6tGHo3a+WPHjonjofLt37/f5x8TE0ND23dQUrJbTNaYXbt24Z133sGePXvQp29v4ddJGYB/dJ7CHqr1a4zv0M+RItJ/nZ6G4uJiFBUVoWjjRmysoqio+nthYaE4nrc+Dy1aNGj3QyjuvADTp08XwQoVRLZB8QNN8/KI6YcffhA+ofI/99xzwtcwDHzwwQcizd+uXLmC1EnJcCgODFJniP08XPPTpe2UrwUi2ruwa/euKu/62YoVKyBJTbIYeGcF4InK9evXxUWHCuDry3g8raCr8oug/AwHmC1Ufi4/lmo/+/KajHd2zbZ582a4I3nEpGGasRd7KPiLlT+hq8Oz5DAxLUU0ZV4zO4c/bEeOmC4rN5Y7JwAP1T777DNx0aFuhoekDtmBVGUjNlNw5hhH0FkOfhreeust4R+qnE8//dRXI8ePT8WpU6cwJtnzMrynYwTWuC7R2P46BjteEGmxD3bD737/O5GXzazcQNj4aerc+ba3I/pz5wTIzMwUFx3qZm7dukXtsmdS9ffOf8cmnv5T07DeXYEULQ9hUrSvrIiICJSWlop8ocpbvnyZz9+h86eGX2s7sNZ5CaMc/0S/ZbS6z4ns3DUoLysTedjMygvEa1OnTq0+R9NwewJESO3NXjJg6NDqlcNQNzRv3jyf/wv6QTELXUfB560ePDR83fkVfq5Or1eZXnt06BDh+4BjPGaq/4pEEXgd7mgZry7JwMWLF6s8G27ckXuvpQlpvAC95OHoRs2FRDXLP71ly5b48ssvxUUHBsobrA8//LBGHn4C+N1pjrMcue5yjxD0u5CY6/w3dFEHCz+u5Wyhyj3zP6fxy8inEC/PFO+KO8VGY8nSV3H+m+p+gY39M5cvR3JyEsYlJ3tm0fxZRXIV3mMpRBONegJpnABDtLkYGmLXFw/9vDcZCNu1a9fQrVu3Gnl+Y3yEQmqCWAAOPsPfc/QK8T42nxigpIkVy08++USUE6r8vSX7fOXy0NFr/j5s/ET5X4NFNFyAkdprmGG8Z3osLW2quDn/oPjDxjPdGvkoqC8Zn4r3r/wWioOfG0bQ9xwnPQkkTIkOsc+G/WNiegoR2UKdIz09Xfi2bt066N2B1+5KAeLVWchxl6Gl1C7oGC+M8SiBzT8g/jf+/vvvB+VjFrqO+jrgdRx8+uT9OFso+JlaKYbIc8SuZK//s9OmifJCnYcF6t7ds6yQmFj91s17nC0zk5ugZNG8cDPjbXaSk5KQFIqxSRg7dqyPMWPGCPgYLwLyCq33GutJ/QXooTyObdRBJqgLTI8fPnxY3FhgQLw3ffnyZXTs2NE07z84T4p9lOuo1hdQc7OVgr9au0C1fhFcjgjTPG/ve1uUG+p8H3/8kc/X2xQF+jSl5efni9Ve/2usB/UTIFxuj6yw75Dj+hucDs/LC3/mz58vLsL/Bv1hCz2Ek/Ca/oV4+c01Plu/gmRlGVo6gp8yhvdZtnf0wn2RXfCX0to7+yWLPc2W2+3GmTNnRFqgT1MYz8ADr7Oe1E+AZ4y3xd9z0vXdQcf69XtA7F5g8785/5vct6+6YwyC+wDtExRqNzBRXocoh2czbCAtpQ6IV2biF8qziJJ+JtKGDRsmymczOy9/Dh7sGUHVNTRuDGznSs+J7Sr+19oA6hYgRklAATUPPE4fplWP3RlN03D8WM2X1YEX+O2334oX8P75AuE+pbXU1fQY724ep63F09oe9JaeDDq+atUqcZ5Q5z979qxv305ubq5IM/NtKGwVFRUYNGhQ0DU1gLoFmKn9QXSIPEoZola/k+WlBl5rqctSUsbVKK9e0FPBO9Ge1/djkXYUCcoCqDShMvPldpffktVmBw4cEJWFF+z4NWRTGL9WnTS55paURlC7AJFSZ6wxbiKPOkbuJKcYW3zHuEPl5WCeIb755ptB8BL0okWLapRXFy3lDvSUvYwl+mms0i8gSckM2Qn7w7vUdu7cKdixY0cNOI2bQF6uZt+HH34Y27dvx9atWwXbtm0TvxmvP8PL2SUlJeJe+B79ycrKEjv0Aq+jEdQuQD95rAh8No3Hc12VWEWdcLTcw9S3sbjlKPRXJlBtPyC2Ambr3yNZzmySXc53AbULMFB5SuwSWKOX0ZNQhvUkxkLn8dsWoY3cE4+oz+BZ6tzXum9gF5WbRcPOkUoG3PWo8fcQtQvQVRqEDSyAUUEi/IjVJAKv0WS6L2GkvhT3KQ9ACfzXoD/Ulrtp2NhR/jsM1J5GqjMfC8KOYj2NqEqoWeNh58vqx3hEThP/VjEt496mdgE4KAu1//I9BWudhKsc60gE0TTRrDXDeRrTne9jvF6MJH0dxhkbMNm5HTNcB/EyTbCWub9DHgWct21zTd9GZGrnMEHJwc+k4L/+/MSoXQCmszyAOsRL2Egi5FDgc9zlyHaXCXLdlVhPNZmfEoZ3lBVQreZVTP5/1Gb6zv8o5CHsUrUUU5Q30FcaBd1R8/3vT5i6BWDaSrGYqb6HdXq5CKxYoaTA8rIBf+ZToPkpKaxinUYBV85jjnIETypL0FN6FIYj+L2BTT0F8NJB6otHldmYqBbgOe2fMUc/jNnaYfr+HqaoW/ArdSl13E9T0/IwDR9bmZZhU4OGCWDT5NgCWIwtgMXYAliMLYDF2AJYjC2AxdgCWIwtgMXYAliMLYDF2AJYjC2AxdgCWIwtgMXYAliMLYDF2AJYjC2AxdgCWIwtgMXYAliMLYDF2AJYjC2AxdgCWIwtgMUIAa77Jdg0Lxx7x1mClbBpdhxn/w/VHdCtBAaQOwAAAABJRU5ErkJggg==";

const SCRIM = "data:image/png;base64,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";

const TABS = [
  { value: "inicio", label: "Inicio", labelEn: "Home", rows: ["recent_movies", "movies", "recent_series", "series", "verenlatino_vip", "top10"] },
  { value: "peliculas", label: "Películas", labelEn: "Movies", rows: ["recent_movies", "movies", "top10"] },
  { value: "series", label: "Series", labelEn: "Series", rows: ["recent_series", "series"] },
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
  const rows = await rowsFor(tabDef(value).rows);
  const byKey = new Map(rows.map((r) => [r.id, r.items || []]));
  let heroPool = [];
  if (value === "inicio") {
    const recentM = (byKey.get("recent_movies") || []).filter((i) => i.backdrop);
    const recentS = (byKey.get("recent_series") || []).filter((i) => i.backdrop);
    const movies = (byKey.get("movies") || []).filter((i) => i.backdrop);
    const series = (byKey.get("series") || []).filter((i) => i.backdrop);
    for (let i = 0; i < 5; i++) {
      if (recentM[i]) heroPool.push(recentM[i]);
      if (recentS[i]) heroPool.push(recentS[i]);
    }
    if (heroPool.length < 5) heroPool = heroPool.concat(movies, series);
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
  const topSource = (byKey.get("recent_movies") || []).length ? byKey.get("recent_movies") : (byKey.get("movies") || []);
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
  return rowsFor(CATALOGS.map((c) => c.key));
}

// One Home row. Extracted so `home` and `section` read from the same place: a row that renders
// differently between the two is a bug nobody sees until someone compares them.
async function rowFor(cat) {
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
    const estreno = CATALOGS.find((c) => c.id === "lat-add_recent_movies") || CATALOGS[0];
    const items = await paginaDe(estreno, 0);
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
  const cat = CATALOGS.find((c) => c.key === ref);
  if (!cat) throw kino.error("not_found", "esa fila ya no existe");
  const skip = cursor === null || cursor === undefined ? 0 : Number(cursor);
  if (!Number.isInteger(skip) || skip < 0 || skip > MAX_SKIP) throw kino.error("not_found", "página inválida");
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
async function resolveStream(ref) {
  const target = String(ref || "").trim();
  if (!target || !REF_ID.test(target)) {
    traza("AE resolve ref_invalido");
    throw kino.error("not_found", "ref inválido");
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

  if (typeof data.external === "string" &&
      (/^https:\/\//i.test(data.external) || data.external.trim().charAt(0) === "{")) {
    return {
      external: {
        protocol: "juanresolve-local",
        ref: data.external.slice(0, 2048),
        resolver: "com.juanresolve.localengine",
      },
    };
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

export async function resolve(ref) {
  trace = [];
  return resolveStream(ref);
}

// apiVersion 7 "tracking": start / progress / stop / watched con clave idempotente.
// El uid se obtiene de kino.identity (apiVersion 15) en `open` y se guarda en storage.
export async function track(event) {
  await null;
  if (!event || typeof event !== "object" || !event.id) return { ok: true };
  let uid = null;
  try { uid = kino.storage.get("ae_uid") || null; } catch { /* sin storage */ }
  const payload = {
    id: String(event.id).slice(0, 128),
    type: String(event.type || "").slice(0, 16),
    at: Number(event.at) || Date.now(),
    kind: String(event.kind || "").slice(0, 16),
    title: event.title ? String(event.title).slice(0, 200) : undefined,
    year: Number(event.year) || undefined,
    season: Number(event.season) || undefined,
    episode: Number(event.episode) || undefined,
    show: event.show && event.show.title ? String(event.show.title).slice(0, 200) : undefined,
    positionMs: Number(event.positionMs) || undefined,
    durationMs: Number(event.durationMs) || undefined,
    progress: typeof event.progress === "number" ? event.progress : undefined,
    paused: event.paused === true ? true : undefined,
    uid,
  };
  try {
    await puerta("/v1/track", 6000, { method: "POST", body: JSON.stringify(payload) });
    return { ok: true };
  } catch {
    // No bloquear ni hacer retry infinito: Kino reintenta los errores transitorios.
    throw kino.error("unavailable", "track: no se pudo informar");
  }
}
