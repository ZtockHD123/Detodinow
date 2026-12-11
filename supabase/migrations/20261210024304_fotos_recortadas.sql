-- Fotos de Open Food Facts con el fondo eliminado (scripts/fotos-off/recortar.mjs).
-- La licencia CC BY-SA 3.0 de OFF permite obras derivadas si se indica el cambio y se
-- comparten con la misma licencia: la ficha muestra "fondo eliminado" junto a la atribución.
-- La foto recortada se guarda en Storage; la original de OFF queda en imagen_original_url
-- para volver a ella si el recorte se descarta.

alter table public.productos
  -- Foto de OFF a partir de la cual se hizo el recorte
  add column imagen_original_url text check (imagen_original_url ~ '^https://'),
  -- 'recortada': imagen_url apunta a la versión sin fondo; 'descartada': el recorte no quedó bien
  -- y se muestra la original. null = todavía no se intenta.
  add column imagen_recorte text check (imagen_recorte in ('recortada', 'descartada')),
  add column imagen_recortada_en timestamptz,
  add constraint productos_imagen_recorte_con_original
    check (imagen_recorte is null or imagen_original_url is not null);

-- Las columnas nuevas quedan cubiertas por los GRANT y la política de lectura existentes de la tabla.

-- Bucket público de solo lectura: las fotos se sirven por su URL pública.
-- Sin políticas sobre storage.objects: nadie puede listar ni subir archivos salvo service_role
-- (el script, que corre en el servidor con SUPABASE_SECRET_KEY).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-productos', 'fotos-productos', true, 1048576, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
