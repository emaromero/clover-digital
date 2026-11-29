-- 16A: protección de presupuestos y titularidad antes de activar.
-- Ejecutar en Supabase principal. No activa Coins ni altera datos.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $g$
BEGIN
 IF to_regclass('public.clover_coins_test_guard') IS NOT NULL THEN RAISE EXCEPTION 'No ejecutar en TEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.clover_coin_settings WHERE id AND NOT enabled AND launched_at IS NULL) THEN RAISE EXCEPTION 'Motor debe estar inactivo y sin lanzamiento'; END IF;
 IF EXISTS(SELECT 1 FROM public.clover_coin_events) OR EXISTS(SELECT 1 FROM public.clover_coin_requests) THEN RAISE EXCEPTION 'Existen movimientos: revisar'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.invita_config WHERE id AND enabled) THEN RAISE EXCEPTION 'Invita no activo'; END IF;
END $g$;

CREATE OR REPLACE FUNCTION public.clover_coin_production_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 -- CLOVER_COINS_PRODUCTION_GUARD_V1
 IF TG_OP='DELETE' THEN
  IF EXISTS(SELECT 1 FROM public.clover_coin_requests WHERE production_id=OLD.id AND status IN ('pending','approved'))
     OR EXISTS(SELECT 1 FROM public.clover_coin_events WHERE production_id=OLD.id)
  THEN RAISE EXCEPTION 'Producción con historial de Coins: no eliminar; revisar desde administración'; END IF;
  RETURN OLD;
 END IF;
 IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
  IF EXISTS(SELECT 1 FROM public.clover_coin_requests WHERE production_id=OLD.id AND status IN ('pending','approved'))
     OR EXISTS(SELECT 1 FROM public.clover_coin_events WHERE production_id=OLD.id)
  THEN RAISE EXCEPTION 'Producción con Coins: no cambiar identificador ni titular'; END IF;
 END IF;
 IF NEW.total_amount IS DISTINCT FROM OLD.total_amount
 AND EXISTS(SELECT 1 FROM public.clover_coin_requests WHERE production_id=OLD.id AND status='approved')
 THEN RAISE EXCEPTION 'Presupuesto con canje aprobado: no editar importe manualmente'; END IF;
 IF NEW.total_amount IS DISTINCT FROM OLD.total_amount
 AND EXISTS(SELECT 1 FROM public.clover_coin_requests WHERE production_id=OLD.id AND status='pending')
 AND NOT EXISTS(
  SELECT 1 FROM public.clover_coin_discounts d JOIN public.clover_coin_requests r ON r.id=d.request_id
  WHERE r.production_id=OLD.id AND r.status='pending'
  AND d.original_budget_ars=OLD.total_amount
  AND NEW.total_amount=d.original_budget_ars-d.discount_ars
 ) THEN RAISE EXCEPTION 'Primero resolver la solicitud pendiente de Coins'; END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.clover_coin_production_guard() FROM PUBLIC,anon,authenticated;

-- Tomar el mismo lock antes de modificar filas de producciones.
DROP TRIGGER IF EXISTS clover_coin_production_lock ON public.productions;
CREATE TRIGGER clover_coin_production_lock BEFORE INSERT OR UPDATE OR DELETE ON public.productions
FOR EACH STATEMENT EXECUTE FUNCTION public.clover_coin_economic_lock();
DROP TRIGGER IF EXISTS clover_coin_production_guard ON public.productions;
CREATE TRIGGER clover_coin_production_guard BEFORE UPDATE OR DELETE ON public.productions
FOR EACH ROW EXECUTE FUNCTION public.clover_coin_production_guard();

SELECT jsonb_build_object('motor_enabled',(SELECT enabled FROM public.clover_coin_settings WHERE id),
 'invita_enabled',(SELECT enabled FROM public.invita_config WHERE id),
 'production_triggers',(SELECT count(*) FROM pg_trigger WHERE tgrelid='public.productions'::regclass AND NOT tgisinternal AND tgenabled IN ('O','A') AND tgname IN ('clover_coin_production_lock','clover_coin_production_guard')),
 'events',(SELECT count(*) FROM public.clover_coin_events),
 'requests',(SELECT count(*) FROM public.clover_coin_requests)) AS resultado_16a;
COMMIT;
