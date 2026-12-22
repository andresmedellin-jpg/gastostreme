import { ico, hayIcono } from './iconos.js';
// Configuración pública. La llave "publishable" está hecha para ir en el navegador:
// lo que protege los datos son los permisos por usuario (RLS) en la base, no esta llave.
// Unaria: cada cliente entra por su carpeta (app.medco.mx/<cliente>/), que carga clientes/<cliente>.js y define
// window.__CLIENTE con SU base de datos y su marca. Sin cliente, es la instalación de Treme / MEDCO, igual que siempre.
export const CLIENTE = window.__CLIENTE || null;
export const SUPABASE_URL = CLIENTE ? CLIENTE.supabaseUrl : 'https://mqzuaxxnidaokhdqcurm.supabase.co';
export const SUPABASE_KEY = CLIENTE ? CLIENTE.supabaseKey : 'sb_publishable_y1lW-QidgXb4LoVtqoC2rw_5Oj4GpKJ';
export const ESQUEMA = 'app';
export const BUCKET_COMPROBANTES = 'comprobantes';

// Íconos de línea (heredan el color del texto)
const svg = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  inicio:     svg('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  reportes:   svg('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
  gastos:     svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  cobranza:   svg('<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4"/>'),
  plaza:      svg('<path d="M4 9h16l-1.5-5h-13z"/><path d="M5 9v11h14V9M10 20v-5h4v5"/>'),
  rentas:     svg('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2 2M15 8l2 2"/>'),
  patrimonio: svg('<path d="M3 21h18M5 21V10M19 21V10M9.5 21V10M14.5 21V10M2 10l10-6 10 6z"/>'),
  obras:      svg('<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 7v4M9 8.5v2.5M15 8.5v2.5"/><path d="M4 21h16"/>'),
  personal:   svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'),
  usuarios:   svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  nomina:     svg('<rect x="3" y="6" width="18" height="12" rx="1"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>'),
  asistencia: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>'),
  tareas:     svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>'),
  rondin:     svg('<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>'),
  incidencias: svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/>'),
  vacaciones: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  medidor:    svg('<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M8 21h8"/>'),
  lecturaqr:  svg('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>'),
  turno:      svg('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4M9 8.5l2 2 4-4"/>'),
  importar:   svg('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>'),
  prestamos:  svg('<path d="M3 10h18M5 10V20M19 10V20M9.5 10V20M14.5 10V20M2 21h20M12 3l9 5H3z"/>'),
  empleados:  svg('<rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0M15 10h3M15 14h3"/>'),
  pedidos:    svg('<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0M9.5 12h5"/>'),
  bodegas:    svg('<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8M7 17h10"/>'),
  inventario: svg('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
  cotizaciones: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 12h6M10 16h6M4 7v14h10" opacity=".9"/>'),
  prospectos: svg('<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>'),
  banco:      svg('<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'),
};

// Marca de la plataforma. Por omisión, Treme / MEDCO. Otra instalación (o el demo, con ?demo) la cambia
// definiendo window.__MARCA antes de cargar la app: nombre, logos, color, módulos visibles y títulos.
// Lo que trae un cliente de Unaria si su archivo no dice otra cosa (sin nada de Treme / MEDCO)
const BASE_CLIENTE = CLIENTE && {
  nombre: `${CLIENTE.nombre} · Unaria`, marca: [CLIENTE.nombre], logos: [], color: '#1f4e79',
  modulos: ['inicio', 'gastos', 'patrimonio', 'nomina', 'asistencia', 'empleados', 'vacaciones', 'prestamos', 'importar', 'usuarios'],
  titulos: {}, reciboEmpresa: CLIENTE.nombre, dominioUsuarios: '@usuarios.unaria.mx', producto: 'Unaria',
  categorias: { 'Compras y mercancía': '📦', 'Material y refacciones': '🔩', 'Nómina': '👷', 'Seguro social e ISN': '🏥', 'Renta': '🏢',
    'Luz': '⚡', 'Agua': '💧', 'Gas': '🔥', 'Teléfono e internet': '📶', 'Gasolina': '⛽', 'Vehículos': '🚗', 'Mantenimiento': '🔧',
    'Limpieza': '🧹', 'Seguridad': '🔒', 'Publicidad': '📣', 'Administración': '📋', 'Impuestos': '🧾', 'Intereses y comisiones': '🏦', 'Otros': '📌' },
  ayuda: { 'Compras y mercancía': 'Lo que se compra para revender', 'Material y refacciones': 'Material, refacciones y consumibles de trabajo',
    'Nómina': 'Sueldos, vacaciones, aguinaldo', 'Seguro social e ISN': 'IMSS, Infonavit e impuesto sobre nómina', 'Renta': 'Renta de oficina, bodega o local',
    'Luz': 'Recibos de CFE', 'Agua': 'Agua y Drenaje', 'Gas': 'Gas natural o LP', 'Teléfono e internet': 'Celulares e internet',
    'Gasolina': 'Gasolina y diésel', 'Vehículos': 'Servicio, llantas y refacciones de vehículos', 'Mantenimiento': 'Reparaciones y mantenimiento',
    'Limpieza': 'Productos y servicios de limpieza', 'Seguridad': 'Vigilancia, cámaras, cerrajería', 'Publicidad': 'Google, Meta, letreros, impresos',
    'Administración': 'Papelería, software, contador, trámites', 'Impuestos': 'Predial y otros impuestos que no son de nómina',
    'Intereses y comisiones': 'Intereses de créditos y comisiones bancarias', 'Otros': 'Solo si no cabe en ninguna de las anteriores' },
  prospectos: { negocio: CLIENTE.nombre, empresaCorta: CLIENTE.nombre, sitio: 'la página y los anuncios',
    tipos: ['Producto', 'Servicio', 'Cotización', 'Otro'], campoTipo: 'Necesita', columnaTipo: 'Necesita', terreno: null,
    campoM2: 'Cantidad', sufijoM2: '', ganados: 'Ventas ganadas', montoGanado: 'Monto vendido', seVuelve: 'se vuelva venta',
    saludo: (n) => `Hola ${n}, te escribe ${CLIENTE.nombre}. Recibimos tu solicitud. ¿Tienes unos minutos para platicar?` },
};
export const MARCA = Object.assign(BASE_CLIENTE || {
  nombre: 'Treme / MEDCO',                         // título de la pestaña
  marca: ['Treme', 'MEDCO'],                       // texto del menú (separado por una diagonal roja)
  logos: [{ src: 'img/logo-treme.png', alt: 'Treme Grupo Inmobiliario', clase: 'logo-treme' },
          { src: 'img/logo-medco.png', alt: 'MEDCO Construcciones', clase: 'logo-medco' }],
  color: null,                                     // color principal; null = rojo Treme
  modulos: null,                                   // lista de ids visibles; null = todos los "listo"
  titulos: {},                                     // { obras: 'Proyectos y servicios', … }
  demo: false,
}, CLIENTE?.marca || {}, window.__MARCA || {});

// Módulos de la plataforma, en el orden y grupo del menú, y qué roles los ven.
export const MODULOS = [
  { id: 'inicio',     grupo: 'Dirección', titulo: 'Resumen ejecutivo',           icono: ICONOS.inicio,     roles: ['dueno','administracion'], listo: true },
  { id: 'reportes',   grupo: 'Dirección', titulo: 'Reporte mensual',  icono: ICONOS.reportes,   roles: ['dueno','administracion'], listo: true },
  { id: 'gastos',     grupo: 'Finanzas',  titulo: 'Gastos',           icono: ICONOS.gastos,     roles: ['dueno','administracion','operacion'], listo: true },
  // Cobranza de mantenimiento y luz: Torre Elysium (cobranza) y las plazas comerciales (plazas) usan el mismo módulo; centros dice cuáles ve cada uno
  { id: 'cobranza',   grupo: 'Finanzas',  titulo: 'Cobranza Elysium', icono: ICONOS.cobranza,   roles: ['dueno','administracion','cobranza'], listo: true, centros: 'condominio' },
  // Aportación extraordinaria CFE de Torre Elysium (medidores individuales): quién ya pagó, recibos y avance hacia $500,000
  { id: 'cfe',        grupo: 'Finanzas',  titulo: 'Aportación CFE',   icono: ICONOS.medidor,    roles: ['dueno','administracion'], listo: true },
  // Portal de residentes de Torre Elysium (app.medco.mx/elysium/): accesos de condóminos/inquilinos y avisos del edificio
  { id: 'portal',     grupo: 'Operación', titulo: 'Portal de residentes', icono: ICONOS.usuarios, roles: ['dueno','administracion'], listo: true },
  { id: 'plazas',     grupo: 'Finanzas',  titulo: 'Mantenimiento de plazas', icono: ICONOS.plaza, roles: ['dueno','administracion','cobranza'], listo: true, vista: 'cobranza', centros: 'plazas' },
  { id: 'rentas',     grupo: 'Finanzas',  titulo: 'Rentas',           icono: ICONOS.rentas,     roles: ['dueno','administracion','cobranza'], listo: true },
  { id: 'obras',      grupo: 'Finanzas',  titulo: 'Obras',            icono: ICONOS.obras,      roles: ['dueno','administracion'], listo: true },
  { id: 'prospectos', grupo: 'Ventas',    titulo: 'Prospectos',       icono: ICONOS.prospectos, roles: ['dueno','administracion'], listo: true },
  { id: 'cotizaciones', grupo: 'Ventas',  titulo: 'Cotizaciones',     icono: ICONOS.cotizaciones, roles: ['dueno','administracion','cobranza'], listo: true, opcional: true },
  // Bodegas: material de cada edificio u obra; quién saca qué, cuándo y para qué (Víctor en Torre Elysium; encargados de obra)
  { id: 'bodegas',    grupo: 'Operación', titulo: 'Bodegas',          icono: ICONOS.bodegas,    roles: ['dueno','administracion','operacion','encargado'], listo: true },
  // Pedidos de limpieza: Barby escoge del menú de cada centro y copia la cotización para el proveedor
  // soloAsignado: solo quien lo tiene en su lista de secciones (Barby); dueños no lo ven en el menú (Andrés lo quitó de Elysium, 25/11/2026)
  { id: 'pedidos',    grupo: 'Operación', titulo: 'Pedidos de limpieza', icono: ICONOS.pedidos, roles: ['dueno','administracion','cobranza','operacion'], listo: true, soloAsignado: true },
  { id: 'inventario', grupo: 'Ventas',    titulo: 'Inventario',       icono: ICONOS.inventario, roles: ['dueno','administracion','operacion'], listo: true, opcional: true },
  { id: 'patrimonio', grupo: 'Finanzas',  titulo: 'Patrimonio',       icono: ICONOS.patrimonio, roles: ['dueno','socio'], listo: true },
  { id: 'personal',   grupo: 'Operación', titulo: 'Nómina y equipo',  icono: ICONOS.personal,   roles: ['dueno','administracion','encargado'], listo: true },
  // Nómina del grupo: raya semanal, vacaciones y préstamos de las dos empresas en un solo lugar (en Grupo)
  { id: 'rayas',      grupo: 'Finanzas',  titulo: 'Nómina',           icono: ICONOS.nomina,     roles: ['dueno','administracion'], listo: true, vista: 'personal', tabs: ['nomina', 'empleados', 'vacaciones', 'prestamos', 'aguinaldos'] },
  // Personal separado en el menú (solo si la marca lo pide con sus ids en "modulos"; usan el módulo de Personal)
  { id: 'nomina',      grupo: 'Personal', titulo: 'Nómina',      icono: ICONOS.nomina,      roles: ['dueno','administracion'], listo: true, opcional: true, vista: 'personal', tab: 'nomina' },
  { id: 'asistencia',  grupo: 'Personal', titulo: 'Asistencia',  icono: ICONOS.asistencia,  roles: ['dueno','administracion','encargado'], listo: true, opcional: true, vista: 'personal', tab: 'asistencia' },
  { id: 'tareas',      grupo: 'Personal', titulo: 'Tareas',      icono: ICONOS.tareas,      roles: ['dueno','administracion','encargado'], listo: true, opcional: true, vista: 'personal', tab: 'tareas' },
  { id: 'rondin',      grupo: 'Personal', titulo: 'Rondín',      icono: ICONOS.rondin,      roles: ['dueno','administracion','encargado'], listo: true, opcional: true, vista: 'personal', tab: 'rondin' },
  { id: 'incidencias', grupo: 'Personal', titulo: 'Incidencias', icono: ICONOS.incidencias, roles: ['dueno','administracion','encargado'], listo: true, opcional: true, vista: 'personal', tab: 'incidencias' },
  { id: 'empleados',   grupo: 'Personal', titulo: 'Empleados',   icono: ICONOS.empleados,   roles: ['dueno','administracion'], listo: true, opcional: true, vista: 'personal', tab: 'empleados' },
  { id: 'vacaciones',  grupo: 'Personal', titulo: 'Vacaciones',  icono: ICONOS.vacaciones,  roles: ['dueno','administracion'], listo: true, opcional: true, vista: 'personal', tab: 'vacaciones' },
  { id: 'prestamos',   grupo: 'Personal', titulo: 'Préstamos',   icono: ICONOS.prestamos,   roles: ['dueno','administracion'], listo: true, opcional: true, vista: 'personal', tab: 'prestamos' },
  // Luz, gas y agua por medidor (opcionales: solo para edificios que reparten un recibo entre sus unidades)
  { id: 'lecturas',  grupo: 'Servicios', titulo: 'Lecturas de medidores', icono: ICONOS.lecturaqr, roles: ['dueno','administracion','operacion','encargado'], listo: true, opcional: true, vista: 'lecturas', tab: 'recorrido' },
  { id: 'servicios', grupo: 'Servicios', titulo: 'Luz, gas y agua',  icono: ICONOS.medidor,   roles: ['dueno','administracion','cobranza'], listo: true, opcional: true, vista: 'lecturas' },
  // La pantalla del celular del personal de piso (vigilancia, limpieza): solo la ve quien tiene el rol "equipo"
  { id: 'turno', grupo: 'Operación', titulo: 'Mi turno', icono: ICONOS.turno, roles: ['equipo'], soloRoles: ['equipo'], listo: true },
  // Registro de asistencia: solo entradas y salidas del personal del edificio (Gabriel, guardia de Torre Elysium)
  { id: 'checador', grupo: 'Operación', titulo: 'Registro de asistencia', icono: ICONOS.asistencia, roles: ['lectura'], soloRoles: ['lectura'], soloAsignado: true, listo: true },
  { id: 'banco',      grupo: 'Finanzas', titulo: 'Banco',            icono: ICONOS.banco,      roles: ['dueno','administracion'], listo: true },
  { id: 'importar',   grupo: 'Operación', titulo: 'Importar datos',  icono: ICONOS.importar,  roles: ['dueno','administracion'], listo: true, opcional: true },
  { id: 'usuarios',   grupo: 'Operación', titulo: 'Usuarios',         icono: ICONOS.usuarios,   roles: ['dueno'], listo: true },
];

// Perfiles listos para dar de alta a alguien: un rol principal + roles extra
export const PERFILES = [
  { id: 'socio',     titulo: 'Socio: todo',                rol: 'socio',     roles: [],
    desc: 'Ve y hace todo, igual que el dueño: Casa, Socios, nómina y patrimonio. Solo no puede dar de alta usuarios.' },
  { id: 'captura',   titulo: 'Captura: gastos y rentas', rol: 'cobranza',  roles: ['operacion'], modulos: ['gastos', 'rentas'],
    desc: 'Captura gastos de obra y oficina, y registra rentas. No ve el mantenimiento de los edificios, Casa, Socios, nómina ni patrimonio.' },
  { id: 'mantenimiento', titulo: 'Cobranza de mantenimiento', rol: 'cobranza', roles: [], modulos: ['cobranza'], porEdificio: true,
    desc: 'Solo los edificios que elijas: registra pagos de mantenimiento (y luz donde aplique), y saca recibos.' },
  { id: 'mantenimiento_limpieza', titulo: 'Cobranza de mantenimiento + pedidos de limpieza', rol: 'cobranza', roles: [], modulos: ['cobranza', 'pedidos'], porEdificio: true,
    desc: 'Lo de cobranza de mantenimiento en los edificios que elijas, y además arma los pedidos de limpieza de cada centro.' },
  { id: 'cobranza',  titulo: 'Cobranza y rentas',          rol: 'cobranza',  roles: [],
    desc: MARCA.demo || CLIENTE ? 'Rentas, cobranza y adeudos. No ve gastos.' : 'Rentas, cobranza de Elysium y adeudos. No ve gastos.' },
  { id: 'gastos',    titulo: 'Solo gastos',                rol: 'operacion', roles: [],
    desc: 'Captura y consulta gastos de obra y oficina.' },
  { id: 'encargado', titulo: 'Encargado de sitio',         rol: 'encargado', roles: [],
    desc: 'Tareas, rondines, incidencias y asistencia de su personal, y las bodegas (material que entra y sale). No ve dinero.' },
  { id: 'encargado_luz', titulo: 'Encargado de edificio + cobro de luz', rol: 'encargado', roles: ['cobranza'], modulos: ['personal', 'bodegas', 'luz'],
    desc: 'Lo del encargado (equipo y bodegas) y además registra y revisa los cobros de luz. No ve el mantenimiento ni otro dinero.' },
  { id: 'checador',  titulo: 'Registro de asistencia',     rol: 'lectura', roles: [], modulos: ['checador'], porEdificio: true,
    desc: 'Solo anota cuándo llega y cuándo se va cada persona del edificio que elijas. No ve nada más.' },
  { id: 'equipo',    titulo: 'Equipo (vigilancia, limpieza)', rol: 'equipo', roles: [],
    desc: 'Desde su celular: checa con foto, hace su rondín, marca sus pendientes, recibe paquetes y busca placas. No ve dinero. Mejor dale acceso desde Nómina y equipo → Plantilla para ligarlo a su ficha.' },
  { id: 'admin',     titulo: 'Administración',             rol: 'administracion', roles: [],
    desc: 'Todo, incluidos Casa, Socios y nómina, menos Patrimonio y Usuarios.' },
];

// Altas sugeridas (desaparecen al crearlas)
export const SUGERIDOS = MARCA.demo || CLIENTE ? [] : [
  { nombre: 'Victoria Carrillo', usuario: 'victoria', perfil: 'captura',   empresas: 'todas' },
  { nombre: 'Víctor Olazarán',   usuario: 'victor',   perfil: 'encargado_luz', empresas: ['Treme'] },
  { nombre: 'Miguel Medellín',   usuario: 'miguel',   perfil: 'socio',     empresas: 'todas' },
  { nombre: 'Liz Lomelí',        usuario: 'liz',      perfil: 'mantenimiento', empresas: ['Treme'], centros: ['Torre Elysium'] },
  { nombre: 'Bárbara Wilson',    usuario: 'barby',    perfil: 'mantenimiento_limpieza', empresas: ['Treme'], centros: ['Plaza Hudson', 'Plaza GM 202'] },
  { nombre: 'Gabriel Rocha',     usuario: 'gabriel',  perfil: 'checador',  empresas: ['Treme'], centros: ['Torre Elysium'], empleado_id: 'e5f24996-339f-44be-8ec8-f2b868d9ea19' },
];

// Una sola lista de categorías de gasto para toda la plataforma (Gastos, Obras, Inicio, reportes).
export const CATEGORIAS = MARCA.categorias || {
  'Construcción':'🏗','Nómina':'👷','Seguro social e ISN':'🏥','Gasolina':'⛽','Vehículos':'🚗',
  'Mantenimiento':'🔧','Limpieza':'🧹','Seguridad':'🔒','Luz':'⚡','Agua':'💧','Gas':'🔥',
  'Teléfono e internet':'📶','Administración':'📋','Impuestos':'🧾','Intereses y comisiones':'🏦','Retiro socios':'💸','Otros':'📌'
};
// Punto de color de cada categoría (en pantalla va un punto, no el emoji)
const COLOR_CAT = { 'Construcción':'#8B1A1A','Nómina':'#23408E','Seguro social e ISN':'#4F6BB8','Gasolina':'#A15C07','Vehículos':'#C27C2C',
  'Mantenimiento':'#0F7A4F','Limpieza':'#3E9C78','Seguridad':'#2A2E36','Luz':'#C9A227','Agua':'#2C7DB8','Gas':'#C2410C',
  'Teléfono e internet':'#6B5BA8','Administración':'#5B6170','Impuestos':'#7A2E4C','Intereses y comisiones':'#4D525B','Retiro socios':'#9A6B3F','Otros':'#A8ACB3' };
// Ícono de cada categoría (15/12/2026: más visual); si no tiene ícono, el punto de color de antes
const ICONO_CAT = { 'Construcción':'hammer','Nómina':'users','Seguro social e ISN':'id-badge','Gasolina':'gas-station','Vehículos':'car',
  'Mantenimiento':'tool','Limpieza':'spray','Seguridad':'shield-lock','Luz':'bolt','Agua':'droplet','Gas':'flame',
  'Teléfono e internet':'wifi','Administración':'briefcase','Impuestos':'receipt-tax','Intereses y comisiones':'percentage',
  'Retiro socios':'wallet','Otros':'tag' };
export const catIco = (k) => ICONO_CAT[k] && hayIcono(ICONO_CAT[k])
  ? `<i class="cat-ico" style="--c:${COLOR_CAT[k] || '#A8ACB3'}">${ico(ICONO_CAT[k], 13)}</i>`
  : `<i class="cat-dot" style="--c:${COLOR_CAT[k] || '#A8ACB3'}" aria-hidden="true"></i>`;
// Qué va en cada una (se muestra al capturar, para que todos usen la misma)
export const CATEGORIA_AYUDA = MARCA.ayuda || {
  'Construcción': 'Material y servicios de obra: acero, concreto, ferretería, grúas, renta de maquinaria',
  'Nómina': 'Raya y sueldos, vacaciones, aguinaldo',
  'Seguro social e ISN': 'IMSS, Infonavit, impuesto sobre nómina, recargos',
  'Gasolina': 'Gasolina y diésel (Oxxo Gas, BP, Mobil, Petromax…)',
  'Vehículos': 'Servicio, refacciones, llantas, taller, tenencia y control vehicular',
  'Mantenimiento': 'Reparaciones y mantenimiento de edificios: elevadores, climas, pintura, jardinería',
  'Limpieza': 'Productos y servicios de limpieza, fumigación, basura, uniformes',
  'Seguridad': 'Vigilancia, cámaras, cerrajería',
  'Luz': 'Recibos de CFE',
  'Agua': 'Agua y Drenaje, garrafones',
  'Gas': 'Gas natural o LP (Naturgy, gas de tanque)',
  'Teléfono e internet': 'Telcel, Telmex, Starlink',
  'Administración': 'Oficina, papelería, software, contador, trámites',
  'Impuestos': 'Predial, SAT y otros impuestos (no nómina)',
  'Intereses y comisiones': 'Intereses de préstamos o créditos, comisiones del banco y de terminal',
  'Retiro socios': 'Dinero que sacan los socios',
  'Otros': 'Solo si no cabe en ninguna de las anteriores',
};
export const FORMAS_PAGO = ['Transferencia','Efectivo','Tarjeta','Cheque','Otro'];
export const FORMAS_COBRO = ['Transferencia','Efectivo','Depósito','Tarjeta','Otro'];
// Módulos que se ven en esta instalación (los "opcional" solo si la marca los pide) y con su título de la marca
MODULOS.forEach((m) => { if (MARCA.titulos[m.id]) m.titulo = MARCA.titulos[m.id]; });
export const MODULOS_ACTIVOS = MODULOS.filter((m) => (MARCA.modulos ? MARCA.modulos.includes(m.id) : !m.opcional));
if (MARCA.modulos) MODULOS_ACTIVOS.sort((a, b) => MARCA.modulos.indexOf(a.id) - MARCA.modulos.indexOf(b.id));

// Mundos de la plataforma: cada empresa con sus propias secciones (barra superior). Grupo = las dos juntas.
// empresa: cómo se reconoce la empresa por su nombre (null = todas). titulos: nombre de la sección dentro de ese mundo.
export const MUNDOS = [
  { id: 'grupo', nombre: 'Grupo', sub: 'Treme · MEDCO', empresa: null, color: '#101216',
    modulos: ['inicio', 'patrimonio', 'gastos', 'rayas', 'banco', 'importar', 'usuarios'], titulos: { inicio: 'Resumen del grupo', gastos: 'Gastos consolidados', patrimonio: 'Patrimonio' } },
  { id: 'treme', nombre: 'Treme', sub: 'Grupo Inmobiliario', empresa: /treme/i, color: '#8B1A1A', logo: 'logo-treme',
    // Orden del menú (25/11/2026, petición de Andrés): Resumen · Torre Elysium · Plazas y rentas · Gastos · Patrimonio
    modulos: ['inicio', 'cobranza', 'cfe', 'portal', 'personal', 'bodegas', 'plazas', 'rentas', 'prospectos', 'pedidos', 'servicios', 'lecturas', 'gastos', 'patrimonio', 'checador'],
    titulos: { inicio: 'Resumen', cobranza: 'Cobranza Elysium', plazas: 'Plazas', pedidos: 'Limpieza', servicios: 'Luz, gas y agua', lecturas: 'Lecturas' } },
  { id: 'medco', nombre: 'MEDCO', sub: 'Desarrollos y Proyectos', empresa: /medco/i, color: '#23408E', logo: 'logo-medco',
    modulos: ['inicio', 'obras', 'prospectos', 'cotizaciones', 'inventario', 'gastos', 'personal', 'bodegas', 'patrimonio'], titulos: { inicio: 'Resumen', bodegas: 'Material de obra' } },
];
// Secciones que se juntan en una sola del menú (con pestañas adentro). Solo se juntan si la persona ve dos o más.
export const GRUPOS = MARCA.grupos || {
  // Treme: un solo edificio (Torre Elysium) con todo lo suyo; las plazas comerciales junto a las rentas
  // Plazas (mantenimiento de GM 202 y Hudson) y Rentas van cada una por su lado: Rentas también tiene cosas de Elysium
  treme: [{ id: 'elysium', titulo: 'Torre Elysium', icono: 'cobranza', subs: ['cobranza', 'cfe', 'portal', 'personal', 'bodegas'], etiquetas: { cobranza: 'Cobranza', cfe: 'Aportación CFE', portal: 'Portal', personal: 'Equipo', bodegas: 'Bodega' } }],
  medco: [{ id: 'obra', titulo: 'Obra', icono: 'personal', subs: ['personal', 'bodegas'], etiquetas: { personal: 'Equipo' } }],
};
export const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
