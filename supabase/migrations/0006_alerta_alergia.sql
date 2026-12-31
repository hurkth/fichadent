-- Fichadent · 0006 · Alergia sin detalle visible en listas y buscador (spec 07, F-06)
-- Seguro de correr más de una vez. Solo reemplaza patient_card(); no toca datos.
-- Mismo criterio que src/lib/alerts.ts.
create or replace function public.patient_card(p public.patients)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id',            p.id,
    'record_number', p.record_number,
    'legacy_record_number', p.legacy_record_number,
    'first_names',   p.first_names,
    'last_names',    p.last_names,
    'dni',           p.dni,
    'phone',         p.phone,
    'age',           extract(year from age(p.birth_date))::int,
    'alerts', coalesce((
       select jsonb_agg(
                case when c.code = 'allergy'
                     then 'Alergia: ' || coalesce(nullif(trim(pc.detail), ''), 'falta detalle')
                     else c.label end
                order by c.sort_order)
       from public.patient_conditions pc
       join public.conditions c on c.id = pc.condition_id
       where pc.patient_id = p.id and pc.active and c.is_alert), '[]'::jsonb),
    'last_visit', (select max(v.visit_date) from public.visits v
                   where v.patient_id = p.id and v.deleted_at is null)
  )
$$;

grant execute on function public.patient_card(public.patients) to authenticated;
notify pgrst, 'reload schema';
