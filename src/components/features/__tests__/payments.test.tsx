import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ClinicProvider } from '@/components/shared/clinic-context';
import { Toaster } from '@/components/ui/toast';
import { fxSession, fxVisits } from '@/app/dev/fixtures';
import { ongoingTreatments } from '@/lib/billing';
import type { ClinicRole } from '@/types/domain';
import { PaymentsTab } from '../patient/payments-tab';
import { VisitForm } from '../visit/visit-form';

const api = vi.hoisted(() => ({ record: vi.fn(), cancel: vi.fn(), price: vi.fn(), visit: vi.fn() }));
vi.mock('@/lib/actions/payments', () => ({ recordPayment: api.record, voidPayment: api.cancel, updateTreatmentPrice: api.price }));
vi.mock('@/lib/actions/visits', () => ({ createVisit: api.visit }));
vi.mock('@/lib/actions/odontograms', () => ({ saveMarks: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const endo = ongoingTreatments(fxVisits).find((t) => t.name === 'Endodoncia multirradicular')!;
const wrap = (ui: React.ReactNode, role: ClinicRole = 'owner') =>
  render(<Toaster><ClinicProvider value={{ ...fxSession, role, team: fxSession.team.slice(0, 1) }}>{ui}</ClinicProvider></Toaster>);

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset().mockResolvedValue({ ok: true, data: { id: 'v', count: 1 } }));
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});

const form = () => wrap(<VisitForm patient={{ id: 'p', name: 'Rosa', shortName: 'Rosa', record_number: 'HC-1' }} alerts={[]} services={[]} ongoing={[{ ...endo, price: 500, paid: 300 }]} continueId={endo.id} />);
const save = () => fireEvent.click(screen.getAllByRole('button', { name: 'Guardar visita' }).at(-1)!);

it('continúa la endodoncia en otra visita, con pago parcial', async () => {
  form();
  expect(screen.getByText(/Sesión 3 · Total S\/ 500 · Pagado S\/ 300 · Saldo S\/ 200/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'Terminado' }));
  fireEvent.change(screen.getAllByLabelText(/^Paga hoy/)[0]!, { target: { value: '100' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Yape / Plin' }));
  save();
  await waitFor(() => expect(api.visit).toHaveBeenCalled());
  expect(api.visit.mock.calls[0]![1]).toMatchObject({ method: 'wallet', treatments: [], sessions: [{ treatmentId: endo.id, status: 'done', paid: 100 }] });
});

it('no deja pagar más que el saldo', () => {
  form();
  fireEvent.change(screen.getAllByLabelText(/^Paga hoy/)[0]!, { target: { value: '400' } });
  save();
  expect(screen.getByText('El pago supera el saldo (S/ 200).')).toBeInTheDocument();
  expect(api.visit).not.toHaveBeenCalled();
});

it('registra un pago desde la ficha', async () => {
  wrap(<PaymentsTab patientId="p" visits={fxVisits} />);
  const card = screen.getByRole('heading', { name: /Endodoncia multirradicular/ }).closest('article')!;
  fireEvent.click(within(card).getByRole('button', { name: 'Registrar pago' }));
  const dialog = screen.getByRole('dialog', { name: 'Registrar pago' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar pago' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Escribe cuánto pagó.');
  fireEvent.change(within(dialog).getByLabelText(/Cuánto pagó/), { target: { value: '50' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar pago' }));
  await waitFor(() => expect(api.record).toHaveBeenCalledWith('p', endo.id, expect.objectContaining({ amount: 50, method: 'cash' })));
});

it('la asistente no ve Anular', () => {
  wrap(<PaymentsTab patientId="p" visits={fxVisits} />, 'assistant');
  expect(screen.queryByRole('button', { name: /^Anular/ })).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Registrar pago' }).length).toBeGreaterThan(0);
});
