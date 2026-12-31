'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LoaderCircle, Search, UserPlus, X } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientRow } from '@/components/shared/patient-row';
import { usePatientSearch } from '@/hooks/use-patient-search';
import { pluralize } from '@/lib/format';
import type { PatientCard } from '@/types/domain';
import { newPatientHref } from './search-results';

export interface PatientsBrowserProps {
  total: number;
  initialQuery: string;
  initialResults: PatientCard[];
  /** Lista completa y paginación: se ve cuando no hay búsqueda. */
  children: ReactNode;
}

/**
 * Pacientes: la lista se filtra mientras se escribe, sin botón. La consulta queda en ?q=
 * para que "atrás" desde la ficha la conserve. Es el único buscador de esta pantalla.
 */
export function PatientsBrowser({ total, initialQuery, initialResults, children }: PatientsBrowserProps) {
  const [q, setQ] = useState(initialQuery);
  const ref = useRef<HTMLInputElement>(null);
  const search = usePatientSearch(q, { query: initialQuery, results: initialResults }, 50);
  const term = q.trim();
  const searching = term.length >= 2;
  const settled = search.query === term && !search.loading;
  const first = search.query.length < 2;

  useEffect(() => {
    const url = new URL(window.location.href);
    if (term === (url.searchParams.get('q') ?? '')) return;
    if (term) url.searchParams.set('q', term);
    else url.searchParams.delete('q');
    url.searchParams.delete('page');
    window.history.replaceState(null, '', url);
  }, [term]);

  // La URL cambió desde fuera (tocar "Pacientes" en el menú, atrás): el campo la sigue.
  const urlQ = useSearchParams()?.get('q') ?? '';
  useEffect(() => {
    const actual = new URL(window.location.href).searchParams.get('q') ?? '';
    setQ((value) => (value.trim() === actual ? value : actual));
  }, [urlQ]);

  const subtitle = !searching
    ? pluralize(total, 'paciente', 'pacientes')
    : !settled
      ? 'Buscando…'
      : `${pluralize(search.results.length, 'resultado', 'resultados')} para “${term}”`;

  return (
    <>
      <PageHeader
        title="Pacientes"
        subtitle={<span aria-live="polite">{subtitle}</span>}
        actions={
          <ButtonLink href="/pacientes/nuevo">
            <UserPlus className="size-5" aria-hidden />
            Nuevo paciente
          </ButtonLink>
        }
      >
        <label className="mt-2 flex h-14 items-center gap-3 rounded-[14px] border-[1.5px] border-line bg-surface pr-1.5 pl-4 focus-within:border-brand-700 focus-within:ring-4 focus-within:ring-brand-500/20">
          {searching && !settled ? (
            <LoaderCircle className="size-5 shrink-0 animate-spin text-brand-700" aria-hidden />
          ) : (
            <Search className="size-5 shrink-0 text-ink-muted" aria-hidden />
          )}
          <input
            ref={ref}
            type="search"
            aria-label="Buscar paciente por nombre, DNI, celular o número de historia"
            placeholder="Nombre, DNI, celular o N.º de historia"
            autoComplete="off"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQ('');
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-[17px] font-semibold text-ink outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {q ? (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                setQ('');
                ref.current?.focus();
              }}
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-fill text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          ) : null}
        </label>
      </PageHeader>

      <section className="flex flex-1 flex-col gap-3 px-4 py-5 md:gap-2 md:px-8 md:py-6">
        {!searching ? (
          children
        ) : search.error ? (
          <p role="alert" className="m-0 text-base font-bold text-alert">
            {search.error}
          </p>
        ) : !settled && (first || search.results.length === 0) ? null : search.results.length === 0 ? (
          <EmptyState
            icon={Search}
            title={`No encontramos “${term}”`}
            description="Revisa cómo está escrito, o prueba con otro dato: nombre, DNI, celular o N.º de historia."
            actions={
              <ButtonLink href={newPatientHref(term)}>
                <UserPlus className="size-5" aria-hidden />
                Crear paciente
              </ButtonLink>
            }
          />
        ) : (
          <>
            {search.results.map((p) => (
              <PatientRow key={p.id} patient={p} href={`/pacientes/${p.id}`} />
            ))}
            <Link href={newPatientHref(term)} className="inline-flex min-h-12 items-center gap-2 self-start px-2 text-[15px] font-bold">
              <UserPlus className="size-5" aria-hidden />
              ¿No es ninguno? Crear paciente
            </Link>
          </>
        )}
      </section>
    </>
  );
}
