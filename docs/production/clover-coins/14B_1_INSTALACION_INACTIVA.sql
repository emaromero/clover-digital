-- 14B-1: esquema y RPC de producción, INSTALACIÓN INACTIVA.
-- No activa Coins, no crea triggers sobre pagos, no modifica Invita ni importes.
-- Ejecutar manualmente solo en el proyecto principal verificado por el operador.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NOT NULL THEN RAISE EXCEPTION 'No ejecutar en TEST'; END IF;
 IF to_regclass('public.clover_coin_settings') IS NOT NULL THEN RAISE EXCEPTION 'Motor ya existente: no reinstalar'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.reward_settings WHERE key='program_enabled' AND value->>'enabled'='false') THEN RAISE EXCEPTION 'Rewards anterior no confirmado como desactivado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.invita_config WHERE id AND enabled) THEN RAISE EXCEPTION 'Invita no confirmado como activo'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('productions','production_payments','user_roles') AND NOT c.relrowsecurity) THEN RAISE EXCEPTION 'RLS faltante: revisar antes de instalar'; END IF;
END $guard$;
CREATE TABLE IF NOT EXISTS public.clover_coin_settings(
 id boolean PRIMARY KEY DEFAULT true CHECK(id),
 enabled boolean NOT NULL DEFAULT false,
 launched_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(NOT enabled OR launched_at IS NOT NULL)
);
INSERT INTO public.clover_coin_settings(id,enabled,launched_at)
VALUES(true,false,NULL) ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.clover_coin_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 payment_id uuid NOT NULL,
 production_id uuid NOT NULL,
 user_id uuid NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('payment','refund')),
 amount_ars numeric(12,2) NOT NULL CHECK(amount_ars>0),
 coins_delta numeric(18,5) NOT NULL CHECK(coins_delta<>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz,
 property_snapshot text NOT NULL DEFAULT '',
 notes text NOT NULL DEFAULT '',
 CONSTRAINT clover_coin_events_sign CHECK(
 (event_type='payment' AND coins_delta>0 AND expires_at IS NOT NULL) OR
 (event_type='refund' AND coins_delta<0 AND expires_at IS NULL)),
 CONSTRAINT clover_coin_events_unique_payment_event UNIQUE(payment_id,event_type)
);
CREATE INDEX IF NOT EXISTS clover_coin_events_user_time_idx
ON public.clover_coin_events(user_id,recorded_at DESC,id DESC);

CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_conf public.clover_coin_settings%ROWTYPE;
v_owner uuid; v_property text; v_now timestamptz;
BEGIN
 SELECT * INTO v_conf FROM public.clover_coin_settings WHERE id;
 v_now:=clock_timestamp();
 IF NOT FOUND OR NOT v_conf.enabled OR v_conf.launched_at IS NULL
 OR v_now<v_conf.launched_at OR NEW.paid_at<v_conf.launched_at THEN RETURN NEW; END IF;
 SELECT p.user_id,
  COALESCE(NULLIF(to_jsonb(p)->>'property_address',''),
           NULLIF(to_jsonb(p)->>'property_name',''),'Producción')
 INTO v_owner,v_property FROM public.productions p WHERE p.id=NEW.production_id;
 IF v_owner IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.clover_coin_events
 (payment_id,production_id,user_id,event_type,amount_ars,coins_delta,recorded_at,expires_at,property_snapshot,notes)
 VALUES(NEW.id,NEW.production_id,v_owner,'payment',NEW.amount,
 round(NEW.amount/1000,5),v_now,v_now+interval '12 months',COALESCE(v_property,''),'Pago registrado');
 RETURN NEW;
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_credit public.clover_coin_events%ROWTYPE;
BEGIN
 SELECT * INTO v_credit FROM public.clover_coin_events
 WHERE payment_id=OLD.id AND event_type='payment';
 IF NOT FOUND THEN RETURN OLD; END IF;
 INSERT INTO public.clover_coin_events
 (payment_id,production_id,user_id,event_type,amount_ars,coins_delta,expires_at,property_snapshot,notes)
 VALUES(OLD.id,v_credit.production_id,v_credit.user_id,'refund',v_credit.amount_ars,
 -v_credit.coins_delta,NULL,v_credit.property_snapshot,'Anulacion de pago');
 RETURN OLD;
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF (OLD.amount IS DISTINCT FROM NEW.amount OR
 OLD.production_id IS DISTINCT FROM NEW.production_id)
 AND EXISTS(SELECT 1 FROM public.clover_coin_events
 WHERE payment_id=OLD.id AND event_type='payment') THEN
 RAISE EXCEPTION 'Pago ya genero Coins: anulalo y registra uno nuevo';
 END IF;
 RETURN NEW;
END $fn$;

-- Payment triggers intentionally not attached until separate activation validation.
ALTER TABLE public.clover_coin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clover_coin_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clover_coin_settings FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.clover_coin_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.clover_coin_events TO authenticated;
DROP POLICY IF EXISTS clover_coin_events_read_own ON public.clover_coin_events;
CREATE POLICY clover_coin_events_read_own ON public.clover_coin_events
FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
COMMENT ON TABLE public.clover_coin_events IS
'Eventos de Clover Coins: acreditaciones y anulaciones.';


CREATE TABLE public.clover_coin_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 production_id uuid NOT NULL,
 production_budget_ars numeric NOT NULL CHECK(production_budget_ars>0),
 coins_required integer NOT NULL CHECK(coins_required IN (200,300,500)),
 discount_ars numeric NOT NULL CHECK(discount_ars=coins_required*50 AND discount_ars<=round(production_budget_ars*.25,2)),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz
);
CREATE UNIQUE INDEX clover_coin_one_live_request ON public.clover_coin_requests(production_id) WHERE status IN ('pending','approved');
CREATE INDEX clover_coin_requests_user ON public.clover_coin_requests(user_id);
CREATE TABLE public.clover_coin_allocations (
 request_id uuid NOT NULL REFERENCES public.clover_coin_requests(id),
 payment_id uuid NOT NULL,
 coins numeric(18,5) NOT NULL CHECK(coins>0),
 status text NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','spent','released')),
 PRIMARY KEY(request_id,payment_id)
);
CREATE INDEX clover_coin_allocations_payment ON public.clover_coin_allocations(payment_id);
CREATE VIEW public.clover_coin_lot_balances AS
SELECT e.payment_id,e.user_id,e.expires_at,e.coins_delta AS original_coins,
 coalesce(-f.coins_delta,0) AS reversed_coins,
 coalesce(a.allocated,0) AS allocated_coins,
 greatest(0,e.coins_delta+coalesce(f.coins_delta,0)-coalesce(a.allocated,0)) AS positive_available,
 greatest(0,-(e.coins_delta+coalesce(f.coins_delta,0)-coalesce(a.allocated,0))) AS debt
FROM public.clover_coin_events e
LEFT JOIN public.clover_coin_events f ON f.payment_id=e.payment_id AND f.event_type='refund'
LEFT JOIN LATERAL (SELECT sum(coins) AS allocated FROM public.clover_coin_allocations WHERE payment_id=e.payment_id AND status IN ('reserved','spent')) a ON true
WHERE e.event_type='payment';
CREATE VIEW public.clover_coin_balances AS
SELECT user_id,greatest(0,sum(CASE WHEN expires_at>clock_timestamp() THEN positive_available ELSE 0 END)-sum(debt)) AS available
FROM public.clover_coin_lot_balances GROUP BY user_id;
ALTER TABLE public.clover_coin_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clover_coin_allocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clover_coin_requests,public.clover_coin_allocations,public.clover_coin_lot_balances,public.clover_coin_balances FROM PUBLIC,anon,authenticated;

CREATE TABLE IF NOT EXISTS public.clover_coin_discounts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid UNIQUE NOT NULL REFERENCES public.clover_coin_requests(id),
 production_id uuid UNIQUE NOT NULL,
 original_budget_ars numeric(12,2) NOT NULL,
 discount_ars numeric(12,2) NOT NULL,
 applied_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 applied_by uuid NOT NULL
);
ALTER TABLE public.clover_coin_discounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clover_coin_discounts FROM PUBLIC,anon,authenticated;

-- Lectura segura del precio real de producción; fallback SOLO para TEST.
CREATE OR REPLACE FUNCTION public.clover_coin_budget(p_production_id uuid)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_amount numeric; v_prod public.productions%ROWTYPE;
BEGIN
 SELECT * INTO v_prod FROM public.productions WHERE id=p_production_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 v_amount := NULLIF(to_jsonb(v_prod)->>'total_amount','')::numeric;
 RETURN v_amount;
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coin_has_incompatible_benefit(p_production_id uuid)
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
 RETURN v_exists OR EXISTS(SELECT 1 FROM public.reward_contract_group_members WHERE production_id=p_production_id) OR EXISTS(SELECT 1 FROM public.reward_production_classifications WHERE production_id=p_production_id AND approved_at IS NOT NULL);
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coin_request(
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
 IF public.clover_coin_has_incompatible_benefit(p_production_id) THEN
  RAISE EXCEPTION 'La producción ya tiene un beneficio incompatible'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_requests
 WHERE production_id=p_production_id AND status IN('pending','approved')) THEN
  RAISE EXCEPTION 'La producción ya tiene una solicitud'; END IF;
 v_budget:=public.clover_coin_budget(p_production_id);
 IF v_budget IS NULL OR v_budget<=0 THEN RAISE EXCEPTION 'Falta presupuesto válido'; END IF;
 IF v_discount > ROUND(v_budget*.25,2) THEN RAISE EXCEPTION 'Supera 25%% del presupuesto'; END IF;
 SELECT available INTO v_balance FROM public.clover_coin_balances WHERE user_id=v_user;
 IF COALESCE(v_balance,0)<p_coins THEN RAISE EXCEPTION 'Coins insuficientes'; END IF;
 INSERT INTO public.clover_coin_requests
 (user_id,production_id,production_budget_ars,coins_required,discount_ars)
 VALUES(v_user,p_production_id,v_budget,p_coins,v_discount) RETURNING id INTO v_request;
 v_needed:=p_coins;
 FOR v_lot IN SELECT l.payment_id,l.positive_available
  FROM public.clover_coin_lot_balances l
  WHERE l.user_id=v_user AND l.positive_available>0 AND l.expires_at>clock_timestamp()
  ORDER BY l.expires_at,l.payment_id LOOP
  v_take:=LEAST(v_needed,v_lot.positive_available);
  IF v_take>0 THEN
   INSERT INTO public.clover_coin_allocations(request_id,payment_id,coins)
   VALUES(v_request,v_lot.payment_id,v_take);
   v_needed:=v_needed-v_take;
  END IF;
  EXIT WHEN v_needed=0;
 END LOOP;
 IF v_needed<>0 THEN RAISE EXCEPTION 'No se pudo reservar el saldo'; END IF;
 RETURN jsonb_build_object('id',v_request,'status','pending','coins_reserved',p_coins,
  'discount_ars',v_discount,'production_id',p_production_id);
END $fn$;

CREATE OR REPLACE FUNCTION public.clover_coin_admin_decide(
 p_request_id uuid,p_approve boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_admin uuid:=auth.uid();v_owner uuid;v_request public.clover_coin_requests%ROWTYPE;
 v_p public.productions%ROWTYPE;v_budget numeric;v_expired boolean;
BEGIN
 IF v_admin IS NULL OR to_regclass('public.user_roles') IS NULL THEN
  RAISE EXCEPTION 'No hay permisos administrativos configurados en TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=v_admin AND role='admin')
 THEN RAISE EXCEPTION 'Solo administración'; END IF;
 SELECT user_id INTO v_owner FROM public.clover_coin_requests WHERE id=p_request_id;
 IF v_owner IS NULL THEN RAISE EXCEPTION 'Solicitud inexistente'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,901287));
 SELECT * INTO v_request FROM public.clover_coin_requests
 WHERE id=p_request_id FOR UPDATE;
 IF v_request.status <> 'pending' THEN RAISE EXCEPTION 'Solicitud ya resuelta'; END IF;
 IF p_approve IS TRUE AND NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND enabled AND launched_at<=clock_timestamp()) THEN RAISE EXCEPTION 'Coins desactivado'; END IF;
 IF p_approve IS DISTINCT FROM true THEN
  UPDATE public.clover_coin_allocations SET status='released'
   WHERE request_id=p_request_id AND status='reserved';
  UPDATE public.clover_coin_requests SET status='rejected',reviewed_at=clock_timestamp()
   WHERE id=p_request_id;
  RETURN jsonb_build_object('status','rejected','request_id',p_request_id);
 END IF;
 SELECT * INTO v_p FROM public.productions WHERE id=v_request.production_id FOR UPDATE;
 IF NOT FOUND OR v_p.user_id IS DISTINCT FROM v_request.user_id
 OR COALESCE(to_jsonb(v_p)->>'status','confirmed')<>'confirmed'
 THEN RAISE EXCEPTION 'Producción ya no elegible'; END IF;
 IF EXISTS(SELECT 1 FROM public.production_payments WHERE production_id=v_request.production_id)
 THEN RAISE EXCEPTION 'No se aprueba después de un pago'; END IF;
 IF public.clover_coin_has_incompatible_benefit(v_request.production_id)
 THEN RAISE EXCEPTION 'Beneficio incompatible'; END IF;
 v_budget:=public.clover_coin_budget(v_request.production_id);
 IF v_budget IS DISTINCT FROM v_request.production_budget_ars OR v_budget IS NULL
 OR v_request.discount_ars>ROUND(v_budget*.25,2)
 THEN RAISE EXCEPTION 'El presupuesto cambió; revisar la solicitud'; END IF;
 SELECT EXISTS(
  SELECT 1 FROM public.clover_coin_allocations a
  LEFT JOIN public.clover_coin_events e ON e.payment_id=a.payment_id AND e.event_type='payment'
  WHERE a.request_id=p_request_id AND (e.expires_at<=clock_timestamp() OR e.id IS NULL)
 ) INTO v_expired;
 IF v_expired THEN RAISE EXCEPTION 'Coins vencidos: rechazar solicitud'; END IF;
 IF (SELECT COALESCE(sum(coins),0) FROM public.clover_coin_allocations
   WHERE request_id=p_request_id AND status='reserved')<>v_request.coins_required
 THEN RAISE EXCEPTION 'Reserva inconsistente'; END IF;
 IF EXISTS(
   SELECT 1 FROM public.clover_coin_allocations a
   JOIN public.clover_coin_lot_balances l ON l.payment_id=a.payment_id
   WHERE a.request_id=p_request_id AND a.status='reserved'
   AND l.original_coins-l.reversed_coins<l.allocated_coins
 ) THEN
   RAISE EXCEPTION 'Un pago reservado fue devuelto: rechazar solicitud';
 END IF;
 -- Descuento y consumo en una misma transacción.
 INSERT INTO public.clover_coin_discounts
 (request_id,production_id,original_budget_ars,discount_ars,applied_by)
 VALUES(p_request_id,v_request.production_id,v_budget,v_request.discount_ars,v_admin);
 UPDATE public.productions SET total_amount=v_budget-v_request.discount_ars,updated_at=clock_timestamp() WHERE id=v_request.production_id AND total_amount=v_budget AND status='confirmed';
 IF NOT FOUND THEN RAISE EXCEPTION 'Importe cambiado'; END IF;
 UPDATE public.clover_coin_allocations SET status='spent'
  WHERE request_id=p_request_id AND status='reserved';
 UPDATE public.clover_coin_requests SET status='approved',reviewed_at=clock_timestamp()
  WHERE id=p_request_id;
 RETURN jsonb_build_object('status','approved','request_id',p_request_id,
  'discount_ars',v_request.discount_ars,'gross_ars',v_budget,'net_ars',v_budget-v_request.discount_ars);
END $fn$;

REVOKE ALL ON FUNCTION public.clover_coin_request(uuid,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.clover_coin_admin_decide(uuid,boolean) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.clover_coin_budget(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.clover_coin_has_incompatible_benefit(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_request(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_admin_decide(uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.clover_coin_dashboard()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_user uuid:=auth.uid(); v_enabled boolean;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión'; END IF;
 SELECT enabled AND launched_at<=now() INTO v_enabled FROM public.clover_coin_settings WHERE id;
 IF NOT coalesce(v_enabled,false) THEN RETURN jsonb_build_object('enabled',false); END IF;
 RETURN jsonb_build_object('enabled',true,
 'available',coalesce((SELECT available FROM public.clover_coin_balances WHERE user_id=v_user),0),
 'reserved',coalesce((SELECT sum(a.coins) FROM public.clover_coin_allocations a JOIN public.clover_coin_requests r ON r.id=a.request_id WHERE r.user_id=v_user AND a.status='reserved'),0),
 'productions',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'label',coalesce(nullif(p.property_address,''),p.property_name,'Producción'),'budget',p.total_amount) ORDER BY p.created_at DESC) FROM public.productions p WHERE p.user_id=v_user AND p.status='confirmed' AND p.total_amount>=40000 AND NOT EXISTS(SELECT 1 FROM public.production_payments pp WHERE pp.production_id=p.id) AND NOT EXISTS(SELECT 1 FROM public.clover_coin_requests r WHERE r.production_id=p.id AND r.status IN ('pending','approved')) AND NOT public.clover_coin_has_incompatible_benefit(p.id)),'[]'::jsonb),
 'requests',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'label',coalesce(nullif(p.property_address,''),p.property_name,'Producción'),'status',r.status,'coins',r.coins_required,'discount',r.discount_ars,'budget',r.production_budget_ars) ORDER BY r.id) FROM public.clover_coin_requests r LEFT JOIN public.productions p ON p.id=r.production_id WHERE r.user_id=v_user),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'label',e.property_snapshot,'delta',e.coins_delta,'date',e.recorded_at,'expires',e.expires_at) ORDER BY e.recorded_at DESC,e.id DESC) FROM (SELECT * FROM public.clover_coin_events WHERE user_id=v_user ORDER BY recorded_at DESC,id DESC LIMIT 100) e),'[]'::jsonb));
END $f$;

CREATE OR REPLACE FUNCTION public.clover_coin_admin_dashboard()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_enabled boolean;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN RAISE EXCEPTION 'Solo administración'; END IF;
 SELECT enabled AND launched_at<=now() INTO v_enabled FROM public.clover_coin_settings WHERE id;
 RETURN jsonb_build_object('enabled',coalesce(v_enabled,false),
 'requests',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'label',coalesce(nullif(p.property_address,''),p.property_name,'Producción'),'client',coalesce(pr.full_name,pr.email,'Cliente'),'status',r.status,'coins',r.coins_required,'discount',r.discount_ars,'budget',r.production_budget_ars) ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END,r.id) FROM public.clover_coin_requests r LEFT JOIN public.productions p ON p.id=r.production_id LEFT JOIN public.profiles pr ON pr.id=r.user_id),'[]'::jsonb));
END $f$;
REVOKE ALL ON FUNCTION public.clover_coin_dashboard() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.clover_coin_admin_dashboard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_dashboard() TO authenticated;
GRANT EXECUTE ON FUNCTION public.clover_coin_admin_dashboard() TO authenticated;

-- Keep even mutation RPCs unavailable to clients until concurrency and permissions are tested.
REVOKE ALL ON FUNCTION public.clover_coin_request(uuid,integer),public.clover_coin_admin_decide(uuid,boolean) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.clover_coins_on_payment_insert(),public.clover_coins_on_payment_delete(),public.clover_coins_on_payment_update() FROM PUBLIC,anon,authenticated;
SELECT jsonb_build_object('motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),'events',(SELECT count(*) FROM public.clover_coin_events),'requests',(SELECT count(*) FROM public.clover_coin_requests),'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),'payment_triggers_attached',EXISTS(SELECT 1 FROM pg_trigger WHERE tgname LIKE 'clover_coin_payment_%' AND NOT tgisinternal),'client_can_request',has_function_privilege('authenticated','public.clover_coin_request(uuid,integer)','EXECUTE')) AS resultado_14b;
COMMIT;
