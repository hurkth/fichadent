import Link from 'next/link';
import { LoaderCircle, SearchX, UserPlus } from 'lucide-react';
import type { PatientSearchState } from '@/hooks/use-patient-search';
import { newPatientHref } from '@/lib/routes';
import { PatientPoster } from './patient-poster';

/** Resultados del buscador en vivo. Los usan Inicio y el dock (cualquier pantalla). */
export function PatientResults({ q, search }: { q: string; search: PatientSearchState }) {
  const settled = search.query === q.trim() && !search.loading;

  if (search.error) {
    return (
      <p role="alert" className="m-0 px-3 py-4 text-base font-bold text-alert">
        {search.error}
      </p>
    );
  }
  if (!settled) {
    return (
      <p className="m-0 flex items-center gap-2 px-3 py-4 text-[15px] font-semibold text-ink-muted">
        <LoaderCircle className="size-5 animate-spin" aria-hidden />
        Buscando…
      </p>
    );
  }
  return (
    <div aria-live="polite" className="flex flex-col">
      <h2 className="m-0 px-3 pt-2 pb-1 text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">
        {search.results.length ? `${search.results.length} ${search.results.length === 1 ? 'paciente' : 'pacientes'}` : `No encontramos “${search.query}”`}
      </h2>
      {search.results.length === 0 ? (
        <p className="m-0 flex items-center gap-2 px-3 pb-2 text-[15px] font-semibold text-ink-muted">
          <SearchX className="size-5" aria-hidden />
          Revisa cómo está escrito o busca por DNI o celular.
        </p>
      ) : (
        search.results.map((p) => <PatientPoster key={p.id} patient={p} variant="row" />)
      )}
      <Link
        href={newPatientHref(search.query)}
        className="mt-1 flex min-h-14 items-center gap-2.5 rounded-[22px] px-3 text-[15px] font-bold text-brand-700 no-underline hover:bg-white/60"
      >
        <UserPlus className="size-5" aria-hidden />
        Crear paciente “{search.query}”
      </Link>
    </div>
  );
}

/** Panel de vidrio que sube desde el dock (≥ 768 px). */
export function ResultsPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-10 bottom-[100px] z-40 hidden justify-center md:flex">
      <div className="glass-float max-h-[60vh] w-full max-w-[860px] overflow-y-auto rounded-[32px] bg-white p-2">{children}</div>
    </div>
  );
}
