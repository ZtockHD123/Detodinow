-- Control de visitas a cada cadena: lo comparten el recolector diario y la actualización al abrir una ficha.
-- Garantiza, entre TODOS los procesos y servidores, como máximo una visita por cadena cada `pausa_ms`,
-- guarda el robots.txt vigente y detiene a todos si el sitio responde con un bloqueo (403/429/...).
-- Solo lo usa el servidor con service_role: el público no lo ve.

create table public.control_recoleccion (
  cadena_id bigint primary key references public.cadenas (id) on delete cascade,
  -- Turno: un proceso solo puede visitar si la última visita fue hace más de pausa_ms
  ultima_visita timestamptz not null default '-infinity',
  pausa_ms integer not null default 5000 check (pausa_ms >= 5000),
  -- Si el sitio pidió parar, nadie lo visita hasta esta fecha
  detenida_hasta timestamptz,
  motivo_detencion text,
  -- robots.txt leído por el recolector; la actualización al abrir una ficha lo usa sin volver a pedirlo
  robots_txt text,
  robots_leido_en timestamptz
);

alter table public.control_recoleccion enable row level security;

revoke all on public.control_recoleccion from public, anon, authenticated;
grant select, insert, update on public.control_recoleccion to service_role;
-- Sin políticas: anon y authenticated no tienen permisos; service_role salta RLS.

insert into public.control_recoleccion (cadena_id)
select id from public.cadenas where slug in ('jumbo', 'santa-isabel')
on conflict (cadena_id) do nothing;
