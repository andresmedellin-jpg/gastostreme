// Registro de asistencia · la pantalla del guardia de planta baja (Gabriel, Torre Elysium; 22/12/2026).
// SOLO entradas y salidas del personal del edificio. La hora la pone el servidor y una hora ya registrada no se cambia
// desde aquí: se corrige en Torre Elysium → Equipo → Asistencia. Todo pasa por app.checador_lista / app.checador_marcar (0053).
import { db, esc, toast } from '../lib.js';
import { avatar, hhmm } from './equipo.js';

const ZONA = 'America/Monterrey';
const hora = (ts) => new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });
const AUSENTE = { falta: 'Falta', permiso: 'Permiso', vacaciones: 'Vacaciones', incapacidad: 'Incapacidad' };
let raiz, lista = [], confirmando = null, reloj = null, ocupado = false;

export async function render(view) {
  raiz = view; confirmando = null; ocupado = false; lista = [];
  document.getElementById('page-actions').innerHTML = '';
  await cargar();
  clearInterval(reloj);
  reloj = setInterval(refrescar, 60e3);
}
// Al volver a abrir el celular (o cada minuto) se actualiza sola; así también cambia de día
function refrescar() {
  if (!raiz?.isConnected) return clearInterval(reloj);
  if (!document.hidden && !confirmando && !ocupado) cargar();
}
document.addEventListener('visibilitychange', refrescar);

async function cargar(callado = false) {
  const caja = raiz;
  const { data, error } = await db().rpc('checador_lista');
  if (caja !== raiz) return;
  if (error) {
    if (lista.length) return callado === true || toast('Sin conexión. Revise su internet.', true);
    caja.innerHTML = '<div class="vacio">No se pudo cargar la lista. Revise su conexión.<br><button class="btn btn-primary" id="ck-re">Reintentar</button></div>';
    caja.querySelector('#ck-re').addEventListener('click', cargar);
    return;
  }
  lista = data || [];
  if (!confirmando) pintar();
}

function grupoDe(e) {
  if (AUSENTE[e.estado]) return 'ausente';
  if (e.salida) return 'salio';
  if (e.entrada) return 'dentro';
  return e.descansa ? 'ausente' : 'falta';
}
const GRUPOS = [['falta', 'Por llegar'], ['dentro', 'En el edificio'], ['salio', 'Ya salieron'], ['ausente', 'Descansan o ausentes']];

function pintar() {
  const de = (g) => lista.filter((e) => grupoDe(e) === g)
    .sort((a, b) => String(a.hora_ini).localeCompare(String(b.hora_ini)) || a.nombre.localeCompare(b.nombre, 'es'));
  raiz.innerHTML = `<div class="ck">
    <div class="ck-cifras"><div><b>${de('dentro').length}</b><span>En el edificio</span></div><div><b>${de('falta').length}</b><span>Por llegar</span></div></div>
    ${lista.length ? GRUPOS.map(([g, t]) => (de(g).length ? `<section class="ck-grupo"><h3>${t}</h3>${de(g).map(fila).join('')}</section>` : '')).join('')
      : '<div class="vacio">No hay personal registrado en este edificio.</div>'}
    <p class="ck-pie">La hora se registra automáticamente. Si hubo un error, avise a la administración.</p></div>`;
  raiz.querySelectorAll('[data-pedir]').forEach((b) => b.addEventListener('click', () => {
    const [id, accion] = b.dataset.pedir.split('|'); confirmando = { id, accion }; pintar();
    raiz.querySelector('[data-si]')?.focus({ preventScroll: true });
  }));
  raiz.querySelector('[data-no]')?.addEventListener('click', () => { confirmando = null; pintar(); });
  raiz.querySelector('[data-si]')?.addEventListener('click', marcar);
}

function fila(e) {
  const g = grupoDe(e), pide = confirmando?.id === e.empleado_id;
  const horas = [e.entrada && `Entró ${hora(e.entrada)}`, e.salida && `Salió ${hora(e.salida)}`].filter(Boolean).join(' · ');
  const linea = horas || AUSENTE[e.estado] || (e.descansa ? 'Hoy descansa' : `Horario ${hhmm(e.hora_ini)} a ${hhmm(e.hora_fin)}`);
  const boton = (accion, txt, cls) => `<button class="ck-btn ${cls}" data-pedir="${e.empleado_id}|${accion}">${txt}</button>`;
  const botones = AUSENTE[e.estado] || e.salida ? ''
    : e.entrada ? boton('salida', 'Salió', 'sal')
      // pasada la mitad del turno sin entrada registrada: también se puede registrar solo la salida
      : boton('entrada', 'Llegó', e.descansa ? 'sal' : 'ent') + (e.a_medio_turno && !e.descansa ? boton('salida', 'Salió', 'sal') : '');
  return `<div class="ck-fila ${g}${pide ? ' pide' : ''}">
    ${avatar(e.nombre)}<div class="ck-quien"><strong>${esc(e.nombre)}</strong><small>${esc(e.puesto || '')}</small><span>${esc(linea)}</span></div>
    ${pide ? `<div class="ck-conf"><p>¿Registrar la <b>${confirmando.accion}</b> de ${esc(e.nombre)} en este momento?</p>
      <button class="ck-btn sal" data-no>Cancelar</button><button class="ck-btn ent" data-si>Sí, registrar</button></div>`
      : `<div class="ck-bot">${botones}</div>`}</div>`;
}

async function marcar(ev) {
  if (ocupado) return;
  const { id, accion } = confirmando, e = lista.find((x) => x.empleado_id === id);
  ocupado = true; ev.currentTarget.disabled = true; ev.currentTarget.textContent = 'Guardando…';
  let error;
  try { ({ error } = await db().rpc('checador_marcar', { p_empleado: id, p_accion: accion })); } catch (x) { error = x; }
  ocupado = false; confirmando = null;
  pintar();
  await cargar(true);
  if (error) toast(/fetch|network|load failed/i.test(error.message) ? 'No se guardó: sin conexión. Intente de nuevo.' : `No se guardó: ${error.message}`, true);
  else { navigator.vibrate?.(60); toast(`${accion === 'entrada' ? 'Entrada' : 'Salida'} de ${e?.nombre || ''} registrada ✓`); }
}
