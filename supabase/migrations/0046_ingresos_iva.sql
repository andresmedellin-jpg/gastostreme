-- IVA en la aportación CFE (14/12/2026, petición de Andrés): algunos propietarios pagan la aportación con IVA
-- (Buro Tec, Local 22: $4,587.16 + 16 % = $5,321.11). El ingreso se guarda por lo que realmente depositan
-- (regla de conciliación bancaria) y aquí queda la parte de IVA, para que el recibo la desglose y el avance
-- hacia los $500,000 cuente solo la aportación (monto − iva). Los ingresos anteriores quedan con 0.
alter table app.ingresos add column if not exists iva numeric(14, 2) not null default 0;
