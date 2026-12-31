import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { fxPatientCards } from '@/app/dev/fixtures';
import { PatientsBrowser } from '../search/patients-browser';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc }) }));

beforeEach(() => {
  rpc.mockReset();
  window.history.replaceState(null, '', '/pacientes?page=2');
});
const setup = (q = '') => render(<PatientsBrowser total={6} initialQuery={q} initialResults={q ? [fxPatientCards[0]!] : []}><p>Lista completa</p></PatientsBrowser>);
const type = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });

it('filtra al escribir el DNI, sin botón, y al borrar vuelve la lista', async () => {
  rpc.mockResolvedValue({ data: [fxPatientCards[0]], error: null });
  setup();
  expect(screen.queryByRole('button', { name: 'Buscar' })).not.toBeInTheDocument();
  type('41827365');
  expect(await screen.findByText('1 resultado para “41827365”')).toBeInTheDocument();
  expect(rpc).toHaveBeenCalledWith('search_patients', { q: '41827365', max_results: 50 });
  expect(screen.queryByText('Lista completa')).not.toBeInTheDocument();
  expect(window.location.search).toBe('?q=41827365');
  fireEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }));
  expect(screen.getByText('Lista completa')).toBeInTheDocument();
  await waitFor(() => expect(window.location.search).toBe(''));
});

it('sin resultados ofrece crear al paciente con ese DNI', async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  setup();
  type('70000001');
  expect(await screen.findByText('No encontramos “70000001”')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Crear paciente' })).toHaveAttribute('href', '/pacientes/nuevo?dni=70000001');
});

it('al volver con ?q= muestra los resultados sin buscar otra vez', () => {
  setup('quispe');
  expect(screen.getByText('1 resultado para “quispe”')).toBeInTheDocument();
  expect(rpc).not.toHaveBeenCalled();
});
