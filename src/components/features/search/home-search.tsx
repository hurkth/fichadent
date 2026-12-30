'use client';

import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { PatientResults, ResultsPanel } from '@/components/shared/patient-results';
import { usePatientSearch } from '@/hooks/use-patient-search';
import type { PatientCard } from '@/types/domain';

export interface HomeSearchProps {
  /** Tablero de Inicio (Ahora, Hoy, Recientes). */
  children: ReactNode;
  initialQuery?: string;
  initialResults?: PatientCard[];
}

/**
 * Buscador de Inicio. La consulta vive en ?q= (la escribe el buscador del dock en tablet o el
 * de arriba en móvil), así "atrás" desde la ficha conserva los resultados.
 * Tablet: resultados en un panel de vidrio que sube desde el dock. Móvil: reemplazan el tablero.
 */
export function HomeSearch({ children, initialQuery = '', initialResults = [] }: HomeSearchProps) {
  const params = useSearchParams();
  const q = params.get('q') ?? '';
  const search = usePatientSearch(q, { query: initialQuery.trim(), results: initialResults });

  const setQ = (value: string) => {
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set('q', value);
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
  };

  const hasQuery = q.trim().length >= 2;
  const results = hasQuery ? <PatientResults q={q} search={search} /> : null;

  return (
    <>
      {/* Móvil: buscador arriba */}
      <label className="glass-float flex h-14 shrink-0 items-center gap-2.5 rounded-full pr-1.5 pl-5 text-ink-muted md:hidden">
        <Search className="size-5 shrink-0" strokeWidth={2.2} aria-hidden />
        <input
          type="search"
          aria-label="Buscar paciente por nombre, DNI o celular"
          placeholder="Nombre, DNI o celular"
          autoComplete="off"
          enterKeyHint="search"
          defaultValue={q}
          key={q === '' ? 'empty' : 'q'}
          onChange={(e) => setQ(e.target.value)}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-[17px] font-semibold text-ink outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? (
          <button type="button" aria-label="Borrar búsqueda" onClick={() => setQ('')} className="flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-fill text-ink">
            <X className="size-5" aria-hidden />
          </button>
        ) : null}
      </label>

      {hasQuery ? <div className="glass-card rounded-[28px] p-2 md:hidden">{results}</div> : null}
      <div className={hasQuery ? 'hidden md:contents' : 'contents'}>{children}</div>

      {/* ≥ 768 px: panel flotante sobre el dock */}
      {results ? <ResultsPanel>{results}</ResultsPanel> : null}
    </>
  );
}
