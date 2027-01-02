'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Input, Textarea } from '@/components/ui/input';
import { ServicePicker } from '@/components/shared/service-picker';
import { ToothPicker } from '@/components/shared/tooth-picker';
import { TREATMENT_STATUS, TREATMENT_STATUS_ORDER } from '@/lib/constants';
import { money, paymentError } from '@/lib/billing';
import { formatSoles, parseSoles } from '@/lib/format';
import type { Finding, Mark } from '@/lib/odontogram';
import type { DraftTreatment, Service, TreatmentStatus } from '@/types/domain';

type ServiceOption = Pick<Service, 'id' | 'name' | 'category' | 'requires_tooth' | 'sort_order'> & { price?: number | null };

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-extrabold text-white">{n}</span>
      <span className="text-base font-extrabold">{children}</span>
    </div>
  );
}

/** Servicio → pieza(s) → estado → notas → precio → lo que paga hoy → Agregar. */
export function TreatmentBuilder({
  services,
  findings,
  onMark,
  odontogramHref,
  onAdd,
  onPendingChange,
}: {
  services: ServiceOption[];
  /** Último odontograma del paciente, como referencia. */
  findings?: Finding[];
  /** Recuadro escrito o sector pintado en el odontograma. */
  onMark?: (mark: Mark) => void;
  odontogramHref?: string;
  onAdd: (t: DraftTreatment) => void;
  /** Servicio elegido que todavía no se agrega a la visita (null si no hay). */
  onPendingChange?: (serviceName: string | null) => void;
}) {
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [teeth, setTeeth] = useState<string[]>([]);
  const [wholeMouth, setWholeMouth] = useState(false);
  const [status, setStatus] = useState<TreatmentStatus>('done');
  const [notes, setNotes] = useState('');
  const [priceText, setPriceText] = useState('');
  const [paidText, setPaidText] = useState('');
  const [paidError, setPaidError] = useState<string>();
  const [error, setError] = useState<string>();
  const [priceError, setPriceError] = useState<string>();

  const service = services.find((s) => s.id === serviceId);
  const pendingName = service?.name ?? null;
  useEffect(() => onPendingChange?.(pendingName), [pendingName, onPendingChange]);

  const add = () => {
    if (!service) return;
    if (service.requires_tooth && !wholeMouth && teeth.length === 0) {
      setError(`Elige la pieza para "${service.name}" o marca boca completa`);
      return;
    }
    const price = parseSoles(priceText);
    if (price !== null && (Number.isNaN(price) || price < 0)) {
      setPriceError('Escribe el precio en soles, ej. 80 o 80.50');
      return;
    }
    const paid = parseSoles(paidText);
    const pieces = wholeMouth || teeth.length === 0 ? 1 : teeth.length;
    const wrong = paymentError(paid, price === null ? null : money(price * pieces));
    if (wrong) {
      setPaidError(wrong);
      return;
    }
    onAdd({
      key: crypto.randomUUID(),
      serviceId: service.id,
      serviceName: service.name,
      teeth: [...teeth].sort(),
      wholeMouth: wholeMouth || teeth.length === 0,
      status,
      notes: notes.trim() || undefined,
      price,
      paid: paid || null,
    });
    setServiceId(null);
    setTeeth([]);
    setWholeMouth(false);
    setStatus('done');
    setNotes('');
    setPriceText('');
    setPaidText('');
    setError(undefined);
    setPriceError(undefined);
    setPaidError(undefined);
  };

  return (
    <Card as="section" className="flex flex-col gap-[22px] p-5 md:px-6 md:py-[22px]">
      <h2 className="m-0 text-lg font-extrabold">Agregar tratamiento</h2>

      <div className="flex flex-col gap-3">
        <Step n={1}>Servicio</Step>
        <ServicePicker
          services={services}
          value={serviceId}
          onChange={(id) => {
            setServiceId(id);
            setError(undefined);
            setPriceError(undefined);
            const p = services.find((s) => s.id === id)?.price;
            setPriceText(p !== null && p !== undefined ? String(p) : '');
          }}
        />
      </div>

      <div className="flex flex-col gap-3">
        <Step n={2}>
          Pieza dental <span className="font-semibold text-ink-muted">· toca un diente para pintarlo o elegirlo</span>
        </Step>
        <ToothPicker
          value={teeth}
          onChange={(t) => {
            setTeeth(t);
            setError(undefined);
          }}
          wholeMouth={wholeMouth}
          onWholeMouthChange={(w) => {
            setWholeMouth(w);
            setError(undefined);
          }}
          findings={findings}
          onMark={onMark}
          error={error}
        />
        {odontogramHref ? (
          <p className="m-0 text-sm font-medium text-ink-muted">
            Lo que escribes en los recuadros o pintas se guarda en el odontograma junto con la visita. ¿Encontraste caries u otro hallazgo? Márcalo en el{' '}
            <Link href={odontogramHref} className="font-bold text-brand-700 underline">
              odontograma del paciente
            </Link>
            .
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="flex flex-col gap-3">
          <Step n={3}>Estado</Step>
          <SegmentedControl
            label="Estado del tratamiento"
            size="lg"
            stretch
            value={status}
            onChange={setStatus}
            options={TREATMENT_STATUS_ORDER.map((s) => ({ value: s, label: TREATMENT_STATUS[s].label }))}
          />
        </div>
        <div className="flex flex-col gap-3">
          <Step n={4}>
            <label htmlFor="treatment-notes">Notas</label>
          </Step>
          <Textarea id="treatment-notes" rows={3} placeholder="Hallazgos, materiales, indicaciones…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Step n={5}>
          <label htmlFor="treatment-price">Precio</label>{' '}
          <span className="font-semibold text-ink-muted">· {teeth.length > 1 && !wholeMouth ? 'por pieza · ' : ''}lo puedes cambiar</span>
        </Step>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            id="treatment-price"
            inputMode="decimal"
            prefix="S/"
            placeholder="Sin precio"
            value={priceText}
            invalid={!!priceError}
            onChange={(e) => {
              setPriceText(e.target.value);
              setPriceError(undefined);
              setPaidError(undefined);
            }}
            className="tabular md:max-w-[220px]"
            aria-describedby="treatment-price-help"
          />
          <span id="treatment-price-help" className="text-[13px] font-semibold text-ink-muted">
            {priceError ? (
              <span role="alert" className="font-bold text-alert">{priceError}</span>
            ) : teeth.length > 1 && !wholeMouth && parseSoles(priceText) ? (
              `${teeth.length} piezas · ${formatSoles((parseSoles(priceText) ?? 0) * teeth.length)}`
            ) : (
              'Tu precio viene de Ajustes › Precios.'
            )}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Step n={6}>
          <label htmlFor="treatment-paid">Paga hoy</label> <span className="font-semibold text-ink-muted">· opcional</span>
        </Step>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            id="treatment-paid"
            inputMode="decimal"
            prefix="S/"
            placeholder="0"
            value={paidText}
            invalid={!!paidError}
            onChange={(e) => {
              setPaidText(e.target.value);
              setPaidError(undefined);
            }}
            className="tabular md:max-w-[220px]"
            aria-describedby="treatment-paid-help"
          />
          <span id="treatment-paid-help" className="text-[13px] font-semibold text-ink-muted">
            {paidError ? (
              <span role="alert" className="font-bold text-alert">{paidError}</span>
            ) : (
              'Si paga por partes, escribe solo lo de hoy. Si sigue otro día, déjalo En proceso.'
            )}
          </span>
        </div>
      </div>

      <Button onClick={add} disabled={!service} className="min-h-[60px] self-stretch text-[17px] md:min-w-[340px] md:self-end">
        <Plus className="size-5" aria-hidden />
        {service ? `Agregar “${service.name}”` : 'Elige un servicio'}
      </Button>
    </Card>
  );
}
