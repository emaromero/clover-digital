-- 16C: ACTIVACIÓN COMERCIAL. Solo tras PASS de 16A y 16B y autorización del operador.
-- Una sola vez, sin acreditación retroactiva. No modifica Invita ni Rewards anterior.
BEGIN;
SET LOCAL lock_timeout='5s';
SELECT pg_catalog.pg_advisory_xact_lock(901287,1402);
DO $g$
BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NOT NULL THEN RAISE EXCEPTION 'No ejecutar en TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND NOT enabled AND launched_at IS NULL) THEN RAISE EXCEPTION 'No es un primer lanzamiento: abortado'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_events) OR EXISTS(SELECT 1 FROM public.clover_coin_requests) OR EXISTS(SELECT 1 FROM public.clover_coin_allocations) OR EXISTS(SELECT 1 FROM public.clover_coin_discounts) THEN RAISE EXCEPTION 'Existen movimientos anteriores'; END IF;
 IF EXISTS(SELECT 1 FROM public.productions WHERE property_name IN ('VALIDACION COINS 15B ORIGEN','VALIDACION COINS 15B DESTINO','VALIDACION COINS 16B ORIGEN','VALIDACION COINS 16B DESTINO')) THEN RAISE EXCEPTION 'Quedaron datos de prueba'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.invita_config WHERE id AND enabled) THEN RAISE EXCEPTION 'Invita no activo'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.reward_settings WHERE key='program_enabled' AND value->>'enabled'='false') THEN RAISE EXCEPTION 'Rewards anterior no desactivado'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.production_payments'::regclass AND NOT tgisinternal AND tgenabled IN ('O','A') AND tgname IN ('clover_coin_economic_lock','clover_coin_payment_insert','clover_coin_payment_delete','clover_coin_payment_update'))<>4 THEN RAISE EXCEPTION 'Faltan triggers de pagos'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.productions'::regclass AND NOT tgisinternal AND tgenabled IN ('O','A') AND tgname IN ('clover_coin_production_lock','clover_coin_production_guard'))<>2 THEN RAISE EXCEPTION 'Faltan protecciones 16A'; END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('clover_coin_request','clover_coin_admin_decide','invita_admin_apply_discount','invita_admin_spend_credit','invita_admin_reverse_spend') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_ECONOMIC_LOCK_V1')>0)<>5 THEN RAISE EXCEPTION 'Faltan bloqueos RPC'; END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('invita_admin_apply_discount','invita_admin_spend_credit') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_COMPATIBILITY_GUARD_V1')>0)<>2 THEN RAISE EXCEPTION 'Faltan protecciones Invita'; END IF;
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('productions','production_payments','user_roles','clover_coin_settings','clover_coin_events','clover_coin_requests','clover_coin_allocations','clover_coin_discounts') AND c.relrowsecurity)<>8 THEN RAISE EXCEPTION 'RLS incompleto'; END IF;
 IF EXISTS(SELECT 1 FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name IN ('clover_coin_settings','clover_coin_events','clover_coin_requests','clover_coin_allocations','clover_coin_discounts') AND grantee IN ('anon','authenticated','PUBLIC') AND privilege_type IN ('INSERT','UPDATE','DELETE','TRUNCATE')) THEN RAISE EXCEPTION 'Escritura directa no permitida'; END IF;
 IF has_function_privilege('anon','public.clover_coin_request(uuid,integer)','EXECUTE') OR has_function_privilege('anon','public.clover_coin_admin_decide(uuid,boolean)','EXECUTE') OR has_function_privilege('anon','public.clover_coin_dashboard()','EXECUTE') OR has_function_privilege('anon','public.clover_coin_admin_dashboard()','EXECUTE') THEN RAISE EXCEPTION 'Acceso anónimo inesperado'; END IF;
 IF NOT has_function_privilege('authenticated','public.clover_coin_dashboard()','EXECUTE') OR NOT has_function_privilege('authenticated','public.clover_coin_admin_dashboard()','EXECUTE') THEN RAISE EXCEPTION 'Dashboards sin permisos'; END IF;
END $g$;
GRANT EXECUTE ON FUNCTION public.clover_coin_request(uuid,integer),public.clover_coin_admin_decide(uuid,boolean) TO authenticated;
UPDATE public.clover_coin_settings SET enabled=true,launched_at=clock_timestamp(),updated_at=clock_timestamp() WHERE id AND NOT enabled AND launched_at IS NULL;
COMMIT;
SELECT jsonb_build_object('motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),'launched_at',(SELECT launched_at FROM public.clover_coin_settings WHERE id),'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),'client_can_request',has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE'),'admin_rpc_enabled',has_function_privilege('authenticated','public.clover_coin_admin_decide(uuid,boolean)','EXECUTE'),'events',(SELECT count(*) FROM public.clover_coin_events),'requests',(SELECT count(*) FROM public.clover_coin_requests)) AS resultado_16c;
