-- TEST ONLY. Requires SQL 05, 09 and 11. Never run in production.
BEGIN;
DO $g$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL THEN RAISE EXCEPTION 'Solo TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coins_test_guard WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN RAISE EXCEPTION 'Solo TEST'; END IF;
 IF strpos(pg_get_functiondef('public.clover_coin_test_admin_decide(uuid,boolean)'::regprocedure),'CLOVER_COINS_EFFECTIVE_DISCOUNT_V1')=0 THEN RAISE EXCEPTION 'Falta SQL 11'; END IF;
 IF strpos(pg_get_functiondef('public.invita_admin_apply_discount(uuid,uuid)'::regprocedure),'CLOVER_COINS_COMPATIBILITY_GUARD')=0 OR strpos(pg_get_functiondef('public.invita_admin_spend_credit(uuid,uuid,numeric)'::regprocedure),'CLOVER_COINS_COMPATIBILITY_GUARD')=0 THEN RAISE EXCEPTION 'Falta SQL 09'; END IF;
END $g$;

CREATE OR REPLACE FUNCTION public.clover_coin_test_dashboard()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_user uuid:=auth.uid(); v_enabled boolean;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coins_test_guard WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN RAISE EXCEPTION 'Solo TEST'; END IF;
 SELECT enabled AND launched_at<=now() INTO v_enabled FROM public.clover_coin_settings WHERE id;
 IF NOT coalesce(v_enabled,false) THEN RETURN jsonb_build_object('enabled',false); END IF;
 RETURN jsonb_build_object('enabled',true,
 'available',coalesce((SELECT available FROM public.clover_coin_test_balances WHERE user_id=v_user),0),
 'reserved',coalesce((SELECT sum(a.coins) FROM public.clover_coin_test_allocations a JOIN public.clover_coin_test_requests r ON r.id=a.request_id WHERE r.user_id=v_user AND a.status='reserved'),0),
 'productions',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'label',coalesce(nullif(p.property_address,''),p.property_name,'Producción'),'budget',p.total_amount) ORDER BY p.created_at DESC) FROM public.productions p WHERE p.user_id=v_user AND p.status='confirmed' AND p.total_amount>=40000 AND NOT EXISTS(SELECT 1 FROM public.production_payments pp WHERE pp.production_id=p.id) AND NOT EXISTS(SELECT 1 FROM public.clover_coin_test_requests r WHERE r.production_id=p.id AND r.status IN ('pending','approved')) AND NOT public.clover_coin_test_has_incompatible_benefit(p.id)),'[]'::jsonb),
 'requests',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'label',coalesce(nullif(p.property_address,''),p.property_name,'Producción'),'status',r.status,'coins',r.coins_required,'discount',r.discount_ars,'budget',r.production_budget_ars) ORDER BY r.id) FROM public.clover_coin_test_requests r LEFT JOIN public.productions p ON p.id=r.production_id WHERE r.user_id=v_user),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'label',e.property_snapshot,'delta',e.coins_delta,'date',e.recorded_at,'expires',e.expires_at) ORDER BY e.recorded_at DESC,e.id DESC) FROM (SELECT * FROM public.clover_coin_events WHERE user_id=v_user ORDER BY recorded_at DESC,id DESC LIMIT 100) e),'[]'::jsonb));
END $f$;

CREATE OR REPLACE FUNCTION public.clover_coin_test_admin_dashboard()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_enabled boolean;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN RAISE EXCEPTION 'Solo administración'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coins_test_guard WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN RAISE EXCEPTION 'Solo TEST'; END IF;
 SELECT enabled AND launched_at<=now() INTO v_enabled FROM public.clover_coin_settings WHERE id;
 RETURN jsonb_build_object('enabled',coalesce(v_enabled,false),
 'requests',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'label',coalesce(nullif(p.property_address,''),p.property_name,'Producción'),'client',coalesce(pr.full_name,pr.email,'Cliente'),'status',r.status,'coins',r.coins_required,'discount',r.discount_ars,'budget',r.production_budget_ars) ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END,r.id) FROM public.clover_coin_test_requests r LEFT JOIN public.productions p ON p.id=r.production_id LEFT JOIN public.profiles pr ON pr.id=r.user_id),'[]'::jsonb));
END $f$;
REVOKE ALL ON FUNCTION public.clover_coin_test_dashboard() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.clover_coin_test_admin_dashboard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_test_dashboard() TO authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_test_admin_dashboard() TO authenticated;
COMMIT;
SELECT 'RPC de lectura instaladas en TEST; configuración sin cambios' AS resultado_13;
