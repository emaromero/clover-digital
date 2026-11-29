-- 15C: verificación de rollback y acceso efectivo por rol.
-- Ejecutar completo; ninguna modificación permanente.
BEGIN;
SET LOCAL statement_timeout='20s';
DO $test$
DECLARE v_client uuid; v_admin uuid; v_result jsonb; v_denied boolean:=false;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND NOT enabled AND launched_at IS NULL) THEN RAISE EXCEPTION 'Motor no quedó inactivo'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_events) OR EXISTS(SELECT 1 FROM public.clover_coin_requests) OR EXISTS(SELECT 1 FROM public.clover_coin_allocations) OR EXISTS(SELECT 1 FROM public.clover_coin_discounts) THEN RAISE EXCEPTION 'Quedaron movimientos'; END IF;
 IF EXISTS(SELECT 1 FROM public.productions WHERE property_name IN ('VALIDACION COINS 15B ORIGEN','VALIDACION COINS 15B DESTINO')) THEN RAISE EXCEPTION 'Quedaron producciones simuladas'; END IF;
 SELECT p.user_id INTO v_client FROM public.productions p WHERE p.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p.user_id AND r.role='admin') LIMIT 1;
 SELECT user_id INTO v_admin FROM public.user_roles WHERE role='admin' LIMIT 1;
 IF v_client IS NULL OR v_admin IS NULL THEN RAISE EXCEPTION 'Faltan cliente y administrador para prueba'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_client::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_client,'role','authenticated')::text,true);
 SET LOCAL ROLE authenticated;
 v_result:=public.clover_coin_dashboard();
 IF v_result->>'enabled' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Dashboard cliente inesperado'; END IF;
 BEGIN
  PERFORM public.clover_coin_admin_dashboard();
 EXCEPTION WHEN raise_exception OR insufficient_privilege THEN v_denied:=true;
 END;
 IF NOT v_denied THEN RAISE EXCEPTION 'Cliente accedió al dashboard admin'; END IF;
 RESET ROLE;
 PERFORM set_config('request.jwt.claim.sub',v_admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_admin,'role','authenticated')::text,true);
 SET LOCAL ROLE authenticated;
 v_result:=public.clover_coin_admin_dashboard();
 IF v_result->>'enabled' IS DISTINCT FROM 'false' OR v_result->'requests' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Dashboard admin inesperado'; END IF;
 RESET ROLE;
END $test$;
SELECT jsonb_build_object('resultado','PASS','rollback_confirmado',true,'cliente_dashboard',true,'cliente_admin_denegado',true,'admin_dashboard',true,'motor_enabled',false) AS resultado_15c;
ROLLBACK;
