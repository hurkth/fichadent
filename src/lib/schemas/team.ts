import { z } from 'zod';

const email = z.string().trim().toLowerCase().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Correo no válido');
const name = z.string().trim().min(2, 'Ingresa el nombre, ej. Dr. Luis Ramos').max(60, 'Máximo 60 caracteres');

/** Ajustes › Equipo › Invitar. */
export const inviteSchema = z.object({ name, email, role: z.enum(['dentist', 'assistant']) });
export type InviteValues = z.input<typeof inviteSchema>;

/** Registro desde un enlace de invitación. */
export const joinSchema = z.object({
  invite_token: z.string().regex(/^[0-9a-f]{64}$/, 'Invitación no válida'),
  full_name: name,
  email,
  password: z.string().min(8, 'Mínimo 8 caracteres').max(72, 'Máximo 72 caracteres'),
});

export const profileSchema = z.object({ display_name: name });
