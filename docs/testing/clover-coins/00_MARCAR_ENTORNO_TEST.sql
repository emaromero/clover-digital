-- Crear EXCLUSIVAMENTE en Supabase TEST, confirmando manualmente el project ref.
-- El marcador solo previene ejecuciones accidentales: NO certifica el proyecto.
CREATE TABLE IF NOT EXISTS public.clover_coins_test_guard (
 id boolean PRIMARY KEY DEFAULT true CHECK(id),
 marker text NOT NULL CHECK(marker='CLOVER_COINS_ISOLATED_TEST_ONLY')
);
INSERT INTO public.clover_coins_test_guard(id,marker)
VALUES(true,'CLOVER_COINS_ISOLATED_TEST_ONLY')
ON CONFLICT(id) DO NOTHING;
REVOKE ALL ON public.clover_coins_test_guard FROM PUBLIC,anon,authenticated;
