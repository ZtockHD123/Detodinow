-- Página de producto: ofertas por local (con distancia) e historial diario del precio más bajo.

-- ---------------------------------------------------------------------------
-- Ofertas disponibles de un producto, con la distancia desde el punto de la persona
-- ---------------------------------------------------------------------------
create function public.ofertas_de_producto(
  p_slug text,
  lat double precision,
  lng double precision
)
returns table (
  oferta_id bigint,
  local_id bigint,
  local_nombre text,
  direccion text,
  comuna text,
  cadena_nombre text,
  cadena_slug text,
  precio integer,
  precio_normal integer,
  promocion text,
  promocion_hasta timestamptz,
  actualizado_en timestamptz,
  local_lat double precision,
  local_lng double precision,
  distancia_m integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    o.id,
    l.id,
    l.nombre,
    l.direccion,
    l.comuna,
    c.nombre,
    c.slug,
    o.precio,
    o.precio_normal,
    -- Una promoción vencida no se muestra
    case when o.promocion_hasta is null or o.promocion_hasta > now() then o.promocion end,
    case when o.promocion_hasta > now() then o.promocion_hasta end,
    o.actualizado_en,
    extensions.st_y(l.ubicacion::extensions.geometry),
    extensions.st_x(l.ubicacion::extensions.geometry),
    round(extensions.st_distance(
      l.ubicacion,
      extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
    ))::integer
  from public.productos p
  join public.ofertas o on o.producto_id = p.id and o.disponible
  join public.locales l on l.id = o.local_id and l.activo
  left join public.cadenas c on c.id = l.cadena_id
  where p.slug = p_slug
  order by o.precio, 15
  limit 100;
$$;

-- ---------------------------------------------------------------------------
-- Precio más bajo de cada día (hora de Chile) entre todas las ofertas del producto.
-- El historial guarda cambios, no fotos diarias: para cada día se toma el último
-- precio conocido de cada oferta a esa fecha.
-- ---------------------------------------------------------------------------
create function public.historial_producto(p_slug text, dias integer default 90)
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
  ofertas_producto as (
    select o.id
    from public.productos p
    join public.ofertas o on o.producto_id = p.id
    where p.slug = p_slug
  )
  select cal.dia, min(ultimo.precio)::integer
  from calendario cal
  cross join ofertas_producto op
  cross join lateral (
    select h.precio
    from public.historial_precios h
    where h.oferta_id = op.id
      and h.registrado_en < ((cal.dia + 1)::timestamp at time zone 'America/Santiago')
    order by h.registrado_en desc
    limit 1
  ) ultimo
  group by cal.dia
  order by cal.dia;
$$;

revoke execute on function public.ofertas_de_producto(text, double precision, double precision) from public;
grant execute on function public.ofertas_de_producto(text, double precision, double precision)
  to anon, authenticated, service_role;

revoke execute on function public.historial_producto(text, integer) from public;
grant execute on function public.historial_producto(text, integer)
  to anon, authenticated, service_role;

-- Índice para buscar el producto por su URL: ya existe (unique en productos.slug).
