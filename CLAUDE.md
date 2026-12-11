@AGENTS.md

# Detodinow

PWA (Next.js 16 App Router + Tailwind 4 + shadcn/ui con Base UI) para comparar precios de alimentos en supermercados y almacenes cercanos. Backend: Supabase (Postgres + PostGIS). Textos de la interfaz en español de Chile; precios en CLP sin decimales.

## Comandos

- `npm run dev` — servidor de desarrollo
- `npm run build` / `npm run typecheck` / `npm run lint`
- `node scripts/generar-iconos.mjs` — regenera los PNG de la PWA desde `app/icon.svg`
- `npx supabase db push --remote` — aplica migraciones nuevas al proyecto en la nube
- `npm run recolectar -- --prueba --max-categorias 2 --max-nuevos 3` — prueba el recolector de precios web sin escribir en la base
- `npm run imagenes -- --prueba --max 5` — prueba la búsqueda de fotos en Open Food Facts sin escribir en la base
- `npm run fotos-referenciales -- --prueba` — muestra qué foto referencial recibiría cada producto de granel
- `npm run recortar-fotos -- --prueba` — quita el fondo a las fotos de OFF en una carpeta local y arma hojas para revisarlas, sin publicar nada
- `.github/workflows/recolectar-precios.yml` — precios 4 veces al día (00:15, 06:15, 12:15, 18:15 Chile) y fotos solo a las 06:15, o a mano desde GitHub → Actions; usa los secretos `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` y `BOT_CONTACTO`

## Reglas del proyecto

- Filtros y búsqueda viven en la URL (`?q=&lat=&lng=&radio=`), no en estado de React.
- Supabase en la nube (ref `maxjkzqgxbggargmtipe`); sin Docker en esta máquina. Migraciones nuevas: `npx supabase migration new <nombre>`, probar con `npx supabase db push --remote --dry-run`; el push real lo ejecuta el usuario (`npx supabase db push --remote`).
- Datos de prueba ficticios en `supabase/seed.sql`.
- Seguridad de datos: toda tabla nueva lleva RLS + `GRANT` explícitos en la misma migración (Supabase ya no expone tablas nuevas automáticamente). Escritura solo vía service_role desde el servidor; nunca `NEXT_PUBLIC_` para claves secretas.
- Funciones SQL: `security invoker` y `set search_path = ''`; funciones internas en el esquema `private`.
- El service worker (`public/sw.js`) no cachea datos de precios; solo estáticos, imágenes y la página `/offline`. Subir `VERSION` al cambiarlo.
- Comparar productos por precio por kilo/litro (`lib/formato.ts`).

## Recolector de precios web (`scripts/recolector/`)

Postura legal acordada con el usuario: mantenerse dentro de la ley chilena y de estándares mínimos.
- Solo cadenas que cumplen los 4 criterios de `scripts/recolector/cadenas.mjs` (robots.txt, términos revisados, sin bloqueos, datos schema.org). Hoy: Jumbo y Santa Isabel.
- NUNCA saltarse bloqueos (403/429, anti-bots, captchas, cambiar User-Agent para parecer navegador): Ley 21.459 de delitos informáticos.
- Solo datos de hecho (precio, EAN, nombre, marca, disponibilidad). No copiar fotos, descripciones ni opiniones de las cadenas.
- Pausa mínima de 5 s, una cadena a la vez, User-Agent honesto con contacto (`BOT_CONTACTO`).
- Precios casi en tiempo real: al abrir una ficha, los precios web con más de 1 h se releen (`lib/precios-en-vivo.ts`, Server Action en `app/producto/[slug]/acciones.ts`). Toda visita a una cadena, del recolector o de la web, pide turno en `control_recoleccion` (`scripts/recolector/control.mjs`): máximo 1 visita cada 5 s por cadena entre todos los procesos, robots.txt guardado por el recolector y detención de 24 h para todos ante 401/403/429/503. Requiere `SUPABASE_SECRET_KEY` y `BOT_CONTACTO` también en el hosting.
- Los precios web se muestran como "referenciales", con fecha y enlace a la ficha de origen.

## Fotos de productos (`scripts/imagenes-off.mjs`)

- Solo de Open Food Facts por código de barras (licencia CC BY-SA 3.0); nunca fotos de las cadenas.
- Toda foto de OFF lleva atribución: `imagen_fuente` + `imagen_fuente_url` en `productos`, mostrada bajo la foto en la ficha, más el crédito del pie.
- Máximo 15 consultas/min según OFF: el script hace una cada 5 s y se detiene ante 429/5xx.
- No buscar códigos que empiezan con 2 (uso interno de cada tienda: granel/pesables); en OFF son otros productos.
- Fotos referenciales (`scripts/fotos-referenciales/`, `npm run fotos-referenciales -- --prueba`): fotos genéricas de Wikimedia Commons (CC0, dominio público, CC BY o CC BY-SA) en `public/fotos-referenciales/`, solo para productos con código interno (empieza con 2). Nunca a productos de marca. Cada foto lleva autor, licencia y enlaces en `catalogo.mjs`; la ficha muestra "Foto referencial" con crédito y enlace a la licencia (`imagen_credito`, `imagen_licencia_url`).
- Fondo eliminado (`scripts/fotos-off/`, `npm run recortar-fotos -- --prueba`): las fotos de OFF se recortan con BiRefNet lite (MIT, corre local; modelo en `.cache/modelos`, versión fija) y se publican en el bucket público `fotos-productos` sobre fondo blanco 800 px. La original queda en `imagen_original_url`; la ficha indica "fondo eliminado por Detodinow" (lo exige CC BY-SA). Si el recorte falla los controles de `recorte.mjs` o está en `descartadas.mjs` (revisión manual con las hojas que arma `--prueba`), se muestra la original.
- Sin foto, `components/imagen-producto.tsx` muestra el ícono de la categoría. El recolector asigna la categoría según el departamento de la cadena (`departamentos` en `cadenas.mjs`).
