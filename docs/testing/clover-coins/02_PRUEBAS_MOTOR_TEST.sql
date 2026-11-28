-- TEST DE INTEGRACION: EXCLUSIVAMENTE EN SUPABASE TEST.
-- Todo el test corre en una transaccion que se revierte con ROLLBACK.
BEGIN;
DO $g$ BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NULL THEN
  RAISE EXCEPTION 'Solo proyecto TEST';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coins_test_guard
 WHERE id AND marker='CLOVER_COINS_ISOLATED_TEST_ONLY') THEN
  RAISE EXCEPTION 'Falta marcador TEST';
 END IF;
END $g$;
UPDATE public.clover_coin_settings
 SET enabled=true,launched_at=clock_timestamp()-interval '1 minute',updated_at=now()
 WHERE id=true;
DO $t$
DECLARE v_prod uuid; v_owner uuid; v_p1 uuid; v_p2 uuid; v_total numeric(18,5);
BEGIN
 SELECT id,user_id INTO v_prod,v_owner FROM public.productions
 WHERE user_id IS NOT NULL ORDER BY created_at DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Crear una produccion de prueba con titular'; END IF;
 INSERT INTO public.production_payments(production_id,amount,payment_method,paid_at,notes)
 VALUES(v_prod,40000,'transfer',clock_timestamp(),'Coins TEST anticipo')
 RETURNING id INTO v_p1;
 INSERT INTO public.production_payments(production_id,amount,payment_method,paid_at,notes)
 VALUES(v_prod,50000,'transfer',clock_timestamp(),'Coins TEST saldo')
 RETURNING id INTO v_p2;
 SELECT COALESCE(sum(coins_delta),0) INTO v_total FROM public.clover_coin_events
 WHERE payment_id IN(v_p1,v_p2);
 IF v_total<>90 THEN RAISE EXCEPTION 'Esperado 90 Coins; obtenido %',v_total; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_events
 WHERE payment_id IN(v_p1,v_p2) AND user_id IS DISTINCT FROM v_owner) THEN
  RAISE EXCEPTION 'Titular incorrecto';
 END IF;
 BEGIN
  UPDATE public.production_payments SET amount=100 WHERE id=v_p1;
  RAISE EXCEPTION 'ERROR: cambio indebido permitido';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM='ERROR: cambio indebido permitido' THEN RAISE; END IF;
 END;
 DELETE FROM public.production_payments WHERE id=v_p1;
 SELECT COALESCE(sum(coins_delta),0) INTO v_total
 FROM public.clover_coin_events WHERE payment_id IN(v_p1,v_p2);
 IF v_total<>50 THEN RAISE EXCEPTION 'Esperado 50 Coins; obtenido %',v_total; END IF;
 IF (SELECT count(*) FROM public.clover_coin_events
 WHERE payment_id=v_p1 AND event_type='refund')<>1 THEN
  RAISE EXCEPTION 'Reversion duplicada o ausente';
 END IF;
 RAISE NOTICE 'PASS: 2 pagos parciales, titular, edicion bloqueada, anulacion y reverso';
END $t$;
ROLLBACK;
-- No quitar el ROLLBACK. Los datos ficticios y la activacion de TEST se revierten.
