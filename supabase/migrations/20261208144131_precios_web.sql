-- Precios web de referencia: el precio que cada cadena publica en su tienda online.
-- No está ligado a un local físico (depende de la comuna de despacho), por eso va en su propia tabla.
-- Lo llena el recolector (scripts/recolector) con service_role; el público solo lee.

-- ---------------------------------------------------------------------------
-- Cadenas reales con recolección habilitada
-- ---------------------------------------------------------------------------
insert into public.cadenas (nombre, slug, sitio_web) values
  ('Jumbo', 'jumbo', 'https://www.jumbo.cl'),
  ('Santa Isabel', 'santa-isabel', 'https://www.santaisabel.cl')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.precios_web (
  id bigint generated always as identity primary key,
  cadena_id bigint not null references public.cadenas (id) on delete cascade,
  producto_id bigint not null references public.productos (id) on delete cascade,
  precio integer not null check (precio > 0),
  precio_normal integer check (precio_normal >= precio),
  disponible boolean not null default true,
  -- Ficha de origen: se muestra como enlace para que la persona pueda verificar y comprar allá
  url text not null check (url ~ '^https://'),
  capturado_en timestamptz not null default now(),
  unique (cadena_id, producto_id)
);
create index precios_web_producto_id_idx on public.precios_web (producto_id);

create table public.historial_precios_web (
  id bigint generated always as identity primary key,
  precio_web_id bigint not null references public.precios_web (id) on delete cascade,
  precio integer not null check (precio > 0),
  precio_normal integer,
  registrado_en timestamptz not null default now()
);
create index historial_precios_web_fecha_idx
  on public.historial_precios_web (precio_web_id, registrado_en desc);

-- Guarda una fila de historial cada vez que el precio cambia (o al crearse)
create function private.registrar_historial_precio_web()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or new.precio is distinct from old.precio
     or new.precio_normal is distinct from old.precio_normal then
    insert into public.historial_precios_web (precio_web_id, precio, precio_normal)
    values (new.id, new.precio, new.precio_normal);
  end if;
  return new;
end;
$$;

create trigger precios_web_historial
  after insert or update on public.precios_web
  for each row execute function private.registrar_historial_precio_web();

-- ---------------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------------
alter table public.precios_web enable row level security;
alter table public.historial_precios_web enable row level security;

revoke all on public.precios_web, public.historial_precios_web from public, anon, authenticated;
grant select on public.precios_web, public.historial_precios_web to anon, authenticated;
grant select, insert, update, delete on public.precios_web, public.historial_precios_web to service_role;

create policy "Precios web visibles para todos" on public.precios_web
  for select to anon, authenticated using (true);

create policy "Historial web visible para todos" on public.historial_precios_web
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Búsqueda: ahora combina locales cercanos y precios web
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
  cantidad_web integer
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
    coalesce(w.n, 0)::integer
  from candidatos p
  left join en_locales l on l.producto_id = p.id
  left join en_web w on w.producto_id = p.id
  where l.producto_id is not null or w.producto_id is not null
  order by least(l.pmin, w.pmin), p.nombre
  limit least(greatest(limite, 1), 100);
$$;

revoke execute on function public.productos_cercanos(double precision, double precision, integer, text, integer) from public;
grant execute on function public.productos_cercanos(double precision, double precision, integer, text, integer)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Historial del producto: precio más bajo diario entre locales Y tiendas web
-- ---------------------------------------------------------------------------
create or replace function public.historial_producto(p_slug text, dias integer default 90)
returns table (dia date, precio_min integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with hoy as (
    select (now() at time zone 'America/Santiago')::date as d
  ),
  calendario as (
    select generate_series(
      hoy.d - (least(greatest(dias, 1), 365) - 1),
      hoy.d,
      interval '1 day'
    )::date as dia
    from hoy
  ),
  fuentes as (
    select 'local' as tipo, o.id
    from public.productos p
    join public.ofertas o on o.producto_id = p.id
    where p.slug = p_slug
    union all
    select 'web', w.id
    from public.productos p
    join public.precios_web w on w.producto_id = p.id
    where p.slug = p_slug
  )
  select cal.dia, min(ultimo.precio)::integer
  from calendario cal
  cross join fuentes f
  cross join lateral (
    select x.precio
    from (
      select h.precio, h.registrado_en
      from public.historial_precios h
      where f.tipo = 'local' and h.oferta_id = f.id
        and h.registrado_en < ((cal.dia + 1)::timestamp at time zone 'America/Santiago')
      union all
      select hw.precio, hw.registrado_en
      from public.historial_precios_web hw
      where f.tipo = 'web' and hw.precio_web_id = f.id
        and hw.registrado_en < ((cal.dia + 1)::timestamp at time zone 'America/Santiago')
    ) x
    order by x.registrado_en desc
    limit 1
  ) ultimo
  group by cal.dia
  order by cal.dia;
$$;
