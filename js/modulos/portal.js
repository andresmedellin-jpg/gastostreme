// Portal de residentes de Torre Elysium (21/12/2026). Aquí la administración da acceso a condóminos e inquilinos y
// publica los avisos del edificio. El portal vive en app.medco.mx/elysium/ y lee SOLO lo de cada residente con las
// funciones app.portal_* (ver migración 0051). Las cuentas las crea el dueño o el socio (función "usuarios").
// Los reportes que mandan los residentes llegan a Torre Elysium → Equipo → Reportes, como los del QR del elevador.
import { sb, db, estado, esc, toast, abrirModal, cerrarModal, generarPassword, tieneRol, fmtFecha, hoyISO, normalizar } from '../lib.js';

const TIPOS = { local: 'Local', oficina: 'Oficina', depto: 'Depto.', loft: 'Loft', bodega: 'Bodega' };
const st = { pestana: 'residentes', buscar: '' };
let raiz, centro, residentes = [], ligas = [], unidades = [], avisos = [];

const urlPortal = () => location.origin + '/elysium/';
const nombreUnidad = (u) => `${TIPOS[u?.tipo] ? TIPOS[u.tipo] + ' ' : ''}${u?.identificador ?? '?'}`;
const puedeCuentas = () => tieneRol(['socio']);          // dueño o socio (la función del servidor también lo revisa)
const fechaHora = (iso) => iso
  ? new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : 'Nunca';

export async function render(view) {
  raiz = view;
  centro = estado.centros.find((c) => c.nombre === 'Torre Elysium');
  if (!centro) { view.innerHTML = '<div class="vacio">No tienes acceso a Torre Elysium.</div>'; return; }
  view.innerHTML = '<div class="cargando">Cargando…</div>';
  await cargar();
}

async function cargar() {
  const [r, l, u, a] = await Promise.all([
    db().from('residentes').select('*').eq('centro_id', centro.id).order('nombre'),
    db().from('residente_unidades').select('residente_id, unidad_id, conceptos, activo'),
    db().from('unidades').select('id, identificador, tipo, ocupante, exento').eq('centro_id', centro.id).eq('activo', true),
    db().from('avisos').select('*').eq('centro_id', centro.id).order('fecha', { ascending: false }).limit(200),
  ]);
  const err = r.error || l.error || u.error || a.error;
  if (err) { raiz.innerHTML = `<div class="vacio">No se pudo cargar el portal.<br><small>${esc(err.message)}</small></div>`; return; }
  residentes = r.data.filter((x) => !/-falla-\d+$/.test(x.usuario));
  ligas = l.data.filter((x) => x.activo);
  unidades = u.data.sort((x, y) => x.identificador.localeCompare(y.identificador, 'es', { numeric: true }));
  avisos = a.data;
  pintar();
}

const unidadesDe = (resId) => ligas.filter((x) => x.residente_id === resId)
  .map((x) => ({ ...x, u: unidades.find((u) => u.id === x.unidad_id) })).filter((x) => x.u)
  .sort((a, b) => a.u.identificador.localeCompare(b.u.identificador, 'es', { numeric: true }));
const textoConceptos = (c) => c.length === 2 ? '' : c[0] === 'luz' ? ' (solo luz)' : ' (solo mantenimiento)';

function pintar() {
  const activos = residentes.filter((x) => x.activo);
  const conAcceso = new Set(ligas.filter((x) => residentes.find((r) => r.id === x.residente_id)?.activo).map((x) => x.unidad_id));
  const entraron = activos.filter((x) => x.ultimo_acceso).length;
  const vigentes = avisos.filter((a) => a.activo && (!a.hasta || a.hasta >= hoyISO()));
  raiz.innerHTML = `
    <div class="sub-head">
      <div class="sub-meta">Liga para los residentes: <a href="${esc(urlPortal())}" target="_blank" rel="noopener">${esc(urlPortal().replace(/^https?:\/\//, ''))}</a>
        <button class="btn btn-sm btn-ghost" id="po-copiar-liga">Copiar liga</button></div>
      ${st.pestana === 'residentes'
        ? (puedeCuentas() ? '<button class="btn btn-primary" id="po-nuevo">Dar acceso</button>' : '')
        : '<button class="btn btn-primary" id="po-aviso">Nuevo aviso</button>'}
    </div>
    <div class="kpis">
      <div class="kpi"><span>Residentes con acceso</span><strong>${activos.length}</strong><small>${entraron} ya entraron</small></div>
      <div class="kpi"><span>Unidades en el portal</span><strong>${conAcceso.size} <small class="sub-meta">de ${unidades.length}</small></strong><small>Cada residente ve solo las suyas</small></div>
      <div class="kpi" data-v="no"><span>Avisos publicados</span><strong>${vigentes.length}</strong><small>${vigentes.filter((a) => a.importante).length} importantes</small></div>
    </div>
    <section class="panel">
      <div class="panel-head">
        <div class="segmento" role="tablist">
          <button type="button" data-p="residentes" class="${st.pestana === 'residentes' ? 'activo' : ''}">Residentes (${residentes.length})</button>
          <button type="button" data-p="avisos" class="${st.pestana === 'avisos' ? 'activo' : ''}">Avisos (${avisos.length})</button>
        </div>
        ${st.pestana === 'residentes' ? `<div class="filtros"><input type="search" id="po-buscar" placeholder="Buscar nombre, usuario o unidad" value="${esc(st.buscar)}" aria-label="Buscar"></div>` : ''}
      </div>
      <div id="po-cuerpo"></div>
    </section>
    <p class="nota">Los reportes que mandan los residentes desde el portal llegan a <b>Torre Elysium → Equipo → Reportes</b>.
      Los recibos que ve cada residente son los que ya entregó la administración (los que tienen folio).</p>`;

  raiz.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { st.pestana = b.dataset.p; pintar(); }));
  raiz.querySelector('#po-copiar-liga').addEventListener('click', () => copiar(urlPortal(), 'Liga copiada'));
  raiz.querySelector('#po-nuevo')?.addEventListener('click', () => formResidente());
  raiz.querySelector('#po-aviso')?.addEventListener('click', () => formAviso());
  raiz.querySelector('#po-buscar')?.addEventListener('input', (e) => { st.buscar = e.target.value; tablaResidentes(); });
  if (st.pestana === 'residentes') tablaResidentes(); else tablaAvisos();
}

async function copiar(texto, ok) {
  try { await navigator.clipboard.writeText(texto); toast(ok); } catch { toast('No se pudo copiar; cópialo a mano', true); }
}

// ---------- residentes ----------
function tablaResidentes() {
  const q = normalizar(st.buscar);
  const lista = residentes.filter((r) => !q || normalizar(`${r.nombre} ${r.usuario} ${r.telefono || ''} ${unidadesDe(r.id).map((x) => x.u.identificador).join(' ')}`).includes(q))
    .sort((a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  const el = raiz.querySelector('#po-cuerpo');
  el.innerHTML = `<div class="tabla-wrap"><table class="tabla po-tabla">
    <thead><tr><th>Residente</th><th>Usuario</th><th>Unidades</th><th>Último acceso</th><th>Estado</th><th></th></tr></thead>
    <tbody>${lista.map((r) => `<tr class="${r.activo ? '' : 'inactivo'}">
      <td data-l="Residente" class="fuerte">${esc(r.nombre)}${r.telefono ? `<br><small class="sub-meta">${esc(r.telefono)}</small>` : ''}</td>
      <td data-l="Usuario" class="mono">${esc(r.usuario)}</td>
      <td data-l="Unidades">${unidadesDe(r.id).map((x) => esc(nombreUnidad(x.u)) + `<small class="sub-meta">${textoConceptos(x.conceptos)}</small>`).join(', ') || '—'}</td>
      <td data-l="Último acceso" class="mut nowrap">${r.ultimo_acceso ? fechaHora(r.ultimo_acceso) : (r.debe_cambiar_password ? 'Aún no entra' : 'Nunca')}</td>
      <td data-l="Estado"><span class="badge ${r.activo ? 'verde' : 'gris'}">${r.activo ? 'Con acceso' : 'Sin acceso'}</span></td>
      <td class="acciones">
        <button class="btn btn-sm btn-ghost" data-editar="${r.id}">Editar</button>
        ${puedeCuentas() ? `<button class="btn btn-sm btn-ghost" data-pass="${r.id}">Nueva contraseña</button>
          <button class="btn btn-sm btn-ghost" data-activo="${r.id}">${r.activo ? 'Quitar acceso' : 'Dar acceso'}</button>` : ''}
      </td></tr>`).join('') || `<tr><td colspan="6" class="vacio">${residentes.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay residentes con acceso. Usa "Dar acceso" para crear el primero.'}</td></tr>`}</tbody>
  </table></div>`;
  el.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formResidente(residentes.find((r) => r.id === b.dataset.editar))));
  el.querySelectorAll('[data-pass]').forEach((b) => b.addEventListener('click', () => nuevaPassword(residentes.find((r) => r.id === b.dataset.pass))));
  el.querySelectorAll('[data-activo]').forEach((b) => b.addEventListener('click', () => alternarActivo(residentes.find((r) => r.id === b.dataset.activo))));
}

async function llamar(cuerpo) {
  const { data, error } = await sb.functions.invoke('usuarios', { body: cuerpo });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).error || msg; } catch { /* respuesta sin JSON */ }
    throw new Error(msg);
  }
  return data;
}

// Usuario sugerido: "elysium" + la primera unidad (elysium1204); si ya existe, se le agrega una letra
function sugerirUsuario(sel) {
  const u = unidades.find((x) => x.id === sel[0]?.unidad_id);
  const base = 'elysium' + normalizar(u?.identificador || '').replace(/[^a-z0-9]/g, '');
  const usados = new Set(residentes.map((r) => r.usuario));
  if (!usados.has(base)) return base;
  for (const l of 'bcdefghij') if (!usados.has(base + l)) return base + l;
  return base + Math.floor(Math.random() * 90 + 10);
}

function formResidente(r = null) {
  const nuevo = !r;
  // Selección actual: unidad → conceptos
  const sel = new Map((r ? unidadesDe(r.id) : []).map((x) => [x.unidad_id, [...x.conceptos]]));
  const modal = abrirModal({
    titulo: nuevo ? 'Dar acceso al portal' : `Editar · ${r.nombre}`, ancho: true,
    cuerpo: `<form id="f-res" class="form">
      <p class="nota">Elige las unidades que verá esta persona. Si el dueño paga el mantenimiento y el inquilino la luz, a cada uno se le marca solo lo suyo.</p>
      <label>Buscar unidad<input type="search" id="pr-buscar" placeholder="Número de unidad o nombre del ocupante"></label>
      <div class="po-unidades" id="pr-lista"></div>
      <div class="form-2">
        <label>Nombre<input name="nombre" required maxlength="120" value="${esc(r?.nombre || '')}" placeholder="Como aparecerá en el portal"></label>
        <label>Celular <small class="sub-meta">(opcional)</small><input name="telefono" maxlength="20" inputmode="tel" value="${esc(r?.telefono || '')}"></label>
      </div>
      ${nuevo ? `<div class="form-2">
        <label>Usuario<input name="usuario" required pattern="[a-z0-9._\\-]{3,30}" maxlength="30" spellcheck="false" autocapitalize="off"></label>
        <label>Contraseña temporal<div class="campo-boton"><input name="password" required minlength="6" value="${esc(generarPassword())}" spellcheck="false">
          <button type="button" class="btn btn-ghost" id="pr-gen">Otra</button></div></label>
      </div>` : ''}
    </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar>Cancelar</button><button class="btn btn-primary" id="pr-ok">${nuevo ? 'Crear acceso' : 'Guardar'}</button>`,
  });
  modal.querySelector('[data-cerrar]').addEventListener('click', cerrarModal);
  const f = modal.querySelector('#f-res');
  const lista = modal.querySelector('#pr-lista');
  let usuarioTocado = false, nombreTocado = !!r;
  f.usuario?.addEventListener('input', () => { usuarioTocado = true; });
  f.nombre.addEventListener('input', () => { nombreTocado = true; });
  modal.querySelector('#pr-gen')?.addEventListener('click', () => { f.password.value = generarPassword(); });

  const ocupadas = new Map();          // unidad → quién más la tiene (para avisar, no para impedir)
  ligas.forEach((x) => { if (x.residente_id !== r?.id) { const o = residentes.find((y) => y.id === x.residente_id && y.activo); if (o) ocupadas.set(x.unidad_id, o.nombre); } });

  const pintarLista = () => {
    const q = normalizar(modal.querySelector('#pr-buscar').value);
    const vis = unidades.filter((u) => sel.has(u.id) || !q || normalizar(`${u.identificador} ${u.ocupante || ''}`).includes(q));
    lista.innerHTML = vis.slice(0, q ? 60 : 200).map((u) => {
      const c = sel.get(u.id);
      return `<div class="po-u ${c ? 'on' : ''}">
        <label class="po-u-nom"><input type="checkbox" data-u="${u.id}" ${c ? 'checked' : ''}> <b>${esc(nombreUnidad(u))}</b>
          <small class="sub-meta">${esc(u.ocupante || '')}${ocupadas.has(u.id) ? ` · ya la ve ${esc(ocupadas.get(u.id))}` : ''}</small></label>
        ${c ? `<span class="po-u-k"><label><input type="checkbox" data-k="mantenimiento" data-uk="${u.id}" ${c.includes('mantenimiento') ? 'checked' : ''}> Mantenimiento</label>
          <label><input type="checkbox" data-k="luz" data-uk="${u.id}" ${c.includes('luz') ? 'checked' : ''}> Luz</label></span>` : ''}
      </div>`;
    }).join('') || '<p class="vacio">Sin unidades que coincidan.</p>';
    lista.querySelectorAll('[data-u]').forEach((cb) => cb.addEventListener('change', () => {
      if (cb.checked) sel.set(cb.dataset.u, ['mantenimiento', 'luz']); else sel.delete(cb.dataset.u);
      const primera = unidades.find((u) => u.id === [...sel.keys()][0]);
      if (!nombreTocado && primera?.ocupante) f.nombre.value = primera.ocupante;
      if (nuevo && !usuarioTocado) f.usuario.value = sel.size ? sugerirUsuario([...sel.keys()].map((id) => ({ unidad_id: id }))) : '';
      pintarLista();
    }));
    lista.querySelectorAll('[data-uk]').forEach((cb) => cb.addEventListener('change', () => {
      const ks = ['mantenimiento', 'luz'].filter((k) => lista.querySelector(`[data-uk="${cb.dataset.uk}"][data-k="${k}"]`).checked);
      if (!ks.length) { cb.checked = true; return toast('Debe ver al menos mantenimiento o luz', true); }
      sel.set(cb.dataset.uk, ks);
    }));
  };
  modal.querySelector('#pr-buscar').addEventListener('input', pintarLista);
  pintarLista();

  modal.querySelector('#pr-ok').addEventListener('click', async (ev) => {
    if (!f.reportValidity()) return;
    if (!sel.size) return toast('Elige al menos una unidad', true);
    const btn = ev.currentTarget; btn.disabled = true;
    const unidadesSel = [...sel].map(([unidad_id, conceptos]) => ({ unidad_id, conceptos }));
    try {
      if (nuevo) {
        const usuario = f.usuario.value.trim().toLowerCase(), password = f.password.value;
        await llamar({ accion: 'residente_crear', centro_id: centro.id, nombre: f.nombre.value.trim(), telefono: f.telefono.value.trim(), usuario, password, unidades: unidadesSel });
        await cargar();
        mostrarDatos(f.nombre.value.trim(), usuario, password, 'Acceso creado ✓');
      } else {
        const { error: e1 } = await db().from('residentes').update({ nombre: f.nombre.value.trim(), telefono: f.telefono.value.trim() || null }).eq('id', r.id);
        if (e1) throw e1;
        const { error: e2 } = await db().from('residente_unidades')
          .upsert(unidadesSel.map((x) => ({ residente_id: r.id, ...x, activo: true })), { onConflict: 'residente_id,unidad_id' });
        if (e2) throw e2;
        const quitar = ligas.filter((x) => x.residente_id === r.id && !sel.has(x.unidad_id)).map((x) => x.unidad_id);
        if (quitar.length) {
          const { error: e3 } = await db().from('residente_unidades').update({ activo: false }).eq('residente_id', r.id).in('unidad_id', quitar);
          if (e3) throw e3;
        }
        cerrarModal(); toast('Residente actualizado ✓'); await cargar();
      }
    } catch (e) { toast(e.message || 'No se pudo guardar', true); btn.disabled = false; }
  });
}

function mostrarDatos(nombre, usuario, password, titulo) {
  const texto = `Estimado(a) ${nombre}:\n\nLe compartimos su acceso al Portal de Residentes de Torre Elysium, donde podrá consultar su estado de cuenta, descargar sus recibos, ver los avisos del edificio y reportar cualquier falla.\n\n${urlPortal()}\nUsuario: ${usuario}\nContraseña temporal: ${password}\n\nAl entrar por primera vez se le pedirá cambiar la contraseña.\n\nAtentamente,\nAdministración Torre Elysium`;
  const modal = abrirModal({
    titulo,
    cuerpo: `<p class="nota">Pásale estos datos. Por seguridad, al cerrar esta ventana ya no podrás ver la contraseña.</p>
      <dl class="datos"><dt>Dirección</dt><dd>${esc(urlPortal())}</dd><dt>Usuario</dt><dd>${esc(usuario)}</dd>
      <dt>Contraseña temporal</dt><dd class="mono">${esc(password)}</dd></dl>`,
    pie: `<button class="btn btn-ghost" id="md-copiar">Copiar mensaje</button><button class="btn btn-primary" id="md-ok">Listo</button>`,
  });
  modal.querySelector('#md-ok').addEventListener('click', cerrarModal);
  modal.querySelector('#md-copiar').addEventListener('click', () => copiar(texto, 'Mensaje copiado; pégalo en WhatsApp o correo'));
}

function nuevaPassword(r) {
  const modal = abrirModal({
    titulo: `Nueva contraseña · ${r.nombre}`,
    cuerpo: `<form id="f-pw" class="form"><p class="nota">Úsala si el residente olvidó su contraseña. Al entrar se le pedirá cambiarla.</p>
      <label>Contraseña temporal<div class="campo-boton"><input name="password" required minlength="6" value="${esc(generarPassword())}" spellcheck="false">
        <button type="button" class="btn btn-ghost" id="pw-gen">Otra</button></div></label></form>`,
    pie: `<button class="btn btn-ghost" data-cerrar>Cancelar</button><button class="btn btn-primary" id="pw-ok">Guardar</button>`,
  });
  const f = modal.querySelector('#f-pw');
  modal.querySelector('[data-cerrar]').addEventListener('click', cerrarModal);
  modal.querySelector('#pw-gen').addEventListener('click', () => { f.password.value = generarPassword(); });
  modal.querySelector('#pw-ok').addEventListener('click', async (ev) => {
    if (!f.reportValidity()) return;
    ev.currentTarget.disabled = true;
    try {
      await llamar({ accion: 'residente_password', id: r.id, password: f.password.value });
      mostrarDatos(r.nombre, r.usuario, f.password.value, 'Contraseña nueva ✓');
      cargar();
    } catch (e) { toast(e.message, true); ev.target.disabled = false; }
  });
}

async function alternarActivo(r) {
  const activar = !r.activo;
  if (!confirm(activar ? `¿Volver a dar acceso al portal a ${r.nombre}?`
    : `¿Quitarle el acceso al portal a ${r.nombre}?\nNo podrá entrar, ni con la sesión que ya tenía abierta.`)) return;
  try {
    await llamar({ accion: 'residente_activo', id: r.id, activo: activar });
    await cargar();
    toast(activar ? 'Acceso restaurado ✓' : 'Acceso retirado ✓');
  } catch (e) { toast(e.message, true); }
}

// ---------- avisos ----------
function tablaAvisos() {
  const el = raiz.querySelector('#po-cuerpo');
  const hoy = hoyISO();
  const est = (a) => !a.activo ? ['gris', 'Retirado'] : a.hasta && a.hasta < hoy ? ['gris', 'Vencido'] : a.fecha > hoy ? ['ambar', 'Programado'] : ['verde', 'Publicado'];
  el.innerHTML = `<div class="tabla-wrap"><table class="tabla po-tabla">
    <thead><tr><th>Fecha</th><th>Aviso</th><th>Se muestra hasta</th><th>Estado</th><th></th></tr></thead>
    <tbody>${avisos.map((a) => { const [c, t] = est(a); return `<tr class="${a.activo ? '' : 'inactivo'}">
      <td data-l="Fecha" class="nowrap">${fmtFecha(a.fecha)}</td>
      <td data-l="Aviso"><b>${esc(a.titulo)}</b>${a.importante ? ' <span class="badge rojo">Importante</span>' : ''}${a.cuerpo ? `<br><small class="sub-meta">${esc(a.cuerpo.slice(0, 140))}${a.cuerpo.length > 140 ? '…' : ''}</small>` : ''}</td>
      <td data-l="Hasta" class="mut nowrap">${a.hasta ? fmtFecha(a.hasta) : 'Hasta retirarlo'}</td>
      <td data-l="Estado"><span class="badge ${c}">${t}</span></td>
      <td class="acciones"><button class="btn btn-sm btn-ghost" data-aviso="${a.id}">Editar</button>
        <button class="btn btn-sm btn-ghost" data-retirar="${a.id}">${a.activo ? 'Retirar' : 'Publicar de nuevo'}</button></td></tr>`; }).join('')
      || '<tr><td colspan="5" class="vacio">Sin avisos. Usa "Nuevo aviso" para publicar uno (corte de agua, fumigación, mantenimiento del elevador…).</td></tr>'}</tbody>
  </table></div>`;
  el.querySelectorAll('[data-aviso]').forEach((b) => b.addEventListener('click', () => formAviso(avisos.find((a) => a.id === b.dataset.aviso))));
  el.querySelectorAll('[data-retirar]').forEach((b) => b.addEventListener('click', async () => {
    const a = avisos.find((x) => x.id === b.dataset.retirar);
    const { error } = await db().from('avisos').update({ activo: !a.activo }).eq('id', a.id);
    if (error) return toast('No se pudo cambiar: ' + error.message, true);
    toast(a.activo ? 'Aviso retirado del portal' : 'Aviso publicado'); cargar();
  }));
}

function formAviso(a = null) {
  const modal = abrirModal({
    titulo: a ? 'Editar aviso' : 'Nuevo aviso',
    cuerpo: `<form id="f-av" class="form">
      <label>Título<input name="titulo" required maxlength="120" value="${esc(a?.titulo || '')}" placeholder="Ej. Corte de agua el jueves 8 de enero"></label>
      <label>Detalle<textarea name="cuerpo" rows="5" maxlength="2000" placeholder="Horario, áreas afectadas, qué deben hacer los residentes…">${esc(a?.cuerpo || '')}</textarea></label>
      <div class="form-2">
        <label>Publicar desde<input type="date" name="fecha" required value="${a?.fecha || hoyISO()}"></label>
        <label>Mostrar hasta <small class="sub-meta">(opcional)</small><input type="date" name="hasta" value="${a?.hasta || ''}"></label>
      </div>
      <label class="check-linea"><input type="checkbox" name="importante" ${a?.importante ? 'checked' : ''}> Importante (sale arriba y resaltado)</label>
    </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar>Cancelar</button><button class="btn btn-primary" id="av-ok">${a ? 'Guardar' : 'Publicar'}</button>`,
  });
  modal.querySelector('[data-cerrar]').addEventListener('click', cerrarModal);
  const f = modal.querySelector('#f-av');
  modal.querySelector('#av-ok').addEventListener('click', async (ev) => {
    if (!f.reportValidity()) return;
    if (f.hasta.value && f.hasta.value < f.fecha.value) return toast('"Mostrar hasta" no puede ser antes de la fecha de publicación', true);
    ev.currentTarget.disabled = true;
    const datos = { titulo: f.titulo.value.trim(), cuerpo: f.cuerpo.value.trim() || null, fecha: f.fecha.value, hasta: f.hasta.value || null, importante: f.importante.checked };
    const { error } = a
      ? await db().from('avisos').update(datos).eq('id', a.id)
      : await db().from('avisos').insert({ ...datos, org_id: estado.miembro.org_id, centro_id: centro.id, creado_por: estado.miembro.nombre });
    if (error) { ev.target.disabled = false; return toast('No se pudo guardar: ' + error.message, true); }
    cerrarModal(); toast(a ? 'Aviso actualizado ✓' : 'Aviso publicado en el portal ✓'); cargar();
  });
}
