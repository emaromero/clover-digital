-- 18: Nuevos canjes Clover Coins — ejecutar una vez en Supabase PRODUCCIÓN.
-- 400/600/1000 Coins por $10.000/$15.000/$25.000. Mantiene solicitudes existentes.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SELECT pg_advisory_xact_lock(901287, 1402);

DO $patch$
DECLARE
  request_def text := pg_get_functiondef('public.clover_coin_request(uuid,integer)'::regprocedure);
  dashboard_def text := pg_get_functiondef('public.clover_coin_dashboard()'::regprocedure);
  old_list text := 'p_coins NOT IN (200,300,500)';
  old_case text := 'CASE p_coins WHEN 200 THEN 10000 WHEN 300 THEN 15000 ELSE 25000 END';
  dashboard_anchor text := $a$'enabled',true,$a$;
  c record;
  old_checks integer;
BEGIN
  IF to_regclass('public.clover_coins_test_guard') IS NOT NULL
    OR NOT EXISTS (SELECT 1 FROM public.clover_coin_settings WHERE id AND enabled AND launched_at IS NOT NULL)
  THEN RAISE EXCEPTION 'Se requiere Clover Coins activo en producción'; END IF;
  IF strpos(request_def, 'CLOVER_COINS_ECONOMIC_LOCK_V1') = 0
    OR (length(request_def)-length(replace(request_def,old_list,'')))/length(old_list) <> 1
    OR (length(request_def)-length(replace(request_def,old_case,'')))/length(old_case) <> 1
    OR (length(dashboard_def)-length(replace(dashboard_def,dashboard_anchor,'')))/length(dashboard_anchor) <> 1
  THEN RAISE EXCEPTION 'Funciones inesperadas o cambio ya aplicado; no se modificó nada'; END IF;

  -- Localizar únicamente los dos CHECK anteriores, sin suponer nombres.
  SELECT count(*) INTO old_checks FROM pg_constraint
  WHERE conrelid='public.clover_coin_requests'::regclass AND contype='c'
    AND pg_get_constraintdef(oid) LIKE '%coins_required%'
    AND (pg_get_constraintdef(oid) LIKE '%200%300%500%' OR pg_get_constraintdef(oid) LIKE '%discount_ars%50%');
  IF old_checks <> 2 THEN RAISE EXCEPTION 'Restricciones anteriores inesperadas'; END IF;

  -- Conservar la cotización original de pedidos históricos (incluye pendientes).
  ALTER TABLE public.clover_coin_requests ADD COLUMN redemption_rate_ars integer NOT NULL DEFAULT 50;
  ALTER TABLE public.clover_coin_requests ALTER COLUMN redemption_rate_ars SET DEFAULT 25;
  FOR c IN SELECT conname FROM pg_constraint
    WHERE conrelid='public.clover_coin_requests'::regclass AND contype='c'
      AND pg_get_constraintdef(oid) LIKE '%coins_required%'
      AND (pg_get_constraintdef(oid) LIKE '%200%300%500%' OR pg_get_constraintdef(oid) LIKE '%discount_ars%50%')
  LOOP
    EXECUTE format('ALTER TABLE public.clover_coin_requests DROP CONSTRAINT %I', c.conname);
  END LOOP;
  ALTER TABLE public.clover_coin_requests ADD CONSTRAINT clover_coin_requests_package_rate_check
    CHECK ((redemption_rate_ars=50 AND coins_required IN (200,300,500))
        OR (redemption_rate_ars=25 AND coins_required IN (400,600,1000))),
    ADD CONSTRAINT clover_coin_requests_discount_rate_check
    CHECK (discount_ars=coins_required*redemption_rate_ars
       AND discount_ars<=round(production_budget_ars*.25,2));

  -- Actualizar las funciones instaladas sin perder permisos ni protecciones.
  request_def := replace(request_def,old_list,'p_coins NOT IN (400,600,1000)');
  request_def := replace(request_def,old_case,'CASE p_coins WHEN 400 THEN 10000 WHEN 600 THEN 15000 ELSE 25000 END');
  EXECUTE request_def;
  dashboard_def := replace(dashboard_def,dashboard_anchor,
    $a$'enabled',true,'packages',jsonb_build_array(
      jsonb_build_object('coins',400,'discount',10000),
      jsonb_build_object('coins',600,'discount',15000),
      jsonb_build_object('coins',1000,'discount',25000)),$a$);
  EXECUTE dashboard_def;

  -- Comprobar permisos y que el bloqueo económico sigue intacto.
  IF NOT has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE')
    OR has_function_privilege('anon','public.clover_coin_request(uuid,integer)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.clover_coin_dashboard()','EXECUTE')
    OR strpos(pg_get_functiondef('public.clover_coin_request(uuid,integer)'::regprocedure),'CLOVER_COINS_ECONOMIC_LOCK_V1')=0
    OR has_table_privilege('authenticated','public.clover_coin_requests','INSERT')
  THEN RAISE EXCEPTION 'Permisos o bloqueo económico inesperados'; END IF;
END $patch$;

SELECT jsonb_build_object(
  'resultado','OK',
  'canjes',jsonb_build_array('400 = $10.000','600 = $15.000','1000 = $25.000'),
  'solicitudes_anteriores',(SELECT count(*) FROM public.clover_coin_requests WHERE redemption_rate_ars=50),
  'coins_activo',(SELECT enabled FROM public.clover_coin_settings WHERE id),
  'invita_activo',(SELECT enabled FROM public.invita_config WHERE id)
) AS resultado;
COMMIT;
