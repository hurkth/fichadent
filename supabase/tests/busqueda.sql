-- Pruebas de la migración 0008. Corre después de equipo.sql (usa sus ayudas t.ok).
insert into auth.users(id,email,raw_user_meta_data) values('00000000-0000-4000-8000-0000000000d1','dora@z.pe','{"full_name":"Dora","clinic_name":"Busca"}');
set role authenticated; set test.uid='00000000-0000-4000-8000-0000000000d1';
insert into patients(first_names,last_names,dni,phone,legacy_record_number) values
 ('Rosa Elvira','Quispe Mamani','41827365','951284736','H-0128'),
 ('José','Ñahui Flores','70318426','964773019',null),
 ('Sin','Documento',null,'987105342',null);
select t.ok((select count(*) from search_patients(b) s where s->>'last_names' like 'Quispe%')=1, 'encuentra a Rosa con "'||b||'"')
from unnest(array['41827365','4182 7365','41827365 ','418','41','7365','27','951284736','951 284 736','+51 951284736','4736','rosa','Quispe','QUISPE MAMANI','kispe','H-0128','h-0128']) b;
select t.ok((select s->>'last_names' from search_patients('41827365') s limit 1)='Quispe Mamani','el DNI exacto sale primero');
select t.ok((select count(*) from search_patients('41827365'))=1,'un DNI completo trae solo a esa persona');
select t.ok((select count(*) from search_patients('jose nahui') s where s->>'dni'='70318426')=1,'sin tildes ni ñ');
select t.ok((select count(*) from search_patients('99999999'))=0,'un DNI que no existe no trae a nadie');
select t.ok((select bool_and((select s->>'id' from search_patients(b) s limit 1)=p.id::text) from patients p,
  lateral unnest(array[p.record_number, replace(p.record_number,'-',' '), lower(replace(p.record_number,'-','')), regexp_replace(p.record_number,'\D','','g')]) b),'por N.º de historia, como sea que lo escriban');
set test.uid='00000000-0000-4000-8000-0000000000c1';
select t.ok((select count(*) from search_patients('41827365'))=0,'otro consultorio no lo encuentra');
reset role;
