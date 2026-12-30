import { describe, expect, it } from 'vitest';
import { alertLabel } from '../alerts';
import { isFormRoute, newAppointmentHref, newPatientHref, plusAction } from '../routes';
import { DEFAULT_LANDING } from '@/content/landing';

const id = '00000000-0000-4000-8000-000000000001';

describe('rutas (spec 07)', () => {
  it('el dock se oculta solo en formularios', () => {
    ['/pacientes/nuevo', `/pacientes/${id}/editar`, `/pacientes/${id}/visitas/nueva`].forEach((p) => expect(isFormRoute(p)).toBe(true));
    ['/inicio', '/pacientes', `/pacientes/${id}`, '/agenda', '/ajustes'].forEach((p) => expect(isFormRoute(p)).toBe(false));
  });
  it('"+" según la pantalla', () => {
    expect(plusAction(`/pacientes/${id}`)).toEqual({ href: `/pacientes/${id}/visitas/nueva`, label: 'Nueva visita' });
    expect(plusAction('/agenda').label).toBe('Nueva cita');
    expect(plusAction('/ajustes').label).toBe('Nuevo paciente');
  });
  it('Nueva cita conserva vista y fecha', () => {
    expect(newAppointmentHref(new URLSearchParams('vista=semana&fecha=2026-12-28&cita=x'))).toBe('/agenda?vista=semana&fecha=2026-12-28&nueva=1');
  });
  it('prellena DNI, celular o nombre', () => {
    expect(newPatientHref('41827365')).toBe('/pacientes/nuevo?dni=41827365');
    expect(newPatientHref('951 284 736')).toBe('/pacientes/nuevo?celular=951284736');
    expect(newPatientHref('Ana Flores')).toBe('/pacientes/nuevo?nombre=Ana%20Flores');
  });
});

describe('alertas (F-06)', () => {
  it('la alergia siempre dice a qué, o que falta', () => {
    expect(alertLabel('allergy', 'Alergias', 'penicilina')).toBe('Alergia: penicilina');
    expect(alertLabel('allergy', 'Alergias', ' ')).toBe('Alergia: falta detalle');
    expect(alertLabel('diabetes', 'Diabetes', null)).toBe('Diabetes');
  });
});

it('F-24: la portada no nombra un equipo en particular', () => {
  expect(JSON.stringify(DEFAULT_LANDING)).not.toMatch(/tablet/i);
});
