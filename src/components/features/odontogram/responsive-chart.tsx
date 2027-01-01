'use client';

import { useRef, useState } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { BoxNote, Paint, Surface } from '@/lib/odontogram';
import { BoxDialog } from './box-dialog';
import { OdontogramChart, type OdontogramChartProps, type Quadrant } from './chart';
import { BrushPicker, PaintDialog, paintWith, type Brush } from './paint-tools';

const QUADRANTS: { value: Quadrant; label: string }[] = [
  { value: 'sup-der', label: 'Superior derecha' },
  { value: 'sup-izq', label: 'Superior izquierda' },
  { value: 'inf-der', label: 'Inferior derecha' },
  { value: 'inf-izq', label: 'Inferior izquierda' },
];

export interface ResponsiveChartProps extends Pick<OdontogramChartProps, 'findings' | 'selected'> {
  onPick?: (tooth: string, surface: Surface | null) => void;
  /** Nombre de lo que hace tocar un diente cuando no se está pintando. */
  pickLabel?: string;
  /** Permite escribir en los recuadros. */
  onNote?: (note: BoxNote) => void;
  /** Permite pintar sectores. */
  onPaint?: (paint: Paint) => void;
}

/** Gráfico completo; en celular, por cuadrantes para que cada pieza se pueda tocar. */
export function ResponsiveChart({ findings, selected, onPick, pickLabel = 'Marcar hallazgo', onNote, onPaint }: ResponsiveChartProps) {
  const [quadrant, setQuadrant] = useState<Quadrant>('sup-der');
  const [box, setBox] = useState<{ tooth: string; box: number } | null>(null);
  const [mode, setMode] = useState<'pick' | 'paint'>('pick');
  const [brush, setBrush] = useState<Brush>('bad');
  const [zoom, setZoom] = useState<string | null>(null);
  const finger = useRef(false);

  const painting = Boolean(onPaint) && mode === 'paint';
  const props: Omit<OdontogramChartProps, 'quadrant' | 'className'> = {
    findings,
    selected,
    onBox: onNote ? (tooth, i) => setBox({ tooth, box: i }) : undefined,
    onPick: painting
      ? (tooth, _surface, part) => {
          // Con el dedo (o con el teclado) se abre en grande; con mouse o lápiz se pinta directo.
          if (finger.current || !part) setZoom(tooth);
          else onPaint!(paintWith(brush, findings, tooth, part));
        }
      : onPick,
  };

  return (
    <div className="flex flex-col gap-3" onPointerDownCapture={(e) => (finger.current = e.pointerType === 'touch')}>
      {onPaint ? (
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            label="Al tocar un diente"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'pick', label: pickLabel },
              { value: 'paint', label: 'Pintar' },
            ]}
          />
          {painting ? <BrushPicker value={brush} onChange={setBrush} /> : null}
        </div>
      ) : null}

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
      {zoom && onPaint ? <PaintDialog tooth={zoom} findings={findings} brush={brush} onBrush={setBrush} onPaint={onPaint} onClose={() => setZoom(null)} /> : null}
    </div>
  );
}
