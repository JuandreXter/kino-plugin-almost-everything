# Almost Everything

Catálogo de películas y series en español latino para Kino.

- Instalar en Kino: `JuandreXter/kino-plugin-almost-everything`
- Repo privado del backend: `JuandreXter/almost-everything-render`

El plugin habla con tres cosas, y solo esas:

- su worker `almost-everything.juandrexter.workers.dev` (filas del backend, token sellado en `kino-plugin.json`),
- `verenlatino.online` (catálogo, buscador y portada por su REST pública y su `admin-ajax`, sin sesión),
- `api-play.cinebetix.com` y compañía (resolución directa de BettixPlay, refs `btx.*`).

## Refres y reproducción

`verenlatino.online` es **solo catálogo**. Sus refs se traducen por título a `tmdbId`
(`kino.meta` → Bettix `details-extra`) y se resuelven con Bettix u otras fuentes
directas, sin mandar `post_id` ni URLs de la web a JuanResolve:

- `vl.movie.<postId>` / `vl.series.<postId>` — ficha del catálogo; reproduce Bettix.
- `vl.series.<postId>.<temporada>.<episodio>` — episodio concreto.
- `btx.movie.<tmdbId>` / `btx.series.<tmdbId>` — BettixPlay; mp4 firmado directo.
- `vl.marca.<marca>` / `vl.discover.<colección>` — fila navegable (`browse`), no reproductor.

Cuando ninguna fuente directa puede resolver, el plugin entrega el hand-off a
JuanResolve Local Engine (`externalResolve`) con el identificador estable del
cliente (`ae_uid`, de `kino.identity`) y el token sellado del worker
(`kino.secret("proxyToken")`). JRLE reporta `start`, `progress`, `vip_mint`,
`extract`, `result` y `error` a `POST /v1/jrle/log`, que el worker guarda en KV
y expone en el panel (`/dashboard`), en `/v1/stats` y en `/v1/usage?uid=<id>`.

## Inicio = portada de verenlatino.online

El `home()` no mezcla filas de la REST: parsea el HTML de la portada del sitio en el mismo orden
en que él lo dibuja, y toma los ids de `data-movie` (hero) y del índice de slugs del catálogo:

1. Hero de 5 destacados (`data-movie` del carrusel).
2. «Navidad de película» (colección navideña).
3. «Últimos estrenos 2026» (`row-latest-releases`).
4. «Explora por marca» (`vl-marca-tiles` → `browse vl.marca.<marca>`).
5. «Últimos episodios estrenados 2026» (`row-recent-episodes`, con `T·E` reales).
6. «Top 10 de películas» (`row-top10`).
7. «Top 10 de series» (`row-top10-series`).
8. «Descubre algo diferente» (`vlu-discovery-grid` → `browse vl.discover.<colección>`).
9. «Próximos estrenos de series» (`vlu-premieres-row`).

Las tarjetas de marca y colección no son títulos reproducibles: al pulsarlas abren una fila con
sus fichas reales (`go.browse`), y `resolve()` sobre su ref devuelve `not_found` en lugar de
inventar una URL. El resto de pestañas (`Películas`, `Series`, `VIP`) y las filas del worker
siguen disponibles en `section()` y `browse()`.

## Búsqueda

El buscador en vivo del sitio (`admin-ajax`, `action=loopflix_live_search`) devuelve las fichas con
carátula, año y nota; si falla, cae al índice de `wp/v2/search`, que siempre trae id y título.

## Pruebas

```bash
node sdk/validate.mjs .
node --test test/plugin.test.mjs
```

Los diez tests corren offline con fixtures de `verenlatino.online` y `api-play.cinebetix.com`, sin
el secreto sellado del worker.
