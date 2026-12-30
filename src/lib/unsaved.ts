/**
 * Cambios sin guardar: el formulario abierto registra quién decide si se puede salir
 * (UnsavedGuard) y el resto de la app (buscador del dock) pregunta antes de navegar.
 */
type LeaveHandler = (href: string) => void;

let handler: LeaveHandler | null = null;

export function setLeaveHandler(next: LeaveHandler | null) {
  handler = next;
}

/** true = hay cambios sin guardar y ya se está preguntando; quien llama NO debe navegar. */
export function askBeforeLeaving(href: string): boolean {
  if (!handler) return false;
  handler(href);
  return true;
}
