'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { NOTE_MAX, describeFinding, siglaOf, stateForSigla, type BoxNote, type Finding } from '@/lib/odontogram';

export interface BoxDialogProps {
  tooth: string;
  box: number;
  findings: Finding[];
  onSave: (note: BoxNote) => void;
  onClose: () => void;
}

/** Escribir a mano en un recuadro del odontograma. */
export function BoxDialog({ tooth, box, findings, onSave, onClose }: BoxDialogProps) {
  const current = findings.find((f) => f.code === 'note' && f.tooth === tooth && f.box === box);
  const auto = findings.filter((f) => f.tooth === tooth && !f.to && siglaOf(f));
  const [text, setText] = useState(current?.text ?? '');
  const [state, setState] = useState(current?.state ?? 'good');

  // showModal() enfoca el botón de cerrar; este efecto corre después y deja el cursor en el texto.
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const save = (value: string) => {
    onSave({ tooth, box, text: value, state });
    onClose();
  };

  return (
    <Dialog open onClose={onClose} title={`Recuadro de la pieza ${tooth}`} size="sm">
      {/* Sin <form>: en Nueva visita quedaría dentro de otro formulario. */}
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="field-label">Letras o siglas</span>
          <Input
            ref={input}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={NOTE_MAX}
            value={text}
            placeholder="Ej. CD"
            onChange={(e) => {
              const value = e.target.value.toUpperCase();
              setText(value);
              // Siglas con color fijo en la norma (CD va en rojo). Se puede cambiar.
              const fixed = stateForSigla(value.trim());
              if (fixed) setState(fixed);
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (text.trim()) save(text);
            }}
            className="text-center text-2xl font-extrabold"
          />
        </label>
        <SegmentedControl
          label="Color"
          stretch
          value={state}
          onChange={setState}
          options={[
            { value: 'good', label: 'Azul' },
            { value: 'bad', label: 'Rojo' },
          ]}
        />
        {auto.length ? <p className="m-0 text-sm font-medium text-ink-muted">Ya marcado en esta pieza: {auto.map(describeFinding).join('; ')}.</p> : null}
        <div className="flex flex-wrap justify-end gap-3">
          {current ? (
            <Button variant="ghost" className="text-alert" onClick={() => save('')}>
              Borrar
            </Button>
          ) : null}
          <Button onClick={() => save(text)} disabled={!text.trim()}>
            Listo
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
