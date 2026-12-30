# Backlog de Fichadent

Orden por valor para el dentista y para la venta. Tamaño: S = horas, M = pocos días, L = una semana o más.
Cada ítem grande necesita su propia spec en esta carpeta antes de programarse.

## Hecho

- F-01 a F-11, F-15 y F-24: [spec 07](07-pulido-mvp.md).
- F-22 Varios odontólogos y asistentes: [spec 08](08-varios-odontologos.md).
- F-13 (en parte): WhatsApp con mensaje listo y editable desde Inicio y la cita.
- F-14: estados de la cita y «Atender» → visita enlazada.

## Siguiente

| ID | Mejora | Listo cuando | Tamaño |
|---|---|---|---|
| F-22b | Una cuenta en varios consultorios, o cada odontólogo solo con sus pacientes | Ver límites de la [spec 08](08-varios-odontologos.md) | L |
| F-12 | Odontograma según NTS 188 (MINSA) | FDI, azul y rojo, versión inicial con fecha que no se altera. Contrastar la norma completa antes de la spec | L |
| F-13b | Lista «Citas de mañana» | Se recorren los recordatorios del día siguiente uno tras otro | S |
| F-17 | Borrador automático de visita | Si se cierra la app o cae internet, lo escrito sigue ahí | M |
| F-07b | Recuperar paciente eliminado | Se restaura desde la app, sin pedirlo a soporte | S |
| F-16 | Pacientes menores de edad | Se guarda apoderado y su celular | M |
| F-18 | Importar pacientes desde Excel | Carga con vista previa de nombre, DNI y celular | M |
| F-19 | Primeros pasos | Guía de 3 tareas: precios, primer paciente, primera cita | S |
| F-11b | Servicios frecuentes por uso real | El orden sale de lo que cada consultorio registra | S |

## Después

| ID | Mejora | Listo cuando | Tamaño |
|---|---|---|---|
| F-20 | Presupuesto y pagos | PDF por WhatsApp y saldo del paciente | L |
| F-21 | Recordatorios automáticos | Salen solos el día anterior, con registro de envío | L |
| F-23 | Consentimiento e historia en PDF | Se guarda el consentimiento y se exporta la historia | M |
| F-25 | Comprobantes SUNAT (futuro lejano) | Boleta o factura desde un pago registrado; requiere F-20 | L |

## Técnico

- E2E con Playwright contra un Supabase de staging.
- SMTP propio para los correos.
- Panel interno para activar planes.
