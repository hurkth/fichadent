'use client';

import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { BoxNote } from '@/lib/odontogram';
import { BoxDialog } from './box-dialog';
import { OdontogramChart, type OdontogramChartProps, type Quadrant } from './chart';

const QUADRANTS: { value: Quadrant; label: string }[] = [
  { value: 'sup-der', label: 'Superior derecha' },
  { value: 'sup-izq', label: 'Superior izquierda' },
  { value: 'inf-der', label: 'Inferior derecha' },
  { value: 'inf-izq', label: 'Inferior izquierda' },
];

/** Gráfico completo; en celular, por cuadrantes para que cada pieza se pueda tocar. */
export function ResponsiveChart({
  onNote,
  ...rest
}: Omit<OdontogramChartProps, 'quadrant' | 'className' | 'onBox'> & {
  /** Permite escribir en los recuadros. */
  onNote?: (note: BoxNote) => void;
}) {
  const [target, setTarget] = useState<{ tooth: string; box: number } | null>(null);
  const props = { ...rest, onBox: onNote ? (tooth: string, box: number) => setTarget({ tooth, box }) : undefined };
  const [quadrant, setQuadrant] = useState<Quadrant>('sup-der');
  return (
    <>
      <div className="flex flex-col gap-3 sm:hidden">
        <SegmentedControl label="Parte de la boca" stretch options={QUADRANTS} value={quadrant} onChange={setQuadrant} className="grid grid-cols-2 rounded-[26px]" />
        <div className="rounded-2xl bg-white p-1.5">
          <OdontogramChart {...props} quadrant={quadrant} className="block w-full" />
        </div>
      </div>
      <div className="hidden rounded-2xl bg-white px-2 py-3 sm:block">
        <p aria-hidden className="m-0 mb-2 text-center text-base font-extrabold tracking-wide text-ink">ODONTOGRAMA</p>
        <OdontogramChart {...props} className="mx-auto block w-full max-w-[980px]" />
      </div>
      {target && onNote ? <BoxDialog {...target} findings={rest.findings} onSave={onNote} onClose={() => setTarget(null)} /> : null}
    </>
  );
}
