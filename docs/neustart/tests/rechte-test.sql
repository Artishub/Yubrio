\set ON_ERROR_STOP 0
\pset format unaligned
\pset tuples_only on
\set a '\'00000000-0000-0000-0000-00000000000a\''
\set b '\'00000000-0000-0000-0000-00000000000b\''
\set c '\'00000000-0000-0000-0000-00000000000c\''
\set d '\'00000000-0000-0000-0000-00000000000d\''
insert into auth.users values (:a,'a@example.com'),(:b,'b@example.com'),(:c,'c@example.com'),(:d,'d@example.com');
insert into profiles(id,display_name,initials) values (:a,'Testperson A','A'),(:b,'Testperson B','B'),(:c,'Testperson C','C'),(:d,'Testperson D','D');
insert into friendships(requester_id,addressee_id,status) values (:a,:b,'accepted'),(:c,:d,'accepted');
set role authenticated;
\echo == C oeffnet privaten Raum nur fuer D, beide schreiben
select set_config('request.jwt.claim.sub', :c, false);
select 'raum C: '||(create_room_atomic('food','Privat C+D',now(),now()+interval '2h','in_person','Geheime Adresse 1',null,true,true,'people','{}',array[:d]::uuid[])).title;
insert into room_messages(room_id,author_id,body) select id,:c,'GEHEIM: Schluessel liegt unter der Matte' from rooms;
insert into room_suggestions(room_id,author_id,activity,title) select id,:c,'food','Geheimer Vorschlag' from rooms;
\echo == A ist mit C/D NICHT befreundet und in keinem Raum
select set_config('request.jwt.claim.sub', :a, false);
select 'A sieht Raeume: '||count(*) from rooms;
select 'A liest Nachrichten: '||count(*) from room_messages;
\echo == A oeffnet nur einen eigenen Raum
select 'raum A: '||(create_room_atomic('coffee','Kaffee A',now(),now()+interval '2h','undecided')).title;
select 'A sieht Raeume: '||count(*) from rooms;
select 'A LIEST FREMD: '||body from room_messages;
select 'A LIEST FREMDEN VORSCHLAG: '||title from room_suggestions;
\echo == A schreibt/aendert/loescht fremde Vorschlaege?
insert into room_suggestions(room_id,author_id,activity,title) select room_id,:a,'food','Von A in fremden Raum geschrieben' from room_messages limit 1 returning 'A SCHREIBT IN FREMDEN RAUM: '||title;
update room_suggestions set title='von A ueberschrieben' where author_id=:c returning 'A AENDERT FREMDES: '||title;
delete from room_suggestions where author_id=:c returning 'A LOESCHT FREMDES: '||title;
\echo == Blockieren umgehen
reset role; insert into friendships(requester_id,addressee_id,status) values (:a,:c,'blocked'); set role authenticated;
select set_config('request.jwt.claim.sub', :a, false);
delete from friendships where status='blocked' returning 'BLOCKIERTER A LOESCHT DIE BLOCKADE: '||status;
\echo == Freie Zeit aendern loescht laufende Unterhaltung?
select set_config('request.jwt.claim.sub', :b, false);
select 'B frei: '||((publish_availability_atomic(now()+interval '3h')).id is not null);
select set_config('request.jwt.claim.sub', :a, false);
insert into availability_conversations(availability_id,profile_a_id,profile_b_id) select id,:a,:b from availability where profile_id=:b;
insert into availability_messages(conversation_id,author_id,body) select id,:a,'Kaffee?' from availability_conversations;
select set_config('request.jwt.claim.sub', :b, false);
select 'B hat Nachrichten: '||count(*) from availability_messages;
select 'B verlaengert: '||((publish_availability_atomic(now()+interval '5h')).id is not null);
select 'B hat danach Nachrichten: '||count(*) from availability_messages;
\echo == Abgelaufene Raeume: verschwinden sie?
reset role; insert into rooms(creator_id,activity,title,starts_at,ends_at) values (:a,'walk','Vor 90 Tagen',now()-interval '90 days',now()-interval '90 days'+interval '2h');
insert into room_messages(room_id,author_id,body) select id,:a,'alte Nachricht' from rooms where title='Vor 90 Tagen'; insert into room_members(room_id,profile_id) select id,:a from rooms where title='Vor 90 Tagen'; set role authenticated;
select set_config('request.jwt.claim.sub', :a, false);
select 'nach 90 Tagen noch lesbar: '||body from room_messages where body='alte Nachricht';
\echo == Nicht angemeldet
reset role; insert into friend_links(profile_id,token) values (:a,'tok'); set role anon; select set_config('request.jwt.claim.sub', '', false);
select 'anon ueber Link: '||display_name||' / '||profile_id from resolve_friend_link('tok');
select 'anon rooms: '||count(*) from rooms; select 'anon profiles: '||count(*) from profiles;
reset role;
\echo == Freund entfernen / Konto loeschen als Funktion vorhanden?
select 'funktionen: '||string_agg(proname, ', ') from pg_proc where pronamespace='public'::regnamespace;
