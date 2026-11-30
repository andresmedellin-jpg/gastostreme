-- Unidades que pagan con IVA (30/11/2026, petición de Andrés: DHL, Local 17, paga mantenimiento y luz con IVA).
-- Si está marcada, sus cuotas ya incluyen el 16 % y el recibo desglosa el IVA solo.
alter table app.unidades add column if not exists con_iva boolean not null default false;
