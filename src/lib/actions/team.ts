'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { inviteSchema, profileSchema, type InviteValues } from '@/lib/schemas/team';
import { createClient } from '@/lib/supabase/server';
import type { ActionResult } from '@/types/domain';
import { dbErrorMessage, fieldErrors } from './errors';

/** Crea la invitación y devuelve el enlace. El código no se guarda: si se pierde, se genera otro. */
export async function inviteMember(input: InviteValues): Promise<ActionResult<{ link: string }>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa los campos marcados.', fieldErrors: fieldErrors(parsed.error) };
  const { name, email, role } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_invite', { p_email: email, p_name: name, p_role: role });
  if (error?.code === 'P0003') {
    const msg = 'Ese correo ya tiene una cuenta en Fichadent. Usa otro correo.';
    return { ok: false, error: msg, fieldErrors: { email: msg } };
  }
  if (error || !data) return { ok: false, error: error ? dbErrorMessage(error) : 'No se pudo crear la invitación.' };

  const origin = (await headers()).get('origin') ?? '';
  revalidatePath('/ajustes');
  return { ok: true, data: { link: `${origin}/registro?invitacion=${data}` } };
}

export async function revokeInvite(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('revoke_invite', { p_id: id });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath('/ajustes');
  return { ok: true, data: undefined };
}

/** Cambia el rol o quita/devuelve el acceso. La base valida que quien lo pide sea el titular. */
export async function setMember(userId: string, role: 'dentist' | 'assistant', active: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_member', { p_user: userId, p_role: role, p_active: active });
  if (error) return { ok: false, error: error.code === 'P0002' ? 'Esa persona no está en tu equipo.' : dbErrorMessage(error) };
  revalidatePath('/', 'layout');
  return { ok: true, data: undefined };
}

/** Nombre propio (odontólogos y asistentes, que no ven los ajustes del consultorio). */
export async function updateMyName(display_name: string): Promise<ActionResult> {
  const parsed = profileSchema.safeParse({ display_name });
  if (!parsed.success) return { ok: false, error: fieldErrors(parsed.error).display_name ?? 'Revisa tu nombre.' };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a ingresar.' };
  const { error } = await supabase.from('memberships').update(parsed.data).eq('user_id', user.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath('/', 'layout');
  return { ok: true, data: undefined };
}
