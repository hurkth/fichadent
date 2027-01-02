'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useTeam } from '@/components/shared/clinic-context';
import { DoctorPicker } from '@/components/shared/doctor-picker';
import { FormActions } from '@/components/shared/form-actions';
import { MedicalAlerts } from '@/components/shared/medical-alerts';
import { PageHeader } from '@/components/shared/page-header';
import { UnsavedGuard } from '@/components/shared/unsaved-guard';
import { TreatmentItem } from '@/components/shared/treatment-item';
import { saveMarks } from '@/lib/actions/odontograms';
import { createVisit } from '@/lib/actions/visits';
import { VISIT_REASONS } from '@/lib/constants';
import { PAYMENT_METHODS, money, paymentError, type OngoingTreatment } from '@/lib/billing';
import { formatCompactDate, formatSoles, parseSoles, pluralize, todayISO } from '@/lib/format';
import { defaultDoctor } from '@/lib/team';
import { teethLabel } from '@/lib/teeth';
import { applyMark, pushMark, type Finding, type Mark } from '@/lib/odontogram';
import type { DraftTreatment, PaymentMethod, Service } from '@/types/domain';
import { ContinueTreatments, EMPTY_SESSION, type SessionDraft } from './continue-treatments';
import { TreatmentBuilder } from './treatment-builder';

export interface VisitFormProps {
  patient: { id: string; name: string; shortName: string; record_number: string };
  alerts: string[];
  services: (Pick<Service, 'id' | 'name' | 'category' | 'requires_tooth' | 'sort_order'> & { price?: number | null })[];
  findings?: Finding[];
  /** Tratamientos sin terminar de visitas anteriores. */
  ongoing?: OngoingTreatment[];
  /** Tratamiento que ya llega marcado para continuar. */
  continueId?: string;
  appointmentId?: string | null;
  /** Odontólogo de la cita, si viene de una. */
  appointmentDoctorId?: string | null;
}

const FORM_ID = 'visit-form';
const NO_FINDINGS: Finding[] = [];
const NO_ONGOING: OngoingTreatment[] = [];

/** F06 · Fecha, motivo y tratamientos de la visita. */
export function VisitForm({ patient, alerts, services, findings = NO_FINDINGS, ongoing = NO_ONGOING, continueId, appointmentId, appointmentDoctorId }: VisitFormProps) {
  const router = useRouter();
  const toast = useToast();
  const today = todayISO();
  const [visitDate, setVisitDate] = useState(today);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftTreatment[]>([]);
  const { team, many, me } = useTeam();
  const [doctorId, setDoctorId] = useState<string | null>(() => defaultDoctor(team, me, appointmentDoctorId));
  /** Recuadros y sectores del odontograma marcados en esta visita. */
  const [marks, setMarks] = useState<Mark[]>([]);
  const [sessions, setSessions] = useState<Record<string, SessionDraft>>(() => (ongoing.some((t) => t.id === continueId) ? { [continueId!]: EMPTY_SESSION } : {}));
  const [sessionErrors, setSessionErrors] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saved, setSaved] = useState(false);
  /** Tratamiento elegido que falta "Agregar": se avisa antes de guardar para no perderlo. */
  const [pending, setPending] = useState<string | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const back = `/pacientes/${patient.id}`;
  const dirty = reason.trim() !== '' || notes.trim() !== '' || items.length > 0 || marks.length > 0 || Object.keys(sessions).length > 0 || pending !== null;
  const rows = items.reduce((n, t) => n + (t.wholeMouth ? 1 : t.teeth.length), 0);
  /** Precio de la fila: por pieza × piezas (boca completa = una vez). */
  const linePrice = (t: DraftTreatment) => (t.price === null ? null : t.price * (t.wholeMouth || t.teeth.length === 0 ? 1 : t.teeth.length));
  const priced = items.filter((t) => t.price !== null);
  const total = priced.reduce((acc, t) => acc + (linePrice(t) ?? 0), 0);

  const sessionPaid = (d: SessionDraft) => parseSoles(d.paid) || 0;
  const paidToday = money(items.reduce((n, t) => n + (t.paid ?? 0), 0) + Object.values(sessions).reduce((n, d) => n + sessionPaid(d), 0));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (many && !doctorId) {
      setError('Elige quién atiende la visita.');
      return;
    }
    const wrong: Record<string, string> = {};
    for (const t of ongoing) {
      const d = sessions[t.id];
      const message = d ? paymentError(parseSoles(d.paid), t.price === null ? null : money(t.price - t.paid)) : null;
      if (message) wrong[t.id] = message;
    }
    setSessionErrors(wrong);
    if (Object.keys(wrong).length) {
      setError('Revisa el pago de los tratamientos en curso.');
      return;
    }
    if (pending) setConfirmPending(true);
    else void save();
  };

  const save = async () => {
    setConfirmPending(false);
    setSaving(true);
    setError(null);
    // Primero el odontograma: si falla, nada se pierde y se puede reintentar sin duplicar la visita.
    if (marks.length) {
      const marksRes = await saveMarks(patient.id, marks);
      if (!marksRes.ok) {
        setSaving(false);
        setError(marksRes.error);
        return;
      }
    }
    const res = await createVisit(patient.id, {
      visit_date: visitDate,
      reason,
      notes,
      appointment_id: appointmentId ?? null,
      ...(many && doctorId ? { doctor_id: doctorId } : {}),
      treatments: items.map(({ serviceId, teeth, wholeMouth, status, notes: n, price, paid }) => ({ serviceId, teeth, wholeMouth, status, notes: n, price, paid })),
      sessions: Object.entries(sessions).map(([treatmentId, d]) => ({ treatmentId, status: d.status, notes: d.notes, paid: sessionPaid(d) || null })),
      method,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSaved(true);
    toast({
      title: 'Visita guardada',
      description: `${patient.shortName} · ${pluralize(res.data.count, 'tratamiento', 'tratamientos')}`,
      action: { label: 'Ver', href: `${back}?tab=visitas` },
    });
    router.push(`${back}?tab=visitas`);
    router.refresh();
  };

  const cancel = () => (dirty ? setConfirmCancel(true) : router.push(back));

  return (
    <>
      <PageHeader
        back={{ href: back, label: `${patient.name} · ${patient.record_number}` }}
        title="Nueva visita"
        actions={<FormActions form={FORM_ID} onCancel={cancel} submitLabel="Guardar visita" submitting={saving} className="hidden md:flex" />}
      >
        <MedicalAlerts alerts={alerts} size="sm" />
      </PageHeader>

      <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-[18px] px-4 py-5 md:px-8 md:pt-[22px] md:pb-8">
        {error ? (
          <p role="alert" className="m-0 rounded-[14px] bg-alert-50 px-4 py-3 text-[15px] font-bold text-alert">
            {error}
          </p>
        ) : null}

        <Card as="section" className="grid gap-6 p-5 md:grid-cols-[280px_minmax(0,1fr)] md:px-6 md:py-[22px]">
          <Field label="Fecha" htmlFor="visit-date">
            <Input
              id="visit-date"
              type="date"
              max={today}
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value || today)}
              className="tabular font-bold"
              aria-describedby="visit-date-text"
            />
            <span id="visit-date-text" className="text-[13px] font-bold text-ink-muted">
              {visitDate === today ? 'Hoy · ' : ''}
              {formatCompactDate(visitDate)}
            </span>
          </Field>
          <div className="flex flex-col gap-2">
            <label htmlFor="reason" className="field-label">
              Motivo de consulta
            </label>
            <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="¿Por qué viene hoy?" />
            <div className="flex flex-wrap gap-2">
              {VISIT_REASONS.map((r) => (
                <Chip key={r} size="sm" selected={reason === r} onClick={() => setReason(r)}>
                  {r}
                </Chip>
              ))}
            </div>
          </div>
          {many ? (
            <div className="md:col-span-2">
              <DoctorPicker value={doctorId} onChange={setDoctorId} />
            </div>
          ) : null}
        </Card>

        {ongoing.length ? (
          <ContinueTreatments
            items={ongoing}
            value={sessions}
            errors={sessionErrors}
            onChange={(v) => {
              setSessions(v);
              setSessionErrors({});
              setError(null);
            }}
          />
        ) : null}

        <Card as="section" className="flex flex-col gap-3 p-5 md:px-6">
          <h2 className="m-0 text-lg font-extrabold">Tratamientos nuevos · {items.length}</h2>
          {items.length ? (
            items.map((t) => (
              <TreatmentItem
                key={t.key}
                name={t.serviceName}
                toothText={t.wholeMouth ? 'General' : teethLabel(t.teeth, false)}
                status={t.status}
                notes={[t.notes, t.paid ? `Paga hoy ${formatSoles(t.paid)} · Saldo ${formatSoles(money((linePrice(t) ?? 0) - t.paid))}` : null].filter(Boolean).join(' · ') || null}
                price={linePrice(t)}
                onRemove={() => setItems((list) => list.filter((x) => x.key !== t.key))}
                size="lg"
              />
            ))
          ) : (
            <p className="m-0 text-[15px] font-semibold text-ink-muted">{ongoing.length ? 'Si hoy empieza otro tratamiento, elígelo abajo.' : 'Aún no agregas tratamientos. Elige uno abajo.'}</p>
          )}
          {priced.length ? (
            <div className="flex items-center justify-between border-t border-line-soft pt-3">
              <span className="text-[15px] font-bold text-ink-muted">Total de la visita{priced.length < items.length ? ' (sin contar los que no tienen precio)' : ''}</span>
              <span className="tabular text-xl font-extrabold">{formatSoles(total)}</span>
            </div>
          ) : null}
          {rows > items.length ? (
            <p className="m-0 text-[13px] font-semibold text-ink-muted">Se guardará un registro por pieza: {rows} en total.</p>
          ) : null}
        </Card>

        <TreatmentBuilder services={services} findings={marks.reduce(applyMark, findings)} onMark={(m) => setMarks((l) => pushMark(l, m))} odontogramHref={`${back}?tab=odontograma`} onAdd={(t) => setItems((list) => [...list, t])} onPendingChange={setPending} />

        {paidToday > 0 ? (
          <Card as="section" className="flex flex-col gap-3 p-5 md:px-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-lg font-extrabold">Paga hoy</h2>
              <span className="tabular text-xl font-extrabold">{formatSoles(paidToday)}</span>
            </div>
            <ChipGroup label="Forma de pago" size="sm" options={PAYMENT_METHODS} value={method} onChange={(m) => m && setMethod(m)} />
          </Card>
        ) : null}

        <Card as="section" className="flex flex-col gap-2 p-5 md:px-6">
          <label htmlFor="visit-notes" className="field-label">
            Notas de la visita · opcional
          </label>
          <Textarea id="visit-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Indicaciones, próximos pasos…" />
        </Card>

        <FormActions onCancel={cancel} submitLabel="Guardar visita" submitting={saving} size="lg" className="md:justify-end" />
      </form>

      <UnsavedGuard dirty={dirty && !saved} title="¿Salir sin guardar la visita?" />

      <ConfirmDialog
        open={confirmPending}
        onClose={() => setConfirmPending(false)}
        onConfirm={() => void save()}
        title={`Falta agregar “${pending ?? ''}”`}
        description="Elegiste ese tratamiento, pero no tocaste Agregar. Si guardas ahora, no quedará en la visita."
        confirmLabel="Guardar sin él"
        cancelLabel="Volver"
      />

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => router.push(back)}
        title="¿Descartar la visita?"
        description="Los tratamientos que agregaste no se guardarán."
        confirmLabel="Descartar"
        cancelLabel="Seguir editando"
        tone="danger"
      />
    </>
  );
}
