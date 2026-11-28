# Clover Coins V1 — Motor de prueba (main)
Los archivos SQL de esta carpeta **no se aplican automáticamente**: no están en `supabase/migrations`.
NO ejecutar en producción. La bandera real `reward_settings.program_enabled` sigue apagada.

## Orden de ejecución SOLO en Supabase TEST
1. Abrir el proyecto de test y corroborar manualmente su *project ref*.
2. Ejecutar `00_MARCAR_ENTORNO_TEST.sql`.
3. Ejecutar `01_MOTOR_COINS_TEST.sql` (instala tablas y triggers, DESACTIVADO).
4. Ejecutar `02_PRUEBAS_MOTOR_TEST.sql` (requiere una producción con cliente principal; los cambios ficticios se revierten mediante ROLLBACK).
5. Guardar el NOTICE PASS o el error íntegro para revisar.

**Qué resuelve:** pagos de $40.000 y $50.000 generan 40 y 50 Coins; anulaciones registran movimiento inverso; histórico visible sin borrar evento; no acredita pagos anteriores; precisión de cinco decimales. La protección contra duplicación usa una restricción única por pago y tipo de evento.

**Qué NO resuelve aún:** saldo disponible con vencimientos, canjes, reservas, aprobación, ajuste negativo después de gastar Coins, UI del cliente o administración. Esta fase no se conecta con la aplicación y no realiza activación comercial.

La marca de TEST es una precaución, no identifica de manera inviolable el proyecto; es obligatorio verificar el entorno correcto. **No copiar a `supabase/migrations`**. Los SQL 00 y 01 modifican el esquema de TEST; el 02 usa ROLLBACK.

## Próximo control
Verificar la salida del SQL de pruebas y revisar que los pagos parciales no superen indebidamente el presupuesto de la producción. Después implementar el saldo real, consumo por vencimientos y solicitud de canje aprobada por administración. No desplegar en producción sin autorización explícita.
