-- Fichadent · 0008 · Búsqueda por cualquier parte del DNI o celular y por N.º de historia
-- Seguro de correr más de una vez. Solo reemplaza search_patients(); no toca datos.
--   · DNI y celular: desde 2 dígitos, en cualquier posición (antes: DNI solo desde el inicio y con 3).
--   · Historia: "HC-00012", "HC 00012", "hc12" y "00012" encuentran a la misma persona.
--   · Primero la coincidencia exacta, luego la que empieza igual, luego por parecido de nombre.
create or replace function public.search_patients(q text, max_results int default 20)
returns setof jsonb
language sql stable security invoker set search_path = '' as $$
  with raw as (
    select public.f_unaccent(lower(trim(q))) as t, regexp_replace(q, '\D', '', 'g') as digits
  ), term as (
    select t, digits,
           -- Solo números (con espacios, guiones o +51): se busca en DNI y celular.
           t ~ '^[\d\s.+()-]+$' and length(digits) >= 2 as is_number,
           -- Número de historia, con o sin "HC" y sin importar los ceros.
           case when t ~ '^(hc)?[\s.-]*\d+$' then ltrim(digits, '0') end as record
    from raw
  )
  select public.patient_card(p)
  from public.patients p, term,
       lateral (select public.f_unaccent(lower(p.first_names || ' ' || p.last_names)) as name) n
  where p.deleted_at is null
    and (
         extensions.word_similarity(term.t, n.name) >= 0.4
      or n.name like '%' || term.t || '%'
      or (term.is_number and (p.dni   like '%' || term.digits || '%'
                           or p.phone like '%' || term.digits || '%'
                           or (length(term.digits) = 11 and term.digits = '51' || p.phone)))
      or ltrim(regexp_replace(p.record_number, '\D', '', 'g'), '0') = nullif(term.record, '')
      or upper(p.legacy_record_number) = upper(trim(q))
    )
  order by (p.dni = term.digits or p.phone = term.digits
            or ltrim(regexp_replace(p.record_number, '\D', '', 'g'), '0') = nullif(term.record, '')
            or upper(p.legacy_record_number) = upper(trim(q))) desc nulls last,
           (term.is_number and p.dni like term.digits || '%') desc nulls last,
           extensions.word_similarity(term.t, n.name) desc,
           p.last_names
  limit max_results
$$;
grant execute on function public.search_patients(text, int) to authenticated;
notify pgrst, 'reload schema';
