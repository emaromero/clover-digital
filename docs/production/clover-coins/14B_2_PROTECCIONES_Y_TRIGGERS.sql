-- 14B-2: protección de operaciones económicas. Motor permanece desactivado.
-- Ejecutar únicamente en Supabase principal, después de 14B-1.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$
BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NOT NULL THEN RAISE EXCEPTION 'No ejecutar en TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND NOT enabled AND launched_at IS NULL) THEN RAISE EXCEPTION 'Motor debe estar desactivado y sin lanzamiento'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_events) OR EXISTS(SELECT 1 FROM public.clover_coin_requests) THEN RAISE EXCEPTION 'Motor no vacío: revisar antes de instalar'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.reward_settings WHERE key='program_enabled' AND value->>'enabled'='false') THEN RAISE EXCEPTION 'Rewards anterior no desactivado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.invita_config WHERE id AND enabled) THEN RAISE EXCEPTION 'Invita no activo'; END IF;
 IF has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE') OR has_function_privilege('authenticated','public.clover_coin_admin_decide(uuid,boolean)','EXECUTE') THEN RAISE EXCEPTION 'RPC de escritura deben seguir bloqueadas'; END IF;
END $guard$;

-- Serializar pagos y RPC económicas con el mismo lock transaccional.
-- El trigger por sentencia toma el lock antes de tocar filas de pagos.
CREATE OR REPLACE FUNCTION public.clover_coin_economic_lock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(901287, 1402);
 RETURN NULL;
END $f$;
REVOKE ALL ON FUNCTION public.clover_coin_economic_lock() FROM PUBLIC,anon,authenticated;

DO $patch$
DECLARE
 f regprocedure;
 original text;
 modified text;
 anchor text := E'\nBEGIN\n';
 lock_code text := E'\nBEGIN\n -- CLOVER_COINS_ECONOMIC_LOCK_V1\n PERFORM pg_catalog.pg_advisory_xact_lock(901287, 1402);\n';
 prod_anchor text := 'WHERE id=p_production_id FOR UPDATE;';
 incompat text := $b$
 -- CLOVER_COINS_COMPATIBILITY_GUARD_V1
 IF EXISTS(SELECT 1 FROM public.clover_coin_requests
 WHERE production_id=p_production_id AND status IN ('pending','approved'))
 THEN RAISE EXCEPTION 'La producción tiene un canje de Clover Coins pendiente o aprobado'; END IF;
 $b$;
BEGIN
 FOREACH f IN ARRAY ARRAY[
 'public.clover_coin_request(uuid,integer)'::regprocedure,
 'public.clover_coin_admin_decide(uuid,boolean)'::regprocedure,
 'public.invita_admin_apply_discount(uuid,uuid)'::regprocedure,
 'public.invita_admin_spend_credit(uuid,uuid,numeric)'::regprocedure,
 'public.invita_admin_reverse_spend(uuid)'::regprocedure
 ] LOOP
 original:=pg_get_functiondef(f);
 modified:=original;
 IF strpos(original,'CLOVER_COINS_ECONOMIC_LOCK_V1')=0 THEN
 -- Replace only the first standalone BEGIN; nested BEGIN blocks remain unchanged.
 IF original !~ '(?m)^[[:blank:]]*BEGIN[[:blank:]]*\r?
 END IF;
 IF f IN ('public.invita_admin_apply_discount(uuid,uuid)'::regprocedure,'public.invita_admin_spend_credit(uuid,uuid,numeric)'::regprocedure) AND strpos(modified,'CLOVER_COINS_COMPATIBILITY_GUARD_V1')=0 THEN
 IF (length(modified)-length(replace(modified,prod_anchor,'')))/length(prod_anchor)<>1 THEN RAISE EXCEPTION 'Bloqueo de producción inesperado en %',f; END IF;
 modified:=replace(modified,prod_anchor,prod_anchor||incompat);
 END IF;
 IF modified<>original THEN EXECUTE modified; END IF;
 END LOOP;
END $patch$;

-- Evitar el cambio de fecha efectiva de un pago que ya acreditó Coins.
-- Con motor apagado y sin eventos no cambia el comportamiento de los pagos.
CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF (OLD.amount IS DISTINCT FROM NEW.amount OR
     OLD.production_id IS DISTINCT FROM NEW.production_id OR
     OLD.paid_at IS DISTINCT FROM NEW.paid_at)
 AND EXISTS(SELECT 1 FROM public.clover_coin_events
 WHERE payment_id=OLD.id AND event_type='payment') THEN
 RAISE EXCEPTION 'Pago ya generó Coins: requiere anulación y registro nuevo';
 END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.clover_coins_on_payment_update() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS clover_coin_economic_lock ON public.production_payments;
CREATE TRIGGER clover_coin_economic_lock BEFORE INSERT OR UPDATE OR DELETE ON public.production_payments
FOR EACH STATEMENT EXECUTE FUNCTION public.clover_coin_economic_lock();

DROP TRIGGER IF EXISTS clover_coin_payment_insert ON public.production_payments;
CREATE TRIGGER clover_coin_payment_insert AFTER INSERT ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_insert();
DROP TRIGGER IF EXISTS clover_coin_payment_delete ON public.production_payments;
CREATE TRIGGER clover_coin_payment_delete BEFORE DELETE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_delete();
DROP TRIGGER IF EXISTS clover_coin_payment_update ON public.production_payments;
CREATE TRIGGER clover_coin_payment_update BEFORE UPDATE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_update();

-- Mantener escrituras de Coins bloqueadas hasta validación final.
REVOKE ALL ON FUNCTION public.clover_coin_request(uuid,integer),public.clover_coin_admin_decide(uuid,boolean) FROM PUBLIC,anon,authenticated;

SELECT jsonb_build_object(
 'motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),
 'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),
 'events',(SELECT count(*) FROM public.clover_coin_events),
 'requests',(SELECT count(*) FROM public.clover_coin_requests),
 'payment_triggers',(SELECT count(*) FROM pg_trigger WHERE tgrelid='public.production_payments'::regclass AND NOT tgisinternal AND tgname IN ('clover_coin_economic_lock','clover_coin_payment_insert','clover_coin_payment_delete','clover_coin_payment_update') AND tgenabled IN ('O','A')),
 'rpc_economic_lock',(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('clover_coin_request','clover_coin_admin_decide','invita_admin_apply_discount','invita_admin_spend_credit','invita_admin_reverse_spend') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_ECONOMIC_LOCK_V1')>0),
 'invita_guards',(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('invita_admin_apply_discount','invita_admin_spend_credit') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_COMPATIBILITY_GUARD_V1')>0),
 'client_can_request',has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE')
) AS resultado_14b_2;
COMMIT;
 THEN RAISE EXCEPTION 'Inicio inesperado en %',f; END IF;
 modified:=regexp_replace(original,'(?m)^[[:blank:]]*BEGIN[[:blank:]]*\r?
 END IF;
 IF f IN ('public.invita_admin_apply_discount(uuid,uuid)'::regprocedure,'public.invita_admin_spend_credit(uuid,uuid,numeric)'::regprocedure) AND strpos(modified,'CLOVER_COINS_COMPATIBILITY_GUARD_V1')=0 THEN
 IF (length(modified)-length(replace(modified,prod_anchor,'')))/length(prod_anchor)<>1 THEN RAISE EXCEPTION 'Bloqueo de producción inesperado en %',f; END IF;
 modified:=replace(modified,prod_anchor,prod_anchor||incompat);
 END IF;
 IF modified<>original THEN EXECUTE modified; END IF;
 END LOOP;
END $patch$;

-- Evitar el cambio de fecha efectiva de un pago que ya acreditó Coins.
-- Con motor apagado y sin eventos no cambia el comportamiento de los pagos.
CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF (OLD.amount IS DISTINCT FROM NEW.amount OR
     OLD.production_id IS DISTINCT FROM NEW.production_id OR
     OLD.paid_at IS DISTINCT FROM NEW.paid_at)
 AND EXISTS(SELECT 1 FROM public.clover_coin_events
 WHERE payment_id=OLD.id AND event_type='payment') THEN
 RAISE EXCEPTION 'Pago ya generó Coins: requiere anulación y registro nuevo';
 END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.clover_coins_on_payment_update() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS clover_coin_economic_lock ON public.production_payments;
CREATE TRIGGER clover_coin_economic_lock BEFORE INSERT OR UPDATE OR DELETE ON public.production_payments
FOR EACH STATEMENT EXECUTE FUNCTION public.clover_coin_economic_lock();

DROP TRIGGER IF EXISTS clover_coin_payment_insert ON public.production_payments;
CREATE TRIGGER clover_coin_payment_insert AFTER INSERT ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_insert();
DROP TRIGGER IF EXISTS clover_coin_payment_delete ON public.production_payments;
CREATE TRIGGER clover_coin_payment_delete BEFORE DELETE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_delete();
DROP TRIGGER IF EXISTS clover_coin_payment_update ON public.production_payments;
CREATE TRIGGER clover_coin_payment_update BEFORE UPDATE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_update();

-- Mantener escrituras de Coins bloqueadas hasta validación final.
REVOKE ALL ON FUNCTION public.clover_coin_request(uuid,integer),public.clover_coin_admin_decide(uuid,boolean) FROM PUBLIC,anon,authenticated;

SELECT jsonb_build_object(
 'motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),
 'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),
 'events',(SELECT count(*) FROM public.clover_coin_events),
 'requests',(SELECT count(*) FROM public.clover_coin_requests),
 'payment_triggers',(SELECT count(*) FROM pg_trigger WHERE tgrelid='public.production_payments'::regclass AND NOT tgisinternal AND tgname IN ('clover_coin_economic_lock','clover_coin_payment_insert','clover_coin_payment_delete','clover_coin_payment_update') AND tgenabled IN ('O','A')),
 'rpc_economic_lock',(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('clover_coin_request','clover_coin_admin_decide','invita_admin_apply_discount','invita_admin_spend_credit','invita_admin_reverse_spend') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_ECONOMIC_LOCK_V1')>0),
 'invita_guards',(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('invita_admin_apply_discount','invita_admin_spend_credit') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_COMPATIBILITY_GUARD_V1')>0),
 'client_can_request',has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE')
) AS resultado_14b_2;
COMMIT;
,trim(both E'\n' from lock_code));
 END IF;
 IF f IN ('public.invita_admin_apply_discount(uuid,uuid)'::regprocedure,'public.invita_admin_spend_credit(uuid,uuid,numeric)'::regprocedure) AND strpos(modified,'CLOVER_COINS_COMPATIBILITY_GUARD_V1')=0 THEN
 IF (length(modified)-length(replace(modified,prod_anchor,'')))/length(prod_anchor)<>1 THEN RAISE EXCEPTION 'Bloqueo de producción inesperado en %',f; END IF;
 modified:=replace(modified,prod_anchor,prod_anchor||incompat);
 END IF;
 IF modified<>original THEN EXECUTE modified; END IF;
 END LOOP;
END $patch$;

-- Evitar el cambio de fecha efectiva de un pago que ya acreditó Coins.
-- Con motor apagado y sin eventos no cambia el comportamiento de los pagos.
CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF (OLD.amount IS DISTINCT FROM NEW.amount OR
     OLD.production_id IS DISTINCT FROM NEW.production_id OR
     OLD.paid_at IS DISTINCT FROM NEW.paid_at)
 AND EXISTS(SELECT 1 FROM public.clover_coin_events
 WHERE payment_id=OLD.id AND event_type='payment') THEN
 RAISE EXCEPTION 'Pago ya generó Coins: requiere anulación y registro nuevo';
 END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.clover_coins_on_payment_update() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS clover_coin_economic_lock ON public.production_payments;
CREATE TRIGGER clover_coin_economic_lock BEFORE INSERT OR UPDATE OR DELETE ON public.production_payments
FOR EACH STATEMENT EXECUTE FUNCTION public.clover_coin_economic_lock();

DROP TRIGGER IF EXISTS clover_coin_payment_insert ON public.production_payments;
CREATE TRIGGER clover_coin_payment_insert AFTER INSERT ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_insert();
DROP TRIGGER IF EXISTS clover_coin_payment_delete ON public.production_payments;
CREATE TRIGGER clover_coin_payment_delete BEFORE DELETE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_delete();
DROP TRIGGER IF EXISTS clover_coin_payment_update ON public.production_payments;
CREATE TRIGGER clover_coin_payment_update BEFORE UPDATE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_update();

-- Mantener escrituras de Coins bloqueadas hasta validación final.
REVOKE ALL ON FUNCTION public.clover_coin_request(uuid,integer),public.clover_coin_admin_decide(uuid,boolean) FROM PUBLIC,anon,authenticated;

SELECT jsonb_build_object(
 'motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),
 'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),
 'events',(SELECT count(*) FROM public.clover_coin_events),
 'requests',(SELECT count(*) FROM public.clover_coin_requests),
 'payment_triggers',(SELECT count(*) FROM pg_trigger WHERE tgrelid='public.production_payments'::regclass AND NOT tgisinternal AND tgname IN ('clover_coin_economic_lock','clover_coin_payment_insert','clover_coin_payment_delete','clover_coin_payment_update') AND tgenabled IN ('O','A')),
 'rpc_economic_lock',(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('clover_coin_request','clover_coin_admin_decide','invita_admin_apply_discount','invita_admin_spend_credit','invita_admin_reverse_spend') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_ECONOMIC_LOCK_V1')>0),
 'invita_guards',(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('invita_admin_apply_discount','invita_admin_spend_credit') AND strpos(pg_get_functiondef(p.oid),'CLOVER_COINS_COMPATIBILITY_GUARD_V1')>0),
 'client_can_request',has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE')
) AS resultado_14b_2;
COMMIT;
