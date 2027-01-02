import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VisitForm } from '@/components/features/visit/visit-form';
import { getAppointmentDoctor } from '@/lib/data/appointments';
import { getServicesCatalog } from '@/lib/data/catalogs';
import { getOdontograms } from '@/lib/data/odontograms';
import { getPatient, getPatientAlerts } from '@/lib/data/patients';
import { getVisits } from '@/lib/data/visits';
import { ongoingTreatments } from '@/lib/billing';
import { fullName, shortName } from '@/lib/format';

export const metadata: Metadata = { title: 'Nueva visita' };

/** F06 · Nueva visita. `?cita=` llega desde la agenda (fase 2). */
export default async function NewVisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cita?: string; continuar?: string }> }) {
  const [{ id }, { cita, continuar }] = await Promise.all([params, searchParams]);
  const [patient, alerts, services, doctorId, odontograms, visits] = await Promise.all([getPatient(id), getPatientAlerts(id), getServicesCatalog(), getAppointmentDoctor(cita), getOdontograms(id), getVisits(id)]);
  if (!patient) notFound();

  return (
    <main className="flex flex-1 flex-col">
      <VisitForm
        patient={{ id, name: fullName(patient), shortName: shortName(patient), record_number: patient.record_number }}
        alerts={alerts}
        services={services}
        findings={odontograms?.at(-1)?.findings}
        ongoing={ongoingTreatments(visits)}
        continueId={continuar}
        appointmentId={cita ?? null}
        appointmentDoctorId={doctorId}
      />
    </main>
  );
}
