'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useClinic, useTeam } from '@/components/shared/clinic-context';
import { ageFrom, formatDate, fullName } from '@/lib/format';
import { describeFinding, teethOf, type Finding } from '@/lib/odontogram';
import type { Odontogram, Patient } from '@/types/domain';
import { OdontogramChart } from './chart';

export interface PrintSheetProps {
  patient: Patient;
  odontogram: Odontogram;
  findings: Finding[];
  specifications: string;
  observations: string;
}

/** Hoja A4. Solo aparece al imprimir (ver .print-sheet en globals.css). */
export function PrintSheet({ patient, odontogram: o, findings, specifications, observations }: PrintSheetProps) {
  const { clinic } = useClinic();
  const { nameOf } = useTeam();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return null;

  const age = ageFrom(patient.birth_date);
  const data = [
    ['Paciente', fullName(patient)],
    ['Historia', patient.record_number],
    ['DNI', patient.dni ?? '—'],
    ['Edad', age === null ? '—' : `${age} años`],
    ['Tipo', o.kind === 'initial' ? 'Inicial' : 'Evolución'],
    ['Fecha', formatDate(o.closed_at ?? o.created_at)],
  ];

  return createPortal(
    <div className="print-sheet" aria-hidden>
      <p className="m-0 text-center text-[11px] font-bold">
        {[clinic.name, clinic.address, clinic.phone].filter(Boolean).join(' · ')}
      </p>
      <h1 className="mt-1 mb-2 text-center text-[20px] font-extrabold">ODONTOGRAMA{o.closed_at ? '' : ' (BORRADOR)'}</h1>
      <dl className="m-0 mb-3 grid grid-cols-3 gap-x-4 gap-y-1 text-[11px]">
        {data.map(([k, v]) => (
          <div key={k} className="flex gap-1">
            <dt className="font-bold">{k}:</dt>
            <dd className="m-0">{v}</dd>
          </div>
        ))}
      </dl>
      <OdontogramChart findings={findings} className="block w-full" />
      <section className="mt-3 text-[11px] leading-snug">
        <h2 className="m-0 text-[12px] font-extrabold">ESPECIFICACIONES</h2>
        {findings.length ? (
          <ul className="m-0 mt-1 columns-2 gap-6 pl-4">
            {sortFindings(findings).map((f) => (
              <li key={f.id}>
                {f.to ? '' : `Pieza ${f.tooth}: `}
                {describeFinding(f)}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="m-0 mt-1 min-h-6 border-b border-black whitespace-pre-wrap">{specifications}</p>
        <h2 className="m-0 mt-2 text-[12px] font-extrabold">OBSERVACIONES</h2>
        <p className="m-0 min-h-6 border-b border-black whitespace-pre-wrap">{observations}</p>
      </section>
      <div className="mt-14 ml-auto w-64 break-inside-avoid border-t border-black pt-1 text-center text-[11px]">
        {nameOf(o.closed_by) ? <strong className="block">{nameOf(o.closed_by)}</strong> : null}
        Firma y sello del cirujano dentista
      </div>
    </div>,
    document.body,
  );
}

/** Por número de pieza; las que abarcan varias, al final. */
export function sortFindings(list: Finding[]): Finding[] {
  return [...list].sort((a, b) => Number(Boolean(a.to)) - Number(Boolean(b.to)) || Number(teethOf(a)[0]) - Number(teethOf(b)[0]));
}
