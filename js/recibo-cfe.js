// Recibo de la aportación extraordinaria CFE de Torre Elysium (formato Treme). Lo usan "Aportación CFE" (Torre Elysium)
// y el botón "Recibo" de Inicio cuando el ingreso es de esa categoría, para que siempre salga igual.
import { pintarRecibo, abrirVentanaRecibo } from './recibo.js';
export { abrirVentanaRecibo };

export const CFE = {
  meta: 500000, unidades: 109, cuota: 4587.16,
  concepto: 'Aportación extraordinaria CFE', categoria: 'Aportación CFE',
  referencia: 'Oficio OPS-045/2026 · Expediente ESP-055/2026 · Factibilidad 00003545/2026',
};

const nombreUnidad = (u) => {
  if (!u) return '';
  const t = { local: 'Local', oficina: 'Oficina', depto: 'Departamento', loft: 'Loft' }[u.tipo] || 'Unidad';
  return `${t} ${u.identificador}`;
};
export { nombreUnidad };

const fmtMx = (n) => '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const IVA_CFE = 0.16;
// Parte de IVA de un pago que ya lo incluye (redondeado a centavos)
export const ivaDe = (total) => Math.round((total - total / (1 + IVA_CFE)) * 100) / 100;

// d = { folio, fecha, monto (lo que pagó, con IVA si aplica), iva (parte de IVA, 0 si no), cliente, forma, detallePago, unidad: { tipo, identificador } }
export function reciboCFE(w, d) {
  const iva = Math.round(Number(d.iva || 0) * 100) / 100;
  const base = Math.round((Number(d.monto) - iva) * 100) / 100;
  const unidad = nombreUnidad(d.unidad);
  const lugar = [unidad, 'Torre Elysium'].filter(Boolean).join(', ');
  return pintarRecibo(w, {
    titulo: `Recibo ${d.folio || ''} · ${d.cliente || ''}`, folio: d.folio, fecha: d.fecha,
    info: [
      ['Recibí de', d.cliente || '—'], ['Unidad', lugar], ['Concepto', CFE.concepto], ['Referencia CFE', CFE.referencia],
      ['Recibido por', 'Administración — Grupo Inmobiliario Treme'],
      ['Método de pago', [d.forma, d.detallePago].filter(Boolean).join(' · ') || '—'],
    ],
    lineas: [{ concepto: CFE.concepto, detalle: `Parte proporcional de la aportación total de $500,000.00 entre las ${CFE.unidades} unidades (10 kW por unidad)`,
      cantidad: 1, precio: base, subtotal: base }],
    total: d.monto, subtotal: base, moneda: 'MXN', ivaTexto: iva > 0 ? `${fmtMx(iva)} (16 %)` : 'No aplica',
    aviso: `Este recibo ampara el pago de la aportación extraordinaria correspondiente ${unidad ? `a ${lugar}` : 'a Torre Elysium'} para el cierre del convenio `
      + `de servicios eléctricos individuales ante CFE, recibido de ${d.cliente || 'el propietario'}. Las fechas de instalación de los medidores se comunicarán una vez firmado el convenio.`,
    pie: 'Torre Elysium, Av. Fundadores 105, Col. Lomas de Montecristo, C.P. 64909, Monterrey, N.L. • Este recibo es comprobante de pago válido • Consérvelo para sus registros',
  });
}
