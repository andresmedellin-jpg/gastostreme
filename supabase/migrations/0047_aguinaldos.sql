-- Aguinaldos (14/12/2026, petición de Andrés): Grupo → Nómina → Aguinaldos.
-- Un aguinaldo por persona y año (monto que decide Andrés) y sus abonos. Cada abono puede crear su gasto de Nómina
-- en el centro del aguinaldo (aguinaldo_abonos.gasto_id); al borrar el abono desde la app se borra su gasto.
-- Las tablas se crearon el 14/12/2026 con la migración crear_aguinaldos_y_abonos (aquí quedan igual).

create table if not exists app.aguinaldos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references app.organizaciones(id),
  empleado_id uuid not null references app.empleados(id),
  centro_id uuid references app.centros(id),
  anio integer not null,
  monto numeric(12,2) not null check (monto >= 0),
  notas text,
  creado_en timestamptz not null default now(),
  unique (empleado_id, anio)
);
create table if not exists app.aguinaldo_abonos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references app.organizaciones(id),
  aguinaldo_id uuid not null references app.aguinaldos(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  fecha date not null default current_date,
  forma_pago text default 'Efectivo',
  notas text,
  creado_en timestamptz not null default now()
);
alter table app.aguinaldo_abonos add column if not exists gasto_id uuid;
alter table app.aguinaldos enable row level security;
alter table app.aguinaldo_abonos enable row level security;
-- Políticas (solo administración, igual que vacaciones y préstamos): aguinaldos_ver/crear/editar/borrar y
-- aguinaldo_abonos_ver/crear/editar/borrar con app.tiene_rol(org_id, array['administracion']).
grant select, insert, update, delete on app.aguinaldos, app.aguinaldo_abonos to authenticated;

-- Registrar un abono (y, si se pide, su gasto de Nómina) en un solo paso
create or replace function app.aguinaldo_abonar(p_aguinaldo uuid, p_monto numeric, p_fecha date, p_forma text,
  p_notas text, p_con_gasto boolean default true)
returns uuid language plpgsql security definer set search_path to 'app', 'public' as $$
declare a aguinaldos; e empleados; v_centro uuid; v_gasto uuid; v_abono uuid;
begin
  select * into a from aguinaldos where id = p_aguinaldo;
  if a.id is null then raise exception 'Aguinaldo no encontrado'; end if;
  if not tiene_rol(a.org_id, array['administracion']::rol_usuario[]) then raise exception 'Sin permiso'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'Monto inválido'; end if;
  select * into e from empleados where id = a.empleado_id;
  if p_con_gasto then
    v_centro := coalesce(a.centro_id, e.centro_id, (select id from centros where org_id = a.org_id and nombre = 'Por asignar'));
    insert into gastos (org_id, empresa_id, centro_id, fecha, monto, concepto, proveedor, categoria, forma_pago, notas, capturado_por)
    values (a.org_id, coalesce((select empresa_id from centros where id = v_centro), e.empresa_id), v_centro, p_fecha,
            round(p_monto, 2), 'Aguinaldo ' || a.anio || ' — ' || e.nombre, e.nombre, 'Nómina', p_forma,
            nullif(p_notas, ''), (select nombre from miembros where user_id = auth.uid() and org_id = a.org_id))
    returning id into v_gasto;
  end if;
  insert into aguinaldo_abonos (org_id, aguinaldo_id, monto, fecha, forma_pago, notas, gasto_id)
  values (a.org_id, a.id, round(p_monto, 2), p_fecha, p_forma, nullif(p_notas, ''), v_gasto)
  returning id into v_abono;
  return v_abono;
end $$;
revoke execute on function app.aguinaldo_abonar(uuid, numeric, date, text, text, boolean) from public, anon;
grant execute on function app.aguinaldo_abonar(uuid, numeric, date, text, text, boolean) to authenticated;
