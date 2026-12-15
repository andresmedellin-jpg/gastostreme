-- 0049 (15/12/2026) La lista de Gastos ya no descarga los archivos: solo sabe si hay comprobante
alter table app.gastos add column if not exists tiene_comprobante boolean generated always as (comprobante_path is not null) stored;
