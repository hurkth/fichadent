'use client';

import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Chip } from '@/components/ui/chip';
import { PERMANENT_ARCHES, TEMPORARY_ARCHES, isTemporaryTooth, teethLabel } from '@/lib/teeth';
import { cn } from '@/lib/cn';

export interface ToothPickerProps {
  value: string[];
  onChange: (teeth: string[]) => void;
  wholeMouth: boolean;
  onWholeMouthChange: (wholeMouth: boolean) => void;
  /** Muestra error si el servicio requiere pieza y no hay ninguna. */
  error?: string;
}

/**
 * Cuadrícula FDI por arcada (no es odontograma). Selección múltiple.
 * Base del odontograma de fases futuras.
 */
export function ToothPicker({ value, onChange, wholeMouth, onWholeMouthChange, error }: ToothPickerProps) {
  const [dentition, setDentition] = useState<'perm' | 'temp'>(value[0] && isTemporaryTooth(value[0]) ? 'temp' : 'perm');
  const arches = dentition === 'perm' ? PERMANENT_ARCHES : TEMPORARY_ARCHES;

  const toggle = (tooth: string) => {
    onWholeMouthChange(false);
    onChange(value.includes(tooth) ? value.filter((t) => t !== tooth) : [...value, tooth]);
  };

  const toothButton = (tooth: string) => {
    const on = value.includes(tooth);
    return (
      <button
        key={tooth}
        type="button"
        aria-pressed={on}
        aria-label={`Pieza ${tooth}`}
        onClick={() => toggle(tooth)}
        className={cn(
          'tabular h-12 min-w-0 cursor-pointer rounded-[10px] border-[1.5px] p-0 text-sm font-extrabold lg:h-[52px] lg:rounded-xl lg:text-base',
          on ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface text-ink',
        )}
      >
        {tooth}
      </button>
    );
  };

  /** Media arcada. En móvil va en su propia fila para que las piezas quepan sin desplazar de lado. */
  const half = (teeth: string[], label: string) => (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-xs font-bold text-ink-muted md:hidden">{label}</span>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${teeth.length}, minmax(0, 1fr))` }}>
        {teeth.map(toothButton)}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <SegmentedControl
          label="Dentición"
          value={dentition}
          onChange={(d) => {
            setDentition(d);
            onChange([]);
          }}
          options={[
            { value: 'perm', label: 'Permanente' },
            { value: 'temp', label: 'Temporal' },
          ]}
        />
      </div>

      <div className={cn('-mx-2.5 flex flex-col gap-3 rounded-2xl bg-bg px-2 py-3.5 md:mx-0 md:gap-2 md:px-2.5', wholeMouth && 'opacity-50')}>
        {arches.map((arch) => (
          <div key={arch.label} role="group" aria-label={`Arcada ${arch.label.toLowerCase()}`} className="flex flex-col gap-3 md:flex-row md:items-center md:gap-2">
            {half(arch.right, `${arch.label} derecha`)}
            <span aria-hidden className="hidden h-10 w-0.5 shrink-0 rounded-[1px] bg-brand-500 md:block" />
            {half(arch.left, `${arch.label} izquierda`)}
          </div>
        ))}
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
