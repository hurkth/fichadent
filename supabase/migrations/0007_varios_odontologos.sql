-- Fichadent · 0007 · Varios odontólogos y asistentes por consultorio (spec 08)
-- Seguro de correr más de una vez. Compatible con la versión anterior de la app.
--
-- 1. El equipo de un consultorio comparte pacientes y agenda. Cada persona entra con su cuenta.
-- 2. El titular invita con un enlace; al registrarse, la persona entra a ESE consultorio.
-- 3. Visitas y citas guardan el odontólogo que atiende (doctor_id).
-- 4. Solo el titular (rol owner) cambia ajustes, precios, web y equipo.

-- 1. ROLES ---------------------------------------------------------------------
create or replace function public.my_role()
returns text
language sql stable security definer set search_path = '' as $$
  select role from public.memberships where user_id = auth.uid() and active limit 1
$$;
create or replace function public.is_clinic_owner()
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'owner', false)
$$;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'memberships_clinic_user_uq') then
    alter table public.memberships add constraint memberships_clinic_user_uq unique (clinic_id, user_id);
  end if;
end $$;

-- El equipo se ve entre sí (nombre y rol).
drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or clinic_id = (select public.current_clinic_id()));

-- 2. AJUSTES SOLO PARA EL TITULAR -----------------------------------------------
drop policy if exists clinics_update on public.clinics;
create policy clinics_update on public.clinics for update to authenticated
  using (id = (select public.current_clinic_id()) and (select public.is_clinic_owner()))
  with check (id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));

drop policy if exists clinic_services_all on public.clinic_services;
drop policy if exists clinic_services_select on public.clinic_services;
create policy clinic_services_select on public.clinic_services for select to authenticated
  using (clinic_id = (select public.current_clinic_id()));
drop policy if exists clinic_services_owner on public.clinic_services;
create policy clinic_services_owner on public.clinic_services for all to authenticated
  using (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()))
  with check (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));

drop policy if exists services_insert_own on public.services;
create policy services_insert_own on public.services for insert to authenticated
  with check (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));
drop policy if exists services_update_own on public.services;
create policy services_update_own on public.services for update to authenticated
  using (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()))
  with check (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));

drop policy if exists clinic_sites_own on public.clinic_sites;
create policy clinic_sites_own on public.clinic_sites for all to authenticated
  using (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()))
  with check (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));

drop policy if exists audit_select on public.audit_log;
create policy audit_select on public.audit_log for select to authenticated
  using (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));

drop policy if exists clinic_logo_update on storage.objects;
create policy clinic_logo_update on storage.objects for update to authenticated
  using (bucket_id = 'patient-files'
         and (storage.foldername(name))[1] = (select public.current_clinic_id())::text
         and (storage.foldername(name))[2] = 'logo' and (select public.is_clinic_owner()));
drop policy if exists clinic_logo_delete on storage.objects;
create policy clinic_logo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'patient-files'
         and (storage.foldername(name))[1] = (select public.current_clinic_id())::text
         and (storage.foldername(name))[2] = 'logo' and (select public.is_clinic_owner()));

-- La asistente registra y agenda, pero no elimina pacientes.
create or replace function public.tg_patient_delete_role()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.deleted_at is not null and old.deleted_at is null and public.my_role() = 'assistant' then
    raise exception 'La asistente no puede eliminar pacientes' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists patient_delete_role on public.patients;
create trigger patient_delete_role before update of deleted_at on public.patients
  for each row execute function public.tg_patient_delete_role();

-- 3. ODONTÓLOGO QUE ATIENDE ---------------------------------------------------
alter table public.visits       add column if not exists doctor_id uuid;
alter table public.appointments add column if not exists doctor_id uuid;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'visits_doctor_fk') then
    alter table public.visits add constraint visits_doctor_fk
      foreign key (clinic_id, doctor_id) references public.memberships (clinic_id, user_id) on delete set null (doctor_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'appointments_doctor_fk') then
    alter table public.appointments add constraint appointments_doctor_fk
      foreign key (clinic_id, doctor_id) references public.memberships (clinic_id, user_id) on delete set null (doctor_id);
  end if;
end $$;
create index if not exists appointments_doctor_idx on public.appointments (clinic_id, doctor_id, starts_at) where deleted_at is null;

-- Lo ya registrado queda a nombre de quien lo creó.
update public.visits v set doctor_id = v.created_by
 where v.doctor_id is null and exists (select 1 from public.memberships m
   where m.user_id = v.created_by and m.clinic_id = v.clinic_id and m.role in ('owner','dentist'));
update public.appointments a set doctor_id = a.created_by
 where a.doctor_id is null and exists (select 1 from public.memberships m
   where m.user_id = a.created_by and m.clinic_id = a.clinic_id and m.role in ('owner','dentist'));

-- Sin doctor → quien registra (si es odontólogo). Una asistente no puede figurar como quien atiende.
create or replace function public.tg_set_doctor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.doctor_id is null then
    select m.user_id into new.doctor_id from public.memberships m
     where m.user_id = auth.uid() and m.clinic_id = new.clinic_id and m.active and m.role in ('owner','dentist');
  elsif new.doctor_id is not null and (tg_op = 'INSERT' or new.doctor_id is distinct from old.doctor_id) then
    if not exists (select 1 from public.memberships m
       where m.user_id = new.doctor_id and m.clinic_id = new.clinic_id and m.active and m.role in ('owner','dentist')) then
      raise exception 'doctor_id no es un odontólogo activo del consultorio' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists set_doctor on public.visits;
create trigger set_doctor before insert or update of doctor_id on public.visits
  for each row execute function public.tg_set_doctor();
drop trigger if exists set_doctor on public.appointments;
create trigger set_doctor before insert or update of doctor_id on public.appointments
  for each row execute function public.tg_set_doctor();

create or replace function public.agenda(p_from timestamptz, p_to timestamptz)
returns setof jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_to <= p_from or p_to - p_from > interval '45 days' then
    raise exception 'Rango de agenda inválido (máximo 45 días)' using errcode = '22023';
  end if;
  return query
  select jsonb_build_object(
    'id', a.id, 'starts_at', a.starts_at, 'ends_at', a.ends_at,
    'status', a.status, 'reason', a.reason, 'notes', a.notes,
    'patient_id', a.patient_id,
    'name',  coalesce(p.first_names || ' ' || p.last_names, a.guest_name),
    'phone', coalesce(p.phone, a.guest_phone),
    'record_number', p.record_number,
    'visit_id', v.id,
    'doctor_id', a.doctor_id
  )
  from public.appointments a
  left join public.patients p on p.id = a.patient_id
  left join public.visits   v on v.appointment_id = a.id and v.deleted_at is null
  where a.deleted_at is null
    and a.starts_at < p_to
    and a.ends_at   > p_from
  order by a.starts_at;
end $$;

-- 4. INVITACIONES ---------------------------------------------------------------
-- El enlace lleva un código de un solo uso; en la base solo queda su huella (sha256).
create table if not exists public.clinic_invites (
  id           uuid primary key default gen_random_uuid(),
  clinic_id    uuid not null references public.clinics(id) on delete cascade,
  email        text not null check (email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  display_name text not null check (length(trim(display_name)) between 2 and 60),
  role         text not null check (role in ('dentist','assistant')),
  token_hash   text not null unique,
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users(id) on delete set null,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create unique index if not exists clinic_invites_pending_uq on public.clinic_invites (clinic_id, email) where accepted_at is null;
alter table public.clinic_invites enable row level security;
drop policy if exists clinic_invites_owner on public.clinic_invites;
create policy clinic_invites_owner on public.clinic_invites for select to authenticated
  using (clinic_id = (select public.current_clinic_id()) and (select public.is_clinic_owner()));
revoke all on public.clinic_invites from anon, authenticated;
grant select (id, clinic_id, email, display_name, role, expires_at, accepted_at, created_at) on public.clinic_invites to authenticated;

create or replace function public.invite_hash(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

-- Crea (o renueva) la invitación y devuelve el código. Es la única vez que se puede leer.
create or replace function public.create_invite(p_email text, p_name text, p_role text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_clinic uuid := public.current_clinic_id();
begin
  if not public.is_clinic_owner() then
    raise exception 'Solo el titular del consultorio puede invitar' using errcode = '42501';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Ese correo ya tiene una cuenta' using errcode = 'P0003';
  end if;
  delete from public.clinic_invites where clinic_id = v_clinic and email = v_email and accepted_at is null;
  insert into public.clinic_invites (clinic_id, email, display_name, role, token_hash, created_by)
  values (v_clinic, v_email, trim(p_name), p_role, public.invite_hash(v_token), auth.uid());
  return v_token;
end $$;

create or replace function public.revoke_invite(p_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_clinic_owner() then
    raise exception 'Solo el titular del consultorio puede quitar invitaciones' using errcode = '42501';
  end if;
  delete from public.clinic_invites where id = p_id and clinic_id = public.current_clinic_id() and accepted_at is null;
end $$;

-- Lo que ve quien abre el enlace, antes de tener cuenta. Sin código válido no devuelve nada.
create or replace function public.invite_info(p_token text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('clinic_name', c.name, 'email', i.email, 'display_name', i.display_name, 'role', i.role)
  from public.clinic_invites i join public.clinics c on c.id = i.clinic_id
  where i.token_hash = public.invite_hash(p_token) and i.accepted_at is null and i.expires_at > now()
$$;

-- Cambiar rol o quitar/devolver el acceso. Nadie puede tocar al titular ni a sí mismo.
create or replace function public.set_member(p_user uuid, p_role text, p_active boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_clinic_owner() then
    raise exception 'Solo el titular del consultorio gestiona el equipo' using errcode = '42501';
  end if;
  if p_role not in ('dentist','assistant') then
    raise exception 'Rol no válido' using errcode = '23514';
  end if;
  update public.memberships set role = p_role, active = p_active
   where user_id = p_user and clinic_id = public.current_clinic_id()
     and role <> 'owner' and user_id <> auth.uid();
  if not found then
    raise exception 'Esa persona no está en tu equipo' using errcode = 'P0002';
  end if;
end $$;

-- Registro: con invitación válida entra a ese consultorio; sin ella, crea el suyo.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  tok   text := nullif(meta->>'invite_token', '');
  inv   public.clinic_invites;
  cid   uuid;
  cname text := nullif(trim(meta->>'clinic_name'), '');
  dname text := nullif(trim(meta->>'full_name'), '');
begin
  if tok is not null then
    update public.clinic_invites set accepted_at = now(), accepted_by = new.id
     where token_hash = public.invite_hash(tok) and accepted_at is null and expires_at > now()
       and email = lower(new.email)
    returning * into inv;
    if inv.id is null then
      raise exception 'Invitación no válida o vencida';
    end if;
    insert into public.memberships (user_id, clinic_id, role, display_name)
    values (new.id, inv.clinic_id, inv.role, coalesce(dname, inv.display_name));
    return new;
  end if;

  insert into public.clinics (name, phone)
  values (left(coalesce(cname, 'Mi consultorio'), 80), nullif(trim(meta->>'phone'), ''))
  returning id into cid;
  insert into public.memberships (user_id, clinic_id, role, display_name)
  values (new.id, cid, 'owner', coalesce(dname, split_part(new.email, '@', 1)));
  return new;
end $$;

revoke execute on function public.create_invite(text,text,text), public.revoke_invite(uuid), public.set_member(uuid,text,boolean),
  public.my_role(), public.is_clinic_owner(), public.invite_hash(text), public.handle_new_user() from public, anon;
revoke execute on function public.handle_new_user() from authenticated;
grant execute on function public.create_invite(text,text,text), public.revoke_invite(uuid), public.set_member(uuid,text,boolean),
  public.my_role(), public.is_clinic_owner() to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;

notify pgrst, 'reload schema';
