-- Fichadent · 0009 · Odontograma (spec 09, NTS N.° 188-MINSA/DGIESP-2022)
-- Seguro de correr más de una vez. Solo agrega una tabla; no toca datos existentes.
--   · Un paciente tiene uno inicial y los que se necesiten después (evolución).
--   · Se edita mientras está abierto. Al cerrarlo un odontólogo, la base impide cambiarlo.
create table if not exists public.odontograms (
  id              uuid primary key default gen_random_uuid(),
  clinic_id       uuid not null default public.current_clinic_id(),
  patient_id      uuid not null,
  kind            text not null default 'initial' check (kind in ('initial','evolution')),
  findings        jsonb not null default '[]'::jsonb
                  check (jsonb_typeof(findings) = 'array' and jsonb_array_length(findings) <= 300),
  specifications  text check (length(specifications) <= 4000),
  observations    text check (length(observations) <= 4000),
  closed_at       timestamptz,
  closed_by       uuid,
  created_by      uuid default auth.uid() references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (clinic_id, id),
  foreign key (clinic_id, patient_id) references public.patients (clinic_id, id),
  constraint odontograms_closed_by_fk foreign key (clinic_id, closed_by)
    references public.memberships (clinic_id, user_id) on delete set null (closed_by)
);
create index if not exists odontograms_patient_idx on public.odontograms (patient_id, created_at desc);
-- Un solo inicial y un solo borrador abierto por paciente.
create unique index if not exists odontograms_one_initial on public.odontograms (patient_id) where kind = 'initial';
create unique index if not exists odontograms_one_open    on public.odontograms (patient_id) where closed_at is null;

-- Lo cerrado no cambia. Solo cierra un odontólogo, y la base pone quién y cuándo.
create or replace function public.tg_odontogram_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.closed_at := null; new.closed_by := null; new.created_by := auth.uid();
    end if;
    return new;
  end if;
  if old.closed_at is not null then
    -- Única excepción: se eliminó la cuenta de quien lo cerró o lo creó (llave foránea).
    if to_jsonb(new) - 'closed_by' - 'created_by' = to_jsonb(old) - 'closed_by' - 'created_by'
       and (new.closed_by is null or new.closed_by = old.closed_by)
       and (new.created_by is null or new.created_by = old.created_by)
       and auth.uid() is null then
      return new;
    end if;
    raise exception 'odontograma cerrado: no se puede modificar' using errcode = '42501';
  end if;
  if new.patient_id <> old.patient_id or new.clinic_id <> old.clinic_id or new.kind <> old.kind then
    raise exception 'odontograma: no se puede cambiar de paciente ni de tipo' using errcode = '42501';
  end if;
  if new.closed_at is not null then
    if auth.uid() is not null and coalesce(public.my_role(), '') not in ('owner','dentist') then
      raise exception 'odontograma: solo un odontólogo puede cerrarlo' using errcode = '42501';
    end if;
    new.closed_at := now();
    new.closed_by := auth.uid();
  else
    new.closed_by := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists odontogram_guard on public.odontograms;
create trigger odontogram_guard before insert or update on public.odontograms
  for each row execute function public.tg_odontogram_guard();
drop trigger if exists audit on public.odontograms;
create trigger audit after insert or update or delete on public.odontograms
  for each row execute function public.tg_audit();

alter table public.odontograms enable row level security;
drop policy if exists odontograms_select on public.odontograms;
create policy odontograms_select on public.odontograms for select to authenticated
  using (clinic_id = (select public.current_clinic_id()));
drop policy if exists odontograms_insert on public.odontograms;
create policy odontograms_insert on public.odontograms for insert to authenticated
  with check (clinic_id = (select public.current_clinic_id()));
drop policy if exists odontograms_update on public.odontograms;
create policy odontograms_update on public.odontograms for update to authenticated
  using (clinic_id = (select public.current_clinic_id()))
  with check (clinic_id = (select public.current_clinic_id()));

revoke all on public.odontograms from anon, authenticated;
grant select, insert, update on public.odontograms to authenticated; -- sin DELETE: es historia clínica
notify pgrst, 'reload schema';
