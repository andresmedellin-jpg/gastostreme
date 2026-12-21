// Alta y administración de usuarios de la plataforma.
// Solo el dueño puede usarla. Corre con la llave de servicio, que nunca sale del servidor.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Correo interno para quien no tiene correo propio. Treme / MEDCO usa usuarios.medco.mx; Unaria y sus clientes,
// usuarios.unaria.mx. El secreto DOMINIO_INTERNO lo cambia si algún cliente quiere el suyo.
const DOMINIO_INTERNO = Deno.env.get("DOMINIO_INTERNO") ??
  ((Deno.env.get("SUPABASE_URL") ?? "").includes("mqzuaxxnidaokhdqcurm") ? "usuarios.medco.mx" : "usuarios.unaria.mx");
// "equipo": personal de piso (vigilancia, limpieza, mantenimiento) que usa la app desde su celular
const ROLES = ["dueno", "socio", "administracion", "cobranza", "operacion", "encargado", "lectura", "equipo"];
const ORIGENES = ["https://app.medco.mx", "https://unaria.mx", "https://www.unaria.mx", "https://andresmedellin-jpg.github.io", "http://localhost:8000", "http://127.0.0.1:8000"];

function cors(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENES.includes(origin) ? origin : ORIGENES[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const falla = (req: Request, mensaje: string, status = 400) => json(req, { error: mensaje }, status);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return falla(req, "Método no permitido", 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: "app" },
  });

  // ¿Quién llama?
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: quien } = await admin.auth.getUser(token);
  if (!quien?.user) return falla(req, "Sesión no válida", 401);

  const { data: yo } = await admin.from("miembros").select("org_id, rol, roles, nombre")
    .eq("user_id", quien.user.id).eq("activo", true).maybeSingle();
  if (!yo) return falla(req, "Solo el dueño puede administrar usuarios", 403);
  const orgId: string = yo.org_id;
  const miId: string = quien.user.id;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return falla(req, "Solicitud inválida"); }

  // Cuentas del portal de residentes (app.medco.mx/elysium/): las da el dueño o el socio
  if (typeof body.accion === "string" && body.accion.startsWith("residente_")) {
    const esSocio = yo.rol === "socio" || (yo.roles ?? []).includes("socio");
    if (yo.rol !== "dueno" && !esSocio) return falla(req, "Solo el dueño o el socio dan acceso al portal", 403);
    return residentes(req, admin, orgId, yo.nombre ?? "", body);
  }
  if (yo.rol !== "dueno") return falla(req, "Solo el dueño puede administrar usuarios", 403);

  // Validaciones comunes
  const validarRoles = (rol: unknown, roles: unknown) => {
    if (typeof rol !== "string" || !ROLES.includes(rol) || rol === "dueno") return "Rol inválido";
    if (!Array.isArray(roles) || roles.some((r) => !ROLES.includes(r) || r === "dueno")) return "Roles inválidos";
    return null;
  };
  const validarEmpresas = async (empresas: unknown) => {
    if (empresas === null) return null;
    if (!Array.isArray(empresas) || !empresas.length) return "Elige al menos una empresa";
    const { data } = await admin.from("empresas").select("id").eq("org_id", orgId).in("id", empresas as string[]);
    return (data?.length ?? 0) === empresas.length ? null : "Empresa inválida";
  };
  // Edificios (centros) a los que se limita a la persona; null = todos los de sus empresas
  const validarCentros = async (centros: unknown) => {
    if (centros === null || centros === undefined) return null;
    if (!Array.isArray(centros) || !centros.length) return "Elige al menos un edificio";
    const { data } = await admin.from("centros").select("id").eq("org_id", orgId).in("id", centros as string[]);
    return (data?.length ?? 0) === centros.length ? null : "Edificio inválido";
  };
  // Secciones que ve (ids de módulo); null = las de su rol
  const validarModulos = (modulos: unknown) =>
    modulos === null || modulos === undefined || (Array.isArray(modulos) && modulos.length && modulos.every((m) => typeof m === "string" && /^[a-z]{2,20}$/.test(m)))
      ? null : "Secciones inválidas";
  const validarPassword = (p: unknown) =>
    typeof p === "string" && p.length >= 6 && p.length <= 72 ? null : "La contraseña debe tener entre 6 y 72 caracteres";

  const miembroDeMiOrg = async (userId: unknown) => {
    if (typeof userId !== "string") return null;
    const { data } = await admin.from("miembros").select("user_id, rol")
      .eq("org_id", orgId).eq("user_id", userId).maybeSingle();
    return data;
  };

  switch (body.accion) {
    case "crear": {
      const nombre = String(body.nombre ?? "").trim();
      const usuario = String(body.usuario ?? "").trim().toLowerCase();
      if (!nombre) return falla(req, "Escribe el nombre");
      if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return falla(req, "El usuario debe tener de 3 a 30 letras o números, sin espacios ni acentos");
      const e1 = validarRoles(body.rol, body.roles ?? []) ?? validarPassword(body.password) ?? await validarEmpresas(body.empresas ?? null)
        ?? await validarCentros(body.centros ?? null) ?? validarModulos(body.modulos ?? null);
      if (e1) return falla(req, e1);

      // Personal del equipo: su usuario se liga a su ficha de empleado (para checar, su rondín y sus pendientes)
      let empleadoId: string | null = null;
      if (body.empleado_id) {
        const { data: emp } = await admin.from("empleados").select("id").eq("org_id", orgId).eq("id", body.empleado_id as string).maybeSingle();
        if (!emp) return falla(req, "Empleado no encontrado");
        empleadoId = emp.id;
      }
      const { data: existe } = await admin.from("miembros").select("user_id").eq("usuario", usuario).maybeSingle();
      if (existe) return falla(req, `El usuario "${usuario}" ya existe`);

      const { data: creado, error } = await admin.auth.admin.createUser({
        email: `${usuario}@${DOMINIO_INTERNO}`,
        password: body.password as string,
        email_confirm: true,
        user_metadata: { nombre },
      });
      if (error || !creado.user) return falla(req, "No se pudo crear la cuenta: " + (error?.message ?? ""));

      const { error: e2 } = await admin.from("miembros").insert({
        org_id: orgId, user_id: creado.user.id, nombre, usuario,
        rol: body.rol, roles: body.roles ?? [], empresas: body.empresas ?? null,
        centros: body.centros ?? null, modulos: body.modulos ?? null,
        activo: true, empleado_id: empleadoId,
        // al personal de piso no se le obliga a cambiarla: el administrador le da una fácil de recordar
        debe_cambiar_password: body.rol !== "equipo",
      });
      if (e2) {
        await admin.auth.admin.deleteUser(creado.user.id); // no dejar cuentas a medias
        return falla(req, "No se pudo dar de alta: " + e2.message);
      }
      return json(req, { ok: true, user_id: creado.user.id });
    }

    case "password": {
      const m = await miembroDeMiOrg(body.user_id);
      if (!m) return falla(req, "Usuario no encontrado", 404);
      const e = validarPassword(body.password);
      if (e) return falla(req, e);
      const { error } = await admin.auth.admin.updateUserById(m.user_id, { password: body.password as string });
      if (error) return falla(req, error.message);
      if (m.user_id !== miId && m.rol !== "equipo") {
        await admin.from("miembros").update({ debe_cambiar_password: true }).eq("user_id", m.user_id);
      }
      return json(req, { ok: true });
    }

    case "editar": {
      const m = await miembroDeMiOrg(body.user_id);
      if (!m) return falla(req, "Usuario no encontrado", 404);
      if (m.user_id === miId || m.rol === "dueno") return falla(req, "No puedes cambiar los permisos del dueño");
      const nombre = String(body.nombre ?? "").trim();
      if (!nombre) return falla(req, "Escribe el nombre");
      const e = validarRoles(body.rol, body.roles ?? []) ?? await validarEmpresas(body.empresas ?? null)
        ?? await validarCentros(body.centros ?? null) ?? validarModulos(body.modulos ?? null);
      if (e) return falla(req, e);
      const { error } = await admin.from("miembros").update({
        nombre, rol: body.rol, roles: body.roles ?? [], empresas: body.empresas ?? null,
        centros: body.centros ?? null, modulos: body.modulos ?? null,
      }).eq("user_id", m.user_id).eq("org_id", orgId);
      return error ? falla(req, error.message) : json(req, { ok: true });
    }

    case "activo": {
      const m = await miembroDeMiOrg(body.user_id);
      if (!m) return falla(req, "Usuario no encontrado", 404);
      if (m.user_id === miId || m.rol === "dueno") return falla(req, "No puedes desactivar al dueño");
      const activo = body.activo === true;
      // Desactivado = no puede entrar ni con la sesión que ya tenía abierta
      const { error } = await admin.auth.admin.updateUserById(m.user_id, { ban_duration: activo ? "none" : "876000h" });
      if (error) return falla(req, error.message);
      await admin.from("miembros").update({ activo }).eq("user_id", m.user_id).eq("org_id", orgId);
      return json(req, { ok: true });
    }

    default:
      return falla(req, "Acción desconocida");
  }
});

// ---------- portal de residentes ----------
// Correo interno de los residentes: <usuario>@residentes.medco.mx (no chocan con los usuarios de la plataforma).
// Un residente NO es miembro: no entra a app.medco.mx; solo al portal, que lee con las funciones app.portal_*.
const DOMINIO_RESIDENTES = Deno.env.get("DOMINIO_RESIDENTES") ?? "residentes.medco.mx";
// deno-lint-ignore no-explicit-any
async function residentes(req: Request, admin: any, orgId: string, quien: string, body: Record<string, unknown>) {
  const validarPassword = (p: unknown) =>
    typeof p === "string" && p.length >= 6 && p.length <= 72 ? null : "La contraseña debe tener entre 6 y 72 caracteres";
  const residenteDeMiOrg = async (id: unknown) => {
    if (typeof id !== "string") return null;
    const { data } = await admin.from("residentes").select("id, user_id").eq("org_id", orgId).eq("id", id).maybeSingle();
    return data;
  };

  switch (body.accion) {
    case "residente_crear": {
      const nombre = String(body.nombre ?? "").trim();
      const usuario = String(body.usuario ?? "").trim().toLowerCase();
      const telefono = String(body.telefono ?? "").trim() || null;
      if (!nombre) return falla(req, "Escribe el nombre");
      if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return falla(req, "El usuario debe tener de 3 a 30 letras o números, sin espacios ni acentos");
      const e1 = validarPassword(body.password);
      if (e1) return falla(req, e1);
      const { data: centro } = await admin.from("centros").select("id").eq("org_id", orgId).eq("id", body.centro_id as string).maybeSingle();
      if (!centro) return falla(req, "Edificio inválido");
      // Unidades: [{ unidad_id, conceptos: ['mantenimiento','luz'] }] del mismo edificio
      const lista = Array.isArray(body.unidades) ? body.unidades as { unidad_id: string; conceptos: string[] }[] : [];
      if (!lista.length) return falla(req, "Elige al menos una unidad");
      if (lista.some((x) => !Array.isArray(x.conceptos) || !x.conceptos.length || x.conceptos.some((k) => !["mantenimiento", "luz"].includes(k)))) {
        return falla(req, "Elige qué ve de cada unidad (mantenimiento o luz)");
      }
      const { data: us } = await admin.from("unidades").select("id").eq("org_id", orgId).eq("centro_id", centro.id).in("id", lista.map((x) => x.unidad_id));
      if ((us?.length ?? 0) !== lista.length) return falla(req, "Unidad inválida");
      const [{ data: r1 }, { data: r2 }] = await Promise.all([
        admin.from("residentes").select("id").eq("usuario", usuario).maybeSingle(),
        admin.from("miembros").select("user_id").eq("usuario", usuario).maybeSingle(),
      ]);
      if (r1 || r2) return falla(req, `El usuario "${usuario}" ya existe`);

      const { data: creado, error } = await admin.auth.admin.createUser({
        email: `${usuario}@${DOMINIO_RESIDENTES}`, password: body.password as string, email_confirm: true,
        user_metadata: { nombre, portal: "residente" },
      });
      if (error || !creado.user) return falla(req, "No se pudo crear la cuenta: " + (error?.message ?? ""));
      const { data: res, error: e2 } = await admin.from("residentes").insert({
        org_id: orgId, centro_id: centro.id, user_id: creado.user.id, nombre, usuario, telefono, creado_por: quien,
      }).select("id").single();
      if (!e2) {
        const { error: e3 } = await admin.from("residente_unidades").insert(lista.map((x) => ({ residente_id: res.id, unidad_id: x.unidad_id, conceptos: x.conceptos })));
        if (!e3) return json(req, { ok: true, id: res.id });
      }
      // no dejar cuentas a medias
      if (res?.id) await admin.from("residentes").update({ activo: false, user_id: null, usuario: `${usuario}-falla-${Date.now()}` }).eq("id", res.id);
      await admin.auth.admin.deleteUser(creado.user.id);
      return falla(req, "No se pudo dar de alta al residente");
    }

    case "residente_password": {
      const r = await residenteDeMiOrg(body.id);
      if (!r?.user_id) return falla(req, "Residente no encontrado", 404);
      const e = validarPassword(body.password);
      if (e) return falla(req, e);
      const { error } = await admin.auth.admin.updateUserById(r.user_id, { password: body.password as string });
      if (error) return falla(req, error.message);
      await admin.from("residentes").update({ debe_cambiar_password: true }).eq("id", r.id);
      return json(req, { ok: true });
    }

    case "residente_activo": {
      const r = await residenteDeMiOrg(body.id);
      if (!r?.user_id) return falla(req, "Residente no encontrado", 404);
      const activo = body.activo === true;
      // Sin acceso = no entra ni con la sesión que ya tenía abierta
      const { error } = await admin.auth.admin.updateUserById(r.user_id, { ban_duration: activo ? "none" : "876000h" });
      if (error) return falla(req, error.message);
      await admin.from("residentes").update({ activo }).eq("id", r.id);
      return json(req, { ok: true });
    }

    default:
      return falla(req, "Acción desconocida");
  }
}
