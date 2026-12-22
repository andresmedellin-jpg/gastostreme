-- Quien solo registra asistencia (Gabriel) tampoco lee lo que depende de la empresa: ingresos, cuentas por cobrar, pagos,
-- bodegas, empresas ni centros. Para los demás usuarios no cambia nada.
create or replace function app.puede_ver_empresa(p_org uuid, p_empresa uuid)
 returns boolean language sql stable security definer set search_path to 'app', 'public'
as $$
  select exists (select 1 from miembros where org_id = p_org and user_id = auth.uid() and activo
                   and modulos is distinct from array['checador']::text[]
                   and (empresas is null or p_empresa = any (empresas)));
$$;
