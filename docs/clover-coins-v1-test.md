# Clover Coins V1 — entorno aislado

Rama: dev/clover-coins-v1-test. No editar main ni ejecutar SQL en producción.

## Estado
- Motor matemático puro y 16 pruebas unitarias.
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
7. Aprobar despliegue a main solamente después de pruebas completas.

## Precaución de redondeo
`coinsForPayment` redondea a dos decimales por pago. La migración SQL debe replicar exactamente ese redondeo, y no se deben aceptar pagos artificialmente fraccionados para generar Coins adicionales.
