-- 16B: prueba de regresión de presupuestos, exclusivamente transaccional.
-- No deja datos permanentes. No ejecutar por partes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $test$
DECLARE
 v_user uuid; v_admin uuid; v_source uuid; v_target uuid; v_payment uuid;
 v_request uuid; v_result jsonb; v_balance numeric; v_net numeric;
 v_started timestamptz:=clock_timestamp(); v_old_count bigint; v_denied boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND NOT enabled AND launched_at IS NULL) OR EXISTS(SELECT 1 FROM public.clover_coin_events) OR EXISTS(SELECT 1 FROM public.clover_coin_requests) THEN RAISE EXCEPTION 'Estado inicial inesperado'; END IF;
 -- Serialize against live payments and economic RPCs during this short test.
 PERFORM pg_catalog.pg_advisory_xact_lock(901287,1402);
 SELECT user_id INTO v_user FROM public.productions WHERE user_id IS NOT NULL ORDER BY created_at LIMIT 1;
 SELECT user_id INTO v_admin FROM public.user_roles WHERE role='admin' AND user_id IS DISTINCT FROM v_user LIMIT 1;
 IF v_user IS NULL OR v_admin IS NULL THEN RAISE EXCEPTION 'Faltan titular y administrador distintos'; END IF;
 SELECT count(*) INTO v_old_count FROM public.production_payments;
 -- Synthetic productions: do not change existing customer budgets.
 INSERT INTO public.productions(user_id,property_name,status,total_amount) VALUES(v_user,'VALIDACION COINS 16B ORIGEN','confirmed',200000) RETURNING id INTO v_source;
 INSERT INTO public.productions(user_id,property_name,status,total_amount) VALUES(v_user,'VALIDACION COINS 16B DESTINO','confirmed',70000) RETURNING id INTO v_target;
 UPDATE public.clover_coin_settings SET enabled=true,launched_at=v_started WHERE id;
 INSERT INTO public.production_payments(production_id,amount,payment_method,paid_at) VALUES(v_source,200000,'transfer',clock_timestamp()) RETURNING id INTO v_payment;
 SELECT available INTO v_balance FROM public.clover_coin_balances WHERE user_id=v_user;
 IF v_balance IS DISTINCT FROM 200::numeric THEN RAISE EXCEPTION 'Acreditación incorrecta: %',v_balance; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_user,'role','authenticated')::text,true);
 v_result:=public.clover_coin_request(v_target,200);
 v_request:=(v_result->>'id')::uuid;
 IF v_request IS NULL OR NOT EXISTS(SELECT 1 FROM public.clover_coin_requests WHERE id=v_request AND status='pending') THEN RAISE EXCEPTION 'Solicitud no creada'; END IF;
 IF (SELECT available FROM public.clover_coin_balances WHERE user_id=v_user) IS DISTINCT FROM 0::numeric THEN RAISE EXCEPTION 'Reserva incorrecta'; END IF;
 v_denied:=false;
 BEGIN
  UPDATE public.productions SET total_amount=80000 WHERE id=v_target;
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Primero resolver la solicitud pendiente de Coins' THEN RAISE; END IF;
  v_denied:=true;
 END;
 IF NOT v_denied THEN RAISE EXCEPTION 'Presupuesto pendiente pudo editarse'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_admin,'role','authenticated')::text,true);
 PERFORM public.clover_coin_admin_decide(v_request,false);
 IF (SELECT available FROM public.clover_coin_balances WHERE user_id=v_user) IS DISTINCT FROM 200::numeric THEN RAISE EXCEPTION 'Rechazo no libera saldo'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_user,'role','authenticated')::text,true);
 v_request:=(public.clover_coin_request(v_target,200)->>'id')::uuid;
 PERFORM set_config('request.jwt.claim.sub',v_admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_admin,'role','authenticated')::text,true);
 PERFORM public.clover_coin_admin_decide(v_request,true);
 SELECT total_amount INTO v_net FROM public.productions WHERE id=v_target;
 IF v_net IS DISTINCT FROM 60000::numeric THEN RAISE EXCEPTION 'Descuento incorrecto: %',v_net; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_discounts WHERE request_id=v_request AND discount_ars=10000) THEN RAISE EXCEPTION 'Auditoría de descuento faltante'; END IF;
 v_denied:=false;
 BEGIN
  UPDATE public.productions SET total_amount=70000 WHERE id=v_target;
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Presupuesto con canje aprobado: no editar importe manualmente' THEN RAISE; END IF;
  v_denied:=true;
 END;
 IF NOT v_denied THEN RAISE EXCEPTION 'Presupuesto aprobado pudo editarse'; END IF;
 UPDATE public.productions SET status='completed' WHERE id=v_target;
 IF NOT EXISTS(SELECT 1 FROM public.productions WHERE id=v_target AND status='completed' AND total_amount=60000) THEN RAISE EXCEPTION 'Edición legítima de estado falló'; END IF;
 v_denied:=false;
 BEGIN
  DELETE FROM public.productions WHERE id=v_target;
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Producción con historial de Coins: no eliminar; revisar desde administración' THEN RAISE; END IF;
  v_denied:=true;
 END;
 IF NOT v_denied THEN RAISE EXCEPTION 'Producción con canje pudo eliminarse'; END IF;
 DELETE FROM public.production_payments WHERE id=v_payment;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_events WHERE payment_id=v_payment AND event_type='refund' AND coins_delta=-200) THEN RAISE EXCEPTION 'Reversión faltante'; END IF;
 IF (SELECT available FROM public.clover_coin_balances WHERE user_id=v_user) IS DISTINCT FROM 0::numeric THEN RAISE EXCEPTION 'Saldo posterior a reversión incorrecto'; END IF;
 IF (SELECT count(*) FROM public.production_payments)<>v_old_count THEN RAISE EXCEPTION 'Conteo inesperado de pagos'; END IF;
END $test$;
SELECT jsonb_build_object('resultado','PASS','acreditacion',true,'reserva',true,'rechazo_libera',true,'aprobacion_neta_60000',true,'reversion',true,'presupuesto_pendiente_protegido',true,'presupuesto_aprobado_protegido',true,'cambio_estado_permitido',true,'eliminacion_protegida',true,'rollback','se ejecuta al finalizar') AS resultado_16b;
ROLLBACK;
