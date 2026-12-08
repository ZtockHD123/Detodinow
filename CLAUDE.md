@AGENTS.md

# Detodinow

PWA (Next.js 16 App Router + Tailwind 4 + shadcn/ui con Base UI) para comparar precios de alimentos en supermercados y almacenes cercanos. Backend: Supabase (Postgres + PostGIS). Textos de la interfaz en español de Chile; precios en CLP sin decimales.

## Comandos

- `npm run dev` — servidor de desarrollo
- `npm run build` / `npm run typecheck` / `npm run lint`
- `node scripts/generar-iconos.mjs` — regenera los PNG de la PWA desde `app/icon.svg`
- `npx supabase start` / `npx supabase db reset` — base local (requiere Docker); aplica migraciones y `supabase/seed.sql`

## Reglas del proyecto

- Filtros y búsqueda viven en la URL (`?q=&lat=&lng=&radio=`), no en estado de React.
- Sin variables de Supabase, `lib/catalogo.ts` usa `lib/datos-demo.ts` (mismos datos ficticios que `supabase/seed.sql`). Mantenerlos sincronizados.
- Seguridad de datos: toda tabla nueva lleva RLS + `GRANT` explícitos en la misma migración (Supabase ya no expone tablas nuevas automáticamente). Escritura solo vía service_role desde el servidor; nunca `NEXT_PUBLIC_` para claves secretas.
- Funciones SQL: `security invoker` y `set search_path = ''`; funciones internas en el esquema `private`.
- El service worker (`public/sw.js`) no cachea datos de precios; solo estáticos, imágenes y la página `/offline`. Subir `VERSION` al cambiarlo.
- Comparar productos por precio por kilo/litro (`lib/formato.ts`).
