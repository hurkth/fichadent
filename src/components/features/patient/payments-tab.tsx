'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useClinic, useTeam } from '@/components/shared/clinic-context';
import { EmptyState } from '@/components/shared/empty-state';
import { TreatmentStatusPill } from '@/components/shared/status-pills';
import { recordPayment, updateTreatmentPrice, voidPayment } from '@/lib/actions/payments';
import { PAYMENT_METHODS, balanceOf, billingSummary, methodLabel, paidOf, paymentError } from '@/lib/billing';
import { cn } from '@/lib/cn';
import { formatDate, formatSoles, parseSoles, pluralize, todayISO } from '@/lib/format';
import { toothLabel } from '@/lib/teeth';
import type { ActionResult, Payment, PaymentMethod, TreatmentWithService, VisitWithTreatments } from '@/types/domain';

const nameOf = (t: TreatmentWithService) => `${t.service.name} · ${toothLabel(t.tooth)}`;

/** Ficha · Pagos: saldo del paciente y abonos por tratamiento (spec 10). */
export function PaymentsTab({ patientId, visits }: { patientId: string; visits: VisitWithTreatments[] }) {
  const { role } = useClinic();
  const team = useTeam();
  const toast = useToast();
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [paying, setPaying] = useState<TreatmentWithService | null>(null);
  const [pricing, setPricing] = useState<TreatmentWithService | null>(null);
  const [voiding, setVoiding] = useState<Payment | null>(null);

  const list = visits.flatMap((v) => v.treatments);
  const sum = billingSummary(list);

  if (!list.length) {
    return <EmptyState icon={Wallet} tone="gold" title="Sin tratamientos por cobrar" description="Cuando registres un tratamiento en una visita, aquí verás cuánto pagó y cuánto falta." />;
  }

  const run = (action: () => Promise<ActionResult>, done: string, close: () => void) =>
    startTransition(async () => {
      const res = await action();
      if (!res.ok) return toast({ title: res.error, tone: 'error' });
      close();
      toast({ title: done });
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" aria-label="Resumen de pagos" className="grid grid-cols-3 gap-3 p-4 text-center md:px-[22px] md:py-5">
        {[
          ['Total', sum.total],
          ['Pagado', sum.paid],
          ['Saldo', sum.balance],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <span className="text-sm font-bold text-ink-muted">{label}</span>
            <span className={cn('tabular text-lg font-extrabold md:text-2xl', label === 'Saldo' && sum.balance > 0 && 'text-alert')}>{formatSoles(Number(value))}</span>
          </div>
        ))}
      </Card>

      {list.map((t) => {
        const paid = paidOf(t);
        const balance = balanceOf(t);
        const old = !t.billable;
        return (
          <Card key={t.id} as="article" className="flex flex-col gap-3 p-4 md:px-[22px] md:py-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 className="m-0 min-w-[min(100%,200px)] flex-1 text-[17px] font-extrabold">
                {t.service.name} <span className="text-sm font-bold text-ink-muted">· {toothLabel(t.tooth)}</span>
              </h2>
              {t.sessions.length ? <span className="text-sm font-bold text-ink-muted">{pluralize(t.sessions.length, 'sesión', 'sesiones')}</span> : null}
              <TreatmentStatusPill status={t.status} />
            </div>

            {t.price === null ? (
              <p className="m-0 text-[15px] font-semibold text-ink-muted">Sin precio. Ponle uno para registrar pagos.</p>
            ) : old ? (
              <p className="m-0 text-[15px] font-semibold text-ink-muted">
                {formatSoles(t.price)} · Es de antes del registro de pagos y no cuenta en el saldo. Si aún debe, registra lo que ya pagó.
              </p>
            ) : (
              <>
                <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${t.price > 0 ? Math.min(100, (paid / t.price) * 100) : 100}%` }} />
                </div>
                <p className="tabular m-0 flex flex-wrap justify-between gap-x-4 text-[15px] font-bold">
                  <span>
                    Pagado {formatSoles(paid)} de {formatSoles(t.price)}
                  </span>
                  <span className={cn(balance > 0 && t.status !== 'planned' ? 'text-alert' : 'text-ink-muted')}>
                    {balance <= 0 ? 'Pagado completo' : t.status === 'planned' && paid === 0 ? 'Aún no empieza' : `Saldo ${formatSoles(balance)}`}
                  </span>
                </p>
              </>
            )}

            {t.payments.length ? (
              <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={`Pagos de ${nameOf(t)}`}>
                {t.payments.map((p) => (
                  <li key={p.id} className="flex min-h-11 flex-wrap items-center gap-x-3 rounded-[14px] bg-bg px-3.5 py-1 text-[15px]">
                    <span className={cn('tabular font-extrabold', p.voided_at && 'line-through opacity-60')}>{formatSoles(Number(p.amount))}</span>
                    <span className="flex-1 font-medium text-ink-muted">
                      {formatDate(p.paid_on)} · {methodLabel(p.method)}
                      {p.voided_at ? ` · Anulado${team.nameOf(p.voided_by) ? ` por ${team.nameOf(p.voided_by)}` : ''}` : ''}
                    </span>
                    {!p.voided_at && role !== 'assistant' ? (
                      <Button variant="ghost" size="sm" className="px-2 text-alert" aria-label={`Anular pago de ${formatSoles(Number(p.amount))}`} onClick={() => setVoiding(p)}>
                        Anular
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2.5">
              <Button variant="ghost" size="sm" onClick={() => setPricing(t)}>
                {t.price === null ? 'Poner precio' : 'Cambiar precio'}
              </Button>
              {t.price !== null && balance > 0 ? (
                <Button size="sm" variant={old ? 'secondary' : undefined} onClick={() => setPaying(t)}>
                  <Plus className="size-5" aria-hidden />
                  Registrar pago
                </Button>
              ) : null}
            </div>
          </Card>
        );
      })}

      {paying ? (
        <PayDialog
          key={paying.id}
          treatment={paying}
          busy={busy}
          onClose={() => setPaying(null)}
          onSave={(input) => run(() => recordPayment(patientId, paying.id, input), 'Pago registrado', () => setPaying(null))}
        />
      ) : null}
      {pricing ? (
        <PriceDialog
          key={pricing.id}
          treatment={pricing}
          busy={busy}
          onClose={() => setPricing(null)}
          onSave={(price) => run(() => updateTreatmentPrice(patientId, pricing.id, price), 'Precio guardado', () => setPricing(null))}
        />
      ) : null}
      <ConfirmDialog
        open={voiding !== null}
        onClose={() => setVoiding(null)}
        onConfirm={() => voiding && run(() => voidPayment(patientId, voiding.id), 'Pago anulado', () => setVoiding(null))}
        loading={busy}
        title={`¿Anular el pago de ${formatSoles(Number(voiding?.amount ?? 0))}?`}
        description="Deja de contar en el saldo, pero queda en el historial como anulado. No se puede deshacer."
        confirmLabel="Anular pago"
        tone="danger"
      />
    </div>
  );
}

function PayDialog({ treatment: t, busy, onClose, onSave }: { treatment: TreatmentWithService; busy: boolean; onClose: () => void; onSave: (p: { amount: number; method: PaymentMethod; paid_on: string }) => void }) {
  const today = todayISO();
  const balance = balanceOf(t);
  const [text, setText] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amount = parseSoles(text);
    const message = !amount ? 'Escribe cuánto pagó.' : paymentError(amount, balance);
    if (message || !amount) return setError(message);
    onSave({ amount, method, paid_on: date });
  };

  return (
    <Dialog open onClose={onClose} title="Registrar pago" size="sm" footer={<Button onClick={save} loading={busy} className="w-full">Guardar pago</Button>}>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[15px] font-semibold text-ink-muted">{nameOf(t)}</p>
        <label className="flex flex-col gap-1.5">
          <span className="field-label">Cuánto pagó</span>
          <Input
            inputMode="decimal"
            prefix="S/"
            placeholder="0"
            className="tabular"
            value={text}
            invalid={Boolean(error)}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
          />
          {error ? <span role="alert" className="text-[13px] font-bold text-alert">{error}</span> : null}
        </label>
        <Chip
          size="sm"
          className="self-start bg-bg"
          onClick={() => {
            setText(String(balance));
            setError(null);
          }}
        >
          Todo el saldo · {formatSoles(balance)}
        </Chip>
        <div className="flex flex-col gap-1.5">
          <span className="field-label">Forma de pago</span>
          <ChipGroup label="Forma de pago" size="sm" options={PAYMENT_METHODS} value={method} onChange={(m) => m && setMethod(m)} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="field-label">Fecha</span>
          <Input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} className="tabular" />
        </label>
      </div>
    </Dialog>
  );
}

function PriceDialog({ treatment: t, busy, onClose, onSave }: { treatment: TreatmentWithService; busy: boolean; onClose: () => void; onSave: (price: number) => void }) {
  const [text, setText] = useState(t.price === null ? '' : String(t.price));
  const [error, setError] = useState<string | null>(null);
  const paid = paidOf(t);

  const save = () => {
    const price = parseSoles(text);
    if (price === null || Number.isNaN(price)) return setError('Escribe el precio en soles, ej. 80 o 80.50');
    if (price < paid) return setError(`Ya pagó ${formatSoles(paid)}: el precio no puede ser menor.`);
    onSave(price);
  };

  return (
    <Dialog open onClose={onClose} title="Precio del tratamiento" size="sm" footer={<Button onClick={save} loading={busy} className="w-full">Guardar precio</Button>}>
      <label className="flex flex-col gap-1.5">
        <span className="field-label">{nameOf(t)}</span>
        <Input
          inputMode="decimal"
          prefix="S/"
          className="tabular"
          value={text}
          invalid={Boolean(error)}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        {error ? <span role="alert" className="text-[13px] font-bold text-alert">{error}</span> : null}
      </label>
    </Dialog>
  );
}
