-- CLOVER COINS V1 — RPC DE CANJES, EXCLUSIVAMENTE SUPABASE TEST.
-- NO copiar a supabase/migrations. NO ejecutar en producción.
-- Requiere 00, 01, 01A, 03 aplicados en la MISMA base de pruebas.
BEGIN;
DO $guard$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL OR
    NOT EXISTS (SELECT 1 FROM public.clover_coins_test_guard
      WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN
  RAISE EXCEPTION 'Instalación bloqueada: proyecto no marcado como TEST';
 END IF;
 IF to_regclass('public.clover_coin_test_requests') IS NULL
 OR to_regclass('public.clover_coin_test_allocations') IS NULL
 OR to_regclass('public.clover_coin_test_balances') IS NULL
 OR to_regclass('public.clover_coin_events') IS NULL THEN
  RAISE EXCEPTION 'Primero ejecutar motor de pagos y SQL 03 en TEST';
 END IF;
END $guard$;

-- Presupuesto aislado para producciones de TEST que carecen de total_amount.
-- No se concede escritura a clientes; no utilizar este fallback en producción.
CREATE TABLE IF NOT EXISTS public.clover_coin_test_budgets(
 production_id uuid PRIMARY KEY,
 amount_ars numeric(12,2) NOT NULL CHECK(amount_ars>0)
);
REVOKE ALL ON public.clover_coin_test_budgets FROM PUBLIC,anon,authenticated;

CREATE TABLE IF NOT EXISTS public.clover_coin_test_discounts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid UNIQUE NOT NULL REFERENCES public.clover_coin_test_requests(id),
 production_id uuid UNIQUE NOT NULL,
 original_budget_ars numeric(12,2) NOT NULL,
 discount_ars numeric(12,2) NOT NULL,
 applied_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 applied_by uuid NOT NULL
);
ALTER TABLE public.clover_coin_test_discounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clover_coin_test_discounts FROM PUBLIC,anon,authenticated;

-- Lectura segura del precio real de producción; fallback SOLO para TEST.
CREATE OR REPLACE FUNCTION public.clover_coin_test_budget(p_production_id uuid)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_amount numeric; v_prod public.productions%ROWTYPE;
BEGIN
 SELECT * INTO v_prod FROM public.productions WHERE id=p_production_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 v_amount := NULLIF(to_jsonb(v_prod)->>'total_amount','')::numeric;
 IF v_amount IS NULL THEN
  SELECT amount_ars INTO v_amount FROM public.clover_coin_test_budgets
  WHERE production_id=p_production_id;
 END IF;
 RETURN v_amount;
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coin_test_has_incompatible_benefit(p_production_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_exists boolean := false; v_part boolean;
BEGIN
 -- Protecciones: no mezclar Coins con descuentos o crédito Invita/Rewards.
 IF to_regclass('public.invita_discounts') IS NOT NULL THEN
  EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.invita_discounts WHERE production_id=$1)'
  INTO v_part USING p_production_id;
  v_exists := v_exists OR v_part;
 END IF;
 IF to_regclass('public.invita_credit_usages') IS NOT NULL THEN
  EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.invita_credit_usages WHERE production_id=$1 AND reversed_at IS NULL)'
  INTO v_part USING p_production_id;
  v_exists := v_exists OR v_part;
 END IF;
 IF to_regclass('public.reward_coupons') IS NOT NULL THEN
  EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.reward_coupons WHERE redeemed_production_id=$1)'
  INTO v_part USING p_production_id;
  v_exists := v_exists OR v_part;
 END IF;
 IF to_regclass('public.reward_credit_usages') IS NOT NULL THEN
  EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.reward_credit_usages WHERE production_id=$1 AND reversed_at IS NULL)'
  INTO v_part USING p_production_id;
  v_exists := v_exists OR v_part;
 END IF;
 RETURN v_exists;
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coin_test_request(
 p_production_id uuid, p_coins integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_user uuid:=auth.uid(); v_owner uuid; v_p public.productions%ROWTYPE;
 v_budget numeric; v_discount numeric; v_balance numeric;
 v_needed numeric(18,5); v_take numeric(18,5); v_lot record; v_request uuid;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingresá a tu cuenta'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND enabled
  AND launched_at<=clock_timestamp()) THEN RAISE EXCEPTION 'Coins desactivado'; END IF;
 IF p_coins NOT IN (200,300,500) OR p_coins IS NULL THEN
  RAISE EXCEPTION 'Paquete inválido'; END IF;
 v_discount := CASE p_coins WHEN 200 THEN 10000 WHEN 300 THEN 15000 ELSE 25000 END;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text,901287));
 SELECT * INTO v_p FROM public.productions WHERE id=p_production_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Producción inexistente'; END IF;
 v_owner:=v_p.user_id;
 IF v_owner IS DISTINCT FROM v_user THEN RAISE EXCEPTION 'No sos titular de esa producción'; END IF;
 IF COALESCE(to_jsonb(v_p)->>'status','confirmed')<>'confirmed' THEN
  RAISE EXCEPTION 'Producción no confirmada'; END IF;
 IF EXISTS(SELECT 1 FROM public.production_payments WHERE production_id=p_production_id) THEN
  RAISE EXCEPTION 'Esta producción ya tiene pagos'; END IF;
 IF public.clover_coin_test_has_incompatible_benefit(p_production_id) THEN
  RAISE EXCEPTION 'La producción ya tiene un beneficio incompatible'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_test_requests
 WHERE production_id=p_production_id AND status IN('pending','approved')) THEN
  RAISE EXCEPTION 'La producción ya tiene una solicitud'; END IF;
 v_budget:=public.clover_coin_test_budget(p_production_id);
 IF v_budget IS NULL OR v_budget<=0 THEN RAISE EXCEPTION 'Falta presupuesto válido'; END IF;
 IF v_discount > ROUND(v_budget*.25,2) THEN RAISE EXCEPTION 'Supera 25%% del presupuesto'; END IF;
 SELECT available INTO v_balance FROM public.clover_coin_test_balances WHERE user_id=v_user;
 IF COALESCE(v_balance,0)<p_coins THEN RAISE EXCEPTION 'Coins insuficientes'; END IF;
 INSERT INTO public.clover_coin_test_requests
 (user_id,production_id,production_budget_ars,coins_required,discount_ars)
 VALUES(v_user,p_production_id,v_budget,p_coins,v_discount) RETURNING id INTO v_request;
 v_needed:=p_coins;
 FOR v_lot IN SELECT l.payment_id,l.positive_available
  FROM public.clover_coin_test_lot_balances l
  WHERE l.user_id=v_user AND l.positive_available>0 AND l.expires_at>clock_timestamp()
  ORDER BY l.expires_at,l.payment_id LOOP
  v_take:=LEAST(v_needed,v_lot.positive_available);
  IF v_take>0 THEN
   INSERT INTO public.clover_coin_test_allocations(request_id,payment_id,coins)
   VALUES(v_request,v_lot.payment_id,v_take);
   v_needed:=v_needed-v_take;
  END IF;
  EXIT WHEN v_needed=0;
 END LOOP;
 IF v_needed<>0 THEN RAISE EXCEPTION 'No se pudo reservar el saldo'; END IF;
 RETURN jsonb_build_object('id',v_request,'status','pending','coins_reserved',p_coins,
  'discount_ars',v_discount,'production_id',p_production_id);
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coin_test_admin_decide(
 p_request_id uuid,p_approve boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_admin uuid:=auth.uid();v_owner uuid;v_request public.clover_coin_test_requests%ROWTYPE;
 v_p public.productions%ROWTYPE;v_budget numeric;v_expired boolean;
BEGIN
 IF v_admin IS NULL OR to_regclass('public.user_roles') IS NULL THEN
  RAISE EXCEPTION 'No hay permisos administrativos configurados en TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=v_admin AND role='admin')
 THEN RAISE EXCEPTION 'Solo administración'; END IF;
 SELECT user_id INTO v_owner FROM public.clover_coin_test_requests WHERE id=p_request_id;
 IF v_owner IS NULL THEN RAISE EXCEPTION 'Solicitud inexistente'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,901287));
 SELECT * INTO v_request FROM public.clover_coin_test_requests
 WHERE id=p_request_id FOR UPDATE;
 IF v_request.status <> 'pending' THEN RAISE EXCEPTION 'Solicitud ya resuelta'; END IF;
 IF p_approve IS DISTINCT FROM true THEN
  UPDATE public.clover_coin_test_allocations SET status='released'
   WHERE request_id=p_request_id AND status='reserved';
  UPDATE public.clover_coin_test_requests SET status='rejected',reviewed_at=clock_timestamp()
   WHERE id=p_request_id;
  RETURN jsonb_build_object('status','rejected','request_id',p_request_id);
 END IF;
 SELECT * INTO v_p FROM public.productions WHERE id=v_request.production_id FOR UPDATE;
 IF NOT FOUND OR v_p.user_id IS DISTINCT FROM v_request.user_id
 OR COALESCE(to_jsonb(v_p)->>'status','confirmed')<>'confirmed'
 THEN RAISE EXCEPTION 'Producción ya no elegible'; END IF;
 IF EXISTS(SELECT 1 FROM public.production_payments WHERE production_id=v_request.production_id)
 THEN RAISE EXCEPTION 'No se aprueba después de un pago'; END IF;
 IF public.clover_coin_test_has_incompatible_benefit(v_request.production_id)
 THEN RAISE EXCEPTION 'Beneficio incompatible'; END IF;
 v_budget:=public.clover_coin_test_budget(v_request.production_id);
 IF v_budget IS DISTINCT FROM v_request.production_budget_ars OR v_budget IS NULL
 OR v_request.discount_ars>ROUND(v_budget*.25,2)
 THEN RAISE EXCEPTION 'El presupuesto cambió; revisar la solicitud'; END IF;
 SELECT EXISTS(
  SELECT 1 FROM public.clover_coin_test_allocations a
  LEFT JOIN public.clover_coin_events e ON e.payment_id=a.payment_id AND e.event_type='payment'
  WHERE a.request_id=p_request_id AND (e.expires_at<=clock_timestamp() OR e.id IS NULL)
 ) INTO v_expired;
 IF v_expired THEN RAISE EXCEPTION 'Coins vencidos: rechazar solicitud'; END IF;
 IF (SELECT COALESCE(sum(coins),0) FROM public.clover_coin_test_allocations
   WHERE request_id=p_request_id AND status='reserved')<>v_request.coins_required
 THEN RAISE EXCEPTION 'Reserva inconsistente'; END IF;
 IF EXISTS(
   SELECT 1 FROM public.clover_coin_test_allocations a
   JOIN public.clover_coin_test_lot_balances l ON l.payment_id=a.payment_id
   WHERE a.request_id=p_request_id AND a.status='reserved'
   AND l.original_coins-l.reversed_coins<l.allocated_coins
 ) THEN
   RAISE EXCEPTION 'Un pago reservado fue devuelto: rechazar solicitud';
 END IF;
 -- En TEST, el descuento se registra separadamente; NO altera importes
 -- de production.total_amount ni de pagos. Para producción se requerirá
 -- una migración distinta que haga ambas cosas en la misma transacción.
 INSERT INTO public.clover_coin_test_discounts
 (request_id,production_id,original_budget_ars,discount_ars,applied_by)
 VALUES(p_request_id,v_request.production_id,v_budget,v_request.discount_ars,v_admin);
 UPDATE public.clover_coin_test_allocations SET status='spent'
  WHERE request_id=p_request_id AND status='reserved';
 UPDATE public.clover_coin_test_requests SET status='approved',reviewed_at=clock_timestamp()
  WHERE id=p_request_id;
 RETURN jsonb_build_object('status','approved','request_id',p_request_id,
  'discount_recorded_for_test',v_request.discount_ars,
  'production_amount_unchanged',true);
END $fn$;

REVOKE ALL ON FUNCTION public.clover_coin_test_request(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.clover_coin_test_admin_decide(uuid,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.clover_coin_test_budget(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.clover_coin_test_has_incompatible_benefit(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.clover_coin_test_request(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_test_admin_decide(uuid,boolean) TO authenticated;
COMMIT;
