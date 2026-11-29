-- 16D: PAUSA DE EMERGENCIA. NO ejecutar durante lanzamiento normal.
-- Conserva saldos, fecha de lanzamiento, descuentos e Invita.
-- Suspende nuevas acreditaciones y solicitudes; permite rechazar pendientes.
BEGIN;
SET LOCAL lock_timeout='5s';
SELECT pg_catalog.pg_advisory_xact_lock(901287,1402);
UPDATE public.clover_coin_settings SET enabled=false,updated_at=clock_timestamp() WHERE id;
REVOKE EXECUTE ON FUNCTION public.clover_coin_request(uuid,integer) FROM PUBLIC,anon,authenticated;
COMMIT;
SELECT jsonb_build_object('motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),'launched_at',(SELECT launched_at FROM public.clover_coin_settings WHERE id),'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),'client_can_request',has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE')) AS resultado_pausa;
