/** Pantallas de registro: sin dock, con barra fija Cancelar + Guardar (spec 07, F-01). */
export function isFormRoute(path: string): boolean {
  return /^\/pacientes\/(nuevo|[^/]+\/editar|[^/]+\/visitas\/nueva)\/?$/.test(path) || /^\/dev\/(nuevo-paciente|nueva-visita)$/.test(path);
}

/** Botón "+" según la pantalla: nuevo paciente, nueva cita o nueva visita. */
export function plusAction(path: string): { href: string; label: string } {
  const patient = path.match(/^\/pacientes\/([0-9a-f-]{36})\/?$/);
  if (patient) return { href: `/pacientes/${patient[1]}/visitas/nueva`, label: 'Nueva visita' };
  if (path.startsWith('/agenda')) return { href: '/agenda?nueva=1', label: 'Nueva cita' };
  return { href: '/pacientes/nuevo', label: 'Nuevo paciente' };
}

/** /agenda?nueva=1 conservando la vista y la fecha que se están viendo. */
export function newAppointmentHref(params: URLSearchParams): string {
  const sp = new URLSearchParams(params);
  sp.delete('cita');
  sp.delete('paciente');
  sp.set('nueva', '1');
  return `/agenda?${sp.toString()}`;
}

/** Prellenado de "Crear paciente" según lo que se buscó (F02). */
export function newPatientHref(q: string): string {
  const clean = q.trim();
  const d = clean.replace(/\D/g, '');
  if (d.length === clean.replace(/\s/g, '').length && d.length > 0) {
    return `/pacientes/nuevo?${d.length === 8 ? 'dni' : 'celular'}=${d}`;
  }
  return `/pacientes/nuevo?nombre=${encodeURIComponent(clean)}`;
}
