'use client';

import { Stethoscope } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useTeam } from './clinic-context';

/** Quién atendió (o atenderá, con `upcoming`). Se muestra siempre, también con una sola odontóloga. */
export function AttendedBy({ doctorId, upcoming = false, className }: { doctorId: string | null | undefined; upcoming?: boolean; className?: string }) {
  const { nameOf } = useTeam();
  const name = nameOf(doctorId);
  return (
    <p className={cn('m-0 flex items-center gap-1.5 text-sm font-semibold text-ink-muted', className)}>
      <Stethoscope className="size-4 shrink-0" aria-hidden />
      <span>
        {upcoming ? 'Atiende' : 'Atendió'}: {name ? <strong className="font-bold text-ink">{name}</strong> : 'sin registrar'}
      </span>
    </p>
  );
}
