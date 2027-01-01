# Spec 09 · Odontograma

> Estado: **implementado**. Migración 0009 aplicada en el proyecto `fichadent` el 1-ene-2027.
> Pide: feedback de las odontólogas (31-dic-2026), «llenarlo tal cual el formato oficial».

## 1. Base

NTS N.° 188-MINSA/DGIESP-2022 (RM 559-2022/MINSA). No se pudo descargar el PDF oficial: las reglas salen de una
transcripción de la norma de 2022 y del PDF de la de 2019 (NTS 150). **Una odontóloga debe validar siglas, símbolos y colores.**

| De la norma de 2022 | Solo de la de 2019 (confirmar) |
|---|---|
| Ausente DNE/DEX/DAO, coronas CM/CF/CMC/CV/CLM, restauraciones, colores, casi todos los símbolos | Caries MB/CE/CD/CDP con su detalle, defectos del esmalte, desgaste, posición, transposición, pulpotomía |

Movilidad: se ofrecen grados 1 a 3. Sellante: la norma de 2022 menciona una sigla que no se pudo leer; por ahora solo se dibuja.

## 2. Reglas

1. Un **inicial** por paciente y los de **evolución** que hagan falta. El nuevo parte de lo último registrado.
2. Un solo borrador abierto a la vez. Lo edita todo el equipo; lo cierra un odontólogo o el titular.
3. **Cerrado no se modifica ni se borra.** Lo impide la base (trigger), no solo la pantalla.
4. Azul: buen estado o no patológico. Rojo: mal estado, temporal o patológico. El gráfico, en negro.
5. Cada permanente tiene 2 recuadros y cada temporal, 1. Si no alcanzan, el último junta las siglas.
6. Si dos personas editan a la vez, la segunda recibe un aviso y no pisa lo guardado.
7. En **Nueva visita › Agregar tratamiento**, las piezas se eligen tocando el mismo gráfico (reemplaza la cuadrícula de números).
   Muestra de fondo los hallazgos del último odontograma; ahí se eligen piezas y se escribe en los recuadros; los hallazgos se marcan en la ficha.
8. **Cada recuadro se puede tocar para escribir** hasta 6 caracteres, en azul o rojo (feedback 1-ene). Lo escrito a mano conserva su
   recuadro y las siglas automáticas usan los libres. En Nueva visita se guarda junto con la visita en el odontograma abierto;
   si el último está cerrado, se abre uno de evolución.
9. **Pintar sectores** (feedback 1-ene): 4 caras, centro dividido (4 en molares, 2 en premolares, 1 en anteriores) y cada raíz, en azul
   o rojo. Tocar una pieza **siempre la abre en grande** y ahí se pinta;
   desde esa ventana también se elige para el tratamiento (Nueva visita) o se marca un hallazgo (ficha). Repetir el color despinta. Es dibujo libre:
   no cambia los hallazgos ni pone siglas.
10. Al escribir una sigla con color fijo en la norma (CD, DEX…), el recuadro propone ese color; se puede cambiar.

## 3. Código

- `src/lib/odontogram.ts`: hallazgos, caras y validación. La usan la pantalla y el servidor.
- `src/components/features/odontogram/`: gráfico (SVG), panel de la pieza, pestaña y hoja A4.
- `supabase/migrations/0009_odontograma.sql` y `supabase/tests/odontograma.sql`.
