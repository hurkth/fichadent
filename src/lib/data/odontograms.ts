import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Odontogram } from '@/types/domain';

/** Odontogramas del paciente, del más antiguo al más reciente. null = falta la migración 0009. */
export async function getOdontograms(patientId: string): Promise<Odontogram[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('odontograms').select('*').eq('patient_id', patientId).order('created_at');
  if (error?.code === 'PGRST205' || error?.code === '42P01') return null;
  if (error) throw error;
  return (data ?? []) as unknown as Odontogram[];
}
