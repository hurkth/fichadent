'use client';

import { Eraser } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Dialog } from '@/components/ui/dialog';
import { paintOf, partLabel, partsOf, type Finding, type FindingState, type Paint } from '@/lib/odontogram';
import { INK, ToothFigure } from './chart';

export type Brush = FindingState | 'erase';

/** Repetir el mismo color sobre un sector lo despinta. */
export function paintWith(brush: Brush, findings: Finding[], tooth: string, part: string): Paint {
  const same = paintOf(findings, tooth, part) === brush;
  return { tooth, part, state: brush === 'erase' || same ? null : brush };
}

export function BrushPicker({ value, onChange }: { value: Brush; onChange: (b: Brush) => void }) {
  const options: { value: Brush; label: string }[] = [
    { value: 'bad', label: 'Rojo' },
    { value: 'good', label: 'Azul' },
    { value: 'erase', label: 'Borrar' },
  ];
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip key={o.value} size="sm" role="radio" aria-checked={value === o.value} selected={value === o.value} onClick={() => onChange(o.value)}>
          {o.value === 'erase' ? <Eraser className="size-4" aria-hidden /> : <span aria-hidden className="size-4 rounded-full" style={{ background: INK[o.value] }} />}
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

export interface PaintDialogProps {
  tooth: string;
  findings: Finding[];
  brush: Brush;
  onBrush: (b: Brush) => void;
  onPaint: (p: Paint) => void;
  /** Otra cosa que se puede hacer con la pieza (elegirla, marcar un hallazgo). */
  action?: { label: string; onClick: () => void };
  onClose: () => void;
}

/** Al tocar una pieza se abre en grande: en el gráfico, sus sectores son más chicos que un dedo. */
export function PaintDialog({ tooth, findings, brush, onBrush, onPaint, action, onClose }: PaintDialogProps) {
  const painted = partsOf(tooth).filter((p) => paintOf(findings, tooth, p));
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Pieza ${tooth}`}
      size="sm"
      footer={
        <div className="flex w-full flex-col gap-2.5">
          <Button onClick={onClose} className="w-full">
            Listo
          </Button>
          {action ? (
            <Button variant="secondary" onClick={action.onClick} className="w-full">
              {action.label}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3">
        <BrushPicker value={brush} onChange={onBrush} />
        <ToothFigure
          tooth={tooth}
          findings={findings}
          onPart={(part) => onPaint(paintWith(brush, findings, tooth, part))}
          className="h-[min(390px,44dvh)] max-w-full cursor-pointer touch-manipulation select-none"
        />
        <p aria-live="polite" className="m-0 min-h-10 text-center text-sm font-semibold text-ink-muted">
          {painted.length ? painted.map((p) => partLabel(p, tooth)).join(', ') : 'Toca una parte del diente para pintarla.'}
        </p>
      </div>
    </Dialog>
  );
}
