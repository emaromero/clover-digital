# Clover Coins V1 — entorno aislado

Archivos de simulación en main; todavía no integrados al sitio ni a Supabase. No ejecutar SQL en producción.

## Estado
- Motor matemático puro y 17 pruebas unitarias.
- Sin acceso a Supabase ni escrituras de pagos.
- NO está conectado a los componentes, ni acredita Coins reales.
- Clover Invita y Rewards en producción permanecen intactos.

## Prueba local
`npm ci`
`node scripts/test-reward-coins.mjs`
`npx tsc --noEmit`

## Antes de integración
1. Exportar definiciones (pg_get_functiondef) de funciones Rewards/Invita relevantes y políticas RLS, sin credenciales.
2. Implementar migración transaccional de pago -> lote de Coins y reversión con idempotencia por payment_id.
3. Definir versión y estado único de canje/reserva, bloqueo por fila y aprobación atómica.
4. Fijar fecha de lanzamiento FUTURA en la DB de pruebas, sin retroactividad.
5. Pruebas de integración en proyecto TEST diferente del Supabase productivo.
6. Validar que cuentas con acceso compartido no obtengan datos financieros ni Coins ajenos.
7. Aprobar la integración funcional y activación únicamente después de las pruebas completas.

## Precaución de redondeo
`coinsForPayment` convierte pesos a Coins preservando cinco decimales (centavos/100000). El motor SQL deberá usar `numeric`, ser idempotente por `payment_id` y mantener la misma escala.
