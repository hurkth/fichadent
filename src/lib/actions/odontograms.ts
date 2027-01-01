'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { odontogramSchema, type OdontogramInput } from '@/lib/schemas/odontogram';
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
