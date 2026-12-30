import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { ClinicInvite, ClinicRole } from '@/types/domain';

/** Invitaciones sin aceptar. null = falta correr la migración 0007. */
export async function getPendingInvites(): Promise<ClinicInvite[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('clinic_invites')
    .select('id, email, display_name, role, expires_at')
    .is('accepted_at', null)
    .order('created_at');
  if (error) return null;
  return data.map((i) => ({ id: i.id, email: i.email, name: i.display_name, role: i.role, expiresAt: i.expires_at }));
}

export interface InviteInfo {
  clinic_name: string;
  email: string;
  display_name: string;
  role: ClinicRole;
}

/** Datos del enlace de invitación, sin sesión. null = no existe, venció o ya se usó. */
export async function getInviteInfo(token: string): Promise<InviteInfo | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc('invite_info', { p_token: token });
  return (data as unknown as InviteInfo | null) ?? null;
}
