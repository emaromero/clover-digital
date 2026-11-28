-- PARCHE 01A - SOLAMENTE EN SUPABASE DE PRUEBAS.
-- Reemplaza una funcion; NO modifica pagos ni saldos.
-- NO EJECUTAR EN EL PROYECTO PRINCIPAL.
BEGIN;
DO $guard$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL THEN
  RAISE EXCEPTION 'Proyecto sin marca TEST: abortado';
 END IF;
 IF NOT EXISTS (
  SELECT 1 FROM public.clover_coins_test_guard
  WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY'
 ) THEN RAISE EXCEPTION 'Marcador TEST incorrecto: abortado'; END IF;
END $guard$;

CREATE OR REPLACE FUNCTION public.clover_coins_on_payment_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 v_conf public.clover_coin_settings%ROWTYPE;
 v_owner uuid;
 v_property text;
 v_now timestamptz;
BEGIN
 SELECT * INTO v_conf FROM public.clover_coin_settings WHERE id;
 v_now:=clock_timestamp();
 IF NOT FOUND OR NOT v_conf.enabled OR v_conf.launched_at IS NULL
 OR v_now < v_conf.launched_at THEN
   RETURN NEW;
 END IF;
 SELECT p.user_id,
  COALESCE(NULLIF(to_jsonb(p)->>'property_address',''),
           NULLIF(to_jsonb(p)->>'property_name',''),'Producción')
 INTO v_owner,v_property
 FROM public.productions p
 WHERE p.id=NEW.production_id;
 IF v_owner IS NULL THEN
  RAISE EXCEPTION 'Coin: produccion sin cliente principal';
 END IF;
 INSERT INTO public.clover_coin_events
  (payment_id,production_id,user_id,event_type,amount_ars,coins_delta,
   recorded_at,expires_at,property_snapshot,notes)
 VALUES
  (NEW.id,NEW.production_id,v_owner,'payment',NEW.amount,
   round(NEW.amount/1000,5),v_now,v_now+interval '12 months',
   v_property,'Pago registrado');
 RETURN NEW;
END $fn$;
COMMIT;