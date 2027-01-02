'use client';

import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { money, type OngoingTreatment } from '@/lib/billing';
import { formatSoles } from '@/lib/format';

export interface SessionDraft {
  status: 'in_progress' | 'done';
  notes: string;
  paid: string;
}

export const EMPTY_SESSION: SessionDraft = { status: 'in_progress', notes: '', paid: '' };

export interface ContinueTreatmentsProps {
  items: OngoingTreatment[];
  value: Record<string, SessionDraft>;
  onChange: (value: Record<string, SessionDraft>) => void;
  /** Error del pago, por tratamiento. */
  errors: Record<string, string>;
}

/** Tratamientos sin terminar de otras visitas: se continúan aquí, sin registrarlos de nuevo. */
export function ContinueTreatments({ items, value, onChange, errors }: ContinueTreatmentsProps) {
  const set = (id: string, patch: Partial<SessionDraft>) => onChange({ ...value, [id]: { ...(value[id] ?? EMPTY_SESSION), ...patch } });
  const toggle = (id: string) => {
    const { [id]: current, ...rest } = value;
    onChange(current ? rest : { ...value, [id]: EMPTY_SESSION });
  };

  return (
    <Card as="section" className="flex flex-col gap-3 p-5 md:px-6">
      <h2 className="m-0 text-lg font-extrabold">Tratamientos en curso</h2>
      {items.map((t) => {
        const draft = value[t.id];
        return (
          <div key={t.id} className="flex flex-col gap-4 rounded-[14px] bg-bg px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-[min(100%,200px)] flex-1">
                <p className="m-0 text-base font-bold">
                  {t.name} <span className="text-sm text-ink-muted">· {t.toothText}</span>
                </p>
                <p className="tabular m-0 mt-0.5 text-sm font-semibold text-ink-muted">
                  Sesión {t.nextSession}
                  {t.price === null
                    ? ' · Sin precio'
                    : t.billable
                      ? ` · Total ${formatSoles(t.price)} · Pagado ${formatSoles(t.paid)} · Saldo ${formatSoles(money(t.price - t.paid))}`
                      : ` · Total ${formatSoles(t.price)} · Pagos anteriores sin registrar`}
                </p>
              </div>
              <Chip selected={Boolean(draft)} onClick={() => toggle(t.id)} aria-label={`${t.nextSession > 1 ? 'Continuar' : 'Empezar'} hoy: ${t.name}, ${t.toothText}`}>
                {t.nextSession > 1 ? 'Continuar hoy' : 'Empezar hoy'}
              </Chip>
            </div>
            {draft ? (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 pb-1 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="field-label">¿Cómo queda?</span>
                  <SegmentedControl
                    label={`Estado de ${t.name}`}
                    stretch
                    value={draft.status}
                    onChange={(status) => set(t.id, { status })}
                    options={[
                      { value: 'in_progress', label: 'Sigue en proceso' },
                      { value: 'done', label: 'Terminado' },
                    ]}
                  />
                </div>
                <label className="flex flex-col gap-1.5">
                  <span className="field-label">Paga hoy · opcional</span>
                  <Input
                    inputMode="decimal"
                    prefix="S/"
                    placeholder="0"
                    className="tabular"
                    value={draft.paid}
                    invalid={Boolean(errors[t.id])}
                    onChange={(e) => set(t.id, { paid: e.target.value })}
                  />
                  {errors[t.id] ? <span role="alert" className="text-[13px] font-bold text-alert">{errors[t.id]}</span> : null}
                </label>
                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className="field-label">Qué se hizo hoy · opcional</span>
                  <Input value={draft.notes} maxLength={1000} onChange={(e) => set(t.id, { notes: e.target.value })} placeholder="Ej. conductometría" />
                </label>
              </div>
            ) : null}
          </div>
        );
      })}
    </Card>
  );
}
