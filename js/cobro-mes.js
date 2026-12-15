// Tarjetas "cuánto llevo cobrado este mes" de mantenimiento y luz de un edificio (25/11/2026, petición de Andrés).
// Las usan Cobranza → Pagos del mes (para cambiar entre mantenimiento y luz) y el Resumen (acceso directo a Elysium).
import { fmt, esc } from './lib.js';
import { ico } from './iconos.js';
import { fmtK } from './visual.js';

// Anillo de avance (15/12/2026: más visual, menos texto)
const anillo = (pct, color) => { const r = 30, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return `<svg class="cbm-anillo" viewBox="0 0 76 76" width="76" height="76" role="img" aria-label="${v}% cobrado">
    <circle cx="38" cy="38" r="${r}" fill="none" stroke="#EFEDE7" stroke-width="8"/>
    <circle cx="38" cy="38" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 38 38)"/>
    <text x="38" y="43" text-anchor="middle" font-size="16" font-weight="600" fill="#101216">${v}%</text></svg>`; };
const ICO = { mantenimiento: 'tool', luz: 'bolt' };
const COLOR = { mantenimiento: '#8B1A1A', luz: '#C9A227' };

// Cifras de un concepto en un mes. filas: [{ cuota (número), exento (bool), pagado (número del mes) }]
// Igual que la cobranza: una unidad está pagada en el mes si tiene al menos un pago.
export function cifrasMes(filas) {
  const cobran = filas.filter((r) => !r.exento);
  const pagaron = cobran.filter((r) => r.pagado > 0).length;
  const esperado = cobran.reduce((s, r) => s + r.cuota, 0);
  const cobrado = filas.reduce((s, r) => s + r.pagado, 0);
  const pendiente = cobran.filter((r) => !(r.pagado > 0)).reduce((s, r) => s + r.cuota, 0);
  return { n: cobran.length, pagaron, faltan: cobran.length - pagaron, esperado, cobrado, pendiente,
    pct: esperado ? Math.min(100, Math.round(cobrado / esperado * 100)) : 0 };
}

const TITULO = { mantenimiento: 'Mantenimiento', luz: 'Luz (CFE)' };

// conceptos: { mantenimiento: cifras, luz: cifras }. destino(k): { href } o { data } para cada tarjeta.
export function tarjetasCobro({ conceptos, periodo, activo = '', destino }) {
  const ks = Object.keys(conceptos);
  const tot = ks.reduce((t, k) => ({ esperado: t.esperado + conceptos[k].esperado, cobrado: t.cobrado + conceptos[k].cobrado,
    pendiente: t.pendiente + conceptos[k].pendiente }), { esperado: 0, cobrado: 0, pendiente: 0 });
  const tarjeta = (k) => {
    const c = conceptos[k], d = destino(k);
    const tag = d.href ? 'a' : 'button';
    const attr = d.href ? `href="${esc(d.href)}"` : `type="button" data-conc="${k}"`;
    return `<${tag} class="cbm-c cbm-v ${k === activo ? 'activo' : ''}" ${attr} aria-pressed="${k === activo}">
      ${anillo(c.pct, COLOR[k] || '#101216')}
      <span class="cbm-datos">
        <span class="cbm-eti">${ico(ICO[k] || 'coins', 15)}${TITULO[k]} · ${esc(periodo)}</span>
        <strong title="${fmt(c.cobrado)} de ${fmt(c.esperado)}">${fmtK(c.cobrado)} <small>de ${fmtK(c.esperado)}</small></strong>
        <small>${ico('circle-check', 14)} <b>${c.pagaron}</b>/${c.n}${c.faltan ? ` · ${ico('hourglass', 14)} <b class="neg">${fmtK(c.pendiente)}</b>` : ''}</small>
      </span>
    </${tag}>`;
  };
  const pctT = tot.esperado ? Math.min(100, Math.round(tot.cobrado / tot.esperado * 100)) : 0;
  return `<div class="cbm ${ks.length > 1 ? '' : 'uno'}">
    ${ks.map(tarjeta).join('')}
    ${ks.length > 1 ? `<div class="cbm-c cbm-v cbm-total">
      ${anillo(pctT, '#101216')}
      <span class="cbm-datos">
        <span class="cbm-eti">${ico('coins', 15)}Total del mes</span>
        <strong title="${fmt(tot.cobrado)} de ${fmt(tot.esperado)}">${fmtK(tot.cobrado)} <small>de ${fmtK(tot.esperado)}</small></strong>
        <small>${ico('hourglass', 14)} <b class="${tot.pendiente ? 'neg' : ''}">${fmtK(tot.pendiente)}</b> por cobrar</small>
      </span>
    </div>` : ''}
  </div>`;
}
