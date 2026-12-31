'use client';

import { ChipGroup } from '@/components/ui/chip';
import { useTeam } from './clinic-context';

/** Quién atiende. No aparece si el consultorio tiene un solo odontólogo. */
export function DoctorPicker({ value, onChange, error }: { value: string | null; onChange: (id: string) => void; error?: string }) {
  const { doctors, many, team } = useTeam();
  if (!many) return null;
  // Al editar algo de quien ya no tiene acceso, su nombre sigue visible.
  const current = team.find((m) => m.userId === value);
  const options = current && !doctors.includes(current) ? [...doctors, current] : doctors;
  return (
    <div className="flex flex-col gap-2.5">
      <span className="field-label">Atiende *</span>
      <ChipGroup label="Atiende" size="sm" options={options.map((d) => ({ value: d.userId, label: d.name }))} value={value} onChange={(v) => v && onChange(v)} />
      {error ? (
        <span role="alert" className="text-[13px] font-bold text-alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
