import type { PaymentMethod, TreatmentWithService, VisitWithTreatments } from '@/types/domain';
import { toothLabel } from './teeth';

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'wallet', label: 'Yape / Plin' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'transfer', label: 'Transferencia' },
];
export const methodLabel = (m: PaymentMethod) => PAYMENT_METHODS.find((x) => x.value === m)?.label ?? '';

/** Evita 0.1 + 0.2 = 0.30000000000000004. */
export const money = (n: number) => Math.round(n * 100) / 100;

type Billed = Pick<TreatmentWithService, 'price' | 'status' | 'billable' | 'payments'>;

export const paidOf = (t: Pick<Billed, 'payments'>) => money(t.payments.filter((p) => !p.voided_at).reduce((n, p) => n + Number(p.amount), 0));
export const balanceOf = (t: Pick<Billed, 'price' | 'payments'>) => (t.price === null ? 0 : money(t.price - paidOf(t)));

/** Cuenta para el saldo: con precio, ya empezado (o con adelanto) y no anterior al registro de pagos. */
export const isCharged = (t: Billed) => t.price !== null && t.billable && (t.status !== 'planned' || paidOf(t) > 0);

export function billingSummary(list: Billed[]) {
  const charged = list.filter(isCharged);
  return {
    total: money(charged.reduce((n, t) => n + (t.price ?? 0), 0)),
    paid: money(charged.reduce((n, t) => n + paidOf(t), 0)),
    balance: money(charged.reduce((n, t) => n + balanceOf(t), 0)),
  };
}

/** Reparte un pago entre las piezas de un tratamiento: llena la primera, sigue con la segunda… */
export function splitPayment(paid: number, prices: number[]): number[] {
  let left = money(paid);
  return prices.map((p) => {
    const part = money(Math.min(left, p));
    left = money(left - part);
    return part;
  });
}

/** null = válido. `max` null = falta el precio. */
export function paymentError(amount: number | null, max: number | null): string | null {
  if (amount === null) return null;
  if (Number.isNaN(amount) || amount < 0) return 'Escribe el pago en soles, ej. 100 o 100.50';
  if (amount > 0 && max === null) return 'Primero ponle precio al tratamiento.';
  if (max !== null && amount > max) return `El pago supera el saldo (S/ ${max}).`;
  return null;
}

/** Tratamiento sin terminar, listo para continuar en una visita nueva. */
export interface OngoingTreatment {
  id: string;
  name: string;
  toothText: string;
  status: TreatmentWithService['status'];
  price: number | null;
  paid: number;
  /** false = anterior al registro de pagos: no se sabe cuánto pagó antes. */
  billable: boolean;
  /** Número de la sesión que tocaría hoy. */
  nextSession: number;
}

export function ongoingTreatments(visits: VisitWithTreatments[]): OngoingTreatment[] {
  return visits
    .flatMap((v) => v.treatments)
    .filter((t) => t.status !== 'done')
    .map((t) => ({
      id: t.id,
      name: t.service.name,
      toothText: toothLabel(t.tooth),
      status: t.status,
      price: t.price,
      paid: paidOf(t),
      billable: t.billable,
      nextSession: t.sessions.length + 1,
    }));
}
