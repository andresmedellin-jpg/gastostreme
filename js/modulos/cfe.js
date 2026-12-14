// Aportación extraordinaria CFE de Torre Elysium (11/12/2026): $500,000.00 entre las unidades para cerrar el convenio
// de medidores individuales. Lista de unidades (cfe_unidades) con su estado: pagada, parcial, pendiente o de Treme.
// Cada pago es un ingreso de Treme (categoría "Aportación CFE") ligado a su unidad, con folio y recibo.
// Solo dueño, socio y administración (la base lo hace valer con RLS).
import { db, estado, fmt, fmtFecha, hoyISO, esc, toast, abrirModal, cerrarModal, normalizar } from '../lib.js';
import { CFE, reciboCFE, abrirVentanaRecibo, nombreUnidad, ivaDe, IVA_CFE } from '../recibo-cfe.js';

const FORMAS = ['Transferencia', 'Depósito en ventanilla', 'Efectivo', 'Cheque', 'Otro'];
const TIPOS = { local: 'Local', oficina: 'Oficina', depto: 'Departamento', loft: 'Loft' };
const st = { filtro: 'pendientes', buscar: '' };
let raiz, centro, unidades = [], pagos = [];

export async function render(view) {
  raiz = view;
  centro = estado.centros.find((c) => c.nombre === 'Torre Elysium');
  if (!centro) { view.innerHTML = '<div class="vacio">No tienes acceso a Torre Elysium.</div>'; return; }
  view.innerHTML = '<div class="cargando">Cargando…</div>';
  await cargar();
}

// Orden natural de las unidades: primero locales, luego oficinas, lofts y departamentos; por número
const ORDEN_TIPO = { local: 0, oficina: 1, loft: 2, depto: 3 };
const num = (s) => { const m = String(s).match(/\d+/); return m ? +m[0] : 9999; };

async function cargar() {
  const [u, p] = await Promise.all([
    db().from('cfe_unidades').select('*').eq('centro_id', centro.id).eq('activo', true),
    db().from('ingresos').select('id, empresa_id, cfe_unidad_id, fecha, monto, cliente, forma_pago, notas, folio, iva, creado_en').eq('categoria', CFE.categoria).eq('centro_id', centro.id),
  ]);
  if (u.error || p.error) { raiz.innerHTML = `<div class="vacio">No se pudo cargar la aportación CFE.<br><small>${esc((u.error || p.error).message)}</small></div>`; return; }
  // La aportación de cada pago es sin IVA: el IVA no cuenta para los $500,000
  pagos = (p.data || []).map((r) => ({ ...r, aporte: Number(r.monto) - Number(r.iva || 0) })).sort((a, b) => (b.fecha + b.creado_en).localeCompare(a.fecha + a.creado_en));
  unidades = (u.data || []).map((x) => {
    const suyos = pagos.filter((r) => r.cfe_unidad_id === x.id);
    const pagado = suyos.reduce((s, r) => s + r.aporte, 0);
    const cuota = Number(x.cuota);
    const estadoU = pagado >= cuota - 0.5 ? 'pagada' : pagado > 0 ? 'parcial' : x.treme ? 'treme' : 'pendiente';
    return { ...x, cuota, pagos: suyos, pagado, falta: Math.max(0, cuota - pagado), estado: estadoU };
  }).sort((a, b) => (ORDEN_TIPO[a.tipo] ?? 9) - (ORDEN_TIPO[b.tipo] ?? 9) || num(a.identificador) - num(b.identificador)
    || a.identificador.localeCompare(b.identificador));
  pintar();
}

const ETIQUETA = { pagada: ['verde', 'Pagada'], parcial: ['ambar', 'Pago parcial'], pendiente: ['rojo', 'Pendiente'], treme: ['gris', 'Treme'] };
const pct = (a, b) => (b ? Math.min(100, a / b * 100) : 0);

function pintar() {
  const recaudado = pagos.reduce((s, r) => s + r.aporte, 0);
  const cuenta = (e) => unidades.filter((x) => x.estado === e).length;
  const pagadas = cuenta('pagada'), parciales = cuenta('parcial'), pendientes = cuenta('pendiente'), treme = cuenta('treme');
  const porCobrar = unidades.filter((x) => x.estado === 'pendiente' || x.estado === 'parcial').reduce((s, x) => s + x.falta, 0);
  const deTreme = unidades.filter((x) => x.estado === 'treme').reduce((s, x) => s + x.falta, 0);
  const n = unidades.length;

  raiz.innerHTML = `
    <div class="sub-head">
      <div class="sub-meta">Convenio de medidores individuales · ${esc(CFE.referencia)}</div>
      <button class="btn btn-primary" id="cfe-pago">Registrar pago</button>
    </div>
    <div class="kpis">
      <div class="kpi"><span>Recaudado</span><strong class="pos">${fmt(recaudado)}</strong><small>${pct(recaudado, CFE.meta).toFixed(1)} % de ${fmt(CFE.meta)}</small></div>
      <div class="kpi"><span>Unidades pagadas</span><strong>${pagadas} <small class="sub-meta">de ${n}</small></strong><small>${parciales ? `${parciales} con pago parcial` : 'Sin pagos parciales'}</small></div>
      <div class="kpi"><span>Por cobrar a propietarios</span><strong class="neg">${fmt(porCobrar)}</strong><small>${pendientes + parciales} unidades</small></div>
      <div class="kpi"><span>Unidades de Treme</span><strong class="sm">${fmt(deTreme)}</strong><small>${treme} unidades · las cubre Treme</small></div>
    </div>
    <section class="panel">
      <ul class="barras">
        <li><span class="barra-nombre">Avance hacia ${fmt(CFE.meta)}</span><span class="barra-pista"><span class="pos" style="width:${pct(recaudado, CFE.meta)}%"></span></span>
          <span class="barra-monto">${pct(recaudado, CFE.meta).toFixed(1)} %</span></li>
      </ul>
      ${n !== CFE.unidades ? `<p class="nota cfe-aviso">La lista tiene ${n} unidades y CFE autorizó ${CFE.unidades}. Revísala contra el oficio: con "Editar" se quita una unidad que no va, y con "Agregar unidad" se suma una que falte.</p>` : ''}
    </section>
    <section class="panel">
      <div class="panel-head">
        <div class="segmento" role="tablist">
          ${[['pendientes', `Pendientes (${pendientes + parciales})`], ['pagadas', `Pagadas (${pagadas})`], ['treme', `Treme (${treme})`], ['todas', `Todas (${n})`]]
            .map(([k, t]) => `<button type="button" data-f="${k}" class="${st.filtro === k ? 'activo' : ''}">${t}</button>`).join('')}
        </div>
        <div class="filtros">
          <input type="search" id="cfe-buscar" placeholder="Buscar unidad o propietario" value="${esc(st.buscar)}" aria-label="Buscar">
          <button class="btn btn-ghost" id="cfe-agregar">Agregar unidad</button>
        </div>
      </div>
      <div class="tabla-wrap"><table class="tabla cfe-tabla">
        <thead><tr><th>Unidad</th><th>Propietario</th><th>Estado</th><th>Fecha</th><th>Folio</th><th class="num">Pagado</th><th></th></tr></thead>
        <tbody id="cfe-filas"></tbody>
      </table></div>
    </section>`;

  raiz.querySelector('#cfe-pago').addEventListener('click', () => registrarPago());
  raiz.querySelector('#cfe-agregar').addEventListener('click', () => editarUnidad());
  raiz.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { st.filtro = b.dataset.f; pintar(); }));
  raiz.querySelector('#cfe-buscar').addEventListener('input', (e) => { st.buscar = e.target.value; filas(); });
  filas();
}

function visibles() {
  const q = normalizar(st.buscar);
  return unidades.filter((x) => {
    if (st.filtro === 'pendientes' && !['pendiente', 'parcial'].includes(x.estado)) return false;
    if (st.filtro === 'pagadas' && x.estado !== 'pagada') return false;
    if (st.filtro === 'treme' && !x.treme) return false;
    if (!q) return true;
    return normalizar(`${x.identificador} ${TIPOS[x.tipo] || ''} ${x.propietario || ''} ${x.pagos.map((p) => `${p.cliente} ${p.folio}`).join(' ')}`).includes(q);
  });
}

function filas() {
  const lista = visibles();
  const tb = raiz.querySelector('#cfe-filas');
  tb.innerHTML = lista.map((x) => {
    const [color, texto] = ETIQUETA[x.estado];
    const ult = x.pagos[0];
    return `<tr>
      <td data-l="Unidad" class="fuerte nowrap">${esc(nombreUnidad(x))}</td>
      <td data-l="Propietario" class="mut">${esc(ult?.cliente || x.propietario || '—')}</td>
      <td data-l="Estado"><span class="badge ${color}">${texto}</span>${x.estado === 'parcial' ? ` <small class="sub-meta">faltan ${fmt(x.falta)}</small>` : ''}</td>
      <td data-l="Fecha" class="mut nowrap">${ult ? fmtFecha(ult.fecha) : '—'}</td>
      <td data-l="Folio" class="mut nowrap">${esc(x.pagos.map((p) => p.folio).filter(Boolean).join(', ') || '—')}</td>
      <td data-l="Pagado" class="num ${x.pagado ? 'pos fuerte' : 'mut'}">${x.pagado ? fmt(x.pagado) : '—'}</td>
      <td class="acciones">
        ${x.estado !== 'pagada' ? `<button class="btn btn-sm btn-primary" data-pagar="${x.id}">Registrar pago</button>` : ''}
        ${x.pagos.map((p) => `<button class="btn btn-sm btn-ghost" data-recibo="${p.id}">Recibo${x.pagos.length > 1 ? ' ' + esc(p.folio || '') : ''}</button>`).join('')}
        <button class="btn btn-sm btn-ghost" data-editar="${x.id}">Editar</button>
      </td></tr>`;
  }).join('') || `<tr><td colspan="7" class="vacio">${st.filtro === 'pendientes' && !st.buscar ? 'Todas las unidades están pagadas.' : 'Sin unidades que coincidan.'}</td></tr>`;
  tb.querySelectorAll('[data-pagar]').forEach((b) => b.addEventListener('click', () => registrarPago(b.dataset.pagar)));
  tb.querySelectorAll('[data-recibo]').forEach((b) => b.addEventListener('click', () => volverARecibo(b.dataset.recibo)));
  tb.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => editarUnidad(b.dataset.editar)));
}

// ---------- registrar un pago (con folio y recibo) ----------
function registrarPago(unidadId) {
  const opciones = unidades.filter((x) => x.estado !== 'pagada' || x.id === unidadId);
  const modal = abrirModal({
    titulo: 'Registrar pago · Aportación CFE',
    cuerpo: `<form id="f-cfe" class="form">
      <label>Unidad<select name="unidad" required><option value="">— Elige la unidad —</option>${opciones.map((x) =>
        `<option value="${x.id}" ${x.id === unidadId ? 'selected' : ''}>${esc(nombreUnidad(x))}${x.propietario ? ' · ' + esc(x.propietario) : ''}${x.estado === 'parcial' ? ` · faltan ${fmt(x.falta)}` : ''}</option>`).join('')}</select></label>
      <label>Recibí de<input name="cliente" required maxlength="160" placeholder="Nombre o razón social de quien pagó"></label>
      <div class="form-2">
        <label>Fecha del pago<input type="date" name="fecha" value="${hoyISO()}" required></label>
        <label>Monto<input type="number" name="monto" min="0.01" step="0.01" inputmode="decimal" required></label>
      </div>
      <div class="form-2">
        <label>Forma de pago<select name="forma">${FORMAS.map((f) => `<option>${f}</option>`).join('')}</select></label>
        <label>Referencia del pago<input name="ref" maxlength="160" placeholder="Clave de rastreo o número de movimiento"></label>
      </div>
      <label class="check-linea"><input type="checkbox" name="coniva"> El pago incluye IVA (16 %)</label>
      <p class="nota" id="cfe-desglose" hidden></p>
      <label class="check-linea"><input type="checkbox" name="recibo" checked> Generar recibo en PDF al guardar</label>
    </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar>Cancelar</button><button class="btn btn-primary" id="cfe-ok">Guardar pago</button>`,
  });
  modal.querySelector('[data-cerrar]').addEventListener('click', cerrarModal);
  const f = modal.querySelector('#f-cfe');
  // Con IVA: el monto es lo que depositaron (aportación + 16 %); abajo se muestra el desglose que saldrá en el recibo
  const desglose = modal.querySelector('#cfe-desglose');
  const mostrar = () => {
    const total = Number(f.monto.value) || 0, iva = f.coniva.checked ? ivaDe(total) : 0;
    desglose.hidden = !f.coniva.checked || !total;
    desglose.textContent = `Aportación ${fmt(total - iva)} + IVA 16 % ${fmt(iva)} = Total ${fmt(total)}`;
  };
  const llenar = () => {
    const x = unidades.find((u) => u.id === f.unidad.value);
    if (!x) return;
    f.cliente.value = x.pagos[0]?.cliente || x.propietario || '';
    f.monto.value = (f.coniva.checked ? Math.round(x.falta * (1 + IVA_CFE) * 100) / 100 : x.falta).toFixed(2);
    mostrar();
  };
  f.unidad.addEventListener('change', llenar);
  f.coniva.addEventListener('change', llenar);
  f.monto.addEventListener('input', mostrar);
  llenar();
  modal.querySelector('#cfe-ok').addEventListener('click', async (ev) => {
    if (!f.reportValidity()) return;
    const x = unidades.find((u) => u.id === f.unidad.value);
    const btn = ev.currentTarget; btn.disabled = true; btn.textContent = 'Guardando…';
    const ventana = f.recibo.checked ? abrirVentanaRecibo() : null;
    const { data: folio, error: e1 } = await db().rpc('siguiente_folio_empresa', { p_empresa: x.empresa_id, p_fecha: f.fecha.value });
    if (e1 || !folio) { btn.disabled = false; btn.textContent = 'Guardar pago'; ventana?.close(); return toast('No se pudo obtener el folio: ' + (e1?.message || 'sin permiso'), true); }
    const r = {
      org_id: estado.miembro.org_id, empresa_id: x.empresa_id, centro_id: x.centro_id, cfe_unidad_id: x.id,
      fecha: f.fecha.value, monto: Number(f.monto.value), iva: f.coniva.checked ? ivaDe(Number(f.monto.value)) : 0, moneda: 'MXN',
      concepto: CFE.concepto, cliente: f.cliente.value.trim(), categoria: CFE.categoria, forma_pago: f.forma.value,
      notas: f.ref.value.trim() || null, creado_por: estado.user.id, capturado_por: estado.miembro.nombre, folio,
    };
    const { error } = await db().from('ingresos').insert(r);
    btn.disabled = false; btn.textContent = 'Guardar pago';
    if (error) { ventana?.close(); return toast('No se pudo guardar: ' + error.message, true); }
    if (f.recibo.checked) {
      if (ventana) reciboCFE(ventana, { folio, fecha: r.fecha, monto: r.monto, iva: r.iva, cliente: r.cliente, forma: r.forma_pago, detallePago: r.notas, unidad: x });
      else toast('El navegador bloqueó la ventana del recibo. Permite ventanas emergentes para app.medco.mx.', true);
    }
    cerrarModal(); toast(`Pago registrado · ${nombreUnidad(x)} · folio ${folio}`);
    cargar();
  });
}

async function volverARecibo(id) {
  const p = pagos.find((r) => r.id === id);
  if (!p) return;
  const w = abrirVentanaRecibo();
  if (!w) return toast('El navegador bloqueó la ventana del recibo. Permite ventanas emergentes para app.medco.mx.', true);
  reciboCFE(w, { folio: p.folio, fecha: p.fecha, monto: Number(p.monto), iva: Number(p.iva || 0), cliente: p.cliente, forma: p.forma_pago, detallePago: p.notas,
    unidad: unidades.find((u) => u.id === p.cfe_unidad_id) });
}

// ---------- agregar o editar una unidad de la lista ----------
function editarUnidad(id) {
  const x = unidades.find((u) => u.id === id);
  const modal = abrirModal({
    titulo: x ? `Editar ${nombreUnidad(x)}` : 'Agregar unidad',
    cuerpo: `<form id="f-cu" class="form">
      <div class="form-2">
        <label>Tipo<select name="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${x?.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Número<input name="ident" required maxlength="20" value="${esc(x?.identificador || '')}"></label>
      </div>
      <label>Propietario<input name="prop" maxlength="160" value="${esc(x?.propietario || '')}"></label>
      <label>Aportación de la unidad<input type="number" name="cuota" min="0" step="0.01" value="${(x?.cuota ?? CFE.cuota).toFixed(2)}" required></label>
      <label class="check-linea"><input type="checkbox" name="treme" ${x?.treme ? 'checked' : ''}> Unidad de Treme (la aportación la cubre Treme)</label>
      ${x ? `<label class="check-linea"><input type="checkbox" name="quitar"> Quitar de la lista (no está en el oficio de CFE)</label>` : ''}
    </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar>Cancelar</button><button class="btn btn-primary" id="cu-ok">Guardar</button>`,
  });
  modal.querySelector('[data-cerrar]').addEventListener('click', cerrarModal);
  const f = modal.querySelector('#f-cu');
  modal.querySelector('#cu-ok').addEventListener('click', async () => {
    if (!f.reportValidity()) return;
    if (f.quitar?.checked && x.pagos.length) return toast('Esta unidad ya tiene pagos registrados; no se puede quitar de la lista.', true);
    const datos = { tipo: f.tipo.value, identificador: f.ident.value.trim(), propietario: f.prop.value.trim() || null,
      cuota: Number(f.cuota.value), treme: f.treme.checked };
    if (f.quitar?.checked) datos.activo = false;
    let { error } = x ? await db().from('cfe_unidades').update(datos).eq('id', x.id)
      : await db().from('cfe_unidades').insert({ ...datos, org_id: estado.miembro.org_id, empresa_id: centro.empresa_id, centro_id: centro.id });
    // Si se había quitado de la lista, agregarla otra vez la regresa
    if (error && !x && /duplicate|unique/i.test(error.message)) {
      ({ error } = await db().from('cfe_unidades').update({ ...datos, activo: true }).eq('centro_id', centro.id).eq('identificador', datos.identificador).eq('activo', false).select('id').single());
    }
    if (error) return toast('No se pudo guardar: ' + (/duplicate|unique/i.test(error.message) ? 'esa unidad ya está en la lista' : error.message), true);
    cerrarModal(); toast(f.quitar?.checked ? 'Unidad quitada de la lista' : 'Unidad guardada');
    cargar();
  });
}
