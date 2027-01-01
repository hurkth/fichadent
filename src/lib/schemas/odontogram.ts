import { z } from 'zod';
import { isValidFdi } from '@/lib/teeth';
import { FINDING_CODES, NOTE_MAX, boxCount, findingError, type Finding, type FindingCode } from '@/lib/odontogram';

const finding = z
  .object({
    id: z.string().min(1).max(40),
    code: z.enum(FINDING_CODES as [FindingCode, ...FindingCode[]]),
    tooth: z.string().max(2),
    to: z.string().max(2).optional(),
    surfaces: z.array(z.enum(['V', 'L', 'M', 'D', 'O'])).max(5).optional(),
    option: z.string().max(10).optional(),
    text: z.string().trim().max(NOTE_MAX).optional(),
    box: z.number().int().optional(),
    state: z.enum(['good', 'bad']),
  })
  .superRefine((f, ctx) => {
    const message = findingError(f as Finding);
    if (message) ctx.addIssue({ code: 'custom', message });
  });

/** Recuadros escritos desde Nueva visita. Texto vacío = borrar. */
export const boxNotesSchema = z
  .array(
    z
      .object({ tooth: z.string().refine(isValidFdi), box: z.number().int().min(0), text: z.string().trim().max(NOTE_MAX), state: z.enum(['good', 'bad']) })
      .refine((n) => n.box < boxCount(n.tooth)),
  )
  .min(1)
  .max(100);

const text = z.string().trim().max(4000, 'Máximo 4000 caracteres.').transform((v) => v || null);

export const odontogramSchema = z.object({ findings: z.array(finding).max(300), specifications: text, observations: text });
export type OdontogramInput = { findings: Finding[]; specifications: string; observations: string };
