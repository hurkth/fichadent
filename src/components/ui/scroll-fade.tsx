'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** <nav> desplazable: difumina el borde donde hay más contenido y deja a la vista el elemento activo. */
export function ScrollFade({ label, active, className, children }: { label: string; active: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState({ start: false, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const start = el.scrollLeft > 4;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdge((e) => (e.start === start && e.end === end ? e : { start, end }));
    };
    const current = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (current) el.scrollLeft = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2;
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [active]);

  return (
    <nav
      ref={ref}
      aria-label={label}
      className={cn(
        'relative',
        className,
        edge.start && edge.end && '[mask-image:linear-gradient(to_right,transparent,#000_48px,#000_calc(100%-48px),transparent)]',
        edge.start && !edge.end && '[mask-image:linear-gradient(to_right,transparent,#000_48px)]',
        !edge.start && edge.end && '[mask-image:linear-gradient(to_left,transparent,#000_48px)]',
      )}
    >
      {children}
    </nav>
  );
}
