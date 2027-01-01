import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Toaster } from '@/components/ui/toast';
import { ClinicProvider } from '@/components/shared/clinic-context';
import { fxSession } from '@/app/dev/fixtures';
import { defaultDoctor } from '@/lib/team';
import type { AgendaItem, ClinicSession, TeamMember } from '@/types/domain';
import { AttendedBy } from '@/components/shared/attended-by';
import { AgendaView } from '../agenda/agenda-view';
import { TeamForm } from '../settings/team-form';
import { VisitForm } from '../visit/visit-form';
import { SignUpForm } from '../auth/sign-up-form';

const createVisit = vi.hoisted(() => vi.fn());
const inviteMember = vi.hoisted(() => vi.fn());
vi.mock('@/lib/actions/visits', () => ({ createVisit }));
vi.mock('@/lib/actions/odontograms', () => ({ saveBoxNotes: vi.fn() }));
vi.mock('@/lib/actions/auth', () => ({ signUp: vi.fn() }));
vi.mock('@/lib/actions/team', () => ({ inviteMember, revokeInvite: vi.fn(), setMember: vi.fn() }));
vi.mock('@/lib/actions/appointments', () => ({ createAppointment: vi.fn(), updateAppointment: vi.fn(), deleteAppointment: vi.fn(), setAppointmentStatus: vi.fn() }));
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
    usePathname: () => '/agenda',
    useSearchParams: () => new URLSearchParams(useSyncExternalStore((cb) => { const t = setInterval(cb, 5); return () => clearInterval(t); }, () => window.location.search)),
  };
});

const [ana, luis, fio] = fxSession.team as [TeamMember, TeamMember, TeamMember];
const session = (me: TeamMember, team = fxSession.team): ClinicSession => ({ ...fxSession, userId: me.userId, role: me.role, team });
const show = (ui: React.ReactElement, s: ClinicSession) => render(<Toaster><ClinicProvider value={s}>{ui}</ClinicProvider></Toaster>);
const visit = <VisitForm patient={{ id: 'p', name: 'Rosa', shortName: 'Rosa', record_number: 'HC-1' }} alerts={[]} services={[]} />;
const save = () => fireEvent.click(screen.getAllByRole('button', { name: 'Guardar visita' }).at(-1)!);

beforeEach(() => {
  createVisit.mockReset().mockResolvedValue({ ok: true, data: { id: 'v', count: 0 } });
  Object.defineProperty(window, 'matchMedia', { writable: true, value: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  window.history.replaceState(null, '', '/agenda');
});

it('odontólogo propuesto: el de la cita, uno mismo o el único', () => {
  expect(defaultDoctor(fxSession.team, ana.userId, luis.userId)).toBe(luis.userId);
  expect(defaultDoctor(fxSession.team, ana.userId)).toBe(ana.userId);
  expect(defaultDoctor(fxSession.team, fio.userId)).toBeNull();
  expect(defaultDoctor([ana, fio], fio.userId)).toBe(ana.userId);
});

describe('Nueva visita con equipo', () => {
  it('un solo odontólogo: no pregunta ni envía doctor_id', async () => {
    show(visit, session(ana, [ana]));
    expect(screen.queryByRole('radiogroup', { name: 'Atiende' })).not.toBeInTheDocument();
    save();
    await waitFor(() => expect(createVisit).toHaveBeenCalled());
    expect(createVisit.mock.calls[0]![1]).not.toHaveProperty('doctor_id');
  });
  it('la asistente debe elegir quién atiende', async () => {
    show(visit, session(fio));
    save();
    expect(screen.getByRole('alert')).toHaveTextContent('Elige quién atiende');
    expect(screen.queryByRole('radio', { name: fio.name })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: luis.name }));
    save();
    await waitFor(() => expect(createVisit).toHaveBeenCalled());
    expect(createVisit.mock.calls[0]![1].doctor_id).toBe(luis.userId);
  });
});

it('la agenda se filtra por odontólogo', async () => {
  const cita = (id: string, name: string, doctor_id: string): AgendaItem => ({ id, name, doctor_id, starts_at: '2026-12-30T15:00:00Z', ends_at: '2026-12-30T15:30:00Z', status: 'scheduled', reason: null, notes: null, patient_id: null, phone: null, record_number: null, visit_id: null });
  show(
    <AgendaView view="dia" date="2026-12-30" today="2026-12-30" days={['2026-12-30']} items={[cita('1', 'De Ana', ana.userId), cita('2', 'De Luis', luis.userId)]} initialSelected={null} />,
    session(ana),
  );
  fireEvent.click(within(screen.getByRole('group', { name: 'Filtrar por odontólogo' })).getByRole('button', { name: luis.name }));
  await waitFor(() => expect(screen.queryByText('De Ana')).not.toBeInTheDocument());
  expect(screen.getByText('De Luis')).toBeInTheDocument();
});

it('invitar muestra el enlace para enviarlo por WhatsApp', async () => {
  inviteMember.mockResolvedValue({ ok: true, data: { link: 'https://f.pe/registro?invitacion=abc' } });
  show(<TeamForm session={fxSession} invites={[]} />, fxSession);
  fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Dra. Eva' } });
  fireEvent.change(screen.getByLabelText(/Correo/), { target: { value: 'eva@x.pe' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear invitación' }));
  expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue('https://f.pe/registro?invitacion=abc');
  expect(screen.getByText('Enviar por WhatsApp').closest('a')!.getAttribute('href')).toContain(encodeURIComponent('invitacion=abc'));
});

it('registro con invitación: correo fijo y sin pedir consultorio', () => {
  render(<SignUpForm invite={{ token: 'a'.repeat(64), email: 'eva@x.pe', name: 'Dra. Eva' }} />);
  expect(screen.getByLabelText(/Correo/)).toHaveAttribute('readonly');
  expect(screen.queryByLabelText(/Nombre del consultorio/)).not.toBeInTheDocument();
});

it('siempre dice quién atendió, también con una sola odontóloga', () => {
  const { rerender } = show(<AttendedBy doctorId={ana.userId} />, session(ana, [ana]));
  expect(screen.getByText(ana.name)).toBeInTheDocument();
  rerender(<Toaster><ClinicProvider value={session(ana, [ana])}><AttendedBy doctorId={null} /></ClinicProvider></Toaster>);
  expect(screen.getByText('Atendió: sin registrar')).toBeInTheDocument();
});
