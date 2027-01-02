-- Fichadent · 0010 · Tratamientos en varias sesiones y pagos por partes (spec 10)
-- Seguro de correr más de una vez. No borra ni cambia visitas, tratamientos ni precios.
--   · treatment_sessions: en qué visitas se trabajó un tratamiento.
--   · payments: abonos a un tratamiento. No se editan ni se borran: se anulan.
--   · save_visit(): guarda visita, tratamientos, sesiones y pagos, o nada.

-- 1. Sesiones -----------------------------------------------------------
do $$
declare nueva boolean := to_regclass('public.treatment_sessions') is null;
begin
  create table if not exists public.treatment_sessions (
    id            uuid primary key default gen_random_uuid(),
    clinic_id     uuid not null default public.current_clinic_id(),
    treatment_id  uuid not null,
    visit_id      uuid not null,
    notes         text check (length(notes) <= 1000),
    created_by    uuid default auth.uid() references auth.users(id) on delete set null,
    created_at    timestamptz not null default now(),
    unique (treatment_id, visit_id),
    foreign key (clinic_id, treatment_id) references public.treatments (clinic_id, id),
    foreign key (clinic_id, visit_id)     references public.visits     (clinic_id, id)
  );
  -- Solo la primera vez: la visita donde se registró cada tratamiento ya empezado es su sesión 1.
  if nueva then
    insert into public.treatment_sessions (clinic_id, treatment_id, visit_id, created_by, created_at)
    select clinic_id, id, visit_id, created_by, created_at from public.treatments
     where status <> 'planned' and deleted_at is null;
  end if;
end $$;
create index if not exists treatment_sessions_visit_idx on public.treatment_sessions (visit_id);

-- 2. Qué tratamientos cuentan para el saldo ------------------------------
-- Los anteriores a esta versión quedan en false: no sabemos si ya se pagaron y no deben salir como deuda.
-- Pasan a true solos cuando se les registra un pago.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='treatments' and column_name='billable') then
    alter table public.treatments add column billable boolean not null default false;
    alter table public.treatments alter column billable set default true;
  end if;
end $$;

-- 3. Pagos ---------------------------------------------------------------
create table if not exists public.payments (
  id            uuid primary key default gen_random_uuid(),
  clinic_id     uuid not null default public.current_clinic_id(),
  patient_id    uuid not null,
  treatment_id  uuid not null,
  visit_id      uuid,                                    -- null = pagó sin atenderse
  amount        numeric(10,2) not null check (amount > 0),
  method        text not null default 'cash' check (method in ('cash','wallet','card','transfer')),
  paid_on       date not null default (now() at time zone 'America/Lima')::date,
  voided_at     timestamptz,
  voided_by     uuid,
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  foreign key (clinic_id, patient_id)   references public.patients   (clinic_id, id),
  foreign key (clinic_id, treatment_id) references public.treatments (clinic_id, id),
  foreign key (clinic_id, visit_id)     references public.visits     (clinic_id, id)
);
create index if not exists payments_patient_idx   on public.payments (patient_id, paid_on desc);
create index if not exists payments_treatment_idx on public.payments (treatment_id) where voided_at is null;

create or replace function public.tg_payment_guard()
returns trigger language plpgsql set search_path = '' as $$
declare t record; paid numeric;
begin
  if tg_op = 'UPDATE' then
    -- Se eliminó la cuenta de quien lo registró (llave foránea).
    if auth.uid() is null and to_jsonb(new) - 'created_by' = to_jsonb(old) - 'created_by' then return new; end if;
    if old.voided_at is not null or new.voided_at is null
       or to_jsonb(new) - 'voided_at' - 'voided_by' <> to_jsonb(old) - 'voided_at' - 'voided_by' then
      raise exception 'pago: solo se puede anular' using errcode = '42501';
    end if;
    if auth.uid() is not null and coalesce(public.my_role(), '') not in ('owner','dentist') then
      raise exception 'pago: solo un odontólogo puede anularlo' using errcode = '42501';
    end if;
    new.voided_at := now(); new.voided_by := auth.uid();
    return new;
  end if;

  -- El candado evita que dos pagos a la vez pasen juntos del precio.
  select x.patient_id, x.price into t from public.treatments x
   where x.id = new.treatment_id and x.clinic_id = new.clinic_id and x.deleted_at is null for update;
  if not found then raise exception 'pago: el tratamiento no existe' using errcode = '23514'; end if;
  if t.price is null then raise exception 'pago: falta el precio' using errcode = '23514'; end if;
  select coalesce(sum(p.amount), 0) into paid from public.payments p where p.treatment_id = new.treatment_id and p.voided_at is null;
  if paid + new.amount > t.price then raise exception 'pago: supera el saldo' using errcode = '23514'; end if;
  new.patient_id := t.patient_id;
  new.voided_at := null; new.voided_by := null;
  if auth.uid() is not null then new.created_by := auth.uid(); end if;
  update public.treatments set billable = true where id = new.treatment_id and not billable;
  return new;
end $$;
drop trigger if exists payment_guard on public.payments;
create trigger payment_guard before insert or update on public.payments
  for each row execute function public.tg_payment_guard();

-- El precio no puede quedar por debajo de lo ya pagado.
create or replace function public.tg_price_covers_payments()
returns trigger language plpgsql set search_path = '' as $$
declare paid numeric;
begin
  if new.price is not distinct from old.price then return new; end if;
  select coalesce(sum(p.amount), 0) into paid from public.payments p where p.treatment_id = new.id and p.voided_at is null;
  if paid > 0 and coalesce(new.price, 0) < paid then
    raise exception 'pago: el precio es menor que lo pagado' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists price_covers_payments on public.treatments;
create trigger price_covers_payments before update of price on public.treatments
  for each row execute function public.tg_price_covers_payments();

-- Un tratamiento nuevo ya empezado tiene su sesión 1 en la visita donde se registra.
create or replace function public.tg_first_session()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status <> 'planned' then
    insert into public.treatment_sessions (clinic_id, treatment_id, visit_id)
    values (new.clinic_id, new.id, new.visit_id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists first_session on public.treatments;
create trigger first_session after insert on public.treatments
  for each row execute function public.tg_first_session();

-- 4. Seguridad -----------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['treatment_sessions','payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (clinic_id = (select public.current_clinic_id()))', t||'_select', t);
    execute format('drop policy if exists %I on public.%I', t||'_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (clinic_id = (select public.current_clinic_id()))', t||'_insert', t);
    execute format('drop trigger if exists audit on public.%I', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.tg_audit()', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert on public.%I to authenticated', t);
  end loop;
end $$;
drop policy if exists payments_update on public.payments;
create policy payments_update on public.payments for update to authenticated
  using (clinic_id = (select public.current_clinic_id())) with check (clinic_id = (select public.current_clinic_id()));
grant update (voided_at) on public.payments to authenticated; -- sin DELETE: un pago se anula, no desaparece

-- 5. Guardar la visita completa, o nada ----------------------------------
-- p_treatments: [{service_id, tooth, status, notes, price, paid}]  (nuevos)
-- p_sessions:   [{treatment_id, status, notes, paid}]              (continúan)
create or replace function public.save_visit(p_patient uuid, p_visit jsonb, p_treatments jsonb default '[]', p_sessions jsonb default '[]', p_method text default 'cash')
returns uuid language plpgsql security invoker set search_path = '' as $$
declare vid uuid; tid uuid; d date := (p_visit->>'visit_date')::date; x jsonb;
begin
  insert into public.visits (patient_id, visit_date, reason, notes, appointment_id, doctor_id)
  values (p_patient, d, p_visit->>'reason', p_visit->>'notes', (p_visit->>'appointment_id')::uuid, (p_visit->>'doctor_id')::uuid)
  returning id into vid;

  for x in select * from jsonb_array_elements(p_treatments) loop
    insert into public.treatments (patient_id, visit_id, service_id, tooth, status, notes, price)
    values (p_patient, vid, (x->>'service_id')::uuid, x->>'tooth', x->>'status', x->>'notes', (x->>'price')::numeric)
    returning id into tid;
    if coalesce((x->>'paid')::numeric, 0) > 0 then
      insert into public.payments (patient_id, treatment_id, visit_id, amount, method, paid_on)
      values (p_patient, tid, vid, (x->>'paid')::numeric, p_method, d);
    end if;
  end loop;

  for x in select * from jsonb_array_elements(p_sessions) loop
    update public.treatments set status = x->>'status'
     where id = (x->>'treatment_id')::uuid and patient_id = p_patient and deleted_at is null
    returning id into tid;
    if not found then raise exception 'sesión: el tratamiento no es de este paciente' using errcode = '23514'; end if;
    insert into public.treatment_sessions (treatment_id, visit_id, notes) values (tid, vid, x->>'notes');
    if coalesce((x->>'paid')::numeric, 0) > 0 then
      insert into public.payments (patient_id, treatment_id, visit_id, amount, method, paid_on)
      values (p_patient, tid, vid, (x->>'paid')::numeric, p_method, d);
    end if;
  end loop;
  return vid;
end $$;
revoke all on function public.save_visit(uuid, jsonb, jsonb, jsonb, text) from public, anon;
grant execute on function public.save_visit(uuid, jsonb, jsonb, jsonb, text) to authenticated;
notify pgrst, 'reload schema';
