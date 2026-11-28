-- CLOVER COINS V1 - SOLO SUPABASE TEST, NUNCA PRODUCCION.
-- Requiere tabla public.clover_coins_test_guard con id=true,
-- marker='CLOVER_COINS_ISOLATED_TEST_ONLY'. Arranca DESACTIVADO.
BEGIN;
DO $g$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL THEN
  RAISE EXCEPTION 'Bloqueado: falta marcador TEST';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.clover_coins_test_guard
 WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN
  RAISE EXCEPTION 'Bloqueado: marcador TEST incorrecto';
 END IF;
END $g$;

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
 OR v_now<v_conf.launched_at THEN RETURN NEW; END IF;
 SELECT p.user_id,
  COALESCE(NULLIF(to_jsonb(p)->>'property_address',''),
           NULLIF(to_jsonb(p)->>'property_name',''),'Producción')
 INTO v_owner,v_property FROM public.productions p WHERE p.id=NEW.production_id;
 IF v_owner IS NULL THEN RAISE EXCEPTION 'Coin: produccion sin cliente principal'; END IF;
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

DROP TRIGGER IF EXISTS clover_coin_payment_insert ON public.production_payments;
CREATE TRIGGER clover_coin_payment_insert AFTER INSERT ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_insert();
DROP TRIGGER IF EXISTS clover_coin_payment_delete ON public.production_payments;
CREATE TRIGGER clover_coin_payment_delete BEFORE DELETE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_delete();
DROP TRIGGER IF EXISTS clover_coin_payment_update ON public.production_payments;
CREATE TRIGGER clover_coin_payment_update BEFORE UPDATE ON public.production_payments
FOR EACH ROW EXECUTE FUNCTION public.clover_coins_on_payment_update();

ALTER TABLE public.clover_coin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clover_coin_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clover_coin_settings FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.clover_coin_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.clover_coin_events TO authenticated;
DROP POLICY IF EXISTS clover_coin_events_read_own ON public.clover_coin_events;
CREATE POLICY clover_coin_events_read_own ON public.clover_coin_events
FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
COMMENT ON TABLE public.clover_coin_events IS
'Eventos del motor TEST: acreditaciones y anulaciones. Aun no reservas ni canjes.';
COMMIT;
