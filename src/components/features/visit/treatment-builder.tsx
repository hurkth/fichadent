'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Input, Textarea } from '@/components/ui/input';
import { ServicePicker } from '@/components/shared/service-picker';
import { ToothPicker } from '@/components/shared/tooth-picker';
import { TREATMENT_STATUS, TREATMENT_STATUS_ORDER } from '@/lib/constants';
import { formatSoles, parseSoles } from '@/lib/format';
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

export interface TreatmentBuilderHandle {
  /** ¿Hay un tratamiento a medio llenar? */
  hasDraft: () => boolean;
  /** Cierra el tratamiento a medias al guardar la visita: el tratamiento, null si no hay, false si le falta algo. */
  flush: () => DraftTreatment | null | false;
}

/** Servicio → pieza(s) FDI → estado → notas → precio → Agregar. Los pasos aparecen al elegir servicio (spec 07, F-11). */
export function TreatmentBuilder({ services, onAdd, ref }: { services: ServiceOption[]; onAdd: (t: DraftTreatment) => void; ref?: Ref<TreatmentBuilderHandle> }) {
  const section = useRef<HTMLDivElement>(null);
  const [showTeeth, setShowTeeth] = useState(false);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [teeth, setTeeth] = useState<string[]>([]);
  const [wholeMouth, setWholeMouth] = useState(false);
  const [status, setStatus] = useState<TreatmentStatus>('done');
  const [notes, setNotes] = useState('');
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string>();
  const [priceError, setPriceError] = useState<string>();

  const service = services.find((s) => s.id === serviceId);

  const reset = () => {
    setServiceId(null);
    setTeeth([]);
    setWholeMouth(false);
    setShowTeeth(false);
    setStatus('done');
    setNotes('');
    setPriceText('');
    setError(undefined);
    setPriceError(undefined);
  };

  /** Valida y arma el tratamiento. false = falta algo (ya marcado en pantalla). */
  const build = (): DraftTreatment | null | false => {
    if (!service) return null;
    if (service.requires_tooth && !wholeMouth && teeth.length === 0) {
      setError(`Elige la pieza para "${service.name}" o marca boca completa`);
      return false;
    }
    const price = parseSoles(priceText);
    if (price !== null && (Number.isNaN(price) || price < 0)) {
      setPriceError('Escribe el precio en soles, ej. 80 o 80.50');
      return false;
    }
    return {
      key: crypto.randomUUID(),
      serviceId: service.id,
      serviceName: service.name,
      teeth: [...teeth].sort(),
      wholeMouth: wholeMouth || teeth.length === 0,
      status,
      notes: notes.trim() || undefined,
      price,
    };
  };

  const add = () => {
    const t = build();
    if (!t) return;
    onAdd(t);
    reset();
  };

  useImperativeHandle(ref, () => ({
    hasDraft: () => !!service,
    flush: () => {
      const t = build();
      if (t) reset();
      if (t === false) section.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      return t;
    },
  }));

  const toothStep = !!service && (service.requires_tooth || showTeeth);
  const n = toothStep ? 3 : 2;

  return (
    <div ref={section} className="scroll-mt-4">
    <Card as="section" className="flex flex-col gap-[22px] p-5 md:px-6 md:py-[22px]">
      <h2 className="m-0 text-lg font-extrabold">Agregar tratamiento</h2>

      <div className="flex flex-col gap-3">
        <Step n={1}>Servicio</Step>
        <ServicePicker
          services={services}
          value={serviceId}
          onChange={(id) => {
            const next = services.find((s) => s.id === id);
            setServiceId(id);
            // Si el nuevo servicio no lleva pieza, no arrastra la elegida para el anterior.
            if (!next?.requires_tooth) {
              setTeeth([]);
              setWholeMouth(false);
              setShowTeeth(false);
            }
            setError(undefined);
            setPriceError(undefined);
            const p = next?.price;
            setPriceText(p !== null && p !== undefined ? String(p) : '');
          }}
        />
      </div>

      {service ? (
      <>
      {toothStep ? (
      <div className="flex flex-col gap-3">
        <Step n={2}>
          Pieza dental <span className="font-semibold text-ink-muted">· FDI · puedes elegir varias</span>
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
          error={error}
        />
      </div>
      ) : (
        <Button variant="ghost" size="sm" className="-ml-3 self-start px-3" onClick={() => setShowTeeth(true)}>
          Indicar pieza dental (opcional)
        </Button>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="flex flex-col gap-3">
          <Step n={n}>Estado</Step>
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
          <Step n={n + 1}>
            <label htmlFor="treatment-notes">Notas</label>
          </Step>
          <Textarea id="treatment-notes" rows={3} placeholder="Hallazgos, materiales, indicaciones…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Step n={n + 2}>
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

      <div className="flex flex-col gap-2.5 md:flex-row md:justify-end">
        <Button variant="secondary" onClick={reset} className="order-2 min-h-[60px] md:order-none">
          Descartar
        </Button>
        <Button onClick={add} className="min-h-[60px] text-[17px] whitespace-normal md:min-w-[300px]">
          <Plus className="size-5" aria-hidden />
          Agregar “{service.name}”
        </Button>
      </div>
      </>
      ) : null}
    </Card>
    </div>
  );
}
