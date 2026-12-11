-- Aportación extraordinaria CFE de Torre Elysium (11/12/2026, petición de Andrés):
-- CFE autorizó los servicios eléctricos individuales (oficio OPS-045/2026) y para cerrar el convenio se juntan
-- $500,000.00 entre las unidades ($4,587.16 cada una). Lista propia de unidades (no depende de la cobranza de
-- mantenimiento, que junta locales como "26 y 27"); cada pago es un ingreso de Treme (categoría "Aportación CFE")
-- ligado a su unidad con ingresos.cfe_unidad_id.

create table if not exists app.cfe_unidades (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references app.organizaciones(id),
  empresa_id uuid not null references app.empresas(id),
  centro_id uuid not null references app.centros(id),
  unidad_id uuid references app.unidades(id),          -- la unidad de la cobranza, si existe
  identificador text not null,                         -- "805", "1207", "16A"…
  tipo text,                                           -- local, oficina, depto, loft
  propietario text,                                    -- a nombre de quién sale el recibo por omisión
  cuota numeric(14, 2) not null default 4587.16,
  treme boolean not null default false,                -- unidad propia de Treme: la aportación la cubre Treme
  activo boolean not null default true,                -- quitar de la lista = activo false (no se borra)
  notas text,
  creado_en timestamptz not null default now(),
  unique (centro_id, identificador)
);

alter table app.ingresos add column if not exists cfe_unidad_id uuid references app.cfe_unidades(id);
create index if not exists ingresos_cfe_unidad on app.ingresos (cfe_unidad_id) where cfe_unidad_id is not null;

alter table app.cfe_unidades enable row level security;
create policy cfe_unidades_todo on app.cfe_unidades for all
  using (app.tiene_rol(org_id, array['administracion']::app.rol_usuario[]) and app.puede_ver_empresa(org_id, empresa_id))
  with check (app.tiene_rol(org_id, array['administracion']::app.rol_usuario[]) and app.puede_ver_empresa(org_id, empresa_id));
grant select, insert, update on app.cfe_unidades to authenticated;

-- Lista inicial: las unidades activas de Torre Elysium, sin los renglones que juntan varias ("26 y 27", "9, 10 y 11"),
-- más las oficinas 701, 702 y 703 (MEDCO, uso propio). Las de Treme (según Patrimonio) quedan marcadas.
insert into app.cfe_unidades (org_id, empresa_id, centro_id, unidad_id, identificador, tipo, propietario, treme)
select c.org_id, c.empresa_id, c.id, u.id, u.identificador, u.tipo::text, u.ocupante,
       u.identificador in ('604','605','606','704','1401','1201','1202','705 A','801','806','901','19','20','21')
from app.unidades u join app.centros c on c.id = u.centro_id
where c.nombre = 'Torre Elysium' and u.activo and u.identificador !~ '( y |,)'
on conflict (centro_id, identificador) do nothing;

insert into app.cfe_unidades (org_id, empresa_id, centro_id, identificador, tipo, propietario, treme)
select c.org_id, c.empresa_id, c.id, x.ident, 'oficina', 'MEDCO (uso propio)', true
from app.centros c, (values ('701'), ('702'), ('703')) x(ident)
where c.nombre = 'Torre Elysium'
on conflict (centro_id, identificador) do nothing;

-- Pagos ya registrados el 11/12/2026 (folios REC-202612-0043, 0044 y 0045)
update app.ingresos i set cfe_unidad_id = cu.id
from app.cfe_unidades cu
where i.categoria = 'Aportación CFE' and i.cfe_unidad_id is null and cu.centro_id = i.centro_id
  and cu.identificador = case i.folio when 'REC-202612-0043' then '805' when 'REC-202612-0044' then '1207' when 'REC-202612-0045' then '1208' end;
