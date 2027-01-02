import type { PostgrestError } from '@supabase/supabase-js';
import type { ZodError } from 'zod';

/** Traduce errores de Postgres/Supabase a mensajes para el doctor. */
export function dbErrorMessage(error: Pick<PostgrestError, 'code' | 'message'>): string {
  if (error.code === '23505' && error.message.includes('dni')) return 'Ya existe un paciente con ese DNI.';
  if (error.code === '23514' && error.message.includes('appointments_time_order')) return 'La hora de fin debe ser después del inicio.';
  if (error.code === '23514' && error.message.includes('appointments_who')) return 'Elige un paciente o escribe el nombre.';
  if (error.message?.includes('pago: supera el saldo')) return 'El pago supera el saldo del tratamiento.';
  if (error.message?.includes('pago: falta el precio')) return 'Primero ponle precio al tratamiento.';
  if (error.message?.includes('pago: el precio es menor')) return 'El precio no puede ser menor que lo ya pagado.';
  if (error.message?.includes('pago: solo un odontólogo')) return 'Solo un odontólogo puede anular un pago.';
  if (error.message?.includes('odontograma cerrado')) return 'Este odontograma ya está cerrado. Crea uno nuevo para registrar cambios.';
  if (error.message?.includes('solo un odontólogo')) return 'Solo un odontólogo puede cerrar el odontograma.';
  if (error.message?.includes('odontograms_one_')) return 'Ya hay un odontograma abierto para este paciente. Recarga la página.';
  if (error.code === '23505') return 'Ese registro ya existe.';
  if (error.message?.includes('doctor_id')) return 'Elige un odontólogo con acceso al consultorio.';
  if (error.code === '23514') return 'Hay un dato con formato no válido.';
  if (error.code === '42501') return 'No tienes permiso para hacer esto.';
  if (error.message?.toLowerCase().includes('fetch')) return 'Sin conexión con el servidor. Inténtalo otra vez.';
  return 'No se pudo guardar. Inténtalo otra vez.';
}

/** { campo: primer mensaje } a partir de un error de zod. */
export function fieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
