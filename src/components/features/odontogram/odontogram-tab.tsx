'use client';

import { useState, useTransition } from 'react';
import { Lock, Plus, Printer, Smile } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { Pill } from '@/components/ui/pill';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';
import { useClinic, useTeam } from '@/components/shared/clinic-context';
import { EmptyState } from '@/components/shared/empty-state';
import { UnsavedGuard } from '@/components/shared/unsaved-guard';
import { saveOdontogram, startOdontogram } from '@/lib/actions/odontograms';
import { formatDate } from '@/lib/format';
import { addFinding, describeFinding, type Finding, type Surface } from '@/lib/odontogram';
import type { Odontogram, Patient } from '@/types/domain';
import { INK, OdontogramChart, type Quadrant } from './chart';
import { PrintSheet, sortFindings } from './print-sheet';
import { ToothDialog } from './tooth-dialog';

const QUADRANTS: { value: Quadrant; label: string }[] = [
  { value: 'sup-der', label: 'Superior derecha' },
  { value: 'sup-izq', label: 'Superior izquierda' },
  { value: 'inf-der', label: 'Inferior derecha' },
  { value: 'inf-izq', label: 'Inferior izquierda' },
];

export interface OdontogramTabProps {
  patient: Patient;
  /** Del más antiguo al más reciente. null = la base aún no tiene la tabla. */
  odontograms: Odontogram[] | null;
}

/** Ficha · Odontograma (spec 09): inicial y evolución, según la NTS N.° 188-MINSA. */
export function OdontogramTab({ patient, odontograms }: OdontogramTabProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const router = useRouter();

  if (!odontograms) {
    return <EmptyState icon={Smile} title="Odontograma en preparación" description="Estará disponible en tu consultorio muy pronto." />;
  }

  const start = () =>
    startTransition(async () => {
      const res = await startOdontogram(patient.id);
      if (!res.ok) return toast({ title: res.error, tone: 'error' });
      setPicked(null);
      router.refresh();
    });

  const last = odontograms.at(-1);
  if (!last) {
    return (
      <EmptyState
        icon={Smile}
        tone="gold"
        title="Sin odontograma"
        description="Registra lo que encuentras en el primer examen. Toca cada diente y elige el hallazgo."
        actions={
          <Button onClick={start} loading={pending}>
            Empezar odontograma inicial
          </Button>
        }
      />
    );
  }

  const current = odontograms.find((x) => x.id === picked) ?? last;
  return (
    <div className="flex flex-col gap-4">
      {odontograms.length > 1 ? (
        <ChipGroup
          label="Odontogramas"
          size="sm"
          value={current.id}
          onChange={setPicked}
          options={[...odontograms].reverse().map((x) => ({ value: x.id, label: `${x.kind === 'initial' ? 'Inicial' : 'Evolución'} · ${formatDate(x.created_at)}` }))}
        />
      ) : null}
      <OdontogramEditor
        key={`${current.id}-${current.closed_at ?? ''}`}
        patient={patient}
        odontogram={current}
        onStartNew={last.closed_at && current.id === last.id ? start : undefined}
        starting={pending}
      />
    </div>
  );
}

function OdontogramEditor({ patient, odontogram: o, onStartNew, starting }: { patient: Patient; odontogram: Odontogram; onStartNew?: () => void; starting: boolean }) {
  const { role } = useClinic();
  const { nameOf } = useTeam();
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [version, setVersion] = useState(o.updated_at);
  const [findings, setFindings] = useState<Finding[]>(o.findings);
  const [specifications, setSpecifications] = useState(o.specifications ?? '');
  const [observations, setObservations] = useState(o.observations ?? '');
  const [dirty, setDirty] = useState(false);
  const [quadrant, setQuadrant] = useState<Quadrant>('sup-der');
  const [target, setTarget] = useState<{ tooth: string; surface: Surface | null } | null>(null);
  const [closing, setClosing] = useState(false);

  const closed = o.closed_at !== null;
  const canClose = role !== 'assistant';
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setDirty(true);
  };
  const pick = closed || pending ? undefined : (tooth: string, surface: Surface | null) => setTarget({ tooth, surface });

  const save = (close: boolean) =>
    startTransition(async () => {
      const res = await saveOdontogram(o.id, patient.id, version, { findings, specifications, observations }, close);
      setClosing(false);
      if (!res.ok) return toast({ title: res.error, tone: 'error' });
      setVersion(res.data.version);
      setDirty(false);
      toast({ title: close ? 'Odontograma cerrado' : 'Odontograma guardado' });
      router.refresh();
    });

  const closedBy = nameOf(o.closed_by);

  return (
    <>
      <UnsavedGuard dirty={dirty} />
      <Card as="section" className="flex flex-col gap-4 p-4 md:px-[22px] md:py-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
          <h2 className="m-0 text-[17px] font-extrabold md:text-lg">Odontograma {o.kind === 'initial' ? 'inicial' : 'de evolución'}</h2>
          {closed ? (
            <Pill className="bg-surface-2 text-ink-muted" icon={<Lock className="size-3.5" aria-hidden />}>
              Cerrado el {formatDate(o.closed_at)}
              {closedBy ? ` · ${closedBy}` : ''}
            </Pill>
          ) : (
            <Pill dot className={dirty ? 'bg-st-progress-bg text-st-progress-fg' : 'bg-st-done-bg text-st-done-fg'}>
              {dirty ? 'Cambios sin guardar' : 'En edición'}
            </Pill>
          )}
          <div className="ml-auto flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="size-5" aria-hidden />
              Imprimir
            </Button>
            {dirty ? (
              <Button size="sm" onClick={() => save(false)} loading={pending && !closing}>
                Guardar cambios
              </Button>
            ) : null}
            {onStartNew ? (
              <Button size="sm" onClick={onStartNew} loading={starting}>
                <Plus className="size-5" aria-hidden />
                Nuevo odontograma
              </Button>
            ) : null}
          </div>
        </div>

        {!closed ? <p className="m-0 text-[15px] font-medium text-ink-muted">Toca un diente, o una de sus caras, y elige lo que encontraste.</p> : null}

        <div className="flex flex-col gap-3 md:hidden">
          <SegmentedControl label="Parte de la boca" stretch options={QUADRANTS} value={quadrant} onChange={setQuadrant} className="grid grid-cols-2 rounded-[26px]" />
          <div className="rounded-2xl bg-white p-1.5">
            <OdontogramChart findings={findings} quadrant={quadrant} onPick={pick} className="block w-full" />
          </div>
        </div>
        <div className="hidden rounded-2xl bg-white p-3 md:block">
          <OdontogramChart findings={findings} onPick={pick} className="mx-auto block w-full max-w-[980px]" />
        </div>
        <p className="m-0 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-ink-muted">
          <span className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-full" style={{ background: INK.good }} />
            Buen estado
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-full" style={{ background: INK.bad }} />
            Mal estado, temporal o patológico
          </span>
        </p>
      </Card>

      <Card as="section" className="flex flex-col gap-4 p-4 md:px-[22px] md:py-5">
        <h2 className="m-0 text-[17px] font-extrabold md:text-lg">Hallazgos ({findings.length})</h2>
        {findings.length ? (
          <ul className="m-0 grid list-none gap-x-6 gap-y-2 p-0 lg:grid-cols-2">
            {sortFindings(findings).map((f) => (
              <li key={f.id} className="flex items-baseline gap-2.5 text-[15px] font-medium">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: INK[f.state] }} />
                <span>
                  {f.to ? null : <strong className="font-extrabold">{f.tooth} </strong>}
                  {describeFinding(f)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-[15px] font-medium text-ink-muted">Aún no hay hallazgos marcados.</p>
        )}
        <Note label="Especificaciones" hint="Detalles que no entran en los recuadros." value={specifications} onChange={edit(setSpecifications)} readOnly={closed} />
        <Note label="Observaciones" value={observations} onChange={edit(setObservations)} readOnly={closed} />
        {!closed ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            {canClose ? (
              <Button variant="secondary" onClick={() => setClosing(true)} disabled={pending}>
                <Lock className="size-5" aria-hidden />
                Cerrar odontograma
              </Button>
            ) : null}
            <Button onClick={() => save(false)} loading={pending && !closing} disabled={!dirty}>
              Guardar
            </Button>
          </div>
        ) : null}
      </Card>

      {target ? (
        <ToothDialog
          key={target.tooth}
          {...target}
          findings={findings}
          onAdd={(f) => edit(setFindings)(addFinding(findings, f))}
          onRemove={(id) => edit(setFindings)(findings.filter((f) => f.id !== id))}
          onClose={() => setTarget(null)}
        />
      ) : null}
      <ConfirmDialog
        open={closing}
        onClose={() => setClosing(false)}
        onConfirm={() => save(true)}
        loading={pending}
        title="¿Cerrar odontograma?"
        description="Se guarda y ya no se podrá cambiar, como pide la norma. Si después encuentras algo nuevo, crea otro odontograma."
        confirmLabel="Cerrar odontograma"
      />
      <PrintSheet patient={patient} odontogram={o} findings={findings} specifications={specifications} observations={observations} />
    </>
  );
}

function Note({ label, hint, value, onChange, readOnly }: { label: string; hint?: string; value: string; onChange: (v: string) => void; readOnly: boolean }) {
  if (readOnly) {
    return (
      <div className="flex flex-col gap-1">
        <span className="field-label">{label}</span>
        <p className="m-0 text-[15px] leading-relaxed font-medium whitespace-pre-wrap">{value || 'Sin anotaciones.'}</p>
      </div>
    );
  }
  return (
    <label className="flex flex-col gap-1.5">
      <span className="field-label">{label}</span>
      <Textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={4000} placeholder={hint} />
    </label>
  );
}
