'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Copy, MessageCircle, UserPlus } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button, ButtonAnchor } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { inviteMember, revokeInvite, setMember } from '@/lib/actions/team';
import { formatDate, nameInitials } from '@/lib/format';
import { ROLE_LABEL } from '@/lib/team';
import type { ActionResult, ClinicInvite, ClinicSession, TeamMember } from '@/types/domain';

type InviteRole = 'dentist' | 'assistant';
const ROLES: { value: InviteRole; label: string }[] = [
  { value: 'dentist', label: 'Odontólogo(a)' },
  { value: 'assistant', label: 'Asistente' },
];
const EMPTY = { name: '', email: '', role: 'dentist' as InviteRole };

/** Ajustes › Equipo (solo titular): quién entra al consultorio, con qué rol, e invitaciones por enlace. */
export function TeamForm({ session, invites }: { session: ClinicSession; invites: ClinicInvite[] | null }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<{ name: string; link: string } | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);

  if (!invites) {
    return <p className="m-0 px-4 py-6 text-base font-semibold text-ink-muted md:px-10">Falta activar esta función en la base de datos (migración 0007).</p>;
  }

  const run = (action: () => Promise<ActionResult>, done: string) =>
    start(async () => {
      const res = await action();
      toast(res.ok ? { title: done } : { title: res.error, tone: 'error' });
      if (res.ok) router.refresh();
    });

  const invite = (values: typeof EMPTY) =>
    start(async () => {
      const res = await inviteMember(values);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        if (!res.fieldErrors) toast({ title: res.error, tone: 'error' });
        return;
      }
      setErrors({});
      setForm(EMPTY);
      setCreated({ name: values.name, link: res.data.link });
      router.refresh();
    });

  const message = created ? `Hola, ${created.name}. Te invito a ${session.clinic.name} en Fichadent. Crea tu cuenta aquí (vence en 7 días): ${created.link}` : '';

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:max-w-[760px] md:px-8 md:py-7">
      <Card className="flex flex-col gap-1 p-5 md:p-6">
        <h2 className="m-0 mb-1 text-lg font-extrabold">Tu equipo</h2>
        <p className="m-0 mb-2 text-[15px] font-medium text-ink-muted">Todos comparten los pacientes y la agenda del consultorio. Solo tú cambias ajustes, precios y equipo.</p>
        {session.team.map((m) => (
          <div key={m.userId} className="flex flex-wrap items-center gap-3 border-t border-line-soft py-3">
            <Avatar initials={nameInitials(m.name)} size="md" />
            <span className="flex min-w-[150px] flex-1 flex-col">
              <span className="text-base font-bold">{m.name}</span>
              <span className="text-[13px] font-semibold text-ink-muted">
                {ROLE_LABEL[m.role]}
                {m.active ? '' : ' · sin acceso'}
                {m.userId === session.userId ? ' · tú' : ''}
              </span>
            </span>
            {m.role === 'owner' ? null : m.active ? (
              <span className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => run(() => setMember(m.userId, m.role === 'dentist' ? 'assistant' : 'dentist', true), 'Rol actualizado')}
                >
                  Pasar a {m.role === 'dentist' ? 'asistente' : 'odontólogo(a)'}
                </Button>
                <Button variant="ghost" size="sm" className="px-3 text-alert hover:text-alert" disabled={busy} onClick={() => setRemoving(m)}>
                  Quitar acceso
                </Button>
              </span>
            ) : (
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(() => setMember(m.userId, m.role as InviteRole, true), 'Acceso devuelto')}>
                Devolver acceso
              </Button>
            )}
          </div>
        ))}
      </Card>

      {created ? (
        <Card className="flex flex-col gap-3 p-5 md:p-6">
          <h2 className="m-0 text-lg font-extrabold">Envía el enlace a {created.name}</h2>
          <p className="m-0 text-[15px] font-medium text-ink-muted">Sirve una sola vez y vence en 7 días. Por seguridad no lo volvemos a mostrar; si se pierde, genera otro.</p>
          <Input aria-label="Enlace de invitación" readOnly value={created.link} onFocus={(e) => e.target.select()} />
          <div className="flex flex-wrap gap-2.5">
            <ButtonAnchor variant="whatsapp" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-5" aria-hidden />
              Enviar por WhatsApp
            </ButtonAnchor>
            <Button
              variant="secondary"
              onClick={() =>
                navigator.clipboard.writeText(created.link).then(
                  () => toast({ title: 'Enlace copiado' }),
                  () => toast({ title: 'No se pudo copiar. Selecciónalo a mano.', tone: 'error' }),
                )
              }
            >
              <Copy className="size-5" aria-hidden />
              Copiar enlace
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="p-5 md:p-6">
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            invite(form);
          }}
        >
          <h2 className="m-0 text-lg font-extrabold">Invitar a alguien</h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Field label="Nombre" htmlFor="invite_name" required error={errors.name}>
              <Input id="invite_name" placeholder="Dr. Luis Ramos" value={form.name} invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Correo" htmlFor="invite_email" required error={errors.email}>
              <Input id="invite_email" type="email" autoComplete="off" value={form.email} invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="field-label">Rol</span>
            <ChipGroup label="Rol" options={ROLES} value={form.role} onChange={(role) => role && setForm({ ...form, role })} />
            <span className="text-[13px] font-semibold text-ink-muted">
              {form.role === 'dentist' ? 'Atiende: aparece en la agenda y firma sus visitas.' : 'Registra pacientes y agenda para los odontólogos. No elimina pacientes.'}
            </span>
          </div>
          <Button type="submit" loading={busy} className="self-start">
            {busy ? null : <UserPlus className="size-5" aria-hidden />}
            Crear invitación
          </Button>
        </form>
      </Card>

      {invites.length ? (
        <Card className="flex flex-col p-5 md:p-6">
          <h2 className="m-0 mb-2 text-lg font-extrabold">Invitaciones pendientes</h2>
          {invites.map((i) => {
            const expired = new Date(i.expiresAt) < new Date();
            return (
              <div key={i.id} className="flex flex-wrap items-center gap-3 border-t border-line-soft py-3">
                <span className="flex min-w-[180px] flex-1 flex-col">
                  <span className="text-base font-bold">{i.name}</span>
                  <span className="text-[13px] font-semibold break-all text-ink-muted">
                    {ROLE_LABEL[i.role]} · {i.email} · {expired ? 'vencida' : `vence el ${formatDate(i.expiresAt)}`}
                  </span>
                </span>
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => invite({ name: i.name, email: i.email, role: i.role })}>
                  Nuevo enlace
                </Button>
                <Button variant="ghost" size="sm" className="px-3 text-alert hover:text-alert" disabled={busy} onClick={() => run(() => revokeInvite(i.id), 'Invitación quitada')}>
                  Quitar
                </Button>
              </div>
            );
          })}
        </Card>
      ) : null}

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        tone="danger"
        title="¿Quitar acceso?"
        description={`${removing?.name ?? ''} ya no podrá ver pacientes ni la agenda. Lo que registró se conserva con su nombre.`}
        confirmLabel="Quitar acceso"
        onConfirm={() => {
          const m = removing!;
          setRemoving(null);
          run(() => setMember(m.userId, m.role as InviteRole, false), 'Acceso quitado');
        }}
      />
    </div>
  );
}
