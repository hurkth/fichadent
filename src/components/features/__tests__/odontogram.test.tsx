import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ClinicProvider } from '@/components/shared/clinic-context';
import { Toaster } from '@/components/ui/toast';
import { fxOdontograms, fxPatient, fxSession } from '@/app/dev/fixtures';
import type { ClinicRole, Odontogram } from '@/types/domain';
import { OdontogramTab } from '../odontogram/odontogram-tab';

const start = vi.hoisted(() => vi.fn());
const save = vi.hoisted(() => vi.fn());
vi.mock('@/lib/actions/odontograms', () => ({ startOdontogram: start, saveOdontogram: save }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const [closed, open] = fxOdontograms as [Odontogram, Odontogram];
const show = (odontograms: Odontogram[] | null, role: ClinicRole = 'owner') =>
  render(<Toaster><ClinicProvider value={{ ...fxSession, role }}><OdontogramTab patient={fxPatient} odontograms={odontograms} /></ClinicProvider></Toaster>);
const tooth = (n: string) => screen.getAllByRole('button', { name: new RegExp(`^Pieza ${n}(,|$)`) })[0]!;

beforeEach(() => {
  start.mockReset().mockResolvedValue({ ok: true });
  save.mockReset().mockResolvedValue({ ok: true, data: { version: 'v2' } });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});

it('sin odontograma ofrece empezar el inicial', async () => {
  show([]);
  fireEvent.click(screen.getByRole('button', { name: 'Empezar odontograma inicial' }));
  await waitFor(() => expect(start).toHaveBeenCalledWith(fxPatient.id));
});

it('marca una caries tocando la cara y la guarda', async () => {
  show([{ ...open, findings: [] }]);
  fireEvent.click(tooth('36').querySelector('[data-surface="M"]')!);
  const dialog = screen.getByRole('dialog', { name: 'Pieza 36' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Caries' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar hallazgo' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Elige una opción.');
  fireEvent.click(within(dialog).getByRole('radio', { name: 'CD · En dentina' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar hallazgo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  const [, , version, input, close] = save.mock.calls[0]!;
  expect(version).toBe(open.updated_at);
  expect(close).toBe(false);
  expect(input.findings).toEqual([expect.objectContaining({ code: 'caries', tooth: '36', option: 'CD', surfaces: ['M'], state: 'bad' })]);
});

it('cerrado: no se edita y permite abrir uno nuevo', () => {
  show([closed]);
  expect(screen.queryByRole('button', { name: /^Pieza/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  expect(screen.getByText(/Cerrado el .*Dra. Lucía Mamani/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Nuevo odontograma' })).toBeInTheDocument();
});

it('la asistente edita, pero no cierra', () => {
  show([open], 'assistant');
  expect(tooth('36')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cerrar odontograma' })).toBeNull();
});

it('sin la tabla en la base no falla', () => {
  show(null);
  expect(screen.getByText('Odontograma en preparación')).toBeInTheDocument();
});
