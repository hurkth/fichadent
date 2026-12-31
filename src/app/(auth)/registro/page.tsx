import type { Metadata } from 'next';
import Link from 'next/link';
import { SignUpForm } from '@/components/features/auth/sign-up-form';
import { getInviteInfo } from '@/lib/data/team';
import { ROLE_LABEL } from '@/lib/team';

export const metadata: Metadata = { title: 'Prueba gratis' };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ invitacion?: string }> }) {
  const { invitacion } = await searchParams;
  if (invitacion) {
    const info = await getInviteInfo(invitacion);
    return info ? (
      <>
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[32px] font-extrabold tracking-[-.02em]">Únete a {info.clinic_name}</h1>
          <p className="m-0 text-base font-medium text-ink-muted">Entrarás como {ROLE_LABEL[info.role].toLowerCase()}. Solo falta tu contraseña.</p>
        </div>
        <SignUpForm invite={{ token: invitacion, email: info.email, name: info.display_name }} />
      </>
    ) : (
      <div className="flex flex-col gap-3">
        <h1 className="m-0 text-[32px] font-extrabold tracking-[-.02em]">Este enlace ya no sirve</h1>
        <p className="m-0 text-base font-medium text-ink-muted">La invitación venció o ya se usó. Pide un enlace nuevo a tu consultorio.</p>
        <Link href="/login" className="font-extrabold">
          Ya tengo cuenta
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[32px] font-extrabold tracking-[-.02em]">Prueba gratis 5 días</h1>
        <p className="m-0 text-base font-medium text-ink-muted">Crea tu cuenta y empieza a cargar tus pacientes hoy. Sin tarjeta.</p>
      </div>
      <SignUpForm />
      <p className="m-0 text-center text-base font-semibold text-ink-muted">
        ¿Ya tienes cuenta?{' '}
        <Link href="/login" className="font-extrabold">
          Inicia sesión
        </Link>
      </p>
    </>
  );
}
