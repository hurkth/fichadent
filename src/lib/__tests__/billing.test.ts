import { describe, expect, it } from 'vitest';
import { fxVisits } from '@/app/dev/fixtures';
import { balanceOf, billingSummary, isCharged, ongoingTreatments, paidOf, paymentError, splitPayment } from '../billing';
import { visitSchema } from '../schemas/visit';

const all = fxVisits.flatMap((v) => v.treatments);
const endo = all.find((t) => t.service.name === 'Endodoncia multirradicular')!;

describe('pagos por partes (spec 10)', () => {
  it('suma los pagos vigentes e ignora los anulados', () => {
    expect(paidOf(endo)).toBe(300);
    expect(balanceOf(endo)).toBe(endo.price! - 300);
    expect(balanceOf({ price: null, payments: [] })).toBe(0);
  });

  it('no cuentan como deuda los planificados ni los anteriores al registro de pagos', () => {
    const base = { price: 500, payments: [], billable: true, status: 'in_progress' as const };
    expect(isCharged(base)).toBe(true);
    expect(isCharged({ ...base, status: 'planned' })).toBe(false);
    expect(isCharged({ ...base, billable: false })).toBe(false);
    expect(isCharged({ ...base, price: null })).toBe(false);
    expect(billingSummary([base, { ...base, billable: false }])).toEqual({ total: 500, paid: 0, balance: 500 });
  });

  it('reparte un pago entre piezas sin perder céntimos', () => {
    expect(splitPayment(150, [100, 100, 100])).toEqual([100, 50, 0]);
    expect(splitPayment(0.3, [0.1, 0.2])).toEqual([0.1, 0.2]);
  });

  it('avisa si el pago no corresponde', () => {
    expect(paymentError(null, 100)).toBeNull();
    expect(paymentError(100, 100)).toBeNull();
    expect(paymentError(101, 100)).toMatch(/saldo/);
    expect(paymentError(1, null)).toMatch(/precio/);
    expect(paymentError(Number.NaN, 100)).toMatch(/soles/);
  });

  it('une sesiones a sus visitas y ofrece la que sigue', () => {
    expect(endo.sessions.map((s) => s.notes)).toEqual([null, 'Conductometría']);
    expect(fxVisits[0]!.continued.map((t) => t.id)).toEqual([endo.id]);
    expect(ongoingTreatments(fxVisits).find((t) => t.id === endo.id)).toMatchObject({ nextSession: 3, paid: 300 });
  });

  it('montos con céntimos pasan la validación', () => {
    const v = (paid: number) => visitSchema.safeParse({ visit_date: '2027-01-02', reason: '', notes: '', treatments: [], sessions: [{ treatmentId: '3f2b8c1e-5d47-4a9b-8e21-7c6d5e4f3a2b', status: 'done', paid }] }).success;
    expect([v(100), v(19.99), v(1.1), v(4.35), v(-1)]).toEqual([true, true, true, true, false]);
  });
});
