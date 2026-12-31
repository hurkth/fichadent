import type { ClinicRole, TeamMember } from '@/types/domain';

export const ROLE_LABEL: Record<ClinicRole, string> = { owner: 'Titular', dentist: 'Odontólogo(a)', assistant: 'Asistente' };

/** Quienes pueden atender hoy: titular y odontólogos con acceso. */
export function activeDoctors(team: TeamMember[]): TeamMember[] {
  return team.filter((m) => m.active && m.role !== 'assistant');
}

/** Odontólogo propuesto al registrar: el de la cita, uno mismo o el único que hay. null = hay que elegir. */
export function defaultDoctor(team: TeamMember[], me: string | null, fromAppointment?: string | null): string | null {
  const doctors = activeDoctors(team);
  const pick = (id: string | null | undefined) => doctors.find((d) => d.userId === id)?.userId;
  return pick(fromAppointment) ?? pick(me) ?? (doctors.length === 1 ? doctors[0]!.userId : null);
}
