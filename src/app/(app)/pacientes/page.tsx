import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, UserPlus, Users } from 'lucide-react';
import { ButtonLink, buttonClasses } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { PaperRecordsNote } from '@/components/shared/paper-records-note';
import { PatientRow } from '@/components/shared/patient-row';
import { PatientsBrowser } from '@/components/features/search/patients-browser';
import { DeletePatientButton } from '@/components/features/patient/delete-patient-button';
import { PATIENTS_PAGE_SIZE, listPatients, searchPatients } from '@/lib/data/patients';
import { cn } from '@/lib/cn';
import { fullName } from '@/lib/format';

export const metadata: Metadata = { title: 'Pacientes' };

/** Lista de pacientes: ver, editar (en la ficha), eliminar. Se filtra al escribir (PatientsBrowser). */
export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const page = Math.max(0, Number.parseInt(sp.page ?? '1', 10) - 1 || 0);

  const [{ patients, total }, found] = await Promise.all([listPatients(page), searchPatients(q, 50)]);
  const pages = total > 0 ? Math.ceil(total / PATIENTS_PAGE_SIZE) : 1;
  const pageHref = (n: number) => `/pacientes?page=${n + 1}`;

  return (
    <main className="flex flex-1 flex-col">
      <PatientsBrowser total={Math.max(total, 0)} initialQuery={q} initialResults={found}>
        {patients.length === 0 ? (
            <>
              <EmptyState
                icon={Users}
                tone="gold"
                title="Aún no hay pacientes"
                description="Registra tu primer paciente con sus datos y antecedentes médicos."
                actions={
                  <ButtonLink href="/pacientes/nuevo">
                    <UserPlus className="size-5" aria-hidden />
                    Nuevo paciente
                  </ButtonLink>
                }
              />
              <PaperRecordsNote />
            </>
        ) : (
          patients.map((p) => (
            <PatientRow
              key={p.id}
              patient={p}
              href={`/pacientes/${p.id}`}
              extra={<DeletePatientButton patientId={p.id} name={fullName(p)} redirectTo={null} compact />}
            />
          ))
        )}

        {pages > 1 ? (
          <nav aria-label="Páginas" className="mt-3 flex items-center justify-center gap-3">
            <Link
              href={pageHref(page - 1)}
              aria-disabled={page === 0}
              className={cn(buttonClasses('secondary', 'sm'), page === 0 && 'pointer-events-none opacity-50')}
            >
              <ChevronLeft className="size-5" aria-hidden />
              Anterior
            </Link>
            <span className="text-[15px] font-bold text-ink-muted">
              Página {page + 1} de {pages}
            </span>
            <Link
              href={pageHref(page + 1)}
              aria-disabled={page + 1 >= pages}
              className={cn(buttonClasses('secondary', 'sm'), page + 1 >= pages && 'pointer-events-none opacity-50')}
            >
              Siguiente
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          </nav>
        ) : null}
      </PatientsBrowser>
    </main>
  );
}
