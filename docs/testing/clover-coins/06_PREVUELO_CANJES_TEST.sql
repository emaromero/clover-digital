-- CLOVER COINS 1.0 - PREVUELO DE RPC DE CANJES EN SUPABASE TEST
-- Solo lectura. Primero ejecutar SQL 05 en Supabase TEST.
-- Devuelve un JSON sin nombres, correos ni UUIDs.
DO $guard$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL OR
 NOT EXISTS (SELECT 1 FROM public.clover_coins_test_guard
  WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN
  RAISE EXCEPTION 'No estás en el entorno marcado TEST';
 END IF;
END $guard$;

SELECT jsonb_pretty(jsonb_build_object(
  'guard_test',true,
  'motor_enabled', (SELECT enabled FROM public.clover_coin_settings WHERE id),
  'motor_launch_date', (SELECT launched_at FROM public.clover_coin_settings WHERE id),
  'rpc_solicitud_instalada', to_regprocedure('public.clover_coin_test_request(uuid,integer)') IS NOT NULL,
  'rpc_admin_instalada', to_regprocedure('public.clover_coin_test_admin_decide(uuid,boolean)') IS NOT NULL,
  'roles_admin_existen', to_regclass('public.user_roles') IS NOT NULL,
  'producciones', (SELECT count(*) FROM public.productions),
  'producciones_con_cliente', (SELECT count(*) FROM public.productions WHERE user_id IS NOT NULL),
  'clientes_con_dos_o_mas_producciones',
     (SELECT count(*) FROM (SELECT user_id FROM public.productions
       WHERE user_id IS NOT NULL GROUP BY user_id HAVING count(*)>=2) x),
  'producciones_con_total_amount',
    (SELECT count(*) FROM public.productions p
      WHERE NULLIF(to_jsonb(p)->>'total_amount','') IS NOT NULL),
  'presupuestos_ficticios_test', (SELECT count(*) FROM public.clover_coin_test_budgets),
  'solicitudes_test', (SELECT count(*) FROM public.clover_coin_test_requests),
  'descuentos_test', (SELECT count(*) FROM public.clover_coin_test_discounts),
  'pagos_existentes_test', (SELECT count(*) FROM public.production_payments)
)) AS previo_canjes;
