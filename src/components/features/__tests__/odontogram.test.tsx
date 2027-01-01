import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ClinicProvider } from '@/components/shared/clinic-context';
import { Toaster } from '@/components/ui/toast';
import { fxOdontograms, fxPatient, fxSession } from '@/app/dev/fixtures';
import type { ClinicRole, Odontogram } from '@/types/domain';
import { VisitForm } from '../visit/visit-form';
import { OdontogramTab } from '../odontogram/odontogram-tab';

const start = vi.hoisted(() => vi.fn());
const save = vi.hoisted(() => vi.fn());
const notes = vi.hoisted(() => vi.fn());
const visit = vi.hoisted(() => vi.fn());
vi.mock('@/lib/actions/odontograms', () => ({ startOdontogram: start, saveOdontogram: save, saveMarks: notes }));
vi.mock('@/lib/actions/visits', () => ({ createVisit: visit }));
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

it('marca una caries y la guarda', async () => {
  show([{ ...open, findings: [] }]);
  fireEvent.click(tooth('36'));
  fireEvent.click(screen.getByRole('button', { name: 'Marcar hallazgo' }));
  const dialog = screen.getByRole('dialog', { name: 'Pieza 36' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Caries' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar hallazgo' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Elige una opción.');
  fireEvent.click(within(dialog).getByRole('radio', { name: 'CD · En dentina' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Mesial' }));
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

const write = (label: string, text: string) => {
  fireEvent.click(screen.getAllByRole('button', { name: label }).at(-1)!);
  const dialog = screen.getByRole('dialog', { name: /^Recuadro de la pieza/ });
  expect(within(dialog).getByLabelText('Letras o siglas')).toHaveFocus();
  fireEvent.change(within(dialog).getByLabelText('Letras o siglas'), { target: { value: text } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Listo' }));
};

it('escribe en un recuadro y lo guarda en el odontograma', async () => {
  show([{ ...open, findings: [] }]);
  write('Recuadro 2 de la pieza 16', 'ab');
  expect(screen.getAllByRole('button', { name: 'Recuadro 2 de la pieza 16: AB' }).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  expect(save.mock.calls[0]![3].findings).toEqual([expect.objectContaining({ code: 'note', tooth: '16', box: 1, text: 'AB' })]);
});

it('en Nueva visita, los recuadros se guardan antes que la visita; si fallan, la visita no se crea', async () => {
  notes.mockReset().mockResolvedValueOnce({ ok: false, error: 'Sin conexión' }).mockResolvedValue({ ok: true });
  visit.mockReset().mockResolvedValue({ ok: true, data: { id: 'v', count: 0 } });
  render(<Toaster><ClinicProvider value={{ ...fxSession, team: fxSession.team.slice(0, 1) }}><VisitForm patient={{ id: 'p', name: 'Rosa', shortName: 'Rosa', record_number: 'HC-1' }} alerts={[]} services={[]} findings={closed.findings} /></ClinicProvider></Toaster>);
  write('Recuadro 1 de la pieza 55', 'x');
  fireEvent.click(screen.getAllByRole('button', { name: 'Guardar visita' }).at(-1)!);
  expect(await screen.findByText('Sin conexión')).toBeInTheDocument();
  expect(visit).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Guardar visita' }).at(-1)!);
  await waitFor(() => expect(visit).toHaveBeenCalledTimes(1));
  expect(notes).toHaveBeenLastCalledWith('p', [{ kind: 'note', tooth: '55', box: 0, text: 'X', state: 'good' }]);
});

it('tocar un diente lo abre en grande; ahí se pinta y se guarda', async () => {
  show([{ ...open, findings: [] }]);
  fireEvent.click(tooth('16').querySelector('[data-part="OMV"]')!);
  const dialog = screen.getByRole('dialog', { name: 'Pieza 16' });
  const part = (p: string) => dialog.querySelector(`[data-part="${p}"]`)!;
  fireEvent.click(part('OMV'));
  fireEvent.click(within(dialog).getByRole('radio', { name: 'Azul' }));
  fireEvent.click(part('R2'));
  fireEvent.click(part('V'));
  fireEvent.click(part('V')); // repetir el color despinta
  fireEvent.click(within(dialog).getByRole('button', { name: 'Listo' }));

  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  expect(save.mock.calls[0]![3].findings).toEqual([
    { id: 'p16-good', code: 'paint', tooth: '16', parts: ['R2'], state: 'good' },
    { id: 'p16-bad', code: 'paint', tooth: '16', parts: ['OMV'], state: 'bad' },
  ]);
});

it('en Nueva visita, el diente en grande también se elige para el tratamiento', async () => {
  notes.mockReset().mockResolvedValue({ ok: true });
  visit.mockReset().mockResolvedValue({ ok: true, data: { id: 'v', count: 0 } });
  render(<Toaster><ClinicProvider value={{ ...fxSession, team: fxSession.team.slice(0, 1) }}><VisitForm patient={{ id: 'p', name: 'Rosa', shortName: 'Rosa', record_number: 'HC-1' }} alerts={[]} services={[]} /></ClinicProvider></Toaster>);
  fireEvent.click(tooth('22'));
  fireEvent.click(screen.getByRole('dialog', { name: 'Pieza 22' }).querySelector('[data-part="D"]')!);
  fireEvent.click(screen.getByRole('button', { name: 'Elegir para el tratamiento' }));
  expect(screen.queryByRole('dialog', { name: 'Pieza 22' })).toBeNull();
  expect(screen.getByText('Pieza 22')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Guardar visita' }).at(-1)!);
  await waitFor(() => expect(notes).toHaveBeenCalledWith('p', [{ kind: 'paint', tooth: '22', part: 'D', state: 'bad' }]));
});
