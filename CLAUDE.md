# Instrucciones para trabajar en esta plataforma

Plataforma administrativa de Grupo Inmobiliario Treme y Desarrollos y Proyectos MEDCO (dueño: Andrés Medellín).
En producción en **https://app.medco.mx**. Habla con Andrés en español, claro y sin tecnicismos; él prefiere
que hagas todo tú (GitHub, Supabase) y le digas el resultado. Lee también `README.md`.

## Piezas
- **Repositorio:** `andresmedellin-jpg/gastostreme`, rama `main`, GitHub Pages desde la raíz. Archivo `CNAME` = app.medco.mx.
- **Supabase:** proyecto `mqzuaxxnidaokhdqcurm` (https://mqzuaxxnidaokhdqcurm.supabase.co), esquema **`app`**.
  Llave pública en `js/config.js`. El esquema `public` es el sistema viejo: ya sin acceso desde internet (respaldo).
  Respaldo completo del sistema viejo en el esquema `respaldo_20261012`.
- **Función del servidor** `supabase/functions/usuarios/index.ts` (alta/edición de usuarios, solo el dueño).
  Si la cambias, despliégala con el contenido completo del archivo.
- **Sin compilación:** `index.html` + módulos ES en `js/` (`app.js`, `lib.js`, `config.js`, `modulos/*.js`) y `css/app.css`.

## Reglas al cambiar código
- **Sin servidores externos para arrancar (17/12/2026, Andrés: "con 5G se queda en blanco"):** la librería de Supabase
  (2.45.4) vive en `js/vendor/supabase.min.js` (antes cdn.jsdelivr.net, que con datos del celular a veces no carga y app.js truena
  sin `window.supabase`). Si a los 12 s no aparece ni el acceso ni la app, `index.html` muestra "No se pudo conectar" con Reintentar.
1. Antes de cada commit que toque `js/` o `css/`: `python3 publicar.py` (sube la versión del importmap para que
   todos vean el cambio al recargar). Un módulo nuevo se agrega al importmap de `index.html`, a `MODULOS`
   en `js/config.js` (con `grupo` e `icono`) y a `vistas` en `js/app.js`.
2. Consultas grandes: la base entrega máximo 1,000 filas. Usa `todo(() => db().from(...)...)` de `lib.js`.
3. Permisos: la regla real vive en la base (RLS con `app.tiene_rol`, `puede_ver_empresa`, `puede_ver_centro`).
   En pantalla, `tieneRol(lista)`. Roles: dueno, socio (todo menos usuarios), administracion, cobranza,
   operacion, encargado, lectura, equipo (personal de piso: solo "Mi turno" desde su celular; `soloRoles` en MODULOS). Casa y Socios (centros tipo `personal`/`socio`) solo dueño/socio/administración.
4. Migraciones: guárdalas en `supabase/migrations/NNNN_nombre.sql`. Las que llevan DROP o DELETE se cancelan
   solas en este entorno: usa ALTER POLICY, REVOKE, columnas-bandera (`activo`, `en_padron`) o borra desde la app.
5. Estilo "Ejecutivo" (desde 05/11/2026, `css/ejecutivo.css` encima de `app.css`): Inter (incrustada en `fonts/`), fondo papel
   `#F4F3EF`, tarjetas blancas de 14px con línea fina, tinta `#101216` para botones principales y el menú activo, vino Treme
   `#8B1A1A` solo como acento (etiqueta de sección arriba del título) y azul MEDCO `#23408E` para distinguir empresas.
   Tablas con encabezado en mayúsculas pequeñas y líneas finas; números tabulares. Lenguaje formal y profesional, sin emojis
   en pantallas de administración (las categorías llevan un punto de color: `catIco` de `config.js`). **Solo modo claro.**
   Inicio = "Resumen ejecutivo": utilidad del mes (compara el mes en curso contra el mismo periodo del anterior), flujo de 6 meses,
   tarjeta por empresa, composición de ingresos y egresos, y solo los 8 movimientos más recientes (botón para ver todos).
   **Encabezado de un solo renglón (11/11/2026):** a la izquierda la empresa como botón con menú (Grupo · Treme · MEDCO), al centro las
   secciones (píldora negra en la activa), a la derecha la persona (menú: cambiar contraseña, salir). En celular las secciones van en una
   barra fija abajo con íconos (`body.con-nav-abajo`). `GRUPOS` (config.js) junta secciones con pestañas bajo el título (`#subnav`):
   Treme → Cobranza (Rentas | Mantenimiento) y Edificio (Equipo | Bodegas); MEDCO → Obra (Equipo | Material de obra). Solo se juntan si la
   persona ve dos o más; las rutas siguen siendo las de cada módulo. En Mantenimiento el edificio es un selector en el renglón de pestañas;
   en Bodegas/Material de obra la bodega u obra también es un selector.
   **Mundos (sin menú lateral):** barra superior negra con el selector Grupo · Treme · MEDCO (`MUNDOS` en `config.js`) y debajo
   las secciones de ese mundo. Rutas `#/<mundo>/<módulo>` (las viejas `#/gastos` siguen sirviendo). En Treme o MEDCO,
   `estado.foco` = id de la empresa y `db()` (lib.js) agrega `.eq('empresa_id', foco)` a cada lectura de las tablas con empresa
   (`CON_EMPRESA`); `estado.empresas`/`estado.centros` quedan solo con esa empresa (las completas en `todasEmpresas`/`todosCentros`).
   Grupo = Resumen del grupo, Patrimonio, Gastos consolidados, Nómina, Banco, Importar, Usuarios. Treme = Resumen, Rentas, Mantenimiento (módulo `cobranza`:
   selector de edificio Torre Elysium · Plaza GM 202 · Plaza Hudson; Estado de cuenta anual unidad × mes, Pagos del mes, Deudores y,
   solo en Elysium, Reporte mensual), Gastos, Nómina y equipo, Bodegas, Patrimonio. MEDCO tiene "Material de obra" (mismo módulo `bodegas`).
   Selector de empresa sin burbujas: "Grupo" en texto y los dos logos; la activa con línea de su color.
   Rentas = hoja de cobranza del mes (historial de 6 meses por renta, avance por desarrollo, contratos por atender).
   Obras = franja por obra: cobrado vs costo (pagado / por pagar), curva acumulada, utilidad esperada y caja de la obra. MEDCO = Resumen, Obras, Prospectos, Gastos, Nómina y equipo, Patrimonio. Color de acento por mundo.
   **Nómina y equipo** (antes "Personal"): Hoy · Turnos · Raya semanal · Plantilla · Vacaciones · Préstamos. Raya = hoja de la semana
   (‹ semana ›, filtro por centro, días L–D para marcar faltas, sueldo, faltas, abono a préstamo editable, a pagar, Pagar);
   al pagar con abono: gasto de Nómina por el sueldo, `nomina_lineas.abono_prestamo` y un `prestamo_abonos`.
   **Nómina del grupo (24/11/2026, petición de Andrés):** Raya semanal, Vacaciones y Préstamos viven SOLO en Grupo → "Nómina"
   (módulo `rayas` en MODULOS, vista `personal` con `tabs`), con las dos empresas juntas: filtro Todas · Treme · MEDCO, total con
   desglose por empresa y la hoja agrupada empresa → centro. En Treme y MEDCO "Nómina y equipo" queda con Hoy y Plantilla.
   **Aguinaldos (14/12/2026, 0047):** pestaña "Aguinaldos" en Grupo → Nómina. `aguinaldos` (uno por persona y año, `monto` lo decide
   Andrés, `centro_id` = dónde se carga) y `aguinaldo_abonos`. Abonar / Pagar / Liquidar llaman `app.aguinaldo_abonar` (abono + gasto de
   Nómina "Aguinaldo AAAA — Nombre" en el centro, ligado en `gasto_id`; casilla para no crear gasto si ya se capturó). Quitar un abono borra
   su gasto. 2026 cargado de la hoja de Andrés: 36 personas, $191,100 (Julio, Chito = Sergio Chávez y Chaparro = Manuel Delgado cargados a Escobedo).
   Gastos: centros como botones con lo gastado en el mes (sin menú desplegable), también en el formulario.
   Patrimonio (reorganizado 09/11/2026): Panorama = 4 cifras (valor total con dólares, renta, rendimiento, deuda aparte), "Por revisar"
   plegado, barra de ocupación (rentado / disponible / uso propio) con la proyección plegada, tabla por plaza o dueño legal (toca una
   plaza → sus inmuebles), "Para decidir" (máx. 3) y simulador de venta plegado · Inmuebles (por plaza) · Por cobrar · Deuda (por empresa).
   **Rentas atrasadas = una sola regla en `js/adeudos-renta.js`** (Rentas > Adeudos y Patrimonio > Por cobrar la usan): adeudo
   registrado (`adeudo_inicial`, cubre hasta `fecha_origen` o `creado_en`) + meses de los últimos 3 con día de pago vencido y sin
   ningún pago, sin contar meses antes de `fecha_inicio` del contrato. Rentas también trata como "Inactivo" los meses antes del inicio.
   Las obras de MEDCO (`venta`) NO se muestran en Por cobrar (decisión de Andrés: no sabe cuánto falta por gastar).
   Por cobrar = `v_saldos_cxc` (todas las cuentas por cobrar): saldos de unidades vendidas de Elysium que no han terminado de pagar (`tipo cartera_vencida`,
   abono = `pagos` concepto `cartera` con `cxc_id`), clientes de obra (`venta`) y rentas atrasadas (`adeudo_inicial`, se cobran en Rentas).
   "Te deben" se muestra aparte en el Panorama, no se suma al valor. Héctor Martínez (Oficina 601): saldo de compra + mantenimiento
   $50/m² al mes desde ene 2025 (capturado hasta nov 2026), predial y ajuste de descuento.
6. Prueba antes de publicar: Playwright con un Supabase falso (se sirve el repo en localhost y se reemplaza
   `supabase.min.js`), revisa escritorio y celular (390px), sin errores en consola.
7. Commits como `-c user.name="Andrés Medellín" -c user.email="andres.medellin@medco.mx"`.

## Menú de Treme (25/11/2026, petición de Andrés: "no hay orden, todo está escondido")
- Arriba solo: **Resumen · Torre Elysium · Plazas · Rentas · Gastos · Patrimonio** (Rentas aparte de Plazas porque también tiene cosas
  de Elysium). Solo hay UN edificio (Torre Elysium); lo demás son plazas comerciales, la casa de sus papás y la oficina.
  `GRUPOS.treme`: `elysium` = Cobranza | Equipo | Bodega. "Plazas" = mantenimiento de GM 202 | Hudson. Esto reemplaza lo de
  "Cobranza (Rentas | Mantenimiento)" y "Edificio (Equipo | Bodegas)" de arriba.
- Limpieza (pedidos) ya no está en el menú de los dueños: `soloAsignado` en MODULOS, solo la ve quien la tiene en `miembros.modulos` (Barby).
- Ficha de empleado: "Dónde trabaja" ofrece centros de las DOS empresas (agrupados) y la empresa sale del centro: así se pasa a alguien de
  Treme a MEDCO. 25/11/2026: Víctor Olazarán pasó a MEDCO, Bodega Santa Catarina (empleado y usuario: rol encargado, solo MEDCO,
  centros = Santa Catarina, secciones personal y bodegas; ya NO cobra luz de Elysium).
- Cobranza de mantenimiento/luz = un solo módulo `cobranza.js` con dos entradas en MODULOS: `cobranza` (centros: 'condominio', solo
  Elysium, sin selector) y `plazas` (vista cobranza, centros: 'plazas', selector GM 202 | Hudson). app.js `centrosOk` muestra cada
  entrada solo a quien tiene ese centro en `miembros.centros` (Liz → Elysium; Barby → plazas; null = todo).
- Botón **"Sacar recibo"** siempre arriba en la cobranza (elige unidad con pago → mes → mantenimiento/luz/juntos). Antes Miguel no hallaba
  cómo sacar los recibos de CFE.
- Equipo dentro de Torre Elysium = solo la gente de Elysium (Hoy y Plantilla, sin selector de centro). La plantilla completa (Casa,
  Oficina, plazas, Elysium y MEDCO) está en **Grupo → Nómina → Plantilla**. Andrés NO quiere una sección nueva "Personal".

## Recibos de Elysium y Víctor (25/11/2026)
- Andrés descubrió que Víctor entregaba el dinero a destiempo (lo marcaba como no pagado, lo usaba y luego lo reportaba) y se quedaba con
  diferencias. Regla nueva: **cada pago de mantenimiento/luz de Elysium debe llevar recibo, y el recibo solo lo da la administración
  (Andrés, Miguel) al ver el dinero.** Liz ya no saca recibos (cobranza.js `puedeRecibo()` = `veDinero() || modo === 'plazas'`; en la base
  `siguiente_folio_cuota` solo da folio a administración o a quien cobra sin Elysium en sus centros, migración 0040). Barby (plazas) sigue igual.
- Usuario de Víctor **apagado** (`miembros.activo = false`) mientras Andrés decide quién cobrará. Su ficha de empleado sigue en MEDCO,
  Bodega Santa Catarina. Para volver a darle acceso: activo = true.

## Reglas de negocio que ya se acordaron
- Categorías de gasto: una sola lista en `CATEGORIAS` de `js/config.js` (con `CATEGORIA_AYUDA`), usada en todo. Construcción,
  Nómina, Seguro social e ISN, Gasolina, Vehículos, Mantenimiento, Limpieza, Seguridad, Luz, Agua, Gas, Teléfono e internet,
  Administración, Impuestos, Intereses y comisiones, Retiro socios, Otros. Ya no existen General/Otro/Auto/Reparaciones/Electricidad (se migraron).
  El formulario de gasto sugiere la categoría según el proveedor.
- Gastos: Casa y Socios cuentan como cualquier centro, en "Todos" y en Inicio (todo sale de la empresa). Victoria no
  los ve (lo impide `puede_ver_centro` en la base). Menús de centro en Gastos: solo centros con `centros.en_gastos`
  (false: Calzada San Pedro, Barton Creek, Ellion, Platino, Por asignar, Plazas (general); siguen en Rentas).
  Nómina pagada crea su gasto (categoría Nómina).
  **Formulario de gasto (17/11/2026):** ofrece los centros de las DOS empresas aunque la persona esté en Treme o en MEDCO
  (la suya primero); el gasto se guarda en la empresa del centro. Antes Victoria, parada en Treme, no veía las obras de MEDCO.
  En Gastos de Treme o MEDCO, la fila de centros de arriba también muestra los de la otra empresa (gris, sin cifra); al tocar uno
  cambia a esa empresa con ese centro elegido (antes del 11/11 el selector Grupo · Treme · MEDCO estaba a la vista y Victoria lo usaba).
- Corregir/borrar gastos: botón ✎ "Corregir gasto" (mismo registro) para administración y operación. Borrar (✕):
  administración cualquiera; operación (Victoria) solo los que ella capturó (`capturado_por` = su nombre, RLS 0020).
  Los 415 viejos con `capturado_por = 'Victoria'` del sistema anterior solo los borra administración.
- Cobranza Elysium: una unidad está pagada en el mes si tiene al menos un pago (igual que la página vieja).
- Inicio: ingresos = rentas + mantenimiento + luz + ventas + ingresos a mano (agrupados por categoría:
  "Obra / construcción", "Venta", otros). La luz cobrada sí cuenta como ingreso (el recibo de CFE es gasto).
- Bodegas de MEDCO (clientes Ortegón → Bodega Santa Catarina, Isidro Pérez → Bodega Escobedo): cada cliente es una
  `cuentas_por_cobrar` tipo venta con su precio; sus pagos son `pagos` concepto venta ligados con `cxc_id`.
  En Inicio cuentan como "Obras y construcción". No capturarlos además como ingreso a mano: el botón "+ Ingreso" de Inicio,
  si el centro tiene cuenta por cobrar de venta, guarda el cobro como `pagos` (abono a esa cuenta) en vez de `ingresos`.
- Gastos "por pagar" (`gastos.estado = 'por_pagar'`): pedidos a proveedores aún sin pagar. Cuentan como costo de la
  obra desde el pedido; en Inicio el gasto cuenta en el mes en que se paga (`fecha_pago`, o `fecha` si se pagó al
  momento) y lo pendiente se muestra aparte. Se pagan con "Marcar pagado" en Gastos (mismo registro, no se duplica).
- Facturas de proveedores que llegan por correo (Gmail de Andrés): se registran como gasto "por pagar" en la obra que
  dice la factura ("Orden de compra"), con `cfdi_uuid`, `legacy_id = 'cfdi:<UUID>'` (evita duplicados) y el enlace al
  correo en `comprobante_path`. Home Center Ferretera (RFC HCF141121TT3): crédito a 15 días; su deuda vieja vive en
  Patrimonio → pasivos.
- Facturas pagadas en parcialidades (Vigu/Construmart manda "ReciboPag" = complemento de pago): un gasto por cada pago,
  con fecha del pago y el UUID del complemento en `cfdi_uuid`. Anticipos de Concremóvil y de Prexon (concreto, RFC PPR1308302F5; Escobedo, cotización 26-1812 pagada de contado el 11/11/2026,
  `legacy_id 'prexon:cot:<no>'`): el anticipo es el gasto; de la factura que lo aplica solo se registra la diferencia. Victoria captura pagos (no facturas): revisar antes de agregar.
- Nómina estimada (antes de junio 2026): un gasto por semana (sábado), proveedor "Nómina estimada",
  `legacy_id = 'estimado:nomina:<sc|esc|elysium>:<fecha>'`. Santa Catarina desde 19/07/2025 a $32,500; Escobedo desde
  17/05/2025 a $21,161.40 (promedio real); Elysium ene–may 2026 a $34,900. Si llega la raya real, reemplazar.
- Barrido de Gmail ya hecho hasta el 14/10/2026 (facturas XML a MEDCO, RFC DPM131211I4A).
- Obras (módulo `obras.js`): centros tipo `obra`; valor = cuenta por cobrar tipo venta; costo = pagado + por pagar.
- Recibos (rentas y Cobranza Elysium) usan `js/recibo.js`: formato Treme que Andrés entrega (Inter incrustada desde
  `fonts/`, rojo #8B1A1A, tamaño carta). Botón "Descargar PDF" guarda el archivo directo (html2pdf en `js/vendor/`,
  nombre "Recibo <folio> <quien pagó>.pdf"); "Imprimir" aparte. Elysium: botón "Recibo" en cada unidad del Estado de cuenta (al final del renglón; en celular debajo del nombre) que abre el último mes pagado con selector de mes; también al tocar un mes y en Pagos del mes. Juntos (mantenimiento + luz) o
  separados (el dueño paga mantenimiento, el inquilino la luz); quién paga cada concepto se guarda en `cuotas.pagador`.
  Folio `REC-AAAAMM-NNNN` vía `siguiente_folio_cuota`, guardado en los pagos. Rentas conserva su folio `REC-NNNN`.
  Siempre "Grupo Inmobiliario Treme" (nunca "Treme Grupo Inmobiliario"). Tipo de unidad `loft` existe (1204, 1406).
  Isidro (Loft 1204) paga $1,000 + $1,000 por acuerdo: está al corriente.
- IMSS / Infonavit / ISN: todos los asegurados están en el registro patronal de MEDCO (Y39-27810-10-5), también los
  de Treme (Elysium, plazas, oficina). Empleados con `imss = true`, `nss`, `nombre_imss`, `alta_imss`. Cada pago se reparte
  por centro según la cédula de cuotas del SUA (categoría "Seguro social e ISN"; el registro original queda como parte
  de Santa Catarina y las demás partes con `legacy_id = 'reparto:<id original>:<centro>'`). Jun–sep 2026 ya repartidos
  con la cédula de sept. Desde oct. 2026 hay 24 asegurados (8 altas del 02/10 en Escobedo y Elysium).
- Vacaciones (Personal → Vacaciones): LFT 2023 — 12 días al 1er año, +2 hasta 20 al 5º, +2 cada 5 años; plazo 6 meses
  tras el aniversario; prima 25 %. Cada registro va ligado a su año de servicio (`vacaciones.periodo`), tipo
  `disfrutadas` o `pagadas`, con `monto` y `prima`. Antigüedad = `empleados.fecha_ingreso` (la que la familia les
  reconoce, aunque el alta del IMSS sea posterior). Se muestran y pagan en **semanas de sueldo** (semana = `dias_semana`
  días; 12 días = 2 semanas): se muestran en pesos (semanas × sueldo semanal); prima del 25 % solo a quien tiene `empleados.prima_vacacional`
  (Víctor, Bárbara, Victoria y Liz).
- Reporte mensual de Elysium: sin CFE en egresos; suma todos los pagos del mes de cada unidad.
- **Patrimonio ↔ Rentas (09/11/2026):** la renta de un inmueble NO se captura en Patrimonio; sale de sus contratos de Rentas
  ligados en `app.activo_contrato` (0030; un contrato puede cubrir varios locales y se reparte por valor; un local puede tener
  varios contratos). Rentas manda: si difieren, vale el contrato (lo cobrado). Cada inmueble tiene su plaza (`activos.centro_id`).
  `activos.ingreso_mensual`/`inquilino` quedan solo como dato viejo y se limpian al ligar. Panorama: valor total = pesos + dólares
  × tipo de cambio del día (frankfurter, se puede fijar a mano; se guarda en el navegador); **la deuda es de las empresas: se muestra
  aparte y nunca se resta**. "Por revisar" lista contratos sin inmueble, inmuebles con renta vieja sin contrato, contratos de baja y
  sin plaza. Rentas muestra los locales de cada contrato vía `app.espacios_contratos()` (0031, solo nombres).
  Parte fija (`activo_contrato.monto`, 0033): si un contrato incluye algo que no es inmueble del patrimonio (Lote de Autos:
  $18,000 Local 20 + $22,000 estacionamiento del edificio), el inmueble lleva su parte y lo demás se muestra "aparte" en Panorama.
  Proyección (Panorama): renta posible de lo no rentado = `renta_mercado_estimada` si se capturó; si no, mediana de $/m² de los
  rentados del mismo tipo y plaza. No cuenta lo de uso propio (Operación MEDCO, casa de la familia).
- **Recibo por propietario (26/11/2026, solo dueño y socio):** en Mantenimiento, botón "Recibo por propietario" junto a "Sacar recibo".
  Agrupa las unidades por `unidades.ocupante` (sin acentos ni mayúsculas), elige mes y unidades, y saca UN recibo con cada unidad y
  concepto (mantenimiento/luz) y, si se marca, el IVA desglosado (Importe | IVA 16 % | Subtotal; los montos capturados ya incluyen IVA).
  El folio se guarda en todos los pagos incluidos. Caso de origen: Fausto Muñoz, ahora a nombre de "Interamericana de Negocios" (904, 905, 1407; cambio pedido por él el 26/11) paga $28,391 al mes con IVA;
  sus cuotas y pagos ene–oct 2026 se corrigieron a montos con IVA y la luz se repartió 4,640 / 4,640 entre 904 y 905.
- **Unidades con IVA (30/11/2026, 0044):** `unidades.con_iva` (casilla "Paga con IVA" en ✎ de la unidad y en el recibo). Si está marcada,
  la cuota ya incluye el 16 % y el recibo por unidad (y el de propietario) desglosa Importe | IVA 16 % | Subtotal solo. Marcadas: Local 17 (DHL,
  mantenimiento y luz $2,320) y 904/905 (Interamericana de Negocios). Pocos pagan con IVA.
- **Limpieza 26/11/2026 (petición de Andrés: "quiero ver realmente lo que entra"):** nombres de ocupantes en MAYÚSCULAS pasados a
  nombre normal con acentos (José, Héctor, Chávez…; DHL se queda). Unidades de Treme en Elysium (según Patrimonio: 602 y 603 — de Treme desde 14/12/2026, ya no son de Héctor Vivas Martínez, que conserva la 601 —, 604, 605, 606, 704, 1401, 1201, 1202, 705 A, 801, 806, 901 y locales 19, 20, 21) exentas:
  `unidades.exento = true` y su cuota de mantenimiento `activo = false`, para que no cuenten como por cobrar.
- **Recibo de ingresos (09/11/2026):** "＋ Ingreso" de Inicio genera recibo PDF (casilla marcada por omisión) y los movimientos tienen
  botón "Recibo". MEDCO: "Desarrollos y Proyectos MEDCO", azul #1E4F9C, `img/logo-medco.png`, fila "Obra", IVA "No desglosado",
  saldo pendiente si abona a una cuenta de obra. Treme: formato de siempre. Folio `REC-AAAAMM-NNNN` por empresa con
  `app.siguiente_folio_empresa` (0032), guardado en `ingresos.folio` / `pagos.folio`; `siguiente_folio_cuota` también los cuenta.
- **Corregir ingresos (24/11/2026):** en Resumen, "Corregir" en cada movimiento de ingreso a mano (`ingresos`: fecha, monto, concepto, cliente,
  categoría, forma, notas) y en abonos de obra/compra (`pagos` venta/cartera: fecha, monto, forma, notas; el saldo del cliente se ajusta solo).
  Dentro trae Eliminar (doble toque). Rentas, mantenimiento y luz se corrigen en su módulo.
- **Recibo de abonos (13/11/2026):** Patrimonio > Por cobrar → Abono trae casilla "Generar recibo" (marcada); botón "Recibo" en cada cuenta
  con abonos (también en las liquidadas) lista sus abonos. `js/recibo-ingreso.js` (compartido con Inicio): saldo = original − abonos hasta ese pago;
  concepto "Abono a compra" / "Liquidación de compra" (cartera) o "Pago de obra"; folio por empresa si no tenía.
- Empleados dados de baja: se conservan por su historial de nómina, ocultos por defecto.
- Contraseña mínima: 6 caracteres. Usuario sin correo: `usuario@usuarios.medco.mx`.
- **Nunca** dar acceso a franciscosr971@gmail.com (fsrsalazar).

## Ventas y publicidad (MEDCO)
- **Prospectos** (módulo `prospectos.js`, Ventas; dueño, socio y administración — Andrés y Miguel ven lo mismo): leads de MEDCO
  para las campañas de Google y Meta. Tabla `prospectos` (estados nuevo → calificado / no_calificado → cotizado → ganado / perdido,
  botones de un toque; `ganado` pide monto, `perdido`/`no_calificado` piden motivo). Botón WhatsApp abre wa.me y anota
  `primera_respuesta`. El trigger `prospectos_tiempos` (0024) anota `primera_respuesta`, `calificado_en`, `atendido_por` y
  `actualizado_en`. "Calificado" = tiene `calificado_en` o estado calificado/cotizado/ganado. Origen: google | instagram | facebook |
  web | whatsapp | recomendacion | otro; Meta = instagram + facebook. Pestaña Publicidad: `inversion_publicidad` (semana = lunes,
  plataforma google|meta, una fila por semana y plataforma, capturada a mano cada lunes) contra contactos, calificados, costo por
  calificado, cotizados, ganados y vendido; tiempo de respuesta (mediana) y motivos de descarte. Contador rojo en el menú =
  prospectos nuevos con más de 1 hora sin respuesta (app.js `avisoProspectos`, cada 5 min).
  Alta a mano (＋ Prospecto) guarda `primera_respuesta` al crear, con cualquier origen (ya hablaron con él; no sale "sin contestar").
  WhatsApp desde Instagram/página: construcciones.medco.mx/whatsapp?de=instagram|web abre wa.me/528134031022 con "los vi en …"; se captura a mano con ese origen.
  **Importar contactos de Meta** (botón en la pestaña Publicidad): sube el CSV del Centro de clientes potenciales (UTF-16 con
  tabuladores o UTF-8 con comas), mapea full_name/phone_number/email/platform/campaign_name/ad_name y las preguntas del formulario
  (construir → tipo, metros → m2, terreno, empezar → cuando), descarta prueba/incompletos/repetidos (mismo teléfono de 10 dígitos,
  correo o `externo_id` = 'meta:<lead id>', índice único 0025) y los da de alta como nuevo.
- **Formulario de construcciones.medco.mx** (repo `andresmedellin-jpg/medco-web`, conectado el 20/10/2026; si falla abre el correo): llama a la función pública
  `app.registrar_prospecto(jsonb)` con la llave publishable (anon solo puede ejecutar esa función, no leer la tabla). Manda
  utm_source/medium/campaign/term, gclid y fbclid guardados de la URL de llegada; la función deduce el origen y frena spam
  (40 por 10 min, 3 por teléfono/correo por hora). Plan de publicidad: $7,000/mes Google, $5,000/mes Meta, 3 meses.

- **Prospectos de Treme (26/11/2026, 0041):** la sección Prospectos también está en Treme (entre Rentas y Gastos). Mismo módulo y tabla;
  el vocabulario cambia según el mundo (`V_TREME` en prospectos.js: espacio de interés = 602–606, Depto 1401, Bodega 3; "Busca" =
  `prospectos.operacion` renta|venta|ambas; "Giro" usa la columna `ubicacion`). `registrar_prospecto` con `marca: 'treme'` lo guarda en Treme
  (página inmuebles.medco.mx, repo `rentastreme`; Andrés NO debe borrar ese repo). Importar de Meta en Treme lee espacio/busca/giro.

- **Asesor virtual de Treme (26/11/2026, 0042–0043, función `asesor`, verify_jwt = false):** bot de ventas y rentas para WhatsApp
  (número de Treme dedicado al bot, sin la app del celular), mensajes de Instagram (@treme.mx) y el formulario de
  inmuebles.medco.mx (`POST …/functions/v1/asesor?fuente=web`). Andrés **autorizó una cuenta de Anthropic PROPIA de Treme** solo para esto
  (secreto `ANTHROPIC_API_KEY`; nada de Unaria). Ofrece SOLO `activos.publicar = true` sin contrato activo ligado, con `precio_renta`,
  `renta_mas_iva`, `precio_venta`, `descripcion_publica` (precios aprobados 26/11: oficinas $350/m² + IVA, 1401 $40,000, Bodega 3 $21,000).
  Para quitar/poner un espacio en el asesor: `publicar`. Tablas `bot_conversaciones` (bot_activo, pidio_humano, prospecto_id) y
  `bot_mensajes` (rol cliente|asesor|humano|sistema, meta_id único contra reintentos). Herramientas de la IA: registrar_interesado (crea/
  actualiza el prospecto de Treme; enlaza por WhatsApp de 10 dígitos con uno de los últimos 60 días), agendar_visita (estado calificado,
  nota, aviso), pasar_a_persona (pausa el bot, aviso). Avisos a **Miguel** por WhatsApp (`AVISO_WHATSAPP`, plantilla `AVISO_PLANTILLA`).
  Si alguien contesta desde la app (eco smb_message_echoes / eco de Instagram) el bot se pausa en esa conversación. Si la IA falla:
  respuesta cortés, pausa y aviso. Pantalla: Treme → Prospectos → **Conversaciones = bandeja** (lista + plática, se actualiza cada 8 s; en
  celular lista → plática con ←). El equipo contesta ahí mismo (`asesor?fuente=equipo` con la sesión del usuario; solo administración; Meta
  solo permite texto libre 24 h después del último mensaje del cliente). Andrés eligió (26/11): **número propio solo para el bot (sin app en el
  celular)**; Miguel contesta desde la bandeja. Pausar/Regresar al asesor por plática.
  Secretos pendientes los carga Andrés en Supabase: ANTHROPIC_API_KEY, META_APP_SECRET, META_VERIFY_TOKEN, WA_TOKEN, WA_PHONE_ID,
  IG_TOKEN, IG_ID, AVISO_WHATSAPP, (AVISO_PLANTILLA, BIENVENIDA_PLANTILLA, MODELO). Nunca escribe en frío a desconocidos.

## Portal de residentes de Torre Elysium (21/12/2026, 0051, petición de Andrés)
- **app.medco.mx/elysium/** (`elysium/index.html`, una sola página, sin importmap): cada condómino o inquilino entra con usuario y
  contraseña y ve SOLO sus unidades: estado de cuenta del año (misma regla que la cobranza: mes pagado = al menos un pago), recibos que
  ya entregó la administración (pagos con folio; uno por folio, mismo formato `js/recibo.js` con `window.__BASE_RECIBO`), aportación CFE,
  avisos del edificio y sus reportes. Sesión propia (`storageKey: 'portal-elysium'`), no se mezcla con la de la plataforma.
- **Seguridad:** los residentes NO son miembros; ninguna regla de las tablas les deja leer nada. Todo sale de funciones `security definer`:
  `app.portal_yo(p_anio)`, `app.portal_reportar(unidad, categoría, descripción)` (crea `solicitudes` con `origen 'portal'`, máx. 10 al día
  por unidad; llegan a Equipo → Reportes) y `app.portal_password_cambiada()`. anon no puede ejecutarlas.
- Tablas: `residentes` (usuario, nombre, teléfono, activo, `debe_cambiar_password`, `ultimo_acceso`), `residente_unidades` (unidad +
  `conceptos` ['mantenimiento','luz']: el dueño puede ver mantenimiento y el inquilino solo luz; quitar = `activo false`) y `avisos`
  (título, cuerpo, fecha, hasta, importante, activo). RLS: administración.
- Administración: **Treme → Torre Elysium → Portal** (módulo `portal.js`): Residentes (Dar acceso, Editar unidades, Nueva contraseña,
  Quitar acceso) y Avisos. Crear cuentas, contraseñas y quitar acceso = función `usuarios` acciones `residente_crear|residente_password|
  residente_activo` (dueño o socio). Correo interno `<usuario>@residentes.medco.mx`; usuario sugerido `elysium<unidad>`.
- **Vista de administración (0052):** dueño, socio y administración entran al portal con su MISMO usuario de app.medco.mx (si el usuario no es
  de residente, el portal usa `correo_para_login`). `app.portal_admin_unidades()` lista las unidades de Elysium y `app.portal_ver(unidad, año)`
  regresa lo mismo que `portal_yo` para la unidad elegida en la franja ámbar "Vista de administración". Solo lectura: sin reportes ni contraseña.
- Pendiente acordado: pago con tarjeta (Stripe, sin costo fijo; 3.6 % + $3 por pago a cargo de quien cobra). Por ahora a nombre de Treme
  (BBVA) hasta que exista Administración Torre Elysium, A.C.; entonces cuenta de Stripe nueva a nombre de la A.C. Dirección propia
  elysium.medco.mx: requiere registro CNAME en WordPress.com (DNS de medco.mx) y un repositorio aparte para GitHub Pages.

## Unaria (NO va aquí)
- **Unaria** (producto de Andrés con su socio Angel Galván Treviño) vive **completamente aparte**: repositorio
  `andresmedellin-jpg/unaria` (unaria.mx, unaria.mx/app = la app modelo, unaria.mx/demo = demos de Galcor/inmobiliaria),
  base de Supabase `gimvgsjpeyvdretubrgc`, su propia cuenta de Anthropic. **Andrés pidió no meter nada de Unaria en
  Treme/MEDCO**: ni demos, ni clientes, ni la llave de Anthropic, ni el asistente AI. Lo nuevo de Unaria se hace allá.
- En este repo solo queda el demo propio de Treme/MEDCO (`?demo=medco`, usuario "demo"), y el código de marca configurable
  (`MARCA`, `CLIENTE` en `js/config.js`) que no se usa aquí. La app de Unaria partió de una copia de este código.
- Restos inactivos en el proyecto de Treme: función `asistente` (sin llave, nadie la llama) y tabla `app.asistente_preguntas`
  (migración 0026, vacía). No conectar la cuenta de Anthropic de Unaria a este proyecto (el asesor de Treme usa la suya propia).

## Equipo (Personal) — igual que en Unaria (02/11/2026)
- **Solo 3 pestañas, por momento:** Hoy · Semana (turnos + nómina) · Personas (empleados; Vacaciones y Préstamos como botones).
  El encargado (Víctor) ve solo Hoy y Semana. Lo demás son vistas de detalle con "← Volver" (Asistencia, Tareas, Rondines,
  Reportes, Paquetes, Incidencias por día). "⚙ Configurar": puntos del rondín/QR, tareas de cada día (`tareas_plantilla`), QR del elevador.
- En Hoy cada persona es una tarjeta: Llegó / Faltó / Salió, 👁 Supervisar (antes la pestaña Rondín/Supervisión de Víctor;
  guarda `tareas` tipo rondin), y al tocarla su día (tareas, darle otra tarea, permiso, reportar algo = incidencia).
  A la derecha "Necesita tu atención": quién no ha llegado, tareas de quien faltó (se pasan a otro), reportes sin asignar o
  atorados, último rondín incompleto, paquetes de más de un día, caseta sin vigilante.
- `js/modulos/equipo.js`: Hoy, turnos, rondines (placas QR "PTO:<id>"), reportes, paquetes, tareas de cada día, configurar.
- `js/modulos/turno.js` = **Mi turno**, la pantalla del celular del personal (rol `equipo`): checar entrada/salida con selfie,
  rondín por QR, pendientes con foto, reportes asignados, paquetes, buscar placa, reportar, entregar turno con nota.
  Acceso: Personal → Empleados → "📱 Dar acceso" (solo el dueño; queda ligado con `miembros.empleado_id`).
- QR del elevador: Reportes → "QR para el elevador" → `reportar.html?c=<centro>` (público; solo la función `reporte_residente`).
- Tablas (0028): turnos, puntos_rondin, rondin_marcas, solicitudes, paquetes, bitacora_turno; `asistencia.foto_entrada/foto_salida`,
  `empleados.telefono`. Funciones (0029): puede_checar, asistencia_foto, mi_empleado, reporte_residente, centro_publico;
  `asistencia_marcar` usa el turno del día si hay y deja al personal checar solo su entrada/salida.
- Turnos: "volver a su horario normal" deja el renglón sin horas (no se borra).

## Registro de asistencia (22/12/2026, 0053, módulo `checador.js`, petición de Andrés)
- Víctor ya no está en la Torre: Gabriel Rocha (guardia de planta baja, 06:00–18:00) anota SOLO entradas y salidas del personal de Elysium desde
  su celular (Llegó / Salió, con confirmación). La hora la pone el servidor y lo registrado no se cambia desde ahí: lo corrige administración en
  Torre Elysium → Equipo → Asistencia. Las faltas y permisos los sigue marcando Andrés.
- Acceso: perfil "Registro de asistencia" (rol `lectura`, `modulos` = {checador}, `centros` = su edificio). Se da de alta en Grupo → Usuarios
  ("Listos para dar de alta"). `app.es_miembro` y `app.puede_ver_empresa` (0054) son false para quien solo tiene checador: no lee ninguna tabla; todo sale de
  `app.checador_lista()` y `app.checador_marcar(empleado, accion)`. Al agregar otra sección a esa persona vuelve a contar como miembro.
- Turno de noche (Fernando, 18:00–06:00): hasta 6 h después de su salida se muestra el turno de ayer, para registrarle la salida en la mañana.
- `app.asistencia_registrar` = cálculo interno (sin permisos, nadie la llama directo); `asistencia_marcar` revisa permisos y la usa.

## Acceso por persona (11/11/2026, migración 0034) — un solo app.medco.mx, cada quien ve lo suyo
- `miembros.centros` (uuid[], null = todos los de sus empresas): edificios que ve. La base lo hace valer con `app.en_mis_centros`
  en centros, unidades, cuotas, pagos y bodegas. `miembros.modulos` (text[], null = los de su rol): secciones que ve
  (app.js `modulosDelUsuario`); en la base, `app.puede_modulo(org,'cobranza')` cierra pagos de mantenimiento/luz a quien no la tiene.
- Perfiles (config.js `PERFILES`): `captura` = gastos y rentas (Victoria, sin mantenimiento); `mantenimiento` = solo la sección
  Mantenimiento de los edificios elegidos (`porEdificio`; Usuarios muestra "Edificios que cobra"). Función `usuarios` guarda centros y modulos;
  `app.usuarios_accesos()` los lista.
- Conceptos de pago (0037, `app.puede_concepto`): mantenimiento → sección `cobranza`; luz → `cobranza` o `luz`; lo demás → sin lista o con
  rentas/inicio/patrimonio/obras. Aplica a pagos y cuotas. `modulos` con 'luz' (sin 'cobranza') = la sección se llama "Luz" y solo muestra luz.
  Víctor: rol encargado + cobranza, modulos personal, bodegas, luz (perfil `encargado_luz`): cobra y revisa la luz de Elysium con Liz y Andrés, no ve mantenimiento.
- Este es el modelo para vender en Unaria: muchos colaboradores, cada uno con su parte, todo alimenta el Resumen de los dueños.

## Mantenimiento de edificios (Liz y Barby)
- `cobranza.js` sirve a cualquier edificio con unidades: Elysium (mantenimiento + luz) y las plazas (solo mantenimiento: si el edificio
  no tiene cuotas de luz, se ocultan la luz y la segunda marca del estado de cuenta). Recibos con el nombre del edificio.
- **Quien cobra (Liz, Barby, Víctor; sin rol administración) no ve dinero acumulado:** solo "Cobro del mes" (cuántas pagaron / faltan /
  deben más de un mes, lista con "Ya pagó" que marca los meses que paga y "Guardar y sacar recibo") y "Estado de cuenta" sin cifras de
  cobrado (columna "Debe" en meses). Dueños y administración ven todo (cobrado, adeudos en pesos, Deudores, Reporte). `veDinero()` en cobranza.js.
- Un pago registrado siempre se ve aunque la unidad esté "sin cobro" (marca verde en el estado de cuenta; en Cobro del mes aparece ese mes).
  Revisión 11/11/2026: todo lo del sistema viejo (respaldo_20261012.pagos y catalogo_cobranza) está en app.pagos; lo único que no está
  son 5 pagos de luz (locales 7 y 31 y 32) que Victoria borró y recapturó el 02/11 (bitácora), y meses del catálogo que ya tenían pago.
- **Acceso rápido a la cobranza de Elysium (25/11/2026, petición de Andrés: "para llegar tengo que picarle a 5 pestañas"):** el Resumen de
  Grupo y de Treme trae la tarjeta "Cobranza de Torre Elysium" (mantenimiento, luz y total del mes: cobrado de lo esperado, unidades que
  pagaron, por cobrar); cada tarjeta es liga directa `#/treme/cobranza?vista=mes&concepto=luz&mes=&anio=&edificio=` (cobranza.js `leerLiga`).
  En Pagos del mes, si el edificio tiene mantenimiento y luz, las mismas tarjetas (`js/cobro-mes.js`) reemplazan los 4 KPIs y sirven para
  cambiar de lista. Dueños entran por omisión a Pagos del mes. Se recuerda la última pestaña/concepto/edificio (`localStorage cb:ultimo`)
  y la última sub-pestaña de cada grupo del menú (`nav:grupos`): "Cobranza" abre Mantenimiento si fue lo último.
  **Mismo día:** Andrés pidió quitar "Estado de cuenta" y "Deudores" de su vista: dueños/administración ven solo Pagos del mes (+ Reporte
  mensual en Elysium). Quien cobra (Liz, Barby, Víctor) conserva Cobro del mes y Estado de cuenta. El código de esas vistas sigue ahí.
- Corregir pagos (11/11/2026): "Ver / corregir" → Corregir (mismo registro: mantenimiento↔luz, mes, monto, fecha, forma, nota) o Eliminar. Quien cobra puede corregir cualquier pago de sus edificios/conceptos (RLS pagos_editar/pagos_borrar); queda en la bitácora.
- WhatsApp quitado a petición de Andrés (11/11/2026; lo verá más adelante). `unidades.telefono` se conserva (✎ de la unidad).
- Plaza Hudson y Plaza GM 202: 11 locales cada una, importados del Excel de Barby (0036, `legacy_id 'barby:<plaza>:<local>'`),
  pagos 2026 con el comentario de cada celda en notas y fecha de pago tomada del comentario (si no, día 1). Totales: Hudson $194,224, GM 202 $242,512.

## Bodegas (0035, módulo `bodegas.js`)
- `almacenes` (bodega de un centro: Elysium, obras de MEDCO…), `materiales` (unidad, mínimo, `herramienta`), `material_movs`
  (entrada, salida, salida con `regresa` = préstamo, devolución con `prestamo_id`, ajuste = conteo físico con su diferencia).
  Existencia = suma de movimientos; nada se edita a mano. En MEDCO no hay bodegas: la sección se llama "Material de obra", se elige
  la obra y su almacén ("Material de obra") se crea solo al registrarle el primer material (las obras "Bodega Escobedo/Santa Catarina" son obras, no bodegas). Cada salida pide quién se lo lleva y para qué; foto opcional (storage `comprobantes`).
- Pestañas: Existencias (Sacar / Meter / Historial), Movimientos, Prestado (Regresó). Roles: administración, operación y encargado
  (Víctor). Borrar movimientos: solo administración. Bodega #1 de Torre Elysium cargada con los 34 artículos del inventario de Víctor.

## Pedidos de limpieza (0038, módulo `pedidos.js`; en Treme dentro de Edificio como "Limpieza")
- Barby escoge por centro (Torre Elysium · Plaza GM 202 · Plaza Hudson · Oficina = pedidos 1 a 4) de un menú con lo que siempre se pide
  (`insumo_centro`: producto + cantidad de siempre), botones − / +, "Lo de siempre", "Repetir el último", "＋ Otro producto" (queda en el menú).
  Arma un solo mensaje ("Buenos días Vero … Pedido 1 · Torre Elysium -1 paq de papel higiénico …") para copiar, o PDF (imprimir → guardar).
  Saludo, nota ("favor de enviar las bolsas como se solicita…"), firma y proveedor se recuerdan en el navegador, igual que el borrador.
  "Ya lo envié" guarda un `pedidos_insumos` por centro (líneas en jsonb) → Enviados: Llegó (recibido), Repetir, Ver/Copiar, Cancelar.
  Sin precios: el pago lo captura Victoria en Gastos (Limpieza). Acceso `app.puede_pedidos`: administración, o cobranza/operación con la
  sección 'pedidos' en `miembros.modulos` (Barby = cobranza + pedidos). Centros vía `app.pedidos_centros()` (no dependen de miembros.centros).
- Barby también saca recibos de las plazas (Mantenimiento → Recibo), igual que Liz en Elysium.

## Personas
- Andrés: dueño. Miguel (hermano): socio. Victoria: captura gastos y rentas (ya no el mantenimiento de Elysium).
  Víctor: encargado de Torre Elysium (equipo, bodegas y cobro de luz; no ve mantenimiento). Liz Lomelí (`liz`): cobranza de mantenimiento y luz de Torre Elysium.
  Bárbara Wilson, "Barby" (`barby`): cobranza de mantenimiento de Plaza Hudson y Plaza GM 202.

## Banco / conciliación (11/11/2026, 0039, módulo `banco.js`, en Grupo)
- Cada mes Andrés sube el estado de cuenta PDF de BBVA ("Subir estado de cuenta"). Se lee en el navegador con pdf.js
  (`js/vendor/pdfjs`) y `js/banco-bbva.js` (columnas cargos/abonos por posición; verifica contra "TOTAL IMPORTE CARGOS/ABONOS").
  Tablas: `cuentas_banco` (banco, nombre, terminación de 4 dígitos, empresa), `banco_movs` (huella única por cuenta: no se duplica
  al volver a subir; estado pendiente/conciliado/ignorado), `banco_ligas` (mov ↔ pago/ingreso/gasto; deshacer = activo false,
  sin llaves foráneas a los registros). Solo dueño, socio y administración.
- Cruce (`js/conciliar.js`): "Cuadran" = el texto menciona unidad/nombre y el monto coincide (solo o suma de hasta 4, con o sin IVA 16 %,
  ±12 días); "Posibles" = mismo monto (o suma de 2) ±4 días sin pista; "Traspasos" = Treme/MEDCO/Miguel/Andrés, devoluciones, comisiones.
  Nada se liga sin confirmar. Pestañas: Por revisar · Faltan capturar (Ligar… a mano / No aplica) · Conciliados (Deshacer) ·
  Capturado sin banco (transferencias/depósitos capturados sin movimiento: otra cuenta o error de captura). Depósitos | Retiros.
- Acordado: los pagos con IVA se capturan por lo que realmente depositan (con IVA). Hay efectivo depositado en BBVA y en Banregio
  (Banregio aún no tiene lector: falta un estado de cuenta de muestra). Cuenta BBVA Maestra PyME Treme ····4972.

## Revisión y limpieza (15/12/2026, 0048–0049, petición de Andrés: "tiene muchos errores míos y tuyos")
- **Comprobantes:** del 13/10 al 15/12 ningún archivo se subió al almacenamiento (solo había permisos para anon, el sistema viejo) y
  la app los guardaba dentro del gasto (168 gastos, 44 MB). 0048: política `app_subir_comprobantes` (authenticated, ruta
  `app/<org>/…`, `es_miembro`); las de anon quedaron en false (nadie sin sesión sube ni lista). `gastos.tiene_comprobante` (0049,
  columna generada): la lista de Gastos ya no descarga los archivos; el 📎 pide `comprobante_path` al abrirlo.
  `pasarComprobantesAlArchivo()` (gastos.js) pasa los `data:` al almacenamiento de 5 en 5 cuando administración abre Gastos.
- `nomina_pagar` ya no crea gasto si el pago es $0 (se borraron 18 gastos de nómina en $0; sus líneas quedan con gasto_id null).
- Cobro del mes (cobranza.js) revisa en la base si el mes ya tiene pago antes de guardar (pago doble de Queso Crema, nov., borrado).
- Andrés confirmó (15/12): los gastos "por pagar" (SM Logística, Home Center, Surtidor Eléctrico, Vigu) están bien; no tocarlos.
- **Facturas por pagar para Victoria y aviso de duplicados (15/12/2026, 0050; Andrés: "me pasa mucho que yo meto gastos y Victoria
  también"):** `gastos.folio_factura` (campo "No. de factura"; se llenó de los conceptos "Factura XXXX"). En Nuevo gasto, "XML de la factura"
  (`leerCFDI`) llena monto, fecha, proveedor, número y concepto, y guarda `cfdi_uuid`, `rfc_emisor`, `legacy_id 'cfdi:<UUID>'`.
  Antes de guardar uno nuevo (`buscarParecidos`, en las DOS empresas): misma factura (UUID, o número + proveedor) = no se guarda; si es un
  pago y el proveedor tiene facturas por pagar → "Es el pago de esta" (`aplicarPagoAFactura`: completo = la marca pagada; menor = gasto
  "Abono a factura …" y la factura queda por lo que falta); mismo monto ±10 días = aviso y "Guardar de todos modos". "Pagar" en la lista
  de por pagar con monto menor también queda como abono. Victoria (operación) ya podía crear y pagar por pagar; ahora con control.
- Posibles duplicados sin confirmar: Telcel $1,336 23/10 (Victoria y Andrés), AD Ingeniería $1,747.72 y cemento gris $1,475 del 17/06,
  Manuel Delgado 13/11 vacaciones + nómina $3,600.

## Diseño más limpio (15/12/2026, Andrés: "haz todo")
- **Gastos:** la nómina (gastos "Nómina — Nombre") se junta en un renglón "Raya · N personas" por día de pago y empresa (por día y centro
  si hay un centro elegido); al tocarlo se abre (`rayasAbiertas`). Si se busca o se filtra Nómina se ven sueltos. Las gráficas por
  categoría y por centro van plegadas en "Ver análisis del mes" (se recuerda en `localStorage g:analisis`). Centros: una fila por empresa
  que se desliza de lado ("Todo el grupo" al inicio de la primera).
- **Resumen:** (18/12/2026: Andrés pidió QUITAR la franja "Necesita tu atención"; `cargarPendientes` ya no se llama) franja "Necesita tu atención" arriba (`cargarPendientes`, solo lo que sí hay, cada uno con liga): facturas vencidas por pagar,
  rentas atrasadas (misma regla de `adeudos-renta.js`), unidades de Elysium sin pagar el mantenimiento del mes pasado, prospectos sin
  contestar. Se quitó "Promedio 6 meses"; "Por pagar" va a lo ancho. (Las cifras sin centavos se quitaron el 23/12/2026: todo exacto.)
- **Ajustes 18/12/2026:** tarjetas de cobranza de Elysium una por renglón en celular (de dos en dos ensanchaban la página y el iPhone la mostraba
  alejada con franja vacía); `.ex-movs` con `minmax(0,1fr)`; `html, body { overflow-x: clip }` como red de seguridad. Barras de utilidad con su
  monto arriba (negativos en rojo claro). En celular el botón dice "＋ Ingreso". El −37% igual en utilidad/entró/salió (18/12) era real, no bug.
- **Celular:** barra de abajo con máximo 5 botones; si hay más, 4 + "Más" (hoja `#nav-mas`). Nombres cortos en el celular (`CORTOS` en app.js).
- **Botones:** un solo botón negro por pantalla; los de las tablas (Pagar, Cobrar, Registrar pago) van con contorno y los secundarios del
  encabezado sin borde.
- **Más visual, menos texto (15/12/2026, Andrés: "modernizarlo, más visual que palabras"):** íconos Tabler (MIT) guardados en
  `js/iconos.js` (`ico(nombre)`; solo los que se usan; para agregar uno, copiar su `<path>` de @tabler/icons). `js/visual.js` (`iniciarVisual`
  en app.js sobre `#view`): toda tarjeta de cifra (`.kpi`, `.rt-c`, `.ry-cifra`, `.vc-cifra`, `.pz-m`, `.pz-neto`) recibe sola un ícono según su
  etiqueta, color según el dinero (verde entra, rojo sale, ámbar pendiente, rojo fuerte vencido; lo esperado/total sin color). `data-v="no"` en una tarjeta la deja como está. Categorías de gasto con ícono (`catIco`).
  Resumen: utilidad con barras de 6 meses, Entró/Salió/Por pagar con ícono y color, "De dónde vino el ingreso" en mosaicos con barra,
  movimientos como lista tipo app (círculo con ícono, nombre, fecha · centro, +monto verde). Tarjetas de cobranza (cobro-mes.js) con anillo de avance.

- **Cifras SIEMPRE exactas (23/12/2026, Andrés: "que siempre sean números exactos en todo"):** todo monto se muestra completo y con centavos
  (`fmt`), en tarjetas, botones, gráficas y reportes. Se eliminaron `fmtK`, `fmt0`, `fmtCorto`, `corto` y `compacto`; no volver a usar "mil", "M" ni "k".
  Si no cabe, se ajusta el diseño, no la cifra. Los porcentajes sí van redondeados. Utilidad de 6 meses = renglones con barra (`.ex-util6`).

## Pendiente / ideas acordadas
- **Conciliación bancaria** (Andrés la quiere): subir estados de cuenta de 3 cuentas; comparar cada movimiento con
  lo capturado (monto exacto, fecha ±2-3 días, tipo); estados ✅ registrado / 🟡 posible / 🔴 falta / ⚪ ignorar
  (traspasos entre sus cuentas, comisiones); un registro se liga a un solo movimiento; huella única por movimiento
  para que no se dupliquen al resubir; nada se crea sin aprobación; marcar pagos como "verificado en banco".
  Incluir **fondos entregados**: transferencias a un empleado para compras no son gasto hasta que hay ticket;
  saldo por comprobar por empleado. Falta: estados de cuenta de cada cuenta, banco/empresa de cada una,
  en qué cuenta caen mantenimiento/luz y rentas, y a qué empleados les transfiere.
- Otras propuestas: alertas en Inicio, presupuesto por obra, exportar a Excel,
  pantalla de historial de cambios (la tabla `app.bitacora` ya registra).
- En unas semanas: Andrés borra los repositorios viejos (gastos, cobranzaelysium, centrodeoperaciones,
  reportemensual, victorolazaran, rentastreme, elysiumacceso); hoy muestran un aviso que manda a app.medco.mx.
  No tocar el repositorio `boda`.

## Aportación extraordinaria CFE de Torre Elysium (11/12/2026, 0045, módulo `cfe.js`)
- CFE autorizó los medidores individuales (oficio OPS-045/2026, expediente ESP-055/2026, factibilidad 00003545/2026; 109 unidades
  de 10 kW). Para cerrar el convenio se juntan **$500,000.00 = $4,587.16 por unidad** (`CFE` en `js/recibo-cfe.js`).
- Torre Elysium → pestaña **"Aportación CFE"** (entre Cobranza y Equipo; solo dueño, socio y administración): avance hacia $500,000,
  unidades pagadas, por cobrar a propietarios, unidades de Treme; lista Pendientes · Pagadas · Treme · Todas con Registrar pago,
  Recibo y Editar (propietario, aportación, Treme, quitar de la lista) y "Agregar unidad".
- Tabla `cfe_unidades` = lista propia (no la de cobranza, que junta "26 y 27"): sembrada con las unidades activas de Elysium sin
  renglones combinados + 701–703 (MEDCO). Quedó en 113; Andrés debe cuadrarla contra el oficio (109). `treme = true` = la cubre Treme.
  Quitar = `activo false`; agregar una quitada la reactiva.
- Cada pago = `ingresos` de Treme, centro Elysium, categoría **"Aportación CFE"**, concepto "Aportación extraordinaria CFE",
  `cfe_unidad_id`, folio `siguiente_folio_empresa`, referencia del pago (clave de rastreo / movimiento) en `notas`.
  Recibo `reciboCFE` (también desde el botón Recibo de Inicio). IVA "No aplica". Primeros: REC-202612-0043 (805, JURG Asesores),
  0044 (Loft 1207) y 0045 (Loft 1208), Adriana Elizondo.
- **IVA en la aportación (14/12/2026, 0046):** casilla "El pago incluye IVA (16 %)" en Registrar pago. El ingreso se guarda por lo depositado
  (con IVA) y `ingresos.iva` guarda la parte de IVA; el avance hacia $500,000 y lo pagado por unidad cuentan `monto − iva`. El recibo desglosa
  Subtotal (aportación) | IVA | Total. Caso de origen: Buro Tec Inmobiliaria, Local 22, $5,321.11 = $4,587.16 + IVA.
