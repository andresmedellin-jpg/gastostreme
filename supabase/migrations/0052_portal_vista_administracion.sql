-- Portal de residentes: vista de administración (21/12/2026, Andrés: "dame acceso a mí").
-- Dueño, socio y administración entran al portal (app.medco.mx/elysium/) con su MISMO usuario de app.medco.mx y eligen
-- cualquier unidad de Torre Elysium para ver exactamente lo que vería su residente. Solo lectura: no reportan ni cambian nada.

-- Unidades que puede revisar quien administra (vacío si no es administración)
create or replace function app.portal_admin_unidades()
returns jsonb language sql stable security definer set search_path to 'app', 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'identificador', u.identificador, 'tipo', u.tipo, 'ocupante', u.ocupante)
                            order by u.identificador), '[]'::jsonb)
  from unidades u join centros c on c.id = u.centro_id
  where c.nombre = 'Torre Elysium' and c.activo and u.activo
    and app.tiene_rol(c.org_id, array['administracion']::app.rol_usuario[])
$$;

-- Lo mismo que portal_yo, pero de la unidad elegida, para administración
create or replace function app.portal_ver(p_unidad uuid, p_anio int default null)
returns jsonb language plpgsql security definer set search_path to 'app', 'public' as $$
declare u0 unidades; c0 centros; anio int := coalesce(p_anio, extract(year from (now() at time zone 'America/Monterrey'))::int); res jsonb;
begin
  select * into u0 from unidades where id = p_unidad and activo;
  select * into c0 from centros where id = u0.centro_id;
  if u0.id is null or not app.tiene_rol(u0.org_id, array['administracion']::app.rol_usuario[]) then raise exception 'Sin acceso al portal'; end if;

  with mis as (select u0.id as unidad_id, array['mantenimiento', 'luz'] as conceptos)
  select jsonb_build_object(
    'residente', jsonb_build_object('nombre', coalesce(nullif(u0.ocupante, ''), 'Unidad ' || u0.identificador), 'usuario', null,
                                    'debe_cambiar_password', false, 'administracion', true),
    'edificio', c0.nombre,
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
      )) from mis m join unidades u on u.id = m.unidad_id join centros c on c.id = u.centro_id), '[]'::jsonb),
    'pagos', coalesce((select jsonb_agg(jsonb_build_object('unidad_id', p.unidad_id, 'concepto', p.concepto, 'periodo', p.periodo,
        'monto', p.monto, 'fecha', p.fecha, 'folio', p.folio, 'forma_pago', p.forma_pago) order by p.periodo, p.fecha)
      from pagos p where p.unidad_id = u0.id and p.concepto::text in ('mantenimiento', 'luz')
        and p.periodo >= make_date(anio, 1, 1) and p.periodo < make_date(anio + 1, 1, 1)), '[]'::jsonb),
    'avisos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'fecha', a.fecha, 'importante', a.importante)
        order by a.importante desc, a.fecha desc)
      from avisos a where a.centro_id = c0.id and a.activo and a.fecha <= (now() at time zone 'America/Monterrey')::date + 30
        and (a.hasta is null or a.hasta >= (now() at time zone 'America/Monterrey')::date)), '[]'::jsonb),
    'reportes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'unidad', s.unidad_txt, 'descripcion', s.descripcion, 'estado', s.estado,
        'creado_en', s.creado_en, 'resuelto_en', s.resuelto_en, 'nota_cierre', s.nota_cierre) order by s.creado_en desc)
      from (select * from solicitudes s where s.unidad_id = u0.id order by s.creado_en desc limit 30) s), '[]'::jsonb)
  ) into res;
  return res;
end $$;

revoke all on function app.portal_admin_unidades(), app.portal_ver(uuid, int) from public, anon;
grant execute on function app.portal_admin_unidades(), app.portal_ver(uuid, int) to authenticated;
