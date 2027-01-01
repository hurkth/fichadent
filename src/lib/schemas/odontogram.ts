import { z } from 'zod';
import { isValidFdi } from '@/lib/teeth';
import { FINDING_CODES, NOTE_MAX, boxCount, findingError, partsOf, type Finding, type FindingCode } from '@/lib/odontogram';

const tooth = z.string().refine(isValidFdi);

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
    parts: z.array(z.string().max(3)).max(12).optional(),
    state: z.enum(['good', 'bad']),
  })
  .superRefine((f, ctx) => {
    const message = findingError(f as Finding);
    if (message) ctx.addIssue({ code: 'custom', message });
  });

/** Recuadros y sectores hechos a mano desde Nueva visita. Texto vacío o color null = borrar. */
export const marksSchema = z
  .array(
    z.discriminatedUnion('kind', [
      z
        .object({ kind: z.literal('note'), tooth, box: z.number().int().min(0), text: z.string().trim().max(NOTE_MAX), state: z.enum(['good', 'bad']) }),
      z.object({ kind: z.literal('paint'), tooth, part: z.string().max(3), state: z.enum(['good', 'bad']).nullable() }),
    ]).refine((m) => (m.kind === 'note' ? m.box < boxCount(m.tooth) : partsOf(m.tooth).includes(m.part))),
  )
  .min(1)
  .max(700);

const text = z.string().trim().max(4000, 'Máximo 4000 caracteres.').transform((v) => v || null);

export const odontogramSchema = z.object({ findings: z.array(finding).max(300), specifications: text, observations: text });
export type OdontogramInput = { findings: Finding[]; specifications: string; observations: string };
