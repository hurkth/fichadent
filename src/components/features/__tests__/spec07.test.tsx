import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import { Toaster } from '@/components/ui/toast';
import { AgendaView } from '../agenda/agenda-view';
import { VisitForm } from '../visit/visit-form';
import { ServicePicker } from '@/components/shared/service-picker';
import { PatientForm } from '../patient-form/patient-form';

const createVisit = vi.hoisted(() => vi.fn());
const createPatient = vi.hoisted(() => vi.fn());
vi.mock('@/lib/actions/visits', () => ({ createVisit }));
vi.mock('@/lib/actions/patients', () => ({ createPatient, updatePatient: vi.fn(), findPatientByDni: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/actions/appointments', () => ({ createAppointment: vi.fn(), updateAppointment: vi.fn(), deleteAppointment: vi.fn(), setAppointmentStatus: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/agenda',
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: Toaster });

const svc = (i: number, name: string, requires_tooth: boolean, price: number | null = null) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  name,
  category: 'General',
  requires_tooth,
  sort_order: i,
  price,
});
const services = [svc(1, 'Resina simple', true, 80), svc(2, 'Profilaxis', false, 50)];
const patient = { id: 'p1', name: 'Rosa Quispe', shortName: 'Rosa', record_number: 'HC-00001' };

beforeEach(() => {
  createVisit.mockReset().mockResolvedValue({ ok: true, data: { id: 'v1', count: 1 } });
  createPatient.mockReset().mockResolvedValue({ ok: true, data: { id: 'p1', record_number: 'HC-00001' } });
  Object.defineProperty(window, 'matchMedia', { writable: true, value: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  window.history.replaceState(null, '', '/agenda');
});

describe('Nueva visita', () => {
  const setup = () => render(<VisitForm patient={patient} alerts={[]} services={services} />);
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar visita' }));

  it('B-01 y B-02: guarda el tratamiento sin "Agregar" y con el precio editado', async () => {
    setup();
    fireEvent.click(screen.getByRole('radio', { name: /Resina simple/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Pieza 16' }));
    fireEvent.change(screen.getByLabelText('Precio'), { target: { value: '95' } });
    save();
    await waitFor(() => expect(createVisit).toHaveBeenCalledTimes(1));
    expect(createVisit.mock.calls[0]![1].treatments).toEqual([
      { serviceId: services[0]!.id, teeth: ['16'], wholeMouth: false, status: 'done', notes: undefined, price: 95 },
    ]);
  });

  it('B-02: si falta la pieza no guarda y lo dice', () => {
    setup();
    fireEvent.click(screen.getByRole('radio', { name: /Resina simple/ }));
    save();
    expect(createVisit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Falta completar el tratamiento');
    expect(screen.getByText(/Elige la pieza para "Resina simple"/)).toBeInTheDocument();
  });

  it('si el servidor falla, reintentar no duplica el tratamiento', async () => {
    createVisit.mockResolvedValueOnce({ ok: false, error: 'Sin conexión' });
    setup();
    fireEvent.click(screen.getByRole('radio', { name: /Profilaxis/ }));
    save();
    await screen.findByText('Sin conexión');
    save();
    await waitFor(() => expect(createVisit).toHaveBeenCalledTimes(2));
    expect(createVisit.mock.calls[1]![1].treatments).toHaveLength(1);
  });

  it('F-11: los pasos aparecen al elegir servicio y la pieza solo si hace falta', () => {
    setup();
    expect(screen.queryByText('Estado')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Profilaxis/ }));
    expect(screen.getByText('Estado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pieza 16' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Indicar pieza/ }));
    expect(screen.getByRole('button', { name: 'Pieza 16' })).toBeInTheDocument();
  });
});

describe('ServicePicker', () => {
  const names = ['Resina simple', 'Exodoncia', 'Profilaxis', 'Perno', 'Implantes', 'Rayos X', 'Cirugía bucal', 'Destartraje', 'Otros'];
  it('muestra los frecuentes y permite ver todos', () => {
    render(<ServicePicker services={names.map((n, i) => svc(i, n, false))} value={null} onChange={() => undefined} />);
    expect(screen.queryByRole('radio', { name: 'Implantes' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos los servicios (9)' }));
    expect(screen.getByRole('radio', { name: 'Implantes' })).toBeInTheDocument();
  });
  it('catálogo propio sin coincidencias: muestra todo', () => {
    render(<ServicePicker services={names.map((n, i) => svc(i, `Propio ${n}`, false))} value={null} onChange={() => undefined} />);
    expect(screen.getAllByRole('radio')).toHaveLength(9);
  });
});

describe('Nuevo paciente (F-15)', () => {
  it('guarda con nombres, apellidos y celular, sin DNI', async () => {
    render(<PatientForm mode="create" recordLabel="HC-00001" conditions={[]} cancelHref="/pacientes" />);
    fireEvent.change(screen.getByLabelText(/Nombres/), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText(/Apellidos/), { target: { value: 'Flores' } });
    fireEvent.change(screen.getByLabelText(/Celular/), { target: { value: '951284736' } });
    expect(screen.getByRole('button', { name: /Más datos/ })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar paciente' }));
    await waitFor(() => expect(createPatient).toHaveBeenCalledTimes(1));
  });
});

describe('Agenda (B-03)', () => {
  const base = { view: 'dia' as const, date: '2026-12-30', today: '2026-12-30', days: ['2026-12-30'], items: [], initialSelected: null };
  it('el "+" abre Nueva cita aunque ya se esté en Agenda, y otra vez después de cerrar', async () => {
    const { rerender } = render(<AgendaView {...base} openNew={null} />);
    expect(document.querySelector('dialog[open]')).toBeNull();
    for (let i = 0; i < 2; i++) {
      window.history.replaceState(null, '', '/agenda?vista=dia&nueva=1');
      rerender(<AgendaView {...base} openNew={{}} />);
      const dialog = await waitFor(() => document.querySelector<HTMLElement>('dialog[aria-label="Nueva cita"][open]')!);
      expect(window.location.search).toBe('?vista=dia');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
      expect(document.querySelector('dialog[aria-label="Nueva cita"][open]')).toBeNull();
    }
  });
});
