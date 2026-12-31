import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { fxSession } from '@/app/dev/fixtures';
import { ClinicProvider } from '@/components/shared/clinic-context';
import { MobileDock } from '@/components/shared/dock';
import type { ClinicRole } from '@/types/domain';

vi.mock('@/lib/actions/auth', () => ({ signOut: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/inicio', useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

const show = (role: ClinicRole) => render(<ClinicProvider value={{ ...fxSession, role }}><MobileDock /></ClinicProvider>);

it('titular: "Ajustes" está en el menú con su nombre y abre sus opciones', () => {
  show('owner');
  fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
  ['Datos y logo', 'Precios', 'Equipo', 'Mi web'].forEach((name) => expect(screen.getByRole('link', { name })).toBeInTheDocument());
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('link', { name: 'Equipo' })).not.toBeInTheDocument();
});

it('asistente: ve "Mi cuenta", sin precios ni equipo', () => {
  show('assistant');
  fireEvent.click(screen.getByRole('button', { name: 'Mi cuenta' }));
  expect(screen.getByRole('link', { name: 'Mi perfil' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Equipo' })).not.toBeInTheDocument();
});
