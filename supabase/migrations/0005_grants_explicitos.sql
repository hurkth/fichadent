-- Fichadent · 0005 · Permisos explícitos para la API
-- Seguro de correr más de una vez.
--
-- Un proyecto de Supabase puede no dar permisos automáticos sobre las tablas de public.
-- Sin estos grants, la app responde "permission denied" aunque RLS esté bien.
-- RLS sigue decidiendo QUÉ filas ve cada doctor; esto solo habilita las operaciones.

-- Datos del consultorio: sin DELETE (la historia clínica no se borra físicamente).
grant select, insert, update on
  public.patients, public.patient_conditions, public.appointments,
  public.visits, public.treatments, public.files
to authenticated;

-- clinics y memberships: el UPDATE sigue limitado por columna en 0001 (no pueden cambiar su plan).
grant select on
  public.clinics, public.memberships, public.conditions, public.services,
  public.audit_log, public.platform_admins
to authenticated;

-- Visitantes sin sesión: ninguna tabla clínica.
revoke all on
  public.clinics, public.memberships, public.patients, public.patient_conditions,
  public.appointments, public.visits, public.treatments, public.files, public.audit_log,
  public.clinic_services, public.clinic_sites, public.platform_admins
from anon;

notify pgrst, 'reload schema';
