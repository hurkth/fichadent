'use server';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { paymentSchema } from '@/lib/schemas/visit';
import type { ActionResult } from '@/types/domain';
import { dbErrorMessage } from './errors';

/** Abono a un tratamiento desde la ficha. La base no deja pasar del saldo. */
export async function recordPayment(patientId: string, treatmentId: string, input: z.input<typeof paymentSchema>): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Revisa los datos del pago.' };
  const supabase = await createClient();
  const { error } = await supabase.from('payments').insert({ patient_id: patientId, treatment_id: treatmentId, ...parsed.data });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, data: undefined };
}

/** Un pago mal registrado se anula: queda en el historial con quién y cuándo. */
export async function voidPayment(patientId: string, id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('payments').update({ voided_at: new Date().toISOString() }).eq('id', id).select('id');
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (!data?.length) return { ok: false, error: 'No se encontró el pago. Recarga la página.' };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, data: undefined };
}

export async function updateTreatmentPrice(patientId: string, treatmentId: string, price: number): Promise<ActionResult> {
  if (!Number.isFinite(price) || price < 0 || price > 999999) return { ok: false, error: 'Escribe el precio en soles, ej. 80 o 80.50' };
  const supabase = await createClient();
  const { error } = await supabase.from('treatments').update({ price }).eq('id', treatmentId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, data: undefined };
}
