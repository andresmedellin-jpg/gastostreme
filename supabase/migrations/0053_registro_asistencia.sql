-- Registro de asistencia (22/12/2026, petición de Andrés): Gabriel, guardia de planta baja de Torre Elysium, anota
-- cuándo llega y cuándo se va cada persona (antes lo hacía Víctor). SOLO eso: no ve ni toca nada más.
-- Acceso = miembros.modulos exactamente {checador}, rol 'lectura' (que no abre nada) y su edificio en miembros.centros.

-- 1) Quien solo registra asistencia no cuenta como miembro para leer tablas (contratos, asistencia, reportes…):
--    todo le llega por las funciones checador_*. Para los demás usuarios no cambia nada.
create or replace function app.es_miembro(p_org uuid)
 returns boolean language sql stable security definer set search_path to 'app', 'public'
as $$
  select exists (select 1 from miembros where org_id = p_org and user_id = auth.uid() and activo
                   and modulos is distinct from array['checador']::text[]);
$$;
alter policy miembros_ver on app.miembros using (app.es_miembro(org_id) or user_id = auth.uid());

-- 2) El cálculo de la asistencia (retardo, salida antes, descuento) queda en una función interna, igual que estaba;
--    asistencia_marcar conserva sus mismos permisos y la llama.
create or replace function app.asistencia_registrar(p_empleado uuid, p_fecha date, p_accion text)
 returns app.asistencia language plpgsql security definer set search_path to 'app', 'public'
as $$
declare
  e empleados; prev asistencia; res asistencia;
  ahora timestamptz := now();
  tol int; jornada numeric; tarifa_hora numeric; diaria numeric;
  esperada_ent timestamptz; esperada_sal timestamptz;
  min_tarde int := 0; min_temprano int := 0; horas numeric := 0;
  t_ini time; t_fin time;
begin
  select * into e from empleados where id = p_empleado;
  if e.id is null then raise exception 'Empleado no encontrado'; end if;
  if p_accion not in ('entrada','salida','falta','permiso') then raise exception 'Acción inválida'; end if;
  select hora_inicio, hora_fin into t_ini, t_fin from turnos where empleado_id = e.id and fecha = p_fecha and not descanso;
  t_ini := coalesce(t_ini, e.hora_entrada, '08:00'); t_fin := coalesce(t_fin, e.hora_salida, '17:00');

  tol := coalesce(e.tolerancia_min, 0);
  jornada := extract(epoch from (t_fin - t_ini)) / 3600;
  if jornada <= 0 then jornada := jornada + 24; end if;
  if jornada = 0 then jornada := 8; end if;
  diaria := coalesce(e.salario_semanal, 0) / nullif(coalesce(e.dias_semana, 6), 0);
  tarifa_hora := coalesce(diaria / jornada, 0);
  esperada_ent := (p_fecha + t_ini) at time zone 'America/Monterrey';
  esperada_sal := (p_fecha + t_fin) at time zone 'America/Monterrey';
  if esperada_sal <= esperada_ent then esperada_sal := esperada_sal + interval '1 day'; end if;

  select * into prev from asistencia where empleado_id = e.id and fecha = p_fecha;

  if p_accion = 'entrada' then
    min_tarde := greatest(0, round(extract(epoch from (ahora - esperada_ent)) / 60)::int - tol);
    horas := least(min_tarde / 60.0, jornada);
    insert into asistencia (org_id, empleado_id, fecha, estado, hora_entrada, minutos_tarde, horas_descontadas, monto_descuento, registrado_por)
    values (e.org_id, e.id, p_fecha, case when min_tarde > 0 then 'retardo' else 'presente' end, ahora, min_tarde, horas,
            round(horas * tarifa_hora), (select nombre from miembros where user_id = auth.uid() and org_id = e.org_id))
    on conflict (empleado_id, fecha) do update set estado = excluded.estado, hora_entrada = excluded.hora_entrada,
      minutos_tarde = excluded.minutos_tarde, horas_descontadas = excluded.horas_descontadas, monto_descuento = excluded.monto_descuento,
      registrado_por = excluded.registrado_por
    returning * into res;
  elsif p_accion = 'salida' then
    min_temprano := greatest(0, round(extract(epoch from (esperada_sal - ahora)) / 60)::int - tol);
    horas := least(coalesce(prev.horas_descontadas, 0) + min_temprano / 60.0, jornada);
    insert into asistencia (org_id, empleado_id, fecha, estado, hora_salida, minutos_salida_temprano, horas_descontadas, monto_descuento, registrado_por)
    values (e.org_id, e.id, p_fecha,
            case when prev.estado in ('falta','permiso') then prev.estado when horas > 0 then 'retardo' else 'presente' end,
            ahora, min_temprano, horas, round(horas * tarifa_hora),
            (select nombre from miembros where user_id = auth.uid() and org_id = e.org_id))
    on conflict (empleado_id, fecha) do update set estado = excluded.estado, hora_salida = excluded.hora_salida,
      minutos_salida_temprano = excluded.minutos_salida_temprano, horas_descontadas = excluded.horas_descontadas,
      monto_descuento = excluded.monto_descuento
    returning * into res;
  else
    insert into asistencia (org_id, empleado_id, fecha, estado, minutos_tarde, horas_descontadas, monto_descuento, registrado_por)
    values (e.org_id, e.id, p_fecha, p_accion, 0,
            case when p_accion = 'falta' then jornada else 0 end,
            case when p_accion = 'falta' then round(diaria) else 0 end,
            (select nombre from miembros where user_id = auth.uid() and org_id = e.org_id))
    on conflict (empleado_id, fecha) do update set estado = excluded.estado, hora_entrada = null, hora_salida = null,
      minutos_tarde = 0, minutos_salida_temprano = 0, horas_descontadas = excluded.horas_descontadas,
      monto_descuento = excluded.monto_descuento, registrado_por = excluded.registrado_por
    returning * into res;
  end if;
  return res;
end $$;
revoke all on function app.asistencia_registrar(uuid, date, text) from public, anon, authenticated;

create or replace function app.asistencia_marcar(p_empleado uuid, p_fecha date, p_accion text)
 returns app.asistencia language plpgsql security definer set search_path to 'app', 'public'
as $$
declare e empleados;
begin
  select * into e from empleados where id = p_empleado;
  if e.id is null then raise exception 'Empleado no encontrado'; end if;
  if p_accion not in ('entrada','salida','falta','permiso') then raise exception 'Acción inválida'; end if;
  if not tiene_rol(e.org_id, array['administracion','encargado']::rol_usuario[]) then
    if not puede_checar(e.id) or p_accion not in ('entrada','salida')
       or not (p_fecha = (now() at time zone 'America/Monterrey')::date or (p_accion = 'salida' and puede_checar_fecha(p_fecha))) then
      raise exception 'Sin permiso';
    end if;
  end if;
  return asistencia_registrar(p_empleado, p_fecha, p_accion);
end $$;

-- 3) La lista de hoy: solo nombre, puesto, horario y horas marcadas (sin sueldo, descuentos ni minutos de retardo).
--    Turno de noche (Fernando, 18:00–06:00): hasta 6 h después de su hora de salida se muestra el turno que empezó ayer,
--    para registrarle la salida en la mañana; después, el de hoy.
create or replace function app.checador_lista()
 returns table(empleado_id uuid, nombre text, puesto text, centro text, fecha date, hora_ini time, hora_fin time,
               descansa boolean, estado text, entrada timestamptz, salida timestamptz, a_medio_turno boolean)
 language sql stable security definer set search_path to 'app', 'public'
as $$
  with yo as (
    select m.org_id, m.centros from miembros m
    where m.user_id = auth.uid() and m.activo and 'checador' = any (m.modulos) and m.centros is not null
  ), dias as (
    select e.id, e.nombre, e.puesto, c.nombre as centro, d.f as fecha, (d.f < h.hoy) as es_ayer,
      coalesce(t.hora_inicio, e.hora_entrada, '08:00'::time) as ini, coalesce(t.hora_fin, e.hora_salida, '17:00'::time) as fin,
      case when t.descanso then true when t.hora_inicio is not null then false
        else not ((array['LUN','MAR','MIE','JUE','VIE','SAB','DOM'])[extract(isodow from d.f)::int]
                  = any (string_to_array(coalesce(e.dias_laborales, ''), ','))) end as descansa,
      a.id as asis, a.estado, a.hora_entrada, a.hora_salida
    from yo join empleados e on e.org_id = yo.org_id and e.activo and e.centro_id = any (yo.centros)
    join centros c on c.id = e.centro_id
    cross join (select (now() at time zone 'America/Monterrey')::date as hoy) h
    cross join lateral (values (h.hoy), (h.hoy - 1)) d(f)
    left join turnos t on t.empleado_id = e.id and t.fecha = d.f
    left join asistencia a on a.empleado_id = e.id and a.fecha = d.f
  ), elegido as (
    select distinct on (x.id) x.* from dias x
    where not x.es_ayer
       or (x.fin <= x.ini and (x.asis is not null or not x.descansa)
           and now() < ((x.fecha + 1 + x.fin) at time zone 'America/Monterrey') + interval '6 hours')
    order by x.id, x.es_ayer desc
  )
  select id, nombre, puesto, centro, fecha, ini, fin, descansa, estado, hora_entrada, hora_salida,
    now() > ((fecha + ini) at time zone 'America/Monterrey')
      + (case when fin <= ini then fin - ini + interval '24 hours' else fin - ini end) / 2
  from elegido order by nombre;
$$;

-- 4) Registrar: la hora la pone el servidor; una hora ya registrada no se puede cambiar desde aquí (solo la administración).
create or replace function app.checador_marcar(p_empleado uuid, p_accion text)
 returns void language plpgsql security definer set search_path to 'app', 'public'
as $$
declare r record;
begin
  if p_accion not in ('entrada','salida') then raise exception 'Acción inválida'; end if;
  perform pg_advisory_xact_lock(hashtext('checador:' || p_empleado::text));
  select * into r from checador_lista() l where l.empleado_id = p_empleado;
  if r.empleado_id is null then raise exception 'Sin permiso'; end if;
  if r.estado in ('falta','permiso','vacaciones','incapacidad') then
    raise exception 'La administración ya registró % para hoy', r.estado; end if;
  if r.salida is not null then raise exception 'La salida ya está registrada'; end if;
  if p_accion = 'entrada' and r.entrada is not null then raise exception 'La entrada ya está registrada'; end if;
  perform asistencia_registrar(p_empleado, r.fecha, p_accion);
end $$;

revoke all on function app.checador_lista() from public, anon;
revoke all on function app.checador_marcar(uuid, text) from public, anon;
grant execute on function app.checador_lista() to authenticated;
grant execute on function app.checador_marcar(uuid, text) to authenticated;
