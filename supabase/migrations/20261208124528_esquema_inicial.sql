-- Detodinow: esquema inicial del catálogo
-- Cadenas -> locales (con ubicación) -> ofertas (precio de un producto en un local) -> historial de precios.
-- Lectura pública del catálogo; escritura solo desde el backend con service_role (sin políticas de escritura).

-- ---------------------------------------------------------------------------
-- Extensiones
-- ---------------------------------------------------------------------------
create extension if not exists postgis with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Búsqueda en español sin acentos ("azucar" encuentra "azúcar")
create text search configuration public.es_sin_acentos (copy = pg_catalog.spanish);
alter text search configuration public.es_sin_acentos
  alter mapping for hword, hword_part, word
  with extensions.unaccent, pg_catalog.spanish_stem;

-- Esquema privado para funciones internas (no expuesto en la Data API)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.cadenas (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sitio_web text,
  logo_url text,
  creado_en timestamptz not null default now()
);

create table public.locales (
  id bigint generated always as identity primary key,
  cadena_id bigint references public.cadenas (id) on delete set null,
  nombre text not null,
  direccion text not null,
  comuna text not null,
  region text not null,
  ubicacion extensions.geography (point, 4326) not null,
  horario jsonb,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create index locales_ubicacion_idx on public.locales using gist (ubicacion);
create index locales_cadena_id_idx on public.locales (cadena_id);

create table public.categorias (
  id bigint generated always as identity primary key,
  padre_id bigint references public.categorias (id) on delete restrict,
  nombre text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
create index categorias_padre_id_idx on public.categorias (padre_id);

create table public.productos (
  id bigint generated always as identity primary key,
  -- Código de barras (EAN-8/EAN-13/GTIN-14): permite reconocer el mismo producto en distintos locales
  ean text unique check (ean ~ '^[0-9]{8,14}$'),
  nombre text not null,
  marca text,
  categoria_id bigint references public.categorias (id) on delete set null,
  -- Contenido neto para calcular precio por kilo/litro
  contenido numeric(10, 3) check (contenido > 0),
  unidad text check (unidad in ('g', 'kg', 'ml', 'l', 'unidad')),
  imagen_url text,
  -- Sellos de advertencia (Ley 20.606) y otros atributos: 'alto_en_azucares', 'sin_gluten', 'vegano', ...
  sellos text[] not null default '{}',
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  busqueda tsvector generated always as (
    to_tsvector('public.es_sin_acentos', coalesce(nombre, '') || ' ' || coalesce(marca, ''))
  ) stored,
  creado_en timestamptz not null default now(),
  check ((contenido is null) = (unidad is null))
);
create index productos_categoria_id_idx on public.productos (categoria_id);
create index productos_busqueda_idx on public.productos using gin (busqueda);

create table public.ofertas (
  id bigint generated always as identity primary key,
  local_id bigint not null references public.locales (id) on delete cascade,
  producto_id bigint not null references public.productos (id) on delete cascade,
  -- Pesos chilenos, sin decimales
  precio integer not null check (precio > 0),
  precio_normal integer check (precio_normal >= precio),
  disponible boolean not null default true,
  promocion text,
  promocion_hasta timestamptz,
  -- De dónde salió el dato: convenio con la cadena, carga del propio local o ingreso manual
  fuente text not null check (fuente in ('convenio', 'local', 'manual')),
  actualizado_en timestamptz not null default now(),
  unique (local_id, producto_id)
);
create index ofertas_producto_id_idx on public.ofertas (producto_id);

create table public.historial_precios (
  id bigint generated always as identity primary key,
  oferta_id bigint not null references public.ofertas (id) on delete cascade,
  precio integer not null check (precio > 0),
  precio_normal integer,
  registrado_en timestamptz not null default now()
);
create index historial_precios_oferta_fecha_idx on public.historial_precios (oferta_id, registrado_en desc);

-- ---------------------------------------------------------------------------
-- Historial automático: cada vez que cambia el precio de una oferta se guarda una fila
-- ---------------------------------------------------------------------------
create function private.registrar_historial_precio()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or new.precio is distinct from old.precio
     or new.precio_normal is distinct from old.precio_normal then
    insert into public.historial_precios (oferta_id, precio, precio_normal)
    values (new.id, new.precio, new.precio_normal);
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

-- AFTER para INSERT (necesita new.id); BEFORE para UPDATE (actualiza actualizado_en)
create trigger ofertas_historial_insert
  after insert on public.ofertas
  for each row execute function private.registrar_historial_precio();

create trigger ofertas_historial_update
  before update on public.ofertas
  for each row execute function private.registrar_historial_precio();

-- ---------------------------------------------------------------------------
-- Seguridad: RLS en todas las tablas + permisos explícitos
-- (desde 2026 las tablas nuevas no se exponen solas a la Data API)
-- ---------------------------------------------------------------------------
alter table public.cadenas enable row level security;
alter table public.locales enable row level security;
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.ofertas enable row level security;
alter table public.historial_precios enable row level security;

-- Partimos de cero sin importar los privilegios por defecto del proyecto
revoke all on public.cadenas, public.locales, public.categorias, public.productos,
  public.ofertas, public.historial_precios from public, anon, authenticated;

-- Catálogo de solo lectura para visitantes y usuarios con sesión
grant select on public.cadenas, public.locales, public.categorias, public.productos,
  public.ofertas, public.historial_precios to anon, authenticated;

-- El backend de carga de precios usa service_role (salta RLS); nunca exponer su clave en el navegador
grant select, insert, update, delete on public.cadenas, public.locales, public.categorias,
  public.productos, public.ofertas, public.historial_precios to service_role;

create policy "Cadenas visibles para todos" on public.cadenas
  for select to anon, authenticated using (true);

create policy "Locales activos visibles para todos" on public.locales
  for select to anon, authenticated using (activo);

create policy "Categorías visibles para todos" on public.categorias
  for select to anon, authenticated using (true);

create policy "Productos visibles para todos" on public.productos
  for select to anon, authenticated using (true);

create policy "Ofertas visibles para todos" on public.ofertas
  for select to anon, authenticated using (true);

create policy "Historial visible para todos" on public.historial_precios
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Búsqueda principal: productos con oferta en locales cercanos
-- SECURITY INVOKER: respeta RLS de quien llama (solo ve locales activos)
-- ---------------------------------------------------------------------------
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
  distancia_min_m integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with punto as (
    select extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography as g
  ),
  cerca as (
    select l.id, extensions.st_distance(l.ubicacion, punto.g) as distancia
    from public.locales l, punto
    where l.activo
      and extensions.st_dwithin(l.ubicacion, punto.g, least(greatest(radio_m, 100), 20000))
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
    min(o.precio),
    max(o.precio),
    count(distinct o.local_id)::integer,
    round(min(c.distancia))::integer
  from cerca c
  join public.ofertas o on o.local_id = c.id and o.disponible
  join public.productos p on p.id = o.producto_id
  where texto is null
     or btrim(texto) = ''
     or p.busqueda @@ websearch_to_tsquery('public.es_sin_acentos', texto)
  group by p.id
  order by min(o.precio)
  limit least(greatest(limite, 1), 100);
$$;

revoke execute on function public.productos_cercanos(double precision, double precision, integer, text, integer) from public;
grant execute on function public.productos_cercanos(double precision, double precision, integer, text, integer)
  to anon, authenticated, service_role;
