# Spec 08 · Varios odontólogos y asistentes por consultorio

> Estado: **implementado** en `feat/ux-varias-odontologas` (sobre `main`). Requiere las migraciones 0006 y 0007, ya aplicadas en el proyecto `fichadent` (30 y 31-dic-2026).
> Toma de [futuro-multidoctor.md](futuro-multidoctor.md) el modo `shared`. Pruebas de la base: `supabase/tests/run.sh`.

## 1. La regla

Pacientes y citas son **del consultorio**. Cada persona entra con su propia cuenta y todo el equipo ve lo mismo. Con un solo odontólogo, la app se ve igual que antes.

## 2. Quién puede qué

| Acción | Titular (`owner`) | Odontólogo (`dentist`) | Asistente (`assistant`) |
|---|---|---|---|
| Ver y registrar pacientes, visitas, archivos y citas | Sí | Sí | Sí |
| Figurar como quien atiende | Sí | Sí | No |
| Eliminar pacientes | Sí | Sí | No |
| Ajustes, precios, web, equipo y auditoría | Sí | No | No |

Se aplica en la base (RLS, triggers y funciones), no solo en la pantalla.

## 3. Invitar

1. Ajustes › Equipo › nombre, correo y rol → enlace para enviar por WhatsApp.
2. El enlace vence en 7 días, sirve una vez y solo para ese correo. En la base queda su huella, no el código.
3. Quien lo abre solo crea su contraseña y entra al consultorio. No se le crea uno propio.
4. «Quitar acceso» lo saca de inmediato; lo que registró conserva su nombre. Se puede devolver.

## 4. Quién atiende

- `visits.doctor_id` y `appointments.doctor_id`. Lo ya registrado queda a nombre de quien lo creó.
- El selector «Atiende» aparece solo si hay más de un odontólogo. Propone el de la cita, o a uno mismo; la asistente elige.
- La agenda filtra por odontólogo (`?doctor=`) y la ficha dice quién atendió cada visita, también con una sola odontóloga («sin registrar» si no consta).

## 5. Límites actuales

- Un correo pertenece a **un solo** consultorio. Quien ya tiene cuenta no puede ser invitado con ese correo.
- No hay modo «cada doctor ve solo los suyos» (consultorios que alquilan sillón). Diseño en `futuro-multidoctor.md`.
- Un solo titular por consultorio; cambiarlo se hace a mano.
- Dos citas a la misma hora se permiten, también para el mismo odontólogo.
