'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { updateMyName } from '@/lib/actions/team';
import { ROLE_LABEL } from '@/lib/team';
import type { ClinicSession } from '@/types/domain';

/** Ajustes para odontólogos y asistentes: solo su nombre. Lo demás lo cambia el titular. */
export function ProfileForm({ session }: { session: ClinicSession }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(session.displayName);
  const [error, setError] = useState<string>();
  const [saving, start] = useTransition();
  return (
    <Card className="mx-4 my-5 p-5 md:mx-8 md:max-w-[700px] md:p-6">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await updateMyName(name);
            setError(res.ok ? undefined : res.error);
            if (!res.ok) return;
            toast({ title: 'Nombre guardado' });
            router.refresh();
          });
        }}
      >
        <p className="m-0 text-[15px] font-semibold text-ink-muted">
          {ROLE_LABEL[session.role]} en {session.clinic.name}. Los datos, precios y equipo del consultorio los cambia el titular.
        </p>
        <Field label="Tu nombre" htmlFor="my_name" required error={error}>
          <Input id="my_name" value={name} invalid={!!error} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Button type="submit" loading={saving} className="self-start">
          Guardar
        </Button>
      </form>
    </Card>
  );
}
