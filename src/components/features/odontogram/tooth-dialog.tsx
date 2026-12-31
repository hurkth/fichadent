'use client';

import { useId, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { cn } from '@/lib/cn';
import {
  FINDING_CODES, describeFinding, findingDef, findingError, neighbors, rowOf, surfaceLabel, teethOf,
  type Finding, type FindingCode, type FindingDef, type FindingState, type Surface,
} from '@/lib/odontogram';
import { Crown, INK } from './chart';

const GROUPS: FindingDef['group'][] = ['Frecuentes', 'Restauración y prótesis', 'Esmalte y desgaste', 'Posición y erupción', 'Forma y número', 'Ortodoncia'];
const SURFACES: Surface[] = ['O', 'V', 'L', 'M', 'D'];

export interface ToothDialogProps {
  tooth: string;
  surface: Surface | null;
  findings: Finding[];
  onAdd: (f: Finding) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Qué se encontró en una pieza: elegir hallazgo → detalle → agregar. */
export function ToothDialog({ tooth, surface, findings, onAdd, onRemove, onClose }: ToothDialogProps) {
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [all, setAll] = useState(false);
  const [code, setCode] = useState<FindingCode | null>(null);
  const [option, setOption] = useState<string | null>(null);
  const [state, setState] = useState<FindingState>('good');
  const [surfaces, setSurfaces] = useState<Surface[]>(surface ? [surface] : []);
  const [to, setTo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const def = code ? findingDef(code) : null;
  const here = findings.filter((f) => teethOf(f).includes(tooth));
  const row = rowOf(tooth);

  const choose = (c: FindingCode) => {
    const d = findingDef(c);
    setCode(c);
    setOption(null);
    setState(d.state === 'choose' ? 'good' : d.state);
    setTo(d.span === 'next' ? (neighbors(tooth)[0] ?? '') : '');
    setError(null);
  };

  const add = () => {
    if (!code || !def) return;
    const arch = def.span === 'arch';
    const f: Finding = {
      id: crypto.randomUUID(),
      code,
      tooth: arch ? row[0]! : tooth,
      state,
      ...(def.span ? { to: arch ? row.at(-1)! : to } : {}),
      ...(def.surfaces ? { surfaces } : {}),
      ...(def.options && option ? { option } : {}),
    };
    const message = findingError(f);
    if (message) return setError(message);
    onAdd(f);
    onClose();
  };

  const toggle = (s: Surface) => {
    setError(null);
    setSurfaces((v) => (v.includes(s) ? v.filter((x) => x !== s) : [...v, s]));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Pieza ${tooth}`}
      footer={
        code ? (
          <Button onClick={add} className="w-full">
            Agregar hallazgo
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-5">
        {here.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Hallazgos de esta pieza">
            {here.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-bg py-1 pr-1 pl-4">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: INK[f.state] }} />
                <span className="flex-1 text-[15px] font-semibold">{describeFinding(f)}</span>
                <Button variant="ghost" size="icon" className="text-alert" aria-label={`Quitar ${describeFinding(f)}`} onClick={() => onRemove(f.id)}>
                  <Trash2 className="size-5" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        {code && def ? (
          <div className="flex flex-wrap items-center gap-2">
            <Chip size="sm" selected className="pointer-events-none" tabIndex={-1}>
              {def.label}
            </Chip>
            <Button variant="ghost" size="sm" className="px-2" onClick={() => setCode(null)}>
              Cambiar hallazgo
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {GROUPS.filter((g) => all || g === 'Frecuentes').map((g) => (
              <fieldset key={g} className="m-0 min-w-0 border-0 p-0">
                <legend className="field-label mb-2 p-0">{g === 'Frecuentes' ? '¿Qué encontraste?' : g}</legend>
                <div className="flex flex-wrap gap-2">
                  {FINDING_CODES.filter((c) => findingDef(c).group === g).map((c) => (
                    <Chip key={c} size="sm" onClick={() => choose(c)} className="bg-bg">
                      {findingDef(c).label}
                    </Chip>
                  ))}
                </div>
              </fieldset>
            ))}
            {!all ? (
              <Button variant="ghost" size="sm" className="self-start px-2" onClick={() => setAll(true)}>
                Ver todos los hallazgos
              </Button>
            ) : null}
          </div>
        )}

        {def?.options ? (
          <div className="flex flex-col gap-2">
            <span className="field-label">Tipo de {def.label.toLowerCase()}</span>
            <ChipGroup
              label={`Tipo de ${def.label.toLowerCase()}`}
              size="sm"
              options={def.options.map((x) => ({ value: x.value, label: x.sigla ? `${x.sigla} · ${x.label}` : x.label }))}
              value={option}
              onChange={(v) => {
                setOption(v);
                setError(null);
              }}
            />
          </div>
        ) : null}

        {def?.surfaces ? (
          <div className="flex flex-col gap-2">
            <span className="field-label">Caras del diente</span>
            <div className="flex items-center gap-5">
              <svg viewBox="-52 -52 104 104" className="size-36 shrink-0 cursor-pointer" aria-hidden
                onClick={(e) => {
                  const s = (e.target as Element).getAttribute('data-surface') as Surface | null;
                  if (s) toggle(s);
                }}>
                <Crown tooth={tooth} h={48} clip={clip} findings={code ? [{ id: 'x', code, tooth, state, surfaces }] : []} />
              </svg>
              <div className="flex flex-wrap gap-2">
                {SURFACES.map((s) => (
                  <Chip key={s} size="sm" selected={surfaces.includes(s)} onClick={() => toggle(s)} className={cn(!surfaces.includes(s) && 'bg-bg')}>
                    {surfaceLabel(s, tooth)}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {def?.state === 'choose' ? (
          <SegmentedControl
            label="Estado"
            stretch
            value={state}
            onChange={setState}
            options={[
              { value: 'good', label: 'Buen estado (azul)' },
              { value: 'bad', label: 'Mal estado (rojo)' },
            ]}
          />
        ) : null}

        {def?.span === 'range' || def?.span === 'next' ? (
          <label className="flex flex-col gap-2">
            <span className="field-label">{def.span === 'next' ? 'Con la pieza' : `Desde la ${tooth} hasta la pieza`}</span>
            <select
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setError(null);
              }}
              className="h-14 rounded-[18px] border-[1.5px] border-black/10 bg-white px-4 text-[17px] font-semibold text-ink"
            >
              {def.span === 'range' ? <option value="">Elige la pieza</option> : null}
              {(def.span === 'next' ? neighbors(tooth) : row.filter((t) => t !== tooth)).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        ) : null}
        {def?.span === 'arch' ? <p className="m-0 text-[15px] font-medium text-ink-muted">Se marca en todo el maxilar, de la {row[0]} a la {row.at(-1)}.</p> : null}

        {error ? <p role="alert" className="m-0 text-[15px] font-bold text-alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
