-- Pruebas de la spec 10. Corre después de equipo.sql. El ejemplo de las odontólogas: endodoncia de 500 en 3 visitas.
reset role;
-- Tratamiento "antiguo": como los que había antes de la 0010.
set role authenticated; set test.uid='00000000-0000-4000-8000-0000000000b1';
insert into t.v select 'pac', id::text from patients where first_names='Rosa' limit 1;
insert into t.v select 'srv', id::text from services where name='Endodoncia multirradicular' and clinic_id is null;

insert into t.v select 'v1', save_visit((select v::uuid from t.v where k='pac'), '{"visit_date":"2027-01-02","reason":"Dolor"}',
  jsonb_build_array(jsonb_build_object('service_id',(select v from t.v where k='srv'),'tooth','36','status','in_progress','price',500,'paid',100)));
insert into t.v select 'trat', id::text from treatments where visit_id=(select v::uuid from t.v where k='v1');
select t.ok((select count(*) from treatment_sessions where treatment_id=(select v::uuid from t.v where k='trat'))=1,'la primera visita es la sesión 1');
select save_visit((select v::uuid from t.v where k='pac'), '{"visit_date":"2027-01-09"}','[]',
  jsonb_build_array(jsonb_build_object('treatment_id',(select v from t.v where k='trat'),'status','in_progress','notes','Conductometría','paid',200)),'wallet') is not null;
select t.ok((select sum(amount) from payments where treatment_id=(select v::uuid from t.v where k='trat'))=300,'100 + 200 = 300 pagados');

insert into t.v select 'nvis', count(*)::text from visits;
select t.falla($$select save_visit((select v::uuid from t.v where k='pac'),'{"visit_date":"2027-01-16"}','[]',
  jsonb_build_array(jsonb_build_object('treatment_id',(select v from t.v where k='trat'),'status','done','paid',400)))$$,'no se cobra más que el saldo');
select t.ok((select count(*)::text from visits)=(select v from t.v where k='nvis') and (select status from treatments where id=(select v::uuid from t.v where k='trat'))='in_progress','si el pago falla, no queda visita ni cambio de estado');
select save_visit((select v::uuid from t.v where k='pac'),'{"visit_date":"2027-01-16"}','[]',
  jsonb_build_array(jsonb_build_object('treatment_id',(select v from t.v where k='trat'),'status','done','paid',100))) is not null;
select t.ok((select count(*) from treatment_sessions where treatment_id=(select v::uuid from t.v where k='trat'))=3,'3 sesiones');
select t.ok((select status='done' and price-(select sum(amount) from payments p where p.treatment_id=x.id)=100 from treatments x where id=(select v::uuid from t.v where k='trat')),'terminado con saldo de 100');
select t.falla($$update treatments set price=300 where id=(select v::uuid from t.v where k='trat')$$,'el precio no baja de lo pagado');
select t.falla($$update payments set amount=1$$,'un pago no se edita');
select t.falla($$delete from payments$$,'un pago no se borra');

set test.uid='00000000-0000-4000-8000-0000000000f1';
insert into payments(patient_id,treatment_id,amount) select v::uuid,(select v::uuid from t.v where k='trat'),50 from t.v where k='pac';
select t.falla($$update payments set voided_at=now()$$,'la asistente registra pagos pero no los anula');
set test.uid='00000000-0000-4000-8000-0000000000b1';
update payments set voided_at='2001-01-01' where amount=50;
select t.ok((select voided_by=auth.uid() and voided_at>now()-interval '1 minute' from payments where amount=50),'anular deja quién y cuándo');
select t.falla($$update payments set voided_at=now() where amount=50$$,'no se anula dos veces');
insert into payments(patient_id,treatment_id,amount) select v::uuid,(select v::uuid from t.v where k='trat'),100 from t.v where k='pac';
select t.ok((select sum(amount) from payments where voided_at is null and treatment_id=(select v::uuid from t.v where k='trat'))=500,'lo anulado libera saldo y se completa el total');

set test.uid='00000000-0000-4000-8000-0000000000c1';
select t.ok((select count(*) from payments)=0 and (select count(*) from treatment_sessions)=0,'otro consultorio no ve pagos ni sesiones');
select t.falla($$insert into payments(patient_id,treatment_id,amount) select (select v::uuid from t.v where k='pac'),(select v::uuid from t.v where k='trat'),1$$,'otro consultorio no registra pagos ajenos');
set role anon; set test.uid='';
select t.falla($$select * from payments$$,'anónimo no ve pagos');
select t.falla($$select save_visit(gen_random_uuid(),'{}')$$,'anónimo no guarda visitas');
reset role;
