import { z } from 'zod';
import { isValidFdi } from '@/lib/teeth';

const amount = z.number().min(0).max(999999).multipleOf(0.01);
export const paymentMethod = z.enum(['cash', 'wallet', 'card', 'transfer']);

/** Un tratamiento con varias piezas se guarda como una fila por pieza (D-05). */
export const draftTreatmentSchema = z.object({
  serviceId: z.string().uuid(),
  teeth: z.array(z.string().refine(isValidFdi, 'Pieza no válida')),
  wholeMouth: z.boolean(),
  status: z.enum(['planned', 'in_progress', 'done']),
  notes: z.string().trim().max(1000).optional(),
  price: z.number().min(0).max(999999).nullable().optional(),
  paid: amount.nullable().optional(),
});

/** Tratamiento de otra visita que continúa en esta. */
export const draftSessionSchema = z.object({
  treatmentId: z.string().uuid(),
  status: z.enum(['in_progress', 'done']),
  notes: z.string().trim().max(1000).optional(),
  paid: amount.nullable().optional(),
});

/** F06 · Nueva visita */
export const visitSchema = z.object({
  visit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida'),
  reason: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v)),
  notes: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v)),
  appointment_id: z.string().uuid().nullable().optional(),
  doctor_id: z.string().uuid().optional(),
  treatments: z.array(draftTreatmentSchema),
  sessions: z.array(draftSessionSchema).default([]),
  method: paymentMethod.default('cash'),
});

/** Ficha · Pagos: abono sin visita. */
export const paymentSchema = z.object({
  amount: amount.refine((n) => n > 0, 'Escribe cuánto pagó.'),
  method: paymentMethod,
  paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida'),
});

export type VisitInput = z.output<typeof visitSchema>;
export type VisitRawInput = z.input<typeof visitSchema>;
