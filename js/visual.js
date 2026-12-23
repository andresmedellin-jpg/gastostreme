// Aspecto visual común (15/12/2026, Andrés: "menos palabras, más visual").
// Toda tarjeta de cifra (.kpi, y las tiras de Rentas, Nómina y Patrimonio) de cualquier sección recibe, sola, un ícono según su tema, un color según si el dinero
// entra, sale o está pendiente. Las cifras SIEMPRE van exactas, con centavos (23/12/2026, Andrés: "que siempre sean números exactos en todo").
// Para que una tarjeta no cambie: data-v="no".
import { ico } from './iconos.js';

const sinAcentos = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Tema → ícono (gana la primera que coincide)
const ICONOS = [
  [/vencid|urgente|atencion/, 'alert-triangle'],
  [/aguinaldo/, 'gift'], [/vacacion/, 'beach'], [/prestamo/, 'wallet'],
  [/renta|inquilin|contrato/, 'key'], [/luz|cfe|medidor/, 'bolt'], [/mantenimiento|cuota/, 'tool'],
  [/nomina|raya|sueldo|personal|emplead|personas|plantilla|asistencia|llegaron|faltaron/, 'users'],
  [/deuda|pasivo|credito|intereses/, 'credit-card'],
  [/valor|patrimonio|inmueble|activo/, 'building-bank'],
  [/unidad|depart|local|edificio|ocupacion/, 'building'],
  [/prospect|contacto|lead/, 'filter'], [/calificad/, 'user-check'], [/ganad|vendid|venta/, 'circle-check'], [/cotiza/, 'file-text'],
  [/publicidad|inversion|anuncio/, 'speakerphone'], [/costo por/, 'coins'],
  [/material|existenc|bodega|herramient|producto|inventario/, 'package'], [/prestad/, 'arrows-exchange'],
  [/\bobras?\b|construccion/, 'crane'],
  [/utilidad|margen|rendimiento/, 'trending-up'],
  [/proveedor|pedido|factura|por pagar/, 'receipt'],
  [/categoria/, 'chart-pie'], [/empresa/, 'building'],
  [/tiempo|respuesta|hora|dias/, 'clock'],
  [/banco|deposito|retiro|movimiento|traspaso/, 'building-bank'], [/conciliad|cuadran/, 'checks'],
  [/pagaron|pagad|cobrad|al corriente|liquidad/, 'circle-check'],
  [/faltan|por cobrar|pendiente|deben|adeudo|atrasad|sin pagar|te deben/, 'hourglass'],
  [/ingreso|entro|recibido|cobro/, 'arrow-down-left'],
  [/gasto|egreso|salio|total del mes/, 'arrow-up-right'],
];
// Dinero: verde entra, rojo sale, ámbar pendiente, rojo fuerte lo vencido
const TONOS = [
  [/^rentas de|raya de|esperad|^valor|por empresa/, ''],          // lo esperado o el total: sin color
  [/vencid/, 'alerta'],
  [/falta|por cobrar|pendiente|deben|adeudo|atrasad|sin pagar|te deben|por pagar/, 'pend'],
  [/gasto|egreso|salio|ya pagado|costo|deuda|pasivo|nomina|raya|total del mes|inversion|entregado/, 'sale'],
  [/ingreso|entro|cobrad|cobro|pagos del mes|recibido|renta mensual|vendid|ganad|utilidad|rendimiento/, 'entra'],
];

const MONEDA = /^\s*-?\$\s?[\d,]+(\.\d{1,2})?\s*$/;

const TARJETAS = '.kpi, .rt-c, .ry-cifra, .vc-cifra, .pz-m, .pz-neto';

function mejorar(k) {
  if (k.dataset.v) return;
  k.dataset.v = '1';
  k.classList.add('vis');
  const eti = k.querySelector(':scope > span'), cifra = k.querySelector(':scope > strong');
  if (!eti) return;
  const texto = sinAcentos(eti.textContent);
  const icono = ICONOS.find(([re]) => re.test(texto))?.[1];
  if (icono && !eti.querySelector('.ico')) eti.insertAdjacentHTML('afterbegin', `<i class="kpi-ico">${ico(icono, 15)}</i>`);
  if (!cifra || cifra.children.length) return;
  const txt = cifra.textContent;
  if (MONEDA.test(txt)) {
    const n = Number(txt.replace(/[^\d.-]/g, ''));
    const tono = TONOS.find(([re]) => re.test(texto))?.[1];  // '' = sin color
    if (tono && n !== 0) k.dataset.tono = tono;
  }
}

export function iniciarVisual(raiz = document.body) {
  const pasar = () => raiz.querySelectorAll(TARJETAS.split(', ').map((c) => c + ':not([data-v])').join(', ')).forEach(mejorar);
  pasar();
  new MutationObserver(pasar).observe(raiz, { childList: true, subtree: true });
}
