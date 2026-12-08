-- Fotos de productos desde Open Food Facts (base abierta y colaborativa).
-- Las fotos de OFF tienen licencia CC BY-SA 3.0: hay que mostrar la atribución
-- ("Foto: Open Food Facts", licencia y enlace a la ficha del producto en OFF).
-- Las fotos de las cadenas NO se usan (tienen derechos de autor).

alter table public.productos
  -- De dónde viene la foto; null = foto propia o sin foto
  add column imagen_fuente text check (imagen_fuente in ('open_food_facts')),
  -- Ficha de origen de la foto, para la atribución que pide la licencia
  add column imagen_fuente_url text check (imagen_fuente_url ~ '^https://'),
  -- Última vez que se buscó foto (encontrada o no), para no repetir la consulta cada día
  add column imagen_revisada_en timestamptz,
  add constraint productos_imagen_fuente_completa
    check (imagen_fuente is null or (imagen_url is not null and imagen_fuente_url is not null));

-- Las columnas nuevas quedan cubiertas por los GRANT y la política de lectura existentes de la tabla.
