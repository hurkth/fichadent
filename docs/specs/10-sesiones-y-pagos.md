# Spec 10 · Tratamientos en varias sesiones y pagos por partes

> Estado: **implementado** en `feat/sesiones-y-pagos`. Requiere la migración 0010 **antes** de publicar: «Guardar visita» usa `save_visit()`.
> Pide: feedback de las odontólogas (2-ene-2027): «una endodoncia sale 500, en 3 visitas, y la pagan por partes».

## 1. Reglas

1. Un tratamiento se registra **una vez**, con su precio total. Las demás visitas lo **continúan** como sesión 2, 3…
2. Se escribe **lo que paga ese día**, no el acumulado. Saldo = precio − pagos vigentes.
3. No se cobra más que el saldo, ni se baja el precio por debajo de lo pagado. Lo impide la base.
4. Un pago no se edita ni se borra: se **anula** (odontólogo o titular) y queda quién y cuándo. La asistente registra, no anula.
5. Planificado sin adelanto no cuenta como deuda.
6. Los tratamientos anteriores a esta versión (`billable = false`) **no cuentan en el saldo**: no se sabe si ya se pagaron.
   Entran cuando se les registra un pago.
7. Con varias piezas, el pago se reparte en orden: completa la primera y sigue con la siguiente.
8. Visita, tratamientos, sesiones y pagos se guardan juntos o no se guarda nada.

## 2. Pantallas

- **Nueva visita**: «Tratamientos en curso» (Continuar hoy · cómo queda · paga hoy · qué se hizo), «Paga hoy» al agregar uno nuevo y forma de pago.
- **Ficha › Pagos**: total, pagado y saldo; por tratamiento, sus pagos, «Registrar pago» y «Cambiar precio».
- **Ficha › Resumen**: saldo por cobrar y «Continuar» en cada pendiente. **Visitas**: número de sesión y lo que pagó ese día.

## 3. Código

`supabase/migrations/0010_sesiones_y_pagos.sql`, `supabase/tests/pagos.sql`, `src/lib/{billing,visits}.ts`, `src/lib/actions/{visits,payments}.ts`,
`src/components/features/visit/continue-treatments.tsx`, `src/components/features/patient/payments-tab.tsx`.

## 4. Fuera de alcance

Recibos, facturación SUNAT, caja diaria, devoluciones y descuentos.
