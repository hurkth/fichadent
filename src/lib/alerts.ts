/**
 * Texto de una alerta médica. Mismo criterio que public.patient_card() en la DB:
 * alergia → "Alergia: penicilina" o "Alergia: falta detalle"; el resto, la etiqueta del catálogo.
 */
export function alertLabel(code: string, label: string, detail: string | null): string {
  if (code === 'allergy') return `Alergia: ${detail?.trim() || 'falta detalle'}`;
  return label;
}
