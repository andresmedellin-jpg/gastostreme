-- Portal de residentes de Torre Elysium (21/12/2026, petición de Andrés: "una app para los residentes que se alimente de mis datos").
-- Página aparte (app.medco.mx/elysium/) donde cada condómino o inquilino entra con su usuario y ve SOLO lo suyo:
-- estado de cuenta del año (mantenimiento y luz), recibos que ya entregó la administración, aportación CFE, avisos del
-- edificio y sus reportes de mantenimiento (los reportes llegan a Equipo → Reportes, como los del QR del elevador).
--
-- Seguridad: los residentes NO son miembros, así que ninguna regla actual (RLS) les deja leer tablas. Todo lo que ven
-- sale de funciones (portal_*) que solo regresan las unidades ligadas a su usuario. Las tablas de la app no cambian.
-- Las cuentas las crea el dueño o el socio desde Treme → Torre Elysium → Portal (función del servidor "usuarios").

create table if not exists app.residentes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references app.organizaciones(id),
  centro_id uuid not null references app.centros(id),
  user_id uuid unique references auth.users(id),
  nombre text not null,
  usuario text not null unique,
  telefono text,
  activo boolean not null default true,
  debe_cambiar_password boolean not null default true,
  ultimo_acceso timestamptz,
  creado_por text,
  creado_en timestamptz not null default now()
);

-- Qué unidades ve cada residente y de qué conceptos (el dueño paga mantenimiento; el inquilino, a veces, solo la luz)
create table if not exists app.residente_unidades (
  residente_id uuid not null references app.residentes(id),
  unidad_id uuid not null references app.unidades(id),
  conceptos text[] not null default array['mantenimiento', 'luz'],
  activo boolean not null default true,
  primary key (residente_id, unidad_id)
);
create index if not exists residente_unidades_unidad on app.residente_unidades (unidad_id);

-- Avisos del edificio (cortes de agua, fumigación, elevador…) que se ven en el portal
create table if not exists app.avisos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references app.organizaciones(id),
  centro_id uuid not null references app.centros(id),
  titulo text not null,
  cuerpo text,
  fecha date not null default current_date,
  hasta date,                                    -- deja de mostrarse después de este día (vacío = hasta quitarlo)
  importante boolean not null default false,
  activo boolean not null default true,
  creado_por text,
  creado_en timestamptz not null default now()
);

alter table app.residentes enable row level security;
alter table app.residente_unidades enable row level security;
alter table app.avisos enable row level security;

create policy residentes_admin on app.residentes for all
  using (app.tiene_rol(org_id, array['administracion']::app.rol_usuario[]))
  with check (app.tiene_rol(org_id, array['administracion']::app.rol_usuario[]));
create policy residente_unidades_admin on app.residente_unidades for all
  using (exists (select 1 from app.residentes r where r.id = residente_id and app.tiene_rol(r.org_id, array['administracion']::app.rol_usuario[])))
  with check (exists (select 1 from app.residentes r join app.unidades u on u.id = unidad_id
                      where r.id = residente_id and u.org_id = r.org_id and app.tiene_rol(r.org_id, array['administracion']::app.rol_usuario[])));
create policy avisos_admin on app.avisos for all
  using (app.tiene_rol(org_id, array['administracion']::app.rol_usuario[]))
  with check (app.tiene_rol(org_id, array['administracion']::app.rol_usuario[]));
grant select, insert, update on app.residentes, app.residente_unidades, app.avisos to authenticated;

-- ---------- funciones del portal (las únicas puertas para un residente) ----------

-- El residente que entró (activo); null si no es residente
create or replace function app.portal_residente()
returns app.residentes language sql stable security definer set search_path to 'app', 'public' as $$
  select * from residentes where user_id = auth.uid() and activo limit 1
$$;

-- Todo lo que ve el residente, de un año (por omisión el actual)
create or replace function app.portal_yo(p_anio int default null)
returns jsonb language plpgsql security definer set search_path to 'app', 'public' as $$
declare r residentes; anio int := coalesce(p_anio, extract(year from (now() at time zone 'America/Monterrey'))::int); res jsonb;
begin
  r := portal_residente();
  if r.id is null then raise exception 'Sin acceso al portal'; end if;
  update residentes set ultimo_acceso = now() where id = r.id;

  with mis as (
    select ru.unidad_id, ru.conceptos from residente_unidades ru
    join unidades u on u.id = ru.unidad_id
    where ru.residente_id = r.id and ru.activo and u.activo and u.org_id = r.org_id
  )
  select jsonb_build_object(
    'residente', jsonb_build_object('nombre', r.nombre, 'usuario', r.usuario, 'debe_cambiar_password', r.debe_cambiar_password),
    'edificio', (select nombre from centros where id = r.centro_id),
    'anio', anio,
    'hoy', (now() at time zone 'America/Monterrey')::date,
    'unidades', coalesce((select jsonb_agg(jsonb_build_object(
        'id', u.id, 'identificador', u.identificador, 'tipo', u.tipo, 'con_iva', u.con_iva, 'exento', u.exento,
        'ocupante', u.ocupante, 'edificio', c.nombre, 'conceptos', m.conceptos,
        'cuotas', coalesce((select jsonb_agg(jsonb_build_object('concepto', q.concepto, 'monto', q.monto, 'cobra', q.activo and q.monto > 0, 'pagador', q.pagador))
                            from cuotas q where q.unidad_id = u.id and q.en_padron and q.concepto::text = any (m.conceptos)), '[]'::jsonb),
        'cfe', (select jsonb_build_object('cuota', cu.cuota, 'treme', cu.treme,
                  'pagado', coalesce((select sum(i.monto - coalesce(i.iva, 0)) from ingresos i where i.cfe_unidad_id = cu.id), 0))
                from cfe_unidades cu where cu.unidad_id = u.id and cu.activo limit 1)
      ) order by u.identificador) from mis m join unidades u on u.id = m.unidad_id join centros c on c.id = u.centro_id), '[]'::jsonb),
    'pagos', coalesce((select jsonb_agg(jsonb_build_object('unidad_id', p.unidad_id, 'concepto', p.concepto, 'periodo', p.periodo,
        'monto', p.monto, 'fecha', p.fecha, 'folio', p.folio, 'forma_pago', p.forma_pago) order by p.periodo, p.fecha)
      from pagos p join mis m on m.unidad_id = p.unidad_id
      where p.concepto::text = any (m.conceptos) and p.periodo >= make_date(anio, 1, 1) and p.periodo < make_date(anio + 1, 1, 1)), '[]'::jsonb),
    'avisos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'fecha', a.fecha, 'importante', a.importante)
        order by a.importante desc, a.fecha desc)
      from avisos a where a.centro_id = r.centro_id and a.activo and a.fecha <= (now() at time zone 'America/Monterrey')::date + 30
        and (a.hasta is null or a.hasta >= (now() at time zone 'America/Monterrey')::date)), '[]'::jsonb),
    'reportes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'unidad', s.unidad_txt, 'descripcion', s.descripcion, 'estado', s.estado,
        'creado_en', s.creado_en, 'resuelto_en', s.resuelto_en, 'nota_cierre', s.nota_cierre) order by s.creado_en desc)
      from (select * from solicitudes s where s.unidad_id in (select unidad_id from mis) order by s.creado_en desc limit 30) s), '[]'::jsonb)
  ) into res;
  return res;
end $$;

-- Reporte de mantenimiento desde el portal (llega a Equipo → Reportes del edificio)
create or replace function app.portal_reportar(p_unidad uuid, p_categoria text, p_descripcion text)
returns text language plpgsql security definer set search_path to 'app', 'public' as $$
declare r residentes; u unidades; recientes int;
begin
  r := portal_residente();
  if r.id is null then raise exception 'Sin acceso al portal'; end if;
  if coalesce(length(trim(p_descripcion)), 0) < 3 or length(p_descripcion) > 1000 then raise exception 'Describe el problema'; end if;
  if length(coalesce(p_categoria, '')) > 40 then raise exception 'Categoría inválida'; end if;
  select u2.* into u from unidades u2 join residente_unidades ru on ru.unidad_id = u2.id
   where ru.residente_id = r.id and ru.activo and u2.id = p_unidad;
  if u.id is null then raise exception 'Unidad no válida'; end if;
  select count(*) into recientes from solicitudes where origen = 'portal' and unidad_id = u.id and creado_en > now() - interval '1 day';
  if recientes >= 10 then raise exception 'Intenta más tarde'; end if;
  insert into solicitudes (org_id, centro_id, unidad_id, unidad_txt, reporta, telefono, descripcion, categoria, origen, registrado_por)
  values (u.org_id, u.centro_id, u.id, u.identificador, r.nombre, r.telefono,
          case when nullif(trim(p_categoria), '') is null then trim(p_descripcion) else trim(p_categoria) || ': ' || trim(p_descripcion) end,
          nullif(trim(p_categoria), ''), 'portal', 'Residente (portal)');
  return 'ok';
end $$;

-- Ya cambió su contraseña temporal
create or replace function app.portal_password_cambiada()
returns void language sql security definer set search_path to 'app', 'public' as $$
  update residentes set debe_cambiar_password = false where user_id = auth.uid()
$$;

revoke all on function app.portal_residente(), app.portal_yo(int), app.portal_reportar(uuid, text, text), app.portal_password_cambiada() from public, anon;
grant execute on function app.portal_yo(int), app.portal_reportar(uuid, text, text), app.portal_password_cambiada() to authenticated;
