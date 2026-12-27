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

`direct/check` firma una URL para cualquier `tmdbId`, incluso títulos sin archivo:
antes de devolverla se hace un `Range: bytes=0-1023` al CDN y se descarta si no
entrega bytes, para no mandar al reproductor una URL muerta.

## Fuentes latino 1080p/4K vía `kino-resolver`

El plugin integra el motor de fuentes de `xuper-plugin/kino-plugin-latino` 2.9.0
(11 sitios latino: LaMovie, HackStore, CineCalidad, SeriesMetro, Seriesflix,
Embed69, Zoop, DeepFlix, PelisPlus, PelisPanda, TioPlus) y delega la extracción
de cada embed a la puerta `resolver` de `xuper-plugin/kino-plugin-kino-resolver`
(`kino.plugins.call("resolver", "resolve", { url, referer })`, con respaldo
`kino.browser.capture`). Se declara `consumes` + `recommends` para que Kino
ofrezca instalar el resolver si falta. Todo corre en paralelo con el directo de
Bettix, sin JRLE y sin Nuvio, y las copias se ordenan con latino 4K/1080p
primero y Bettix como respaldo.

**Sin JRLE y sin `tracking`.** El plugin no declara `externalResolve` ni
`tracking`: Kino no recibe eventos de visionado de lo que la persona ve (ni de
otros plugins). Solo cuando Kino pide reproducir un título de este plugin,
`resolve()` envía **un log de intento** a `POST /v1/resolve/log` con el uid
estable del cliente (`ae_uid`, de `kino.identity`), el título, año, `tmdbId`,
resultado (`ok`/`error`), código y milisegundos, autenticado con
`kino.secret("proxyToken")`. El worker lo guarda en `ae:resolve_logs` y lo
muestra en `/dashboard`, `/v1/stats` y `/v1/usage?uid=<id>`.

## Inicio = portada de verenlatino.online

El `home()` no mezcla filas de la REST: parsea el HTML de la portada del sitio en el mismo orden
en que él lo dibuja, y toma los ids de `data-movie` (hero) y del índice de slugs del catálogo:

1. Hero de 5 destacados (`data-movie` del carrusel).
2. «Últimos estrenos 2026» (`row-latest-releases`).
3. «Explora por marca» (`vl-marca-tiles` → `browse vl.marca.<marca>`).
4. «Últimos episodios estrenados 2026» (`row-recent-episodes`, con `T·E` reales).
5. «Top 10 de películas» (`row-top10`).
6. «Top 10 de series» (`row-top10-series`).
7. «Descubre algo diferente» (`vlu-discovery-grid` → `browse vl.discover.<colección>`).
8. «Próximos estrenos de series» (`vlu-premieres-row`).

Todo se arma con 5 peticiones en paralelo (portada + 2 páginas de películas + 2 de
series); no hay búsquedas por tarjeta, para que el Inicio no supere el timeout de
Kino en redes móviles lentas.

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
