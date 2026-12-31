'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, ImageUp, LogOut, PenLine, Settings, Tags, UserRound, Users, type LucideIcon } from 'lucide-react';
import { ClinicLogo } from '@/components/ui/logo';
import { signOut } from '@/lib/actions/auth';
import { cn } from '@/lib/cn';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useClinic } from './clinic-context';

const item = 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-3 text-left text-base font-bold text-ink no-underline hover:bg-bg';

/** Última pestaña del dock: abre los ajustes del consultorio (o la cuenta, si no es titular) y cerrar sesión. */
export function UserMenu({ className }: { className?: string }) {
  const online = useOnlineStatus();
  const path = usePathname();
  const { displayName, email, clinic, role, isPlatformAdmin } = useClinic();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const owner = role === 'owner';
  const on = open || path.startsWith('/ajustes');
  const Icon = owner ? Settings : UserRound;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const links: { href: string; label: string; icon: LucideIcon }[] = [
    ...(owner
      ? [
          { href: '/ajustes', label: 'Datos y logo', icon: ImageUp },
          { href: '/ajustes?seccion=precios', label: 'Precios', icon: Tags },
          { href: '/ajustes?seccion=equipo', label: 'Equipo', icon: Users },
          { href: '/ajustes?seccion=web', label: 'Mi web', icon: Globe },
        ]
      : [{ href: '/ajustes', label: 'Mi perfil', icon: UserRound }]),
    ...(isPlatformAdmin ? [{ href: '/admin/landing', label: 'Editar landing de Fichadent', icon: PenLine }] : []),
    { href: '/', label: 'Ver página de Fichadent', icon: ExternalLink },
  ];

  return (
    <div ref={ref} className="relative flex flex-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full border-0 bg-transparent text-[11px]',
          on ? 'bg-brand-700/15 font-bold text-brand-900' : 'font-semibold text-ink',
          className,
        )}
      >
        <Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.9} aria-hidden />
        {owner ? 'Ajustes' : 'Mi cuenta'}
        {online ? null : <span role="status" aria-label="Sin conexión" className="absolute top-1.5 right-1/4 size-3 rounded-full border-2 border-white bg-warn" />}
      </button>
      {open ? (
        <div className="glass-float absolute right-0 bottom-[66px] z-50 w-64 md:w-72 rounded-[24px] bg-white p-2">
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
            {clinic.logoUrl ? <ClinicLogo url={clinic.logoUrl} name={clinic.name} size={44} className="rounded-xl" /> : null}
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-base font-extrabold text-ink">{clinic.name}</span>
              <span className="truncate text-sm font-semibold text-ink-muted">{displayName}</span>
              <span className="truncate text-xs font-medium text-ink-subtle">{email}</span>
            </div>
          </div>
          {links.map(({ href, label, icon: I }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={item}>
              <I className="size-5" aria-hidden />
              {label}
            </Link>
          ))}
          <form action={signOut} className="mt-1 border-t border-line-soft pt-1">
            <button type="submit" className={item}>
              <LogOut className="size-5" aria-hidden />
              Cerrar sesión
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
