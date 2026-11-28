-- SOLO SUPABASE TEST. Reproduce los parches SQL 09 y 11 validados manualmente.
-- No ejecutar en producción. No habilita ningún programa.
BEGIN;
DO $patch$
DECLARE
 f regprocedure; original text; modified text;
 anchor text := 'WHERE id=p_production_id FOR UPDATE;';
 protection text := $guard$
 -- CLOVER_COINS_COMPATIBILITY_GUARD
 IF EXISTS(SELECT 1 FROM public.clover_coin_test_requests
 WHERE production_id=p_production_id AND status IN ('pending','approved'))
 THEN RAISE EXCEPTION 'La produccion tiene un canje de Clover Coins pendiente o aprobado'; END IF;
 $guard$;
 effective_anchor text := E'\n UPDATE public.clover_coin_test_allocations SET status=''spent''\n';
 effective_update text := $upd$
 -- CLOVER_COINS_EFFECTIVE_DISCOUNT_V1
 UPDATE public.productions SET total_amount=v_budget-v_request.discount_ars,
 updated_at=clock_timestamp() WHERE id=v_request.production_id
 AND total_amount=v_budget AND status='confirmed';
 IF NOT FOUND THEN RAISE EXCEPTION 'No se pudo actualizar el importe de la produccion'; END IF;
 $upd$;
BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL THEN RAISE EXCEPTION 'Solo TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coins_test_guard WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN RAISE EXCEPTION 'Solo TEST'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND enabled) THEN RAISE EXCEPTION 'Desactivar Coins antes de instalar'; END IF;
 FOREACH f IN ARRAY ARRAY['public.invita_admin_apply_discount(uuid,uuid)'::regprocedure,'public.invita_admin_spend_credit(uuid,uuid,numeric)'::regprocedure] LOOP
 original:=pg_get_functiondef(f);
 IF strpos(original,'CLOVER_COINS_COMPATIBILITY_GUARD')=0 THEN
 IF (length(original)-length(replace(original,anchor,'')))/length(anchor)<>1 THEN RAISE EXCEPTION 'Estructura inesperada en %',f; END IF;
 EXECUTE replace(original,anchor,anchor||protection);
 END IF;
 END LOOP;
 original:=pg_get_functiondef('public.clover_coin_test_admin_decide(uuid,boolean)'::regprocedure);
 IF strpos(original,'CLOVER_COINS_EFFECTIVE_DISCOUNT_V1')=0 THEN
 IF (length(original)-length(replace(original,effective_anchor,'')))/length(effective_anchor)<>1 THEN RAISE EXCEPTION 'Estructura de aprobación inesperada'; END IF;
 modified:=replace(original,effective_anchor,effective_update||effective_anchor);
 modified:=replace(modified,'''production_amount_unchanged'',true','''production_amount_unchanged'',false,''gross_ars'',v_budget,''net_ars'',v_budget-v_request.discount_ars');
 IF strpos(modified,'''net_ars'',v_budget-v_request.discount_ars')=0 THEN RAISE EXCEPTION 'Respuesta de aprobación inesperada'; END IF;
 EXECUTE modified;
 END IF;
END $patch$;
COMMIT;
