# Spec 07 · Pulido del MVP para vender

> Estado: **implementado** en `feat/mvp-pulido`. Requiere correr `supabase/migrations/0006_alerta_alergia.sql`.
> Origen: revisión de UX del 30-dic-2026 (app en producción a 980×577, 820×1180, 1180×820 y ~375 px) contrastada con estudios de usabilidad de software dental.

## 1. Regla

Registrar rápido y sin perder datos pesa más que agregar funciones. Ningún cambio de esta spec quita algo que ya se podía hacer.

La app se usa sobre todo en pantallas medianas en vertical y horizontal, pero **debe funcionar igual en celular y laptop, y ningún texto visible nombra un tipo de equipo en particular**.

## 2. Errores corregidos

| ID | Problema | Criterio de aceptación |
|---|---|---|
| B-01 | El precio editado en Nueva visita no se enviaba; la base ponía el de la lista | Si escribo S/ 95 en vez de S/ 80, `createVisit` recibe 95 |
| B-02 | Elegir un servicio y tocar «Guardar visita» sin «Agregar» perdía el tratamiento sin aviso | El tratamiento a medias se agrega solo; si le falta la pieza, no se guarda y se indica qué falta |
| B-03 | El «+» no abría Nueva cita estando ya en Agenda | Abre siempre, y conserva la vista y fecha actuales |

## 3. Mejoras

| ID | Qué | Criterio de aceptación |
|---|---|---|
| F-01 | El dock no tapa contenido | No aparece en Nuevo/Editar paciente ni Nueva visita; ahí queda una barra fija Cancelar + Guardar. En el resto, un degradado separa el contenido del dock |
| F-02 | Un solo buscador que no cambia de pantalla | Escribir en el dock muestra resultados sobre la pantalla actual. En Pacientes el formulario propio solo sale en celular (o si la URL trae `?q=`) |
| F-03 | Cabecera de la ficha | Nombre, historia, DNI y celular se leen completos desde 375 px. Los botones van en su propia fila por debajo de 1280 px |
| F-04 | Sin desplazamiento lateral | Ficha y Nueva visita no desbordan a 375 px. Las pestañas se difuminan en el borde cuando hay más |
| F-04b | Pantallas en vertical | En Inicio, «Ahora» y «Hoy» van apiladas por debajo de 1024 px; en la lista de pacientes los botones son íconos para que se lean nombre y DNI |
| F-05 | «+» predecible | Un solo «+» por pantalla. Desde 1024 px dice qué hace. En la ficha en celular solo queda «Nueva visita» |
| F-06 | Alergia con detalle | Sin detalle, la alerta dice «Alergia: falta detalle» en ficha, listas y buscador, y el formulario lo pide |
| F-07 | Eliminar paciente | Sale de la lista; sigue en Ficha › Datos personales, con confirmación |
| F-08 | Menú de cuenta legible | Fondo opaco |
| F-09 | Modales | Una sola barra de desplazamiento; título y botones siempre visibles. En celular, fecha y hora en filas separadas |
| F-10 | Correo de confirmación con marca | Plantilla en `supabase/templates/confirm-signup.html` (se pega en Supabase, ver README) |
| F-11 | Nueva visita corta | Primero los servicios frecuentes y «Ver todos»; pieza, estado, notas y precio aparecen al elegir servicio. Las piezas caben sin desplazar de lado |
| F-15 | Alta rápida | Obligatorio: nombres, apellidos y celular. DNI opcional (si se escribe, 8 dígitos y sin duplicar). Correo, domicilio, ocupación, historia en papel y estado civil van en «Más datos» |
| F-24 | Textos sin «tablet» | Portada, preguntas frecuentes y login |

## 4. Decisiones

- **Servicios frecuentes:** lista fija por nombre (`QUICK_SERVICES`). Si el consultorio tiene 8 servicios o menos, o no coincide con al menos 3, se muestran todos. Ordenarlos por uso real queda en el backlog.
- **DNI opcional:** la columna ya aceptaba `null` y el índice único lo ignora; no hay cambio de esquema.
- **Textos de la portada:** si ya se guardó la landing desde `/admin/landing`, manda lo guardado en `site_content` y hay que cambiarlo ahí.

## 5. Fuera de esta spec

Varios odontólogos, odontograma, borrador automático y el resto: ver [`backlog.md`](backlog.md).
