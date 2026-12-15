import { CATEGORIAS, CATEGORIA_AYUDA, FORMAS_PAGO, MESES, BUCKET_COMPROBANTES , catIco } from '../config.js';
import { sb, db, todo, estado, esAdmin, tieneRol, fmt, fmtFecha, hoyISO, esc, toast, abrirModal, cerrarModal,
         comprimirImagen, blobADataURL, abrirComprobante, normalizar } from '../lib.js';

// Casa y Socios cuentan como cualquier centro: todo sale de la empresa. Victoria no los ve: lo impide la base
// (puede_ver_centro). Los menús solo muestran centros con en_gastos (las plazas que solo son de rentas no).

const f = {                                // filtros vigentes
  mes: new Date().getMonth(),
  anio: new Date().getFullYear(),
  centro: 'todos',                         // 'todos' | 'emp:<id>' | <centro_id>
  categoria: '', forma: '', q: '',
};
let datos = [];                            // gastos del mes (todos los centros visibles)
const rayasAbiertas = new Set();          // rayas (nómina agrupada) abiertas en la tabla
let porPagar = [];                         // pedidos a proveedores sin pagar (cualquier mes)
const CAMPOS = 'id, fecha, monto, concepto, proveedor, categoria, forma_pago, tiene_comprobante, folio_factura, notas, centro_id, empresa_id, capturado_por, estado, fecha_vencimiento, fecha_pago';
let raiz;

export async function render(view) {
  raiz = view;
  document.getElementById('page-actions').innerHTML =
    `<button class="btn btn-primary" id="g-nuevo">＋ Nuevo gasto</button>`;
  document.getElementById('g-nuevo').addEventListener('click', () => abrirFormulario());

  view.innerHTML = `
    <div class="filtros">
      <select id="g-mes" aria-label="Mes">${MESES.map((m, i) => `<option value="${i}">${m}</option>`).join('')}</select>
      <select id="g-anio" aria-label="Año">${aniosDisponibles().map((a) => `<option>${a}</option>`).join('')}</select>
    </div>
    <nav class="cx" id="g-centro" aria-label="Centro"></nav>
    <div class="kpis" id="g-kpis"></div>
    <section class="panel" id="g-porpagar" hidden></section>
    <details class="g-analisis" id="g-analisis">
      <summary>Ver análisis del mes <small>por categoría y por centro</small></summary>
      <div class="grid-2">
        <section class="panel"><h3>Por categoría</h3><div id="g-cats"></div></section>
        <section class="panel"><h3>Por centro</h3><div id="g-centros"></div></section>
      </div>
    </details>
    <section class="panel">
      <div class="panel-head">
        <h3 id="g-titulo-tabla">Gastos</h3>
        <div class="filtros filtros-sm">
          <input type="search" id="g-q" placeholder="Buscar concepto o proveedor" aria-label="Buscar">
          <select id="g-cat" aria-label="Categoría"><option value="">Todas las categorías</option>
            ${Object.keys(CATEGORIAS).map((c) => `<option>${c}</option>`).join('')}</select>
          <select id="g-forma" aria-label="Forma de pago"><option value="">Todas las formas</option>
            ${FORMAS_PAGO.map((x) => `<option>${x}</option>`).join('')}</select>
        </div>
      </div>
      <div class="tabla-wrap"><table class="tabla">
        <thead><tr><th>Fecha</th><th>Centro</th><th>Concepto</th><th>Proveedor</th><th>Categoría</th>
          <th>Forma</th><th class="num">Monto</th><th></th></tr></thead>
        <tbody id="g-tbody"></tbody>
        <tfoot id="g-tfoot"></tfoot>
      </table></div>
    </section>`;

  const sel = (id) => view.querySelector('#' + id);
  sel('g-mes').value = f.mes; sel('g-anio').value = f.anio;
  // al cambiar de empresa arriba, el centro elegido de la otra empresa ya no aplica
  if (f.centro !== 'todos' && !(f.centro.startsWith('emp:') ? estado.empresas.some((e) => 'emp:' + e.id === f.centro) : estado.centros.some((c) => c.id === f.centro))) f.centro = 'todos';
  try { sel('g-analisis').open = localStorage.getItem('g:analisis') === '1'; } catch { /* sin almacenamiento */ }
  sel('g-analisis').addEventListener('toggle', (e) => { try { localStorage.setItem('g:analisis', e.target.open ? '1' : '0'); } catch { /* */ } });
  sel('g-q').value = f.q; sel('g-cat').value = f.categoria; sel('g-forma').value = f.forma;

  sel('g-mes').addEventListener('change', (e) => { f.mes = +e.target.value; cargar(); });
  sel('g-anio').addEventListener('change', (e) => { f.anio = +e.target.value; cargar(); });
  sel('g-centro').addEventListener('click', (e) => {
    const ir = e.target.closest('[data-ir]');
    if (ir) { const [mundo, id] = ir.dataset.ir.split('|'); f.centro = id; location.hash = `#/${mundo}/gastos`; return; }
    const b = e.target.closest('[data-cx]'); if (!b) return; f.centro = b.dataset.cx; pintar();
  });
  sel('g-q').addEventListener('input', (e) => { f.q = e.target.value.toLowerCase(); pintarTabla(); });
  sel('g-cat').addEventListener('change', (e) => { f.categoria = e.target.value; pintarTabla(); });
  sel('g-forma').addEventListener('change', (e) => { f.forma = e.target.value; pintarTabla(); });

  await cargar();
}

function aniosDisponibles() {
  const y = new Date().getFullYear();
  return [y + 1, y, y - 1, y - 2];
}

const nombreEmpresa = (id) => estado.empresas.find((e) => e.id === id)?.nombre_corto || '';
const centro = (id) => estado.centros.find((c) => c.id === id);
// En el formulario se ofrecen los centros de TODAS las empresas que la persona ve (Treme y MEDCO), aunque esté
// parada en una sola: quien captura (Victoria) mete gastos de las obras de MEDCO y de los edificios de Treme desde el mismo lugar.
// La empresa en la que está va primero; el gasto se guarda en la empresa del centro elegido.
const empresasForm = () => {
  const todas = estado.todasEmpresas?.length ? estado.todasEmpresas : estado.empresas;
  return [...todas].sort((a, b) => (b.id === estado.foco) - (a.id === estado.foco));
};
const centrosForm = () => (estado.todosCentros?.length ? estado.todosCentros : estado.centros);
const centroForm = (id) => centrosForm().find((c) => c.id === id);

const opt = (c) => `<option value="${c.id}">${esc(c.nombre.replace(/^Socios - /, 'Socio: '))}</option>`;

function opcionesCentro(conAgrupadores, incluir = '') {
  const grupos = (conAgrupadores ? estado.empresas : empresasForm()).map((e) => {
    const cs = (conAgrupadores ? estado.centros : centrosForm()).filter((c) => c.empresa_id === e.id && (c.en_gastos !== false || c.id === incluir));
    if (!cs.length) return '';
    return `<optgroup label="${esc(e.nombre_corto)}">
      ${conAgrupadores ? `<option value="emp:${e.id}">Todo ${esc(e.nombre_corto)}</option>` : ''}${cs.map(opt).join('')}</optgroup>`;
  }).join('');
  return (conAgrupadores ? '<option value="todos">Todos</option>' : '<option value="">Elige…</option>') + grupos;
}

// Selector de centro: botones con lo gastado en el mes, del que más gastó al que menos (sin menú desplegable)
const nombreCorto = (c) => c.nombre.replace(/^Socios - /, 'Socio: ');
function refrescarSelectorCentro() {
  const s = raiz.querySelector('#g-centro');
  if (!s) return;
  const suma = (fn) => datos.filter(fn).reduce((t, g) => t + Number(g.monto || 0), 0);
  const chip = (k, txt, monto, extra = '') => `<button class="cx-chip ${f.centro === k ? 'activo' : ''} ${monto ? '' : 'cero'} ${extra}" data-cx="${k}">
    <span>${esc(txt)}</span><b>${monto ? fmtCorto(monto) : '—'}</b></button>`;
  const varias = estado.empresas.length > 1;
  const bloques = estado.empresas.map((e) => {
    const cs = estado.centros.filter((c) => c.empresa_id === e.id && (c.en_gastos !== false || c.id === f.centro))
      .map((c) => ({ c, m: suma((g) => g.centro_id === c.id) })).sort((a, b) => b.m - a.m || a.c.nombre.localeCompare(b.c.nombre, 'es'));
    if (!cs.length) return '';
    return `<div class="cx-grupo">${varias ? chip('emp:' + e.id, 'Todo ' + e.nombre_corto, suma((g) => g.empresa_id === e.id), 'cx-emp') : ''}
      ${cs.map(({ c, m }) => chip(c.id, nombreCorto(c), m)).join('')}</div>`;
  }).join('');
  // Parada en Treme o en MEDCO: también se muestran los centros de la otra empresa (sin cifra); al tocar uno se cambia
  // a esa empresa con ese centro elegido. Así quien captura (Victoria) llega a cualquier obra o edificio desde aquí.
  const otras = estado.foco ? empresasForm().filter((e) => e.id !== estado.foco).map((e) => {
    const cs = centrosForm().filter((c) => c.empresa_id === e.id && c.en_gastos !== false);
    if (!cs.length) return '';
    const mundo = /medco/i.test(e.nombre) ? 'medco' : 'treme';
    return `<div class="cx-grupo cx-otra"><span class="cx-otra-eti" style="--e:var(--${mundo})">${esc(e.nombre_corto)}</span>
      ${cs.map((c) => `<button class="cx-chip cero" data-ir="${mundo}|${c.id}" title="Ver los gastos de ${esc(nombreCorto(c))} en ${esc(e.nombre_corto)}"><span>${esc(nombreCorto(c))}</span></button>`).join('')}</div>`;
  }).join('') : '';
  const todos = chip('todos', varias ? 'Todo el grupo' : 'Todos los centros', suma(() => true), 'cx-todos');
  s.innerHTML = (bloques + otras).replace('<div class="cx-grupo">', '<div class="cx-grupo">' + todos) || todos;
}
const fmtCorto = (n) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `$${Math.round(n / 1e3)} mil` : fmt(n);

async function cargar() {
  const desde = new Date(f.anio, f.mes, 1);
  const hasta = new Date(f.anio, f.mes + 1, 1);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  raiz.querySelector('#g-tbody').innerHTML = `<tr><td colspan="8" class="vacio">Cargando…</td></tr>`;
  const { data, error } = await todo(() => db().from('gastos')
    .select(CAMPOS)
    .gte('fecha', iso(desde)).lt('fecha', iso(hasta))
    .order('fecha', { ascending: false }));
  if (error) { toast('No se pudieron cargar los gastos: ' + error.message, true); datos = []; }
  else datos = data;
  // Pedidos por pagar de cualquier mes
  const pp = await todo(() => db().from('gastos').select(CAMPOS).eq('estado', 'por_pagar'));
  porPagar = pp.error ? [] : pp.data;
  refrescarSelectorCentro();
  pintar();
  pasarComprobantesAlArchivo();
}

// El comprobante se pide solo al abrirlo (la lista ya no descarga los archivos)
async function verComprobante(id) {
  const { data, error } = await db().from('gastos').select('comprobante_path').eq('id', id).single();
  if (error || !data?.comprobante_path) return toast('No se pudo abrir el comprobante', true);
  abrirComprobante(data.comprobante_path);
}

// Del 13/10 al 15/12/2026 la subida de archivos estaba bloqueada y los comprobantes quedaron guardados dentro
// del gasto (pesaban 44 MB). Cuando administración abre Gastos, se pasan al almacenamiento de a poco, sin estorbar.
let pasando = false;
async function pasarComprobantesAlArchivo() {
  if (pasando || !esAdmin()) return;
  pasando = true;
  try {
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      const { data: ids } = await db().from('gastos').select('id').like('comprobante_path', 'data:%').limit(5);
      if (!ids?.length) break;
      for (const { id } of ids) {
        const { data: g } = await db().from('gastos').select('id, fecha, comprobante_path').eq('id', id).single();
        if (!g?.comprobante_path?.startsWith('data:')) continue;
        const blob = await (await fetch(g.comprobante_path)).blob();
        const tipo = blob.type || 'application/octet-stream';
        const ext = tipo.includes('pdf') ? 'pdf' : tipo.includes('png') ? 'png' : tipo.includes('webp') ? 'webp' : 'jpg';
        const ruta = `app/${estado.miembro.org_id}/${String(g.fecha).slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from(BUCKET_COMPROBANTES).upload(ruta, blob, { contentType: tipo, upsert: false });
        if (up.error) return;                        // si el almacenamiento no responde, se intenta otro día
        await db().from('gastos').update({ comprobante_path: sb.storage.from(BUCKET_COMPROBANTES).getPublicUrl(ruta).data.publicUrl }).eq('id', g.id);
      }
    }
  } catch (e) { console.warn('Paso de comprobantes:', e); }
  finally { pasando = false; }
}

// Gastos que entran según el selector de centro
function filtrados() {
  return datos.filter((g) => {
    if (f.centro === 'todos') return true;
    if (f.centro.startsWith('emp:')) return g.empresa_id === f.centro.slice(4);
    return g.centro_id === f.centro;
  });
}

function pintar() { refrescarSelectorCentro(); pintarKPIs(); pintarPorPagar(); pintarCategorias(); pintarCentros(); pintarTabla(); }

const suma = (arr) => arr.reduce((s, g) => s + Number(g.monto || 0), 0);

function pintarKPIs() {
  const d = filtrados();
  const total = suma(d);
  const porEmpresa = estado.empresas.map((e) => ({
    e, t: suma(datos.filter((g) => g.empresa_id === e.id)),
  }));
  const cats = agrupar(d, (g) => g.categoria || 'Otros');
  const top = cats[0];
  raiz.querySelector('#g-kpis').innerHTML = `
    <div class="kpi"><span>Total del mes</span><strong class="neg">${fmt(total)}</strong><small>${d.length} gasto${d.length === 1 ? '' : 's'}${
      d.some((g) => g.estado === 'por_pagar') ? ` · incluye ${fmt(suma(d.filter((g) => g.estado === 'por_pagar')))} por pagar` : ''}</small></div>
    <div class="kpi"><span>Ya pagado</span><strong>${fmt(total - suma(d.filter((g) => g.estado === 'por_pagar')))}</strong><small>${MESES[f.mes]} ${f.anio}</small></div>
    ${estado.empresas.length > 1 ? `<div class="kpi"><span>Por empresa</span>${porEmpresa.map(({ e, t }) =>
      `<div class="kpi-linea"><i style="background:${e.color || '#888'}"></i>${esc(e.nombre_corto)}<b>${fmt(t)}</b></div>`).join('')}</div>`
      : (() => { const pv = agrupar(d.filter((g) => !['Nómina', 'Seguro social e ISN'].includes(g.categoria)), (g) => g.proveedor || 'Sin proveedor')[0];
        return `<div class="kpi"><span>Proveedor principal</span><strong class="sm">${pv ? esc(pv.k) : '—'}</strong><small>${pv ? fmt(pv.t) + ' este mes' : ''}</small></div>`; })()}
    <div class="kpi"><span>Mayor categoría</span><strong class="sm">${top ? `${catIco(top.k)}${esc(top.k)}` : '—'}</strong><small>${top ? fmt(top.t) : ''}</small></div>`;
}

function agrupar(arr, clave) {
  const m = new Map();
  arr.forEach((g) => { const k = clave(g); const x = m.get(k) || { k, t: 0, n: 0 }; x.t += Number(g.monto || 0); x.n++; m.set(k, x); });
  return [...m.values()].sort((a, b) => b.t - a.t);
}

function barras(filas, etiqueta, alClic) {
  if (!filas.length) return '<div class="vacio">Sin gastos en este periodo</div>';
  const max = filas[0].t || 1;
  return `<ul class="barras">${filas.map((r) => `
    <li ${alClic ? `data-k="${esc(r.k)}" class="clic"` : ''}>
      <span class="barra-nombre">${etiqueta(r)}</span>
      <span class="barra-pista"><span style="width:${Math.max(2, Math.round(r.t / max * 100))}%"></span></span>
      <span class="barra-monto">${fmt(r.t)}</span>
    </li>`).join('')}</ul>`;
}

function pintarCategorias() {
  const filas = agrupar(filtrados(), (g) => g.categoria || 'Otros');
  raiz.querySelector('#g-cats').innerHTML = barras(filas, (r) => `${catIco(r.k)}${esc(r.k)}`);
}

function pintarCentros() {
  const visibles = f.centro === 'todos' ? datos
    : f.centro.startsWith('emp:') ? datos.filter((g) => g.empresa_id === f.centro.slice(4)) : filtrados();
  const filas = agrupar(visibles, (g) => g.centro_id);
  const cont = raiz.querySelector('#g-centros');
  cont.innerHTML = barras(filas, (r) => {
    const c = centro(r.k);
    return `${esc(c?.nombre || '—')}${estado.empresas.length > 1 ? ` <em>${esc(nombreEmpresa(c?.empresa_id))}</em>` : ''}`;
  }, true);
  cont.querySelectorAll('li.clic').forEach((li) => li.addEventListener('click', () => {
    f.centro = li.dataset.k;
    pintar();
  }));
}

function pintarTabla() {
  let d = filtrados();
  if (f.categoria) d = d.filter((g) => (g.categoria || 'Otros') === f.categoria);
  if (f.forma) d = d.filter((g) => g.forma_pago === f.forma);
  if (f.q) d = d.filter((g) => (g.concepto || '').toLowerCase().includes(f.q) || (g.proveedor || '').toLowerCase().includes(f.q));

  raiz.querySelector('#g-titulo-tabla').textContent = `${d.length} gasto${d.length === 1 ? '' : 's'}`;
  const tbody = raiz.querySelector('#g-tbody');
  if (!d.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="vacio">Sin gastos para este filtro</td></tr>`;
    raiz.querySelector('#g-tfoot').innerHTML = '';
    return;
  }
  const admin = esAdmin();
  const editor = tieneRol(['administracion', 'operacion']);
  const yo = estado.miembro?.nombre;
  // La nómina (un gasto por persona) se junta en un renglón por día de pago y centro; al tocarlo se abre.
  // Si se busca o se filtra por Nómina se ven sueltos.
  const juntar = !f.q && f.categoria !== 'Nómina';
  const esRaya = (g) => juntar && g.categoria === 'Nómina' && /^Nómina — /.test(g.concepto || '');
  const grupos = new Map();
  const unCentro = f.centro !== 'todos' && !f.centro.startsWith('emp:');
  const claveRaya = (g) => g.fecha + '|' + (unCentro ? g.centro_id : g.empresa_id);
  d.filter(esRaya).forEach((g) => { const k = claveRaya(g); grupos.set(k, [...(grupos.get(k) || []), g]); });
  const filas = [], vistos = new Set();
  d.forEach((g) => {
    const k = claveRaya(g), grupo = esRaya(g) ? grupos.get(k) : null;
    if (!grupo || grupo.length < 2) { filas.push(filaUna(g)); return; }
    if (vistos.has(k)) return;
    vistos.add(k);
    const abierto = rayasAbiertas.has(k), formas = [...new Set(grupo.map((x) => x.forma_pago || '—'))];
    filas.push(`<tr class="g-raya ${abierto ? 'abierta' : ''}" data-raya="${esc(k)}">
      <td class="mut nowrap" data-l="Fecha">${fmtFecha(g.fecha)}</td>
      <td data-l="Centro">${(() => { const cs = [...new Set(grupo.map((x) => x.centro_id))];
        return cs.length === 1 ? `<span class="tag">${esc(centro(cs[0])?.nombre || '—')}</span>`
          : `<span class="tag">${cs.length} centros</span>${estado.empresas.length > 1 ? ` <span class="mut">${esc(nombreEmpresa(g.empresa_id))}</span>` : ''}`; })()}</td>
      <td class="concepto" data-l="Concepto"><b>Raya</b> · ${grupo.length} personas <span class="g-raya-ver">${abierto ? 'Ocultar' : 'Ver'}</span></td>
      <td class="mut corto" data-l="Proveedor">—</td>
      <td data-l="Categoría"><span class="tag tag-suave">${catIco('Nómina')}Nómina</span></td>
      <td class="mut" data-l="Forma">${esc(formas.length === 1 ? formas[0] : 'Varias')}</td>
      <td class="num fuerte" data-l="Monto">${fmt(suma(grupo))}</td>
      <td class="acciones"></td></tr>`);
    if (abierto) grupo.forEach((x) => filas.push(filaUna(x, 'g-raya-hija')));
  });
  tbody.innerHTML = filas.join('');
  function filaUna(g, clase = '') {
    const c = centro(g.centro_id);
    return `<tr class="${clase}">
      <td class="mut nowrap" data-l="Fecha">${fmtFecha(g.fecha)}</td>
      <td data-l="Centro"><span class="tag">${esc(c?.nombre || '—')}</span></td>
      <td class="concepto" data-l="Concepto" title="${esc(g.notas || g.concepto)}">${esc(g.concepto)}</td>
      <td class="mut corto" data-l="Proveedor" title="${esc(g.proveedor || '')}">${esc(g.proveedor || '—')}</td>
      <td data-l="Categoría"><span class="tag tag-suave">${catIco(g.categoria)}${esc(g.categoria || 'Otros')}</span></td>
      <td class="mut" data-l="Forma">${g.estado === 'por_pagar' ? '<span class="tag tag-aviso">Por pagar</span>' : esc(g.forma_pago || '—')}</td>
      <td class="num fuerte" data-l="Monto">${fmt(g.monto)}</td>
      <td class="acciones">
        ${g.tiene_comprobante ? `<button class="icon-btn" data-ver="${g.id}" title="Ver comprobante" aria-label="Ver comprobante">📎</button>` : ''}
        ${editor ? `<button class="icon-btn" data-editar="${g.id}" title="Corregir gasto" aria-label="Corregir gasto">✎</button>` : ''}
        ${admin || (editor && g.capturado_por === yo) ? `<button class="icon-btn peligro" data-borrar="${g.id}" title="Eliminar gasto" aria-label="Eliminar gasto">✕</button>` : ''}
      </td></tr>`;
  }
  raiz.querySelector('#g-tfoot').innerHTML =
    `<tr><td colspan="6">${d.length} registro${d.length === 1 ? '' : 's'}</td><td class="num fuerte">${fmt(suma(d))}</td><td></td></tr>`;

  tbody.querySelectorAll('[data-raya]').forEach((tr) => tr.addEventListener('click', () => {
    const k = tr.dataset.raya; rayasAbiertas.has(k) ? rayasAbiertas.delete(k) : rayasAbiertas.add(k); pintarTabla();
  }));
  tbody.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => verComprobante(b.dataset.ver)));
  tbody.querySelectorAll('[data-borrar]').forEach((b) => b.addEventListener('click', () => borrar(b.dataset.borrar)));
  tbody.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () =>
    abrirFormulario(datos.find((g) => g.id === b.dataset.editar))));
}

// ================= POR PAGAR =================
function visibleEnFiltro(g) {
  if (f.centro === 'todos') return true;
  if (f.centro.startsWith('emp:')) return g.empresa_id === f.centro.slice(4);
  return g.centro_id === f.centro;
}

function pintarPorPagar() {
  const el = raiz.querySelector('#g-porpagar');
  const lista = porPagar.filter(visibleEnFiltro)
    .sort((a, b) => (a.fecha_vencimiento || '9999').localeCompare(b.fecha_vencimiento || '9999') || a.fecha.localeCompare(b.fecha));
  el.hidden = !lista.length;
  if (!lista.length) { el.innerHTML = ''; return; }
  const hoy = hoyISO();
  const vencidos = lista.filter((g) => g.fecha_vencimiento && g.fecha_vencimiento < hoy);
  const porProv = agrupar(lista, (g) => g.proveedor || 'Sin proveedor');
  el.innerHTML = `
    <div class="panel-head">
      <h3>Por pagar a proveedores · ${fmt(suma(lista))}</h3>
      <span class="sub-meta">${lista.length} pedido${lista.length === 1 ? '' : 's'}${vencidos.length ? ` · <b class="neg">${vencidos.length} vencido${vencidos.length === 1 ? '' : 's'}</b>` : ''}
        · ${porProv.slice(0, 3).map((p) => `${esc(p.k)} ${fmt(p.t)}`).join(' · ')}</span>
    </div>
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>Pedido</th><th>Vence</th><th>Centro</th><th>Concepto</th><th>Proveedor</th><th class="num">Monto</th><th></th></tr></thead>
      <tbody>${lista.map((g) => `<tr>
        <td class="mut nowrap" data-l="Pedido">${fmtFecha(g.fecha)}</td>
        <td class="nowrap ${g.fecha_vencimiento && g.fecha_vencimiento < hoy ? 'neg fuerte' : 'mut'}" data-l="Vence">${g.fecha_vencimiento ? fmtFecha(g.fecha_vencimiento) : '—'}</td>
        <td data-l="Centro"><span class="tag">${esc(centro(g.centro_id)?.nombre || '—')}</span></td>
        <td class="concepto" data-l="Concepto">${g.folio_factura ? `<span class="mut">Factura ${esc(g.folio_factura)} · </span>` : ''}${esc(g.concepto)}</td>
        <td class="mut corto" data-l="Proveedor">${esc(g.proveedor || '—')}</td>
        <td class="num fuerte" data-l="Monto">${fmt(g.monto)}</td>
        <td class="acciones">${tieneRol(['administracion', 'operacion']) ? `<button class="icon-btn" data-editar-pp="${g.id}" title="Corregir pedido" aria-label="Corregir pedido">✎</button>` : ''}<button class="btn btn-sm btn-primary" data-pagar="${g.id}" title="Marcar pagado">Pagar</button></td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  el.querySelectorAll('[data-pagar]').forEach((b) => b.addEventListener('click', () => marcarPagado(b.dataset.pagar)));
  el.querySelectorAll('[data-editar-pp]').forEach((b) => b.addEventListener('click', () =>
    abrirFormulario(porPagar.find((g) => g.id === b.dataset.editarPp))));
}

function marcarPagado(id) {
  const g = porPagar.find((x) => x.id === id);
  if (!g) return;
  const modal = abrirModal({
    titulo: 'Marcar como pagado',
    cuerpo: `
      <form id="mp" class="form" novalidate>
        <p><b>${esc(g.concepto)}</b>${g.proveedor ? ` · ${esc(g.proveedor)}` : ''}<br><span class="mut">${esc(centro(g.centro_id)?.nombre || '')} · pedido el ${fmtFecha(g.fecha)}</span></p>
        <div class="form-2">
          <label>Monto pagado<input type="number" name="monto" required min="0.01" step="0.01" inputmode="decimal" value="${Number(g.monto)}"></label>
          <label>Fecha de pago<input type="date" name="fecha_pago" required value="${hoyISO()}"></label>
        </div>
        <label>Forma de pago<select name="forma_pago">${FORMAS_PAGO.map((x) => `<option>${x}</option>`).join('')}</select></label>
        <label class="archivo">Factura o comprobante <small>(opcional)</small>
          <input type="file" name="archivo" accept="image/*,application/pdf">
          <span class="archivo-estado" id="mp-archivo">${g.tiene_comprobante ? 'Ya tiene un archivo; si subes otro, lo reemplaza' : 'Sin archivo'}</span>
        </label>
      </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar-btn>Cancelar</button><button class="btn btn-primary" id="mp-ok">Guardar pago</button>`,
  });
  modal.querySelector('[data-cerrar-btn]').addEventListener('click', cerrarModal);
  const form = modal.querySelector('#mp');
  let archivo = null;
  form.archivo.addEventListener('change', async () => {
    archivo = await leerArchivo(form.archivo.files[0], modal.querySelector('#mp-archivo'));
  });
  modal.querySelector('#mp-ok').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const monto = Number(form.monto.value);
    if (!(monto > 0)) return toast('El monto debe ser mayor a cero', true);
    if (!form.fecha_pago.value) return toast('Pon la fecha de pago', true);
    // Pago menor a la factura: queda como abono y la factura sigue por lo que falta
    if (monto < Number(g.monto) - 0.5) {
      if (!confirm(`Es menos que la factura (${fmt(g.monto)}). Se registra como abono y quedan ${fmt(Number(g.monto) - monto)} por pagar. ¿Continuar?`)) return;
      return aplicarPagoAFactura(g, { monto, fecha: form.fecha_pago.value, forma_pago: form.forma_pago.value }, archivo, btn);
    }
    btn.disabled = true; btn.textContent = 'Guardando…';
    try {
      const cambios = { estado: 'pagado', fecha_pago: form.fecha_pago.value, forma_pago: form.forma_pago.value,
                        monto: Math.round(monto * 100) / 100 };
      if (archivo) cambios.comprobante_path = await subirComprobante(archivo, form.fecha_pago.value);
      const { error } = await db().from('gastos').update(cambios).eq('id', id);
      if (error) throw error;
      cerrarModal(); toast('Pago registrado ✓'); cargar();
    } catch (e) {
      toast('No se pudo guardar: ' + (e.message || e), true);
      btn.disabled = false; btn.textContent = 'Guardar pago';
    }
  });
}

async function leerArchivo(file, lbl) {
  if (!file) { lbl.textContent = 'Sin archivo'; return null; }
  try {
    if (file.type === 'application/pdf') {
      if (file.size > 10 * 1024 * 1024) throw new Error('El PDF pesa más de 10 MB');
      lbl.textContent = '✓ ' + file.name;
      return { blob: file, nombre: file.name, tipo: 'application/pdf', ext: 'pdf' };
    }
    lbl.textContent = 'Procesando foto…';
    const r = { blob: await comprimirImagen(file), nombre: file.name, tipo: 'image/jpeg', ext: 'jpg' };
    lbl.textContent = '✓ ' + file.name;
    return r;
  } catch (e) { lbl.textContent = 'Sin archivo'; toast(e.message, true); return null; }
}

async function borrar(id) {
  const g = datos.find((x) => x.id === id);
  if (!confirm(`¿Eliminar "${g?.concepto}" por ${fmt(g?.monto)}?\nQueda registrado en la bitácora.`)) return;
  const { data, error } = await db().from('gastos').delete().eq('id', id).select('id');
  if (error) return toast('No se pudo eliminar: ' + error.message, true);
  if (!data?.length) return toast('No se pudo eliminar: solo puedes borrar los gastos que tú capturaste', true);
  datos = datos.filter((x) => x.id !== id);
  porPagar = porPagar.filter((x) => x.id !== id);
  pintar();
  toast('Gasto eliminado');
}

// ================= ALTA / CORRECCIÓN DE GASTO =================
// Sin argumento: gasto nuevo. Con un gasto: lo corrige (mismo registro; el cambio queda en la bitácora).
function abrirFormulario(g = null) {
  const centroInicial = g ? g.centro_id : (f.centro && !f.centro.startsWith('emp:') && f.centro !== 'todos' ? f.centro : '');
  const modal = abrirModal({
    titulo: g ? 'Corregir gasto' : 'Nuevo gasto',
    cuerpo: `
      <form id="gf" class="form" novalidate>
        <label class="archivo">¿Tienes el XML de la factura? <small>(opcional: llena los datos solo)</small>
          <input type="file" name="xml" accept=".xml,text/xml,application/xml">
          <span class="archivo-estado" id="gf-xml">Sin XML</span>
        </label>
        <fieldset class="opciones"><legend>¿Ya se pagó?</legend><div class="form-2">
          <label class="opcion opcion-linea"><input type="radio" name="estado" value="pagado" checked> Sí, ya se pagó</label>
          <label class="opcion opcion-linea"><input type="radio" name="estado" value="por_pagar"> No, es un pedido por pagar</label>
        </div></fieldset>
        <fieldset class="opciones"><legend>¿De qué centro es?</legend><div class="cx cx-form" id="gf-centros"></div>
          <select name="centro_id" required hidden>${opcionesCentro(false)}</select></fieldset>
        <div class="form-2">
          <label><span id="gf-lbl-fecha">Fecha</span><input type="date" name="fecha" required value="${hoyISO()}"></label>
          <label>Monto<input type="number" name="monto" required min="0.01" step="0.01" inputmode="decimal" placeholder="0.00"></label>
        </div>
        <label>Concepto<input name="concepto" required maxlength="200" placeholder="¿En qué se gastó?"></label>
        <div class="form-2">
          <label>Proveedor <small>(opcional)</small><input name="proveedor" maxlength="120"></label>
          <label>No. de factura <small>(opcional)</small><input name="folio_factura" maxlength="40" placeholder="ej. FE93721"></label>
        </div>
        <div class="form-2">
          <label>Categoría<select name="categoria">${Object.keys(CATEGORIAS).map((c) => `<option ${c === 'Otros' ? 'selected' : ''}>${c}</option>`).join('')}</select>
            <small class="sub" id="gf-cat-ayuda"></small></label>
          <label id="gf-forma">Forma de pago<select name="forma_pago">${FORMAS_PAGO.map((x) => `<option>${x}</option>`).join('')}</select></label>
          <label id="gf-vence" hidden>Vence <small>(opcional)</small><input type="date" name="fecha_vencimiento"></label>
        </div>
        <label>Notas <small>(opcional)</small><textarea name="notas" rows="2"></textarea></label>
        <label class="archivo">Comprobante <small>(foto o PDF)</small>
          <input type="file" name="archivo" accept="image/*,application/pdf" capture="environment">
          <span class="archivo-estado" id="gf-archivo">${g?.tiene_comprobante ? 'Ya tiene comprobante; si subes otro, lo reemplaza' : 'Sin comprobante'}</span>
        </label>
        <div id="gf-aviso" class="gf-aviso" hidden></div>
      </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar-btn>Cancelar</button>
          <button class="btn btn-primary" id="gf-guardar">${g ? 'Guardar cambios' : 'Guardar gasto'}</button>`,
  });
  const form = modal.querySelector('#gf');
  if (g) form.centro_id.innerHTML = opcionesCentro(false, g.centro_id);   // si el gasto viejo está en un centro oculto
  form.centro_id.value = centroInicial;
  const pintarCentrosForm = () => {
    const actual = form.centro_id.value, emps = empresasForm(), varias = emps.length > 1;
    modal.querySelector('#gf-centros').innerHTML = emps.map((e) => {
      const cs = [...form.centro_id.querySelectorAll('option')].filter((o) => o.value && centroForm(o.value)?.empresa_id === e.id);
      if (!cs.length) return '';
      return `<div class="cx-grupo">${varias ? `<span class="cx-eti" style="--e:${/medco/i.test(e.nombre) ? 'var(--medco)' : 'var(--treme)'}">${esc(e.nombre_corto)}</span>` : ''}
        ${cs.map((o) => `<button type="button" class="cx-chip ${o.value === actual ? 'activo' : ''}" data-fc="${o.value}"><span>${esc(o.textContent)}</span></button>`).join('')}</div>`;
    }).join('');
  };
  pintarCentrosForm();
  modal.querySelector('#gf-centros').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-fc]'); if (!b) return;
    form.centro_id.value = b.dataset.fc; form.centro_id.dispatchEvent(new Event('change', { bubbles: true })); pintarCentrosForm();
  });
  if (g) {
    form.querySelector(`input[name="estado"][value="${g.estado === 'por_pagar' ? 'por_pagar' : 'pagado'}"]`).checked = true;
    form.fecha.value = g.fecha;
    form.monto.value = Number(g.monto);
    form.concepto.value = g.concepto || '';
    form.proveedor.value = g.proveedor || '';
    form.folio_factura.value = g.folio_factura || '';
    form.categoria.value = CATEGORIAS[g.categoria] ? g.categoria : 'Otros';
    if (g.forma_pago && FORMAS_PAGO.includes(g.forma_pago)) form.forma_pago.value = g.forma_pago;
    form.fecha_vencimiento.value = g.fecha_vencimiento || '';
    form.notas.value = g.notas || '';
    form.archivo.removeAttribute('capture');
  }
  modal.querySelector('[data-cerrar-btn]').addEventListener('click', cerrarModal);
  const alCambiarEstado = () => {
    const pendiente = form.estado.value === 'por_pagar';
    modal.querySelector('#gf-forma').hidden = pendiente;
    modal.querySelector('#gf-vence').hidden = !pendiente;
    modal.querySelector('#gf-lbl-fecha').textContent = pendiente ? 'Fecha del pedido' : 'Fecha';
  };
  form.querySelectorAll('input[name="estado"]').forEach((r) => r.addEventListener('change', alCambiarEstado));
  alCambiarEstado();

  // Categoría: explica qué va en cada una y la sugiere según el proveedor (la que más se le ha puesto antes)
  const ayuda = () => { modal.querySelector('#gf-cat-ayuda').textContent = CATEGORIA_AYUDA[form.categoria.value] || ''; };
  let tocada = !!g;          // al corregir no se cambia la categoría sola
  form.categoria.addEventListener('change', () => { tocada = true; ayuda(); });
  ayuda();
  const historial = {}, nombres = {};
  const lista = document.createElement('datalist');
  lista.id = 'gf-provs'; form.appendChild(lista);
  form.proveedor.setAttribute('list', 'gf-provs');
  db().from('gastos').select('proveedor, categoria').not('proveedor', 'is', null).order('fecha', { ascending: false }).limit(1000)
    .then(({ data }) => {
      (data || []).forEach((g) => {
        const k = (g.proveedor || '').trim().toLowerCase();
        if (!k || !CATEGORIAS[g.categoria] || g.categoria === 'Nómina') return;
        nombres[k] = nombres[k] || g.proveedor.trim();
        (historial[k] = historial[k] || {})[g.categoria] = (historial[k][g.categoria] || 0) + 1;
      });
      lista.innerHTML = Object.values(nombres).sort((x, y) => x.localeCompare(y, 'es')).map((n) => `<option value="${esc(n)}">`).join('');
    });
  form.proveedor.addEventListener('change', () => {
    const h = historial[form.proveedor.value.trim().toLowerCase()];
    if (!h || tocada) return;
    form.categoria.value = Object.entries(h).sort((a, b) => b[1] - a[1])[0][0]; ayuda();
  });

  let archivo = null;          // { blob, nombre, tipo }
  form.archivo.addEventListener('change', async () => {
    const file = form.archivo.files[0];
    const lbl = modal.querySelector('#gf-archivo');
    archivo = null;
    if (!file) { lbl.textContent = 'Sin comprobante'; return; }
    try {
      if (file.type === 'application/pdf') {
        if (file.size > 10 * 1024 * 1024) throw new Error('El PDF pesa más de 10 MB');
        archivo = { blob: file, nombre: file.name, tipo: 'application/pdf', ext: 'pdf' };
      } else {
        lbl.textContent = 'Procesando foto…';
        archivo = { blob: await comprimirImagen(file), nombre: file.name, tipo: 'image/jpeg', ext: 'jpg' };
      }
      lbl.textContent = '✓ ' + file.name;
    } catch (e) { lbl.textContent = 'Sin comprobante'; toast(e.message, true); }
  });

  // XML de la factura (CFDI): llena proveedor, RFC, monto, fecha, número y concepto
  let cfdi = null;             // { uuid, rfc }
  form.xml.addEventListener('change', async () => {
    const lbl = modal.querySelector('#gf-xml'), file = form.xml.files[0];
    cfdi = null; lbl.textContent = 'Sin XML';
    if (!file) return;
    try {
      const x = leerCFDI(await file.text());
      if (x.tipo === 'P') throw new Error('Ese XML es un recibo de pago (complemento), no una factura');
      cfdi = { uuid: x.uuid, rfc: x.rfc };
      if (x.total) form.monto.value = x.total;
      if (x.fecha) form.fecha.value = x.fecha;
      if (x.emisor) { form.proveedor.value = x.emisor; form.proveedor.dispatchEvent(new Event('change')); }
      if (x.folio) form.folio_factura.value = x.folio;
      if (x.concepto && !form.concepto.value.trim()) form.concepto.value = x.concepto.slice(0, 200);
      lbl.textContent = `✓ Factura ${x.folio || ''} de ${x.emisor || x.rfc || 'proveedor'} por ${fmt(x.total)}`;
      modal.querySelector('#gf-aviso').hidden = true; confirmado = false;
    } catch (e) { toast(e.message || 'No se pudo leer el XML', true); form.xml.value = ''; }
  });

  // Antes de guardar uno nuevo se busca si ya existe (lo capturó otra persona, o es el pago de una factura por pagar)
  let confirmado = false;
  form.addEventListener('input', (ev) => { if (ev.target.name !== 'notas') { confirmado = false; } });
  const aviso = modal.querySelector('#gf-aviso');
  const mostrarAviso = (html) => { aviso.innerHTML = html; aviso.hidden = false; aviso.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };

  modal.querySelector('#gf-guardar').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const v = Object.fromEntries(new FormData(form));
    const monto = Number(v.monto);
    if (!v.centro_id) return toast('Elige el centro', true);
    if (!v.fecha) return toast('Pon la fecha', true);
    if (!(monto > 0)) return toast('El monto debe ser mayor a cero', true);
    if (!v.concepto.trim()) return toast('Escribe el concepto', true);

    if (!g && !confirmado) {
      btn.disabled = true; btn.textContent = 'Revisando…';
      let r;
      try { r = await buscarParecidos({ ...v, monto, cfdi }); }
      catch (e) { r = null; console.warn(e); }
      btn.disabled = false; btn.textContent = 'Guardar gasto';
      if (r?.misma) {
        return mostrarAviso(`<b>Esta factura ya está registrada.</b> No se vuelve a guardar.
          ${filaParecido(r.misma)}`);
      }
      if (r && (r.facturas.length || r.parecidos.length)) {
        confirmado = true;
        mostrarAviso(`
          ${r.facturas.length ? `<b>${esc(v.proveedor)} tiene ${r.facturas.length === 1 ? 'una factura' : r.facturas.length + ' facturas'} por pagar.</b>
            ¿Este pago es de alguna? Así no queda duplicado.
            ${r.facturas.map((x) => filaParecido(x, `<button type="button" class="btn btn-sm btn-primary" data-es-pago="${x.id}">Es el pago de esta</button>`)).join('')}` : ''}
          ${r.parecidos.length ? `<b>Ya hay ${r.parecidos.length === 1 ? 'un gasto' : r.parecidos.length + ' gastos'} por ${fmt(monto)} en esos días.</b> Revisa que no sea el mismo:
            ${r.parecidos.map((x) => filaParecido(x)).join('')}` : ''}
          <p class="mut">Si es otro gasto, toca <b>Guardar de todos modos</b>.</p>`);
        btn.textContent = 'Guardar de todos modos';
        aviso.querySelectorAll('[data-es-pago]').forEach((b) => b.addEventListener('click', () =>
          aplicarPagoAFactura(r.facturas.find((x) => x.id === b.dataset.esPago), { ...v, monto }, archivo, b)));
        return;
      }
    }

    btn.disabled = true; btn.textContent = 'Guardando…';
    try {
      const c = centroForm(v.centro_id);
      const pendiente = v.estado === 'por_pagar';
      const campos = {
        empresa_id: c.empresa_id, centro_id: c.id,
        fecha: v.fecha, monto: Math.round(monto * 100) / 100, concepto: v.concepto.trim(),
        proveedor: v.proveedor.trim() || null, categoria: v.categoria,
        estado: pendiente ? 'por_pagar' : 'pagado',
        forma_pago: pendiente ? null : v.forma_pago,
        fecha_vencimiento: pendiente ? (v.fecha_vencimiento || null) : null,
        folio_factura: v.folio_factura.trim() || null,
        notas: v.notas.trim() || null,
      };
      if (cfdi?.uuid) { campos.cfdi_uuid = cfdi.uuid; campos.rfc_emisor = cfdi.rfc || null; if (!g) campos.legacy_id = 'cfdi:' + cfdi.uuid; }
      if (pendiente) campos.fecha_pago = null;
      if (archivo) campos.comprobante_path = await subirComprobante(archivo, v.fecha);
      const { error } = g
        ? await db().from('gastos').update(campos).eq('id', g.id)
        : await db().from('gastos').insert({ ...campos, org_id: estado.miembro.org_id,
            comprobante_path: campos.comprobante_path || null, capturado_por: estado.miembro.nombre });
      if (error) throw error;
      cerrarModal();
      const otra = estado.foco && c.empresa_id !== estado.foco
        ? ` en ${empresasForm().find((e) => e.id === c.empresa_id)?.nombre_corto || 'la otra empresa'} (se ve en su sección de Gastos)` : '';
      toast((g ? 'Gasto corregido' : pendiente ? 'Pedido registrado como por pagar' : 'Gasto registrado') + otra + ' ✓');
      const fd = new Date(v.fecha + 'T12:00:00');
      if (fd.getMonth() !== f.mes || fd.getFullYear() !== f.anio) { f.mes = fd.getMonth(); f.anio = fd.getFullYear(); render(raiz); }
      else cargar();
    } catch (e) {
      toast('No se pudo guardar: ' + (e.message || e), true);
      btn.disabled = false; btn.textContent = g ? 'Guardar cambios' : 'Guardar gasto';
    }
  });
}

async function subirComprobante({ blob, tipo, ext }, fecha) {
  const ruta = `app/${estado.miembro.org_id}/${fecha.slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET_COMPROBANTES).upload(ruta, blob, { contentType: tipo, upsert: false });
  if (!error) return sb.storage.from(BUCKET_COMPROBANTES).getPublicUrl(ruta).data.publicUrl;
  // Si el almacenamiento rechaza la subida, se guarda dentro del registro (como hacía el Centro de Control)
  console.warn('Subida a almacenamiento falló, se guarda en la base:', error.message);
  return blobADataURL(blob);
}

// ================= FACTURAS: XML y duplicados =================
function leerCFDI(texto) {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const porNombre = (n) => [...doc.getElementsByTagName('*')].filter((e) => e.localName === n);
  const comp = porNombre('Comprobante')[0];
  if (!comp) throw new Error('El archivo no parece una factura electrónica (CFDI)');
  const at = (el, k) => el?.getAttribute(k) || el?.getAttribute(k.toLowerCase()) || '';
  const emisor = porNombre('Emisor')[0], timbre = porNombre('TimbreFiscalDigital')[0];
  const conceptos = porNombre('Concepto').map((c) => at(c, 'Descripcion').trim()).filter(Boolean);
  const nombre = at(emisor, 'Nombre').trim();
  return {
    tipo: at(comp, 'TipoDeComprobante'),
    total: Number(at(comp, 'Total')) || 0,
    fecha: at(comp, 'Fecha').slice(0, 10),
    folio: (at(comp, 'Serie') + at(comp, 'Folio')).trim(),
    emisor: nombre ? nombre.toLowerCase().replace(/(^|[\s.,])\S/g, (m) => m.toUpperCase()).replace(/\b(S\.?a\.? De C\.?v\.?|Sa De Cv)\b/gi, '').replace(/[\s,]+$/, '') : '',
    rfc: at(emisor, 'Rfc').toUpperCase(),
    uuid: at(timbre, 'UUID').toUpperCase(),
    concepto: conceptos.slice(0, 3).join(', ') + (conceptos.length > 3 ? '…' : ''),
  };
}

// Las dos empresas: a veces uno lo captura en Treme y otro en MEDCO
const ambas = () => sb.schema('app');
const mismoProveedor = (a, b) => {
  const x = normalizar(a), y = normalizar(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const p1 = x.split(/\s+/)[0], p2 = y.split(/\s+/)[0];
  return p1.length >= 4 && p1 === p2;
};
const masDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

async function buscarParecidos(v) {
  const cols = 'id, fecha, monto, concepto, proveedor, centro_id, estado, capturado_por, folio_factura, cfdi_uuid, rfc_emisor';
  // 1) La misma factura: mismo UUID, o mismo proveedor y número
  if (v.cfdi?.uuid) {
    const { data } = await ambas().from('gastos').select(cols).or(`cfdi_uuid.ilike.${v.cfdi.uuid},legacy_id.ilike.cfdi:${v.cfdi.uuid}`).limit(1);
    if (data?.length) return { misma: data[0] };
  }
  const folio = (v.folio_factura || '').trim();
  if (folio) {
    const { data } = await ambas().from('gastos').select(cols).ilike('folio_factura', folio).limit(20);
    const m = (data || []).find((x) => mismoProveedor(x.proveedor, v.proveedor) || (v.cfdi?.rfc && x.rfc_emisor === v.cfdi.rfc));
    if (m) return { misma: m };
  }
  // 2) Si es un pago: facturas por pagar de ese proveedor
  let facturas = [];
  if (v.estado !== 'por_pagar' && v.proveedor.trim()) {
    const { data } = await ambas().from('gastos').select(cols).eq('estado', 'por_pagar').order('fecha');
    facturas = (data || []).filter((x) => mismoProveedor(x.proveedor, v.proveedor) || (v.cfdi?.rfc && x.rfc_emisor === v.cfdi.rfc));
  }
  // 3) Mismo monto en ±10 días (cualquier centro: a veces cada quien lo pone en uno distinto)
  const { data: mm } = await ambas().from('gastos').select(cols).eq('monto', Math.round(v.monto * 100) / 100)
    .gte('fecha', masDias(v.fecha, -10)).lte('fecha', masDias(v.fecha, 10)).limit(10);
  const parecidos = (mm || []).filter((x) => !facturas.some((y) => y.id === x.id));
  return { misma: null, facturas, parecidos };
}

function filaParecido(x, boton = '') {
  return `<div class="gf-par"><div><b>${fmt(x.monto)}</b> · ${fmtFecha(x.fecha)} · ${esc((estado.todosCentros || estado.centros).find((c) => c.id === x.centro_id)?.nombre || '')}
    ${x.estado === 'por_pagar' ? '<span class="tag tag-aviso">Por pagar</span>' : ''}<br>
    <span class="mut">${esc(x.proveedor || '')}${x.folio_factura ? ` · Factura ${esc(x.folio_factura)}` : ''} · ${esc(x.concepto || '')}
    ${x.capturado_por ? ` · lo capturó ${esc(x.capturado_por)}` : ''}</span></div>${boton}</div>`;
}

// El pago que se está capturando corresponde a una factura por pagar: se marca pagada (o se abona) en vez de crear otro gasto
async function aplicarPagoAFactura(fac, v, archivo, btn) {
  btn.disabled = true; btn.textContent = 'Guardando…';
  try {
    const pago = Math.round(v.monto * 100) / 100, saldo = Number(fac.monto);
    const comprobante = archivo ? await subirComprobante(archivo, v.fecha) : null;
    if (pago >= saldo - 0.5) {
      const cambios = { estado: 'pagado', fecha_pago: v.fecha, forma_pago: v.forma_pago, monto: pago };
      if (comprobante) cambios.comprobante_path = comprobante;
      const { error } = await ambas().from('gastos').update(cambios).eq('id', fac.id);
      if (error) throw error;
      toast('Factura marcada como pagada ✓');
    } else {
      // Pago parcial: un gasto por el pago y la factura queda por lo que falta
      const { data: orig, error: e0 } = await ambas().from('gastos').select('org_id, empresa_id, centro_id, categoria, proveedor, concepto, folio_factura').eq('id', fac.id).single();
      if (e0) throw e0;
      const { error: e1 } = await ambas().from('gastos').insert({ ...orig, fecha: v.fecha, fecha_pago: v.fecha, monto: pago, estado: 'pagado',
        forma_pago: v.forma_pago, concepto: `Abono a factura${orig.folio_factura ? ' ' + orig.folio_factura : ''} · ${orig.concepto}`.slice(0, 200),
        notas: v.notas?.trim() || null, comprobante_path: comprobante, capturado_por: estado.miembro.nombre });
      if (e1) throw e1;
      const { error: e2 } = await ambas().from('gastos').update({ monto: Math.round((saldo - pago) * 100) / 100 }).eq('id', fac.id);
      if (e2) throw e2;
      toast(`Abono registrado ✓ Falta ${fmt(saldo - pago)} de esa factura`);
    }
    cerrarModal(); cargar();
  } catch (e) {
    toast('No se pudo guardar: ' + (e.message || e), true);
    btn.disabled = false; btn.textContent = btn.id === 'mp-ok' ? 'Guardar pago' : 'Es el pago de esta';
  }
}
