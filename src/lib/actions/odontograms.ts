'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { boxNotesSchema, odontogramSchema, type OdontogramInput } from '@/lib/schemas/odontogram';
import { setBoxNote, type BoxNote, type Finding } from '@/lib/odontogram';
import type { ActionResult } from '@/types/domain';
import type { Json } from '@/types/database';
import { dbErrorMessage } from './errors';

/** Abre el inicial, o uno nuevo que parte de lo registrado en el último cerrado. */
export async function startOdontogram(patientId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: last, error: e1 } = await supabase
    .from('odontograms')
    .select('findings')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (e1) return { ok: false, error: dbErrorMessage(e1) };
  const { error } = await supabase
    .from('odontograms')
    .insert({ patient_id: patientId, kind: last ? 'evolution' : 'initial', findings: last?.findings ?? [] });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, data: undefined };
}

/**
 * Guarda el borrador y, con `close`, lo cierra (después ya no se puede cambiar).
 * `version` evita pisar lo que otra persona guardó mientras tanto.
 */
export async function saveOdontogram(
  id: string,
  patientId: string,
  version: string,
  input: OdontogramInput,
  close = false,
): Promise<ActionResult<{ version: string }>> {
  const parsed = odontogramSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Revisa los datos del odontograma.' };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('odontograms')
    .update({
      ...parsed.data,
      findings: parsed.data.findings as unknown as Json,
      ...(close ? { closed_at: new Date().toISOString() } : {}),
    })
    .eq('id', id)
    .eq('updated_at', version)
    .select('updated_at')
    .maybeSingle();
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (!data) return { ok: false, error: 'Otra persona cambió este odontograma. Recarga la página para ver lo último.' };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, data: { version: data.updated_at } };
}

/**
 * Recuadros escritos en Nueva visita. Van al odontograma abierto; si no hay, abre uno (el cerrado no se toca).
 * Repetirla con lo mismo da el mismo resultado: si luego falla la visita, se puede reintentar.
 */
export async function saveBoxNotes(patientId: string, notes: BoxNote[]): Promise<ActionResult> {
  const parsed = boxNotesSchema.safeParse(notes);
  if (!parsed.success) return { ok: false, error: 'Revisa lo escrito en los recuadros del odontograma.' };
  const supabase = await createClient();

  // Dos intentos: si alguien guardó entre la lectura y la escritura, se aplica sobre lo último.
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: last, error: e1 } = await supabase
      .from('odontograms')
      .select('id, findings, closed_at, updated_at')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (e1) return { ok: false, error: dbErrorMessage(e1) };
    const findings = parsed.data.reduce(setBoxNote, (last?.findings ?? []) as unknown as Finding[]) as unknown as Json;

    if (!last || last.closed_at) {
      const { error } = await supabase.from('odontograms').insert({ patient_id: patientId, kind: last ? 'evolution' : 'initial', findings });
      if (error?.code === '23505') continue;
      if (error) return { ok: false, error: dbErrorMessage(error) };
      revalidatePath(`/pacientes/${patientId}`);
      return { ok: true, data: undefined };
    }
    const { data, error } = await supabase.from('odontograms').update({ findings }).eq('id', last.id).eq('updated_at', last.updated_at).select('id').maybeSingle();
    if (error) return { ok: false, error: dbErrorMessage(error) };
    if (data) {
      revalidatePath(`/pacientes/${patientId}`);
      return { ok: true, data: undefined };
    }
  }
  return { ok: false, error: 'Otra persona está cambiando este odontograma. Intenta de nuevo.' };
}
