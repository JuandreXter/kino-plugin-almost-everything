# Almost Everything

Catálogo de películas y series en español latino para Kino.

- Instalar en Kino: `JuandreXter/kino-plugin-almost-everything`
- Repo privado del backend: `JuandreXter/almost-everything-render`

El plugin habla con tres cosas, y solo esas:

- su worker `almost-everything.juandrexter.workers.dev` (filas del backend, token sellado en `kino-plugin.json`),
- `verenlatino.online` (catálogo, buscador y portada por su REST pública y su `admin-ajax`, sin sesión),
- `api-play.cinebetix.com` y compañía (resolución directa de BettixPlay, refs `btx.*`).

## Refres

- `vl.movie.<postId>` / `vl.series.<postId>` — ficha de verenlatino; la reproduce JuanResolve.
- `vl.series.<postId>.<temporada>.<episodio>` — episodio concreto.
- `btx.movie.<tmdbId>` / `btx.series.<tmdbId>` — BettixPlay; la reproduce el propio plugin (mp4 firmado).

## Filas de la portada

`vl_estrenos`, `vl_episodios`, `vl_top_peliculas`, `vl_top_series` y `vl_series` salen del sitio:
estrenos y series del REST `verenlatino/v1/catalog` (40 por página, el de series cabe en tres),
episodios de `wp/v2/serie?orderby=modified` cruzado por slug con la fila "últimos episodios" de la
portada y por id con el catálogo completo. El resto de filas las sirve el worker.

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
