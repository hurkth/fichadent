import type { Payment, VisitWithTreatments } from '@/types/domain';

export type SessionRow = { treatment_id: string; visit_id: string; notes: string | null };

/** Une visitas (de la más reciente a la más antigua) con los pagos y sesiones de sus tratamientos. */
export function linkVisits(visits: VisitWithTreatments[], payments: Payment[], sessions: SessionRow[]): VisitWithTreatments[] {
  const order = new Map(visits.map((v, i) => [v.id, visits.length - i]));
  const full = visits.map((v) => ({
    ...v,
    treatments: (v.treatments ?? [])
      .filter((t) => !t.deleted_at)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((t) => ({
        ...t,
        payments: payments.filter((p) => p.treatment_id === t.id),
        sessions: sessions
          .filter((s) => s.treatment_id === t.id && order.has(s.visit_id))
          .sort((a, b) => order.get(a.visit_id)! - order.get(b.visit_id)!)
          .map(({ visit_id, notes }) => ({ visit_id, notes })),
      })),
  }));
  const all = full.flatMap((v) => v.treatments);
  return full.map((v) => ({ ...v, continued: all.filter((t) => t.visit_id !== v.id && t.sessions.some((s) => s.visit_id === v.id)) }));
}
