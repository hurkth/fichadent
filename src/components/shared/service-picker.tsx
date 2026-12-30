'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { QUICK_SERVICES } from '@/lib/constants';
import { formatSoles } from '@/lib/format';
import type { Service } from '@/types/domain';

export interface ServicePickerProps {
  services: (Pick<Service, 'id' | 'name' | 'category' | 'sort_order'> & { price?: number | null })[];
  value: string | null;
  onChange: (serviceId: string) => void;
}

type Option = ServicePickerProps['services'][number];

/** Frecuentes a mostrar primero, o null si conviene mostrar todos (catálogo corto o propio). */
export function quickServices<T extends { name: string }>(services: T[]): T[] | null {
  if (services.length <= 8) return null;
  const quick = QUICK_SERVICES.flatMap((name) => services.find((s) => s.name === name) ?? []);
  return quick.length >= 3 ? quick : null;
}

/** Servicios frecuentes primero; "Ver todos" los agrupa por categoría, en el orden de services.sort_order. */
export function ServicePicker({ services, value, onChange }: ServicePickerProps) {
  const [showAll, setShowAll] = useState(false);
  const quick = quickServices(services);

  const chip = (s: Option) => (
    <Chip key={s.id} role="radio" aria-checked={s.id === value} selected={s.id === value} onClick={() => onChange(s.id)}>
      {s.name}
      {s.price !== null && s.price !== undefined ? <span className="tabular text-[13px] font-bold text-ink-muted">{formatSoles(s.price)}</span> : null}
    </Chip>
  );

  if (quick && !showAll) {
    const selected = services.find((s) => s.id === value);
    const list = selected && !quick.includes(selected) ? [...quick, selected] : quick;
    return (
      <div className="flex flex-col items-start gap-2">
        <div role="radiogroup" aria-label="Servicio" className="flex flex-wrap gap-2">
          {list.map(chip)}
        </div>
        <Button variant="ghost" size="sm" className="-ml-3 px-3" onClick={() => setShowAll(true)}>
          Ver todos los servicios ({services.length})
        </Button>
      </div>
    );
  }

  const groups = new Map<string, Option[]>();
  [...services]
    .sort((a, b) => a.sort_order - b.sort_order)
    .forEach((s) => groups.set(s.category, [...(groups.get(s.category) ?? []), s]));

  return (
    <div className="flex flex-col items-start gap-2">
      <div role="radiogroup" aria-label="Servicio" className="flex w-full flex-col gap-3 md:gap-2.5">
        {[...groups.entries()].map(([category, items]) => (
          <div key={category} className="flex flex-col gap-2 md:grid md:grid-cols-[150px_minmax(0,1fr)] md:items-center md:gap-3">
            <span className="text-sm font-bold text-ink-muted">{category}</span>
            <div className="flex flex-wrap gap-2">{items.map(chip)}</div>
          </div>
        ))}
      </div>
      {quick ? (
        <Button variant="ghost" size="sm" className="-ml-3 px-3" onClick={() => setShowAll(false)}>
          Ver solo los frecuentes
        </Button>
      ) : null}
    </div>
  );
}
