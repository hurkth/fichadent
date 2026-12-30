-- Pruebas de la spec 08. psql -v ON_ERROR_STOP=1 -f supabase/tests/equipo.sql (después de stub_local.sql y las migraciones).
create schema if not exists t; grant usage on schema t to authenticated, anon;
create or replace function t.ok(c boolean, m text) returns void language plpgsql as $$ begin
  if c is not true then raise exception 'FALLA: %', m; end if; raise notice 'ok · %', m; end $$;
create or replace function t.falla(q text, m text) returns void language plpgsql as $$ declare n int; begin
  begin execute q; get diagnostics n = row_count; exception when others then raise notice 'ok · % (%)', m, sqlerrm; return; end;
  if n > 0 then raise exception 'FALLA (se permitió): %', m; end if; raise notice 'ok · % (0 filas)', m; end $$;
grant execute on all functions in schema t to authenticated, anon;
create table t.v(k text primary key, v text); grant all on t.v to authenticated, anon;

insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-0000000000a1','ana@x.pe','{"full_name":"Dra. Ana","clinic_name":"Sonrisa"}'),
 ('00000000-0000-4000-8000-0000000000c1','carla@y.pe','{"full_name":"Dra. Carla","clinic_name":"Otra"}');

set role authenticated;
set test.uid='00000000-0000-4000-8000-0000000000a1';
insert into patients(first_names,last_names,phone) values('Rosa','Quispe','951284736');
insert into t.v values('beto',create_invite('Beto@x.pe','Dr. Beto','dentist')),('fio',create_invite('fio@x.pe','Fio','assistant')),('viejo',create_invite('eva@x.pe','Eva','dentist'));
select t.falla($$select create_invite('carla@y.pe','C','dentist')$$,'no se invita un correo que ya tiene cuenta');
select t.falla($$select create_invite('z@x.pe','Zoe','owner')$$,'no se invita a otro titular');
select t.falla($$select token_hash from clinic_invites$$,'la huella del código no se puede leer');
set role anon; set test.uid='';
select t.ok(invite_info((select v from t.v where k='beto'))->>'clinic_name'='Sonrisa','el enlace muestra el consultorio');
select t.ok(invite_info('inventado') is null,'código inventado no devuelve nada');
select t.falla($$select * from clinic_invites$$,'anónimo no lista invitaciones');
reset role;
insert into auth.users(id,email,raw_user_meta_data) select '00000000-0000-4000-8000-0000000000b1','beto@x.pe',jsonb_build_object('full_name','Dr. Beto','invite_token',v) from t.v where k='beto';
insert into auth.users(id,email,raw_user_meta_data) select '00000000-0000-4000-8000-0000000000f1','fio@x.pe',jsonb_build_object('full_name','Fio','invite_token',v) from t.v where k='fio';
select t.falla($$insert into auth.users(email,raw_user_meta_data) select 'otro@x.pe',jsonb_build_object('invite_token',v) from t.v where k='beto'$$,'una invitación se usa una sola vez');
select t.falla($$insert into auth.users(email,raw_user_meta_data) select 'intruso@x.pe',jsonb_build_object('invite_token',v) from t.v where k='viejo'$$,'el enlace no sirve para otro correo');
update clinic_invites set expires_at=now()-interval '1 minute' where email='eva@x.pe';
select t.falla($$insert into auth.users(email,raw_user_meta_data) select 'eva@x.pe',jsonb_build_object('invite_token',v) from t.v where k='viejo'$$,'invitación vencida');
select t.ok((select count(*) from clinics)=2,'invitados no crean consultorio propio');

set role authenticated; set test.uid='00000000-0000-4000-8000-0000000000b1';
select t.ok((select count(*) from patients)=1,'Beto ve los pacientes del consultorio');
select t.ok((select count(*) from memberships)=3,'Beto ve a su equipo');
insert into visits(patient_id,reason) select id,'Dolor' from patients;
select t.ok((select doctor_id from visits)='00000000-0000-4000-8000-0000000000b1','la visita queda a nombre de Beto');
select t.falla($$update clinics set name='Hack'$$,'odontólogo no cambia el consultorio');
select t.falla($$insert into clinic_services(service_id,price) select id,1 from services limit 1$$,'odontólogo no cambia precios');
select t.falla($$insert into clinic_sites(slug) values('hack-web')$$,'odontólogo no toca la web');
select t.falla($$select create_invite('q@x.pe','Q','dentist')$$,'odontólogo no invita');
select t.falla($$select set_member('00000000-0000-4000-8000-0000000000f1','dentist',true)$$,'odontólogo no cambia roles');
select t.falla($$update memberships set role='owner' where user_id=auth.uid()$$,'nadie se sube el rol');
select t.ok((select count(*) from audit_log)=0,'odontólogo no lee la auditoría');

set test.uid='00000000-0000-4000-8000-0000000000f1';
insert into appointments(guest_name,starts_at,ends_at,doctor_id) values('Luis',now(),now()+interval '30 min','00000000-0000-4000-8000-0000000000b1'),('Sin doctor',now(),now()+interval '30 min',null);
select t.ok((select count(*) from agenda(now()-interval '1 day',now()+interval '1 day') x where x->>'doctor_id'='00000000-0000-4000-8000-0000000000b1')=1,'la asistente agenda para Beto');
select t.ok((select doctor_id is null from appointments where guest_name='Sin doctor'),'cita de asistente sin elegir queda sin odontólogo');
select t.falla($$insert into appointments(guest_name,starts_at,ends_at,doctor_id) values('X',now(),now()+interval '30 min',auth.uid())$$,'la asistente no figura como quien atiende');
select t.falla($$select delete_patient((select id from patients))$$,'la asistente no elimina pacientes');

set test.uid='00000000-0000-4000-8000-0000000000c1';
select t.ok((select count(*) from patients)+(select count(*) from visits)+(select count(*) from appointments)+(select count(*) from clinic_invites)=0,'otro consultorio no ve nada');
select t.ok((select count(*) from memberships)=1,'otro consultorio no ve el equipo ajeno');
insert into patients(first_names,last_names) values('P','Carla');
select t.falla($$insert into visits(patient_id,doctor_id) select id,'00000000-0000-4000-8000-0000000000b1' from patients$$,'no se asigna un odontólogo de otro consultorio');
select t.falla($$select set_member('00000000-0000-4000-8000-0000000000b1','assistant',false)$$,'no se gestiona un equipo ajeno');

set test.uid='00000000-0000-4000-8000-0000000000a1';
select t.falla($$select set_member('00000000-0000-4000-8000-0000000000a1','dentist',false)$$,'el titular no se quita a sí mismo');
select set_member('00000000-0000-4000-8000-0000000000b1','dentist',false);
set test.uid='00000000-0000-4000-8000-0000000000b1';
select t.ok((select count(*) from patients)=0 and current_clinic_id() is null,'sin acceso, Beto deja de ver pacientes');
set test.uid='00000000-0000-4000-8000-0000000000a1';
select t.ok((select doctor_id from visits)='00000000-0000-4000-8000-0000000000b1','la visita conserva quién atendió');
select set_member('00000000-0000-4000-8000-0000000000b1','dentist',true);
select delete_patient((select id from patients));
reset role;
