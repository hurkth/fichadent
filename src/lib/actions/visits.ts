'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { visitSchema, type VisitRawInput } from '@/lib/schemas/visit';
import { money, splitPayment } from '@/lib/billing';
import type { Json } from '@/types/database';
import type { ActionResult, TreatmentStatus } from '@/types/domain';
import { dbErrorMessage, fieldErrors } from './errors';

/**
 * F06 · Guarda la visita, sus tratamientos, las sesiones que continúan y lo que paga hoy.
 * Un tratamiento con varias piezas → una fila por pieza (D-05). Boca completa → tooth null.
 */
export async function createVisit(patientId: string, input: VisitRawInput): Promise<ActionResult<{ id: string; count: number }>> {
  const parsed = visitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa los datos de la visita.', fieldErrors: fieldErrors(parsed.error) };
  const { treatments, sessions, method, ...visit } = parsed.data;

  const supabase = await createClient();

  // El servicio que requiere pieza debe traer pieza o boca completa.
  const serviceIds = [...new Set(treatments.map((t) => t.serviceId))];
  if (serviceIds.length) {
    const { data: services } = await supabase.from('services').select('id, name, requires_tooth').in('id', serviceIds);
    const needsTooth = new Map((services ?? []).map((s) => [s.id, s]));
    const missing = treatments.find((t) => needsTooth.get(t.serviceId)?.requires_tooth && !t.wholeMouth && t.teeth.length === 0);
    if (missing) return { ok: false, error: `Elige la pieza para "${needsTooth.get(missing.serviceId)?.name}".` };
  }

  const rows: Json[] = [];
  for (const t of treatments) {
    const teeth = t.wholeMouth || t.teeth.length === 0 ? [null] : t.teeth;
    const price = t.price ?? null;
    const paid = t.paid ?? 0;
    if (paid > 0 && price === null) return { ok: false, error: 'Ponle precio al tratamiento para registrar el pago.' };
    if (price !== null && paid > money(price * teeth.length)) return { ok: false, error: 'El pago supera el precio del tratamiento.' };
    const parts = splitPayment(paid, teeth.map(() => price ?? 0));
    // Sin precio → la base usa el precio del consultorio (trigger de 0003).
    teeth.forEach((tooth, i) => rows.push({ service_id: t.serviceId, tooth, status: t.status, notes: t.notes || null, price, paid: parts[i]! }));
  }

  // Todo o nada: visita, tratamientos, sesiones y pagos (0010).
  const { data: id, error } = await supabase.rpc('save_visit', {
    p_patient: patientId,
    p_visit: visit as unknown as Json,
    p_treatments: rows,
    p_sessions: sessions.map((x) => ({ treatment_id: x.treatmentId, status: x.status, notes: x.notes || null, paid: x.paid ?? 0 })),
    p_method: method,
  });
  if (error) return { ok: false, error: dbErrorMessage(error) };

  revalidatePath(`/pacientes/${patientId}`);
  revalidatePath('/inicio');
  return { ok: true, data: { id, count: rows.length + sessions.length } };
}

/** Ficha · Visitas: cambiar estado de un tratamiento (ej. En proceso → Realizado). */
export async function updateTreatmentStatus(id: string, patientId: string, status: TreatmentStatus): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('treatments').update({ status }).eq('id', id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, data: undefined };
}
