-- 0050 (15/12/2026) Número de factura en gastos (para que Victoria registre facturas por pagar y no se dupliquen)
alter table app.gastos add column if not exists folio_factura text;
update app.gastos set folio_factura = substring(concepto from 'Factura ([A-Za-z0-9-]+)')
 where folio_factura is null and concepto ~ 'Factura [A-Za-z0-9-]+';
create index if not exists gastos_cfdi_uuid on app.gastos (upper(cfdi_uuid)) where cfdi_uuid is not null;
