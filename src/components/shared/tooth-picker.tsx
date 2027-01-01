'use client';

import { ResponsiveChart } from '@/components/features/odontogram/responsive-chart';
import { Chip } from '@/components/ui/chip';
import { cn } from '@/lib/cn';
import type { Finding, Mark } from '@/lib/odontogram';
import { teethLabel } from '@/lib/teeth';

export interface ToothPickerProps {
  value: string[];
  onChange: (teeth: string[]) => void;
  wholeMouth: boolean;
  onWholeMouthChange: (wholeMouth: boolean) => void;
  /** Lo ya marcado en el último odontograma del paciente; aquí solo se ve. */
  findings?: Finding[];
  /** Permite escribir en los recuadros y pintar sectores. */
  onMark?: (mark: Mark) => void;
  /** Muestra error si el servicio requiere pieza y no hay ninguna. */
  error?: string;
}

const NONE: Finding[] = [];

/** Elegir piezas tocando el odontograma (permanentes y temporales). Selección múltiple. */
export function ToothPicker({ value, onChange, wholeMouth, onWholeMouthChange, findings = NONE, onMark, error }: ToothPickerProps) {
  const toggle = (tooth: string) => {
    onWholeMouthChange(false);
    onChange(value.includes(tooth) ? value.filter((t) => t !== tooth) : [...value, tooth]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className={cn(wholeMouth && 'opacity-50')}>
        <ResponsiveChart findings={findings} selected={value} onPick={toggle} pickLabel={(t) => (value.includes(t) ? 'Quitar del tratamiento' : 'Elegir para el tratamiento')} onNote={onMark && ((n) => onMark({ kind: 'note', ...n }))} onPaint={onMark && ((p) => onMark({ kind: 'paint', ...p }))} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Chip
          selected={wholeMouth}
          onClick={() => {
            onChange([]);
            onWholeMouthChange(!wholeMouth);
          }}
        >
          Sin pieza específica (boca completa)
        </Chip>
        <span className={cn('text-[15px] font-semibold', error ? 'text-alert' : 'text-ink-muted')} aria-live="polite">
          {error ?? teethLabel(value, wholeMouth)}
        </span>
      </div>
    </div>
  );
}
