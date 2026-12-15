-- 0048 (15/12/2026) Comprobantes y limpieza
-- 1) Desde el 13/10/2026 ninguna foto ni PDF se pudo subir al almacenamiento: solo había permisos para el sistema
--    viejo (anon). La app guardaba el archivo dentro del registro (44 MB en gastos). Ahora cualquier usuario de la
--    organización puede subir a app/<su org>/… y el sistema viejo (anon) ya no puede subir ni listar.
create policy "app_subir_comprobantes" on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes' and (storage.foldername(name))[1] = 'app'
              and app.es_miembro(((storage.foldername(name))[2])::uuid));

alter policy "anon puede subir comprobantes" on storage.objects with check (false);
alter policy "anon puede leer comprobantes" on storage.objects using (false);
alter policy "ingresos_insert" on storage.objects with check (false);
alter policy "ingresos_select" on storage.objects using (false);

-- 2) Pagar nómina en $0 ya no crea un gasto de $0 (había 18 así)
create or replace function app.nomina_pagar(p_empleado uuid, p_semana date, p_monto numeric, p_fecha date, p_forma text, p_notas text)
 returns uuid language plpgsql security definer set search_path to 'app', 'public'
as $function$
declare e empleados; v_periodo uuid; v_gasto uuid; v_linea uuid; v_centro uuid; faltas int; k int := 0;
begin
  select * into e from empleados where id = p_empleado;
  if e.id is null then raise exception 'Empleado no encontrado'; end if;
  if not tiene_rol(e.org_id, array['administracion']::rol_usuario[]) then raise exception 'Sin permiso'; end if;
  if p_monto is null or p_monto < 0 then raise exception 'Monto inválido'; end if;

  select id into v_periodo from nomina_periodos where empresa_id = e.empresa_id and fecha_inicio = p_semana;
  while v_periodo is null loop
    begin
      insert into nomina_periodos (org_id, empresa_id, fecha_inicio, fecha_pago, estado)
      values (e.org_id, e.empresa_id, p_semana, p_semana + 4 + k, 'pagada') returning id into v_periodo;
    exception when unique_violation then
      k := k + 1;
      select id into v_periodo from nomina_periodos where empresa_id = e.empresa_id and fecha_inicio = p_semana;
      if k > 60 then raise exception 'No se pudo crear el periodo de nómina'; end if;
    end;
  end loop;

  if exists (select 1 from nomina_lineas where periodo_id = v_periodo and empleado_id = e.id) then
    raise exception 'Ya hay un pago de nómina de esta persona en esa semana';
  end if;

  v_centro := coalesce(e.centro_id, (select id from centros where org_id = e.org_id and nombre = 'Por asignar'));
  if round(p_monto, 2) > 0 then
    insert into gastos (org_id, empresa_id, centro_id, fecha, monto, concepto, proveedor, categoria, forma_pago, notas, capturado_por)
    values (e.org_id, coalesce((select empresa_id from centros where id = v_centro), e.empresa_id), v_centro, p_fecha,
            round(p_monto, 2), 'Nómina — ' || e.nombre, e.nombre, 'Nómina', p_forma,
            'Semana del ' || to_char(p_semana, 'DD/MM/YYYY') || coalesce(' · ' || nullif(p_notas, ''), ''),
            (select nombre from miembros where user_id = auth.uid() and org_id = e.org_id))
    returning id into v_gasto;
  end if;

  select count(*) into faltas from asistencia where empleado_id = e.id and estado = 'falta' and fecha between p_semana and p_semana + 6;
  insert into nomina_lineas (org_id, periodo_id, empleado_id, centro_id, dias_trabajados, sueldo, forma_pago, notas, fecha, gasto_id)
  values (e.org_id, v_periodo, e.id, e.centro_id, greatest(coalesce(e.dias_semana, 6) - faltas, 0), round(p_monto, 2),
          p_forma, nullif(p_notas, ''), p_fecha, v_gasto)
  returning id into v_linea;
  return v_linea;
end $function$;

-- 3) Aviso de seguridad pendiente
alter function app.puede_checar_fecha set search_path = app, public;
