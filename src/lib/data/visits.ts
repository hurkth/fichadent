import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { linkVisits, type SessionRow } from '@/lib/visits';
import type { TreatmentWithService, VisitWithTreatments } from '@/types/domain';

/** Visitas con sus tratamientos, sesiones y pagos, de la más reciente a la más antigua. */
export const getVisits = cache(async (patientId: string): Promise<VisitWithTreatments[]> => {
  const supabase = await createClient();
  const [visitsRes, paymentsRes, sessionsRes] = await Promise.all([
    supabase
      .from('visits')
      .select('*, treatments!treatments_clinic_id_visit_id_fkey(*, service:services(id, name))')
      .eq('patient_id', patientId)
      .is('deleted_at', null)
      .order('visit_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('payments').select('*').eq('patient_id', patientId).order('paid_on').order('created_at'),
    supabase.from('treatment_sessions').select('treatment_id, visit_id, notes, visit:visits!treatment_sessions_clinic_id_visit_id_fkey!inner(patient_id)').eq('visit.patient_id', patientId),
  ]);
  const error = visitsRes.error ?? paymentsRes.error ?? sessionsRes.error;
  if (error) throw error;

  return linkVisits(
    (visitsRes.data ?? []) as unknown as VisitWithTreatments[],
    paymentsRes.data ?? [],
    (sessionsRes.data ?? []) as unknown as SessionRow[],
  );
});

/** Planificados y en proceso (Resumen · Tratamientos pendientes). */
export function pendingTreatments(visits: VisitWithTreatments[]): TreatmentWithService[] {
  return visits.flatMap((v) => v.treatments).filter((t) => t.status !== 'done');
}
