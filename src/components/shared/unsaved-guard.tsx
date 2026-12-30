'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/dialog';
import { setLeaveHandler } from '@/lib/unsaved';

/** Con `dirty`, cualquier enlace o el buscador del dock pregunta antes de perder lo escrito. */
export function UnsavedGuard({ dirty, title = '¿Salir sin guardar?' }: { dirty: boolean; title?: string }) {
  const router = useRouter();
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    setLeaveHandler(setTarget);

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a') : null;
      if (!a || !a.href || (a.target && a.target !== '_self')) return;
      const url = new URL(a.href);
      if (url.origin !== window.location.origin) return; // WhatsApp, tel:
      e.preventDefault();
      e.stopPropagation();
      setTarget(url.pathname + url.search);
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();

    // En window y en captura: corre antes que los enlaces de Next.
    window.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      setLeaveHandler(null);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty]);

  return (
    <ConfirmDialog
      open={target !== null}
      onClose={() => setTarget(null)}
      onConfirm={() => {
        const href = target!;
        setTarget(null);
        router.push(href);
      }}
      title={title}
      description="Lo que escribiste no se guardará."
      confirmLabel="Salir sin guardar"
      cancelLabel="Seguir editando"
      tone="danger"
    />
  );
}
