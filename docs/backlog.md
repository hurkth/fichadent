# Backlog · Fichadent

## Correos

- [ ] **Configurar SMTP propio (bloquea "Olvidé mi contraseña" para dentistas).**
      Sin él, Supabase solo envía correos a cuentas del equipo del proyecto.
  - Requiere: dominio, servicio de envío (ej. Resend) y Authentication › Emails › SMTP Settings.
- [ ] **Personalizar los textos** en Authentication › Emails › Templates. Hoy llegan en inglés y sin marca.
      En el plan gratis, este proyecto no deja editarlos hasta tener SMTP propio.
  - Prioridad: "Reset password" (visto el 31-dic). Luego "Confirm sign up", hoy apagado.
  - En español, con logo y color de Fichadent; remitente `Fichadent`.
  - Listo cuando: un correo que no es del equipo recibe el mensaje fuera de spam y el enlace abre Fichadent.

## Infraestructura

- [ ] **Supabase gratis**: puede pausar proyectos con poca actividad en 7 días y no permite descargar copias de seguridad.
      Resolver antes de que un consultorio cargue pacientes reales.

## UX

- [x] Menú inferior: las iniciales («KC») y el logo no decían qué eran. Ahora hay una pestaña **Ajustes** con nombre, también en celular; el logo pasa a Inicio (nota de Kevo, 31-dic).
- [x] Pacientes se filtra al escribir, sin botón «Buscar», y encuentra por cualquier parte del DNI o celular y por N.º de historia (migración 0008).
- [x] «Atendió: …» en la última visita, el historial y la cita, también con una sola odontóloga.
- [x] La ficha ya no muestra un círculo grande con iniciales: parecía una foto faltante.
- [ ] **Foto real del paciente, opcional** (tomarla con la cámara desde la ficha).
      Evidencia: 35 % menos órdenes al paciente equivocado con foto en la historia ([JAMA Netw Open 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7658731)); no hay evidencia para avatares dibujados.
  - Listo cuando: pide consentimiento, en menores al apoderado; se puede quitar; sin foto no deja un hueco.

## Sesiones y pagos (spec 10)

- [x] Un tratamiento en varias visitas, con pagos por partes y saldo (feedback de las odontólogas, 2-ene).
- [ ] Recibo para imprimir o enviar por WhatsApp.
- [ ] Lista de pacientes con saldo y caja del día (cuánto entró y por qué medio).
- [ ] Número de sesiones previstas («2 de 3»).

## Odontograma (spec 09)

- [x] Formato de la NTS N.° 188-MINSA: inicial y evolución, hallazgos, recuadros, bloqueo al cerrar e impresión (feedback de las odontólogas, 31-dic).
- [ ] **Validación de una odontóloga** contra el PDF oficial de la norma: símbolos, siglas y colores.
- [ ] Al marcar un tratamiento como «Realizado», proponerlo en el odontograma de evolución.
- [ ] Firma digital certificada (Ley 30024). Hoy se imprime y se firma a mano.

## Equipo del consultorio (spec 08)

- [ ] Una cuenta en varios consultorios. Hoy un correo pertenece a uno solo.
- [ ] Modo «cada odontólogo ve solo sus pacientes» ([diseño](specs/futuro-multidoctor.md)).
- [ ] Cambiar de titular desde la app.

## Después del piloto

- [ ] Páginas de privacidad y términos (revisión de un abogado).
- [ ] Panel interno para activar planes.
- [ ] E2E con Playwright contra un Supabase de staging.
- [ ] Next 16.
- [ ] Hosting para uso comercial.
