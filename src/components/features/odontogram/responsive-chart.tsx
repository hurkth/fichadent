'use client';

import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { BoxNote, Paint } from '@/lib/odontogram';
import { BoxDialog } from './box-dialog';
import { OdontogramChart, type OdontogramChartProps, type Quadrant } from './chart';
import { PaintDialog, type Brush } from './paint-tools';

const QUADRANTS: { value: Quadrant; label: string }[] = [
  { value: 'sup-der', label: 'Superior derecha' },
  { value: 'sup-izq', label: 'Superior izquierda' },
  { value: 'inf-der', label: 'Inferior derecha' },
  { value: 'inf-izq', label: 'Inferior izquierda' },
];

export interface ResponsiveChartProps extends Pick<OdontogramChartProps, 'findings' | 'selected'> {
  /** Botón dentro de la pieza en grande. Sin `onPaint`, es lo que hace tocar la pieza. */
  onPick?: (tooth: string) => void;
  pickLabel?: (tooth: string) => string;
  /** Permite escribir en los recuadros. */
  onNote?: (note: BoxNote) => void;
  /** Permite pintar: tocar una pieza la abre en grande. */
  onPaint?: (paint: Paint) => void;
}

/** Gráfico completo; en celular, por cuadrantes para que cada pieza se pueda tocar. */
export function ResponsiveChart({ findings, selected, onPick, pickLabel, onNote, onPaint }: ResponsiveChartProps) {
  const [quadrant, setQuadrant] = useState<Quadrant>('sup-der');
  const [box, setBox] = useState<{ tooth: string; box: number } | null>(null);
  const [brush, setBrush] = useState<Brush>('bad');
  const [zoom, setZoom] = useState<string | null>(null);

  const props: Omit<OdontogramChartProps, 'quadrant' | 'className'> = {
    findings,
    selected,
    onBox: onNote ? (tooth, i) => setBox({ tooth, box: i }) : undefined,
    onPick: onPaint ? setZoom : onPick,
  };

  return (
    <div className="flex flex-col gap-3">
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

      {box && onNote ? <BoxDialog {...box} findings={findings} onSave={onNote} onClose={() => setBox(null)} /> : null}
      {zoom && onPaint ? (
        <PaintDialog
          tooth={zoom}
          findings={findings}
          brush={brush}
          onBrush={setBrush}
          onPaint={onPaint}
          action={
            onPick && pickLabel
              ? {
                  label: pickLabel(zoom),
                  onClick: () => {
                    setZoom(null);
                    onPick(zoom);
                  },
                }
              : undefined
          }
          onClose={() => setZoom(null)}
        />
      ) : null}
    </div>
  );
}
