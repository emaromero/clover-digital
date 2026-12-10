-- CLOVER ADMIN | VISTA DE CUENTA DEL CLIENTE
-- RPC de SOLO LECTURA para mostrar Clover Coins en la vista administrativa del portal.
-- Requiere que Clover Coins 1.0 ya esté instalado en el proyecto principal.
-- No acredita, reserva, consume, modifica ni revierte Coins.

CREATE OR REPLACE FUNCTION public.clover_coin_admin_client_dashboard(
  p_client_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_admin uuid := auth.uid();
  v_enabled boolean := false;
BEGIN
  IF v_admin IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = v_admin
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo administración';
  END IF;

  IF p_client_id IS NULL THEN
    RAISE EXCEPTION 'Falta identificar al cliente';
  END IF;

  SELECT COALESCE(enabled AND launched_at <= clock_timestamp(), false)
  INTO v_enabled
  FROM public.clover_coin_settings
  WHERE id = true;

  RETURN jsonb_build_object(
    'enabled', COALESCE(v_enabled, false),

    'available', COALESCE((
      SELECT available
      FROM public.clover_coin_balances
      WHERE user_id = p_client_id
    ), 0),

    'reserved', COALESCE((
      SELECT SUM(a.coins)
      FROM public.clover_coin_allocations a
      JOIN public.clover_coin_requests r
        ON r.id = a.request_id
      WHERE r.user_id = p_client_id
        AND a.status = 'reserved'
    ), 0),

    'requests', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'label', COALESCE(
            NULLIF(p.property_address, ''),
            p.property_name,
            'Producción'
          ),
          'status', r.status,
          'coins', r.coins_required,
          'discount', r.discount_ars,
          'budget', r.production_budget_ars,
          'created_at', r.created_at,
          'reviewed_at', r.reviewed_at
        )
        ORDER BY r.created_at DESC
      )
      FROM public.clover_coin_requests r
      LEFT JOIN public.productions p
        ON p.id = r.production_id
      WHERE r.user_id = p_client_id
    ), '[]'::jsonb),

    'events', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'label', e.property_snapshot,
          'delta', e.coins_delta,
          'date', e.recorded_at,
          'expires', e.expires_at
        )
        ORDER BY e.recorded_at DESC, e.id DESC
      )
      FROM (
        SELECT id, property_snapshot, coins_delta, recorded_at, expires_at
        FROM public.clover_coin_events
        WHERE user_id = p_client_id
        ORDER BY recorded_at DESC, id DESC
        LIMIT 100
      ) e
    ), '[]'::jsonb)
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.clover_coin_admin_client_dashboard(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.clover_coin_admin_client_dashboard(uuid)
TO authenticated;

COMMENT ON FUNCTION public.clover_coin_admin_client_dashboard(uuid)
IS 'Vista administrativa de solo lectura del saldo, movimientos y solicitudes Clover Coins de un cliente. Requiere rol admin.';
