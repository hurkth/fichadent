'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { activeDoctors } from '@/lib/team';
import type { ClinicSession, TeamMember } from '@/types/domain';

export type { ClinicSession };

const ClinicContext = createContext<ClinicSession | null>(null);

/** Usuario y consultorio logueados (rutas de Storage, marca, mensajes de WhatsApp). */
export function ClinicProvider({ value, children }: { value: ClinicSession; children: ReactNode }) {
  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic(): ClinicSession {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error('useClinic debe usarse dentro de <ClinicProvider>');
  return ctx;
}

const NO_TEAM: TeamMember[] = [];

/** Odontólogos del consultorio. `many` = hay más de uno: recién ahí se muestra quién atiende (spec 08). */
export function useTeam() {
  const ctx = useContext(ClinicContext);
  const team = ctx?.team ?? NO_TEAM;
  const doctors = activeDoctors(team);
  return {
    team,
    doctors,
    many: team.filter((m) => m.role !== 'assistant').length > 1,
    me: ctx?.userId ?? null,
    nameOf: (id: string | null | undefined) => team.find((m) => m.userId === id)?.name ?? null,
  };
}
