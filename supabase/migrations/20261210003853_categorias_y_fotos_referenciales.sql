-- 1. Categorías alineadas con los departamentos de alimentos de las cadenas (las asigna el recolector).
-- 2. Fotos referenciales: foto genérica con licencia libre para productos de granel y pesables
--    (código interno que empieza con 2), con su crédito obligatorio.
-- 3. productos_cercanos devuelve la categoría, para mostrar un ícono cuando no hay foto.

-- ---------------------------------------------------------------------------
-- Categorías: se reutilizan las existentes (mismo slug) y se agregan las que faltan
-- ---------------------------------------------------------------------------
insert into public.categorias (nombre, slug) values
  ('Lácteos, huevos y congelados', 'lacteos'),
  ('Despensa', 'despensa'),
  ('Panadería y pastelería', 'panaderia'),
  ('Frutas y verduras', 'frutas-y-verduras'),
  ('Bebidas y licores', 'bebidas'),
  ('Carnes y pescados', 'carnes-y-pescados'),
  ('Quesos y fiambres', 'quesos-y-fiambres'),
  ('Chocolates, galletas y snacks', 'snacks-y-dulces'),
  ('Comidas preparadas', 'comidas-preparadas')
on conflict (slug) do update set nombre = excluded.nombre;

-- ---------------------------------------------------------------------------
-- Fotos referenciales
-- ---------------------------------------------------------------------------
-- La restricción original de imagen_fuente se creó sin nombre explícito: se busca por su columna
do $$
declare
  nombre_restriccion text;
begin
  select con.conname into nombre_restriccion
  from pg_catalog.pg_constraint con
  join pg_catalog.pg_attribute att
    on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
  where con.conrelid = 'public.productos'::regclass
    and con.contype = 'c'
    and att.attname = 'imagen_fuente'
    and pg_catalog.pg_get_constraintdef(con.oid) like '%open_food_facts%';
  if nombre_restriccion is not null then
    execute format('alter table public.productos drop constraint %I', nombre_restriccion);
  end if;
end;
$$;

alter table public.productos
  add constraint productos_imagen_fuente_check
    check (imagen_fuente in ('open_food_facts', 'referencial')),
  -- Crédito que exige la licencia de la foto referencial: "Autor · CC BY-SA 4.0 · Wikimedia Commons"
  add column imagen_credito text check (char_length(imagen_credito) <= 300),
  -- Enlace a la licencia (CC BY y CC BY-SA exigen indicarla con su enlace)
  add column imagen_licencia_url text check (imagen_licencia_url ~ '^https://'),
  add constraint productos_imagen_referencial_con_credito
    check (imagen_fuente is distinct from 'referencial'
           or (imagen_credito is not null and imagen_licencia_url is not null));

-- La columna nueva queda cubierta por los GRANT y la política de lectura existentes de la tabla.

-- ---------------------------------------------------------------------------
-- Búsqueda: igual que antes, más la categoría del producto
-- (cambia el tipo de retorno, por eso se elimina y se vuelve a crear)
-- ---------------------------------------------------------------------------
drop function public.productos_cercanos(double precision, double precision, integer, text, integer);

create function public.productos_cercanos(
  lat double precision,
  lng double precision,
  radio_m integer default 3000,
  texto text default null,
  limite integer default 40
)
returns table (
  producto_id bigint,
  slug text,
  nombre text,
  marca text,
  imagen_url text,
  contenido numeric,
  unidad text,
  sellos text[],
  precio_min integer,
  precio_max integer,
  cantidad_locales integer,
  distancia_min_m integer,
  cantidad_web integer,
  categoria_slug text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with punto as (
    select extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography as g
  ),
  candidatos as (
    select p.*
    from public.productos p
    where texto is null
       or btrim(texto) = ''
       or p.busqueda @@ websearch_to_tsquery('public.es_sin_acentos', texto)
  ),
  cerca as (
    select l.id, extensions.st_distance(l.ubicacion, punto.g) as distancia
    from public.locales l, punto
    where l.activo
      and extensions.st_dwithin(l.ubicacion, punto.g, least(greatest(radio_m, 100), 20000))
  ),
  en_locales as (
    select o.producto_id, min(o.precio) as pmin, max(o.precio) as pmax,
           count(distinct o.local_id) as n, min(c.distancia) as d
    from cerca c
    join public.ofertas o on o.local_id = c.id and o.disponible
    group by o.producto_id
  ),
  en_web as (
    select w.producto_id, min(w.precio) as pmin, max(w.precio) as pmax, count(*) as n
    from public.precios_web w
    join candidatos cand on cand.id = w.producto_id
    where w.disponible
    group by w.producto_id
  )
  select
    p.id,
    p.slug,
    p.nombre,
    p.marca,
    p.imagen_url,
    p.contenido,
    p.unidad,
    p.sellos,
    least(l.pmin, w.pmin),
    greatest(l.pmax, w.pmax),
    coalesce(l.n, 0)::integer,
    round(l.d)::integer,
    coalesce(w.n, 0)::integer,
    cat.slug
  from candidatos p
  left join en_locales l on l.producto_id = p.id
  left join en_web w on w.producto_id = p.id
  left join public.categorias cat on cat.id = p.categoria_id
  where l.producto_id is not null or w.producto_id is not null
  order by least(l.pmin, w.pmin), p.nombre
  limit least(greatest(limite, 1), 100);
$$;

revoke execute on function public.productos_cercanos(double precision, double precision, integer, text, integer) from public;
grant execute on function public.productos_cercanos(double precision, double precision, integer, text, integer)
  to anon, authenticated, service_role;
