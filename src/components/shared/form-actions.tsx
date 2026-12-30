'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export interface FormActionsProps {
  onCancel: () => void;
  submitLabel: string;
  submitting?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  /** id del <form> cuando los botones están fuera de él (encabezado). */
  form?: string;
  icon?: ReactNode;
  /** Barra de vidrio fija abajo mientras se llena el formulario (spec 07, F-01). */
  sticky?: boolean;
  className?: string;
}

/** Cancelar + Guardar. Se deshabilita sin conexión (D-03). */
export function FormActions({ onCancel, submitLabel, submitting, disabled, size = 'md', form, icon, sticky, className }: FormActionsProps) {
  const online = useOnlineStatus();
  return (
    <div className={cn('flex gap-3', sticky && 'glass-float sticky bottom-[max(12px,env(safe-area-inset-bottom))] z-20 rounded-full bg-white p-2', className)}>
      <Button variant="secondary" size={size} onClick={onCancel} className={sticky ? 'px-4 text-base md:px-8 md:text-lg' : undefined}>
        Cancelar
      </Button>
      <Button
        type="submit"
        form={form}
        size={size}
        loading={submitting}
        disabled={disabled || !online}
        className={size === 'lg' ? 'min-w-0 flex-1 px-3 text-base md:min-w-[320px] md:flex-none md:px-8 md:text-lg' : undefined}
      >
        {submitting ? null : (icon ?? <Check className="size-5" aria-hidden />)}
        {submitLabel}
      </Button>
    </div>
  );
}
