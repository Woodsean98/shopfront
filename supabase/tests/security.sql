-- Checks the security rules: who can see and change what.
-- Run after prelude.sql and the migrations, as the postgres superuser. Ends with ALL TESTS PASSED.
\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id) values
 ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),
 ('00000000-0000-0000-0000-00000000000c'),('00000000-0000-0000-0000-00000000000d'),
 ('00000000-0000-0000-0000-00000000000e');

create schema t;
create or replace function t.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'OK   (blocked) %: %', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL % was allowed', label;
end $$;
create or replace function t.expect(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is true then raise notice 'OK   %', label; else raise exception 'FAIL %', label; end if;
end $$;
grant usage on schema t to anon, authenticated;

-- A: business owner
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into profiles (display_name, town) values ('Alice Owner', 'Hastings');
insert into businesses (name, category, town, button_label) values ('Alpha Solar', 'Solar', 'Hastings', 'Get a quote');
insert into videos (business_id, storage_path, caption) select id, '00000000-0000-0000-0000-00000000000a/v1.mp4', 'Our latest install' from businesses;
select t.expect_fail($$insert into profiles (id, display_name, is_admin) values (auth.uid(), 'x', true)$$, 'cannot set is_admin on insert');
select t.expect_fail($$update profiles set is_admin = true where id = auth.uid()$$, 'cannot set is_admin on update');
select t.expect_fail($$insert into leads (business_id, name, phone) select id, 'Alice', '07000000000' from businesses$$, 'owner cannot enquire with own business');
commit;

-- B: personal poster and customer
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into profiles (display_name) values ('Bob Customer');
select t.expect_fail($$insert into videos (business_id, storage_path) select id, '00000000-0000-0000-0000-00000000000a/steal.mp4' from businesses$$, 'cannot post with someone else''s file path');
select t.expect_fail($$insert into videos (business_id, storage_path, like_count) select id, '00000000-0000-0000-0000-00000000000b/x.mp4', 999 from businesses$$, 'cannot set like_count');
insert into videos (business_id, storage_path, caption) select id, '00000000-0000-0000-0000-00000000000b/v2.mp4', 'Had these fitted' from businesses;
insert into leads (business_id, video_id, name, phone, message) select business_id, id, 'Bob', '07111111111', 'Quote please' from videos where author_id = '00000000-0000-0000-0000-00000000000a';
select t.expect_fail($$insert into leads (business_id, name, phone) select id, 'Bob', '07111111111' from businesses$$, 'second enquiry within 10 minutes');
select t.expect((select count(*) from leads) = 1, 'B sees own lead');
select t.expect((select referrer_id is null from leads), 'no referrer when the business posted the video');
insert into likes (video_id) select id from videos where author_id = '00000000-0000-0000-0000-00000000000a';
select t.expect((select liked and like_count = 1 from video_cards where author_id = '00000000-0000-0000-0000-00000000000a'), 'like counted and liked=true for B');
update leads set status = 'won';
select t.expect((select status = 'new' from leads), 'customer cannot change lead status');
update videos set caption = 'hacked' where author_id = '00000000-0000-0000-0000-00000000000a';
commit;
select t.expect((select caption = 'Our latest install' from videos where author_id = '00000000-0000-0000-0000-00000000000a'), 'B cannot edit A''s video');
select t.expect((select lead_count = 1 from videos where author_id = '00000000-0000-0000-0000-00000000000a'), 'lead_count incremented');

-- C: enquires from B's video, so B is the referrer
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into profiles (display_name) values ('Cara');
insert into leads (business_id, video_id, name, phone) select business_id, id, 'Cara', '07222222222' from videos where author_id = '00000000-0000-0000-0000-00000000000b';
select t.expect((select referrer_id = '00000000-0000-0000-0000-00000000000b' from leads), 'referrer is the customer who posted the video');
select t.expect((select count(*) from leads) = 1, 'C sees only own lead');
select t.expect((select not liked from video_cards where author_id = '00000000-0000-0000-0000-00000000000a'), 'liked=false for C');
select t.expect((select count(*) from video_cards where status = 'live') = 2, 'C sees 2 live videos');
insert into blocks (blocked_id) values ('00000000-0000-0000-0000-00000000000b');
select t.expect((select count(*) from video_cards where status = 'live') = 1, 'blocked author leaves the feed');
delete from blocks;
insert into reports (video_id, reason) select id, 'spam' from videos where author_id = '00000000-0000-0000-0000-00000000000b';
insert into storage.objects (bucket_id, name) values ('videos', '00000000-0000-0000-0000-00000000000c/a.mp4');
select t.expect_fail($$insert into storage.objects (bucket_id, name) values ('videos', '00000000-0000-0000-0000-00000000000a/a.mp4')$$, 'cannot upload into another folder');
commit;

-- A: sees both leads, can update status only
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select t.expect((select count(*) from leads) = 2, 'business sees both leads');
update leads set status = 'contacted' where name = 'Bob';
select t.expect((select status = 'contacted' and updated_at >= created_at from leads where name = 'Bob'), 'business updates status');
select t.expect_fail($$update leads set phone = '0'$$, 'business cannot edit lead phone');
update videos set status = 'hidden' where author_id = auth.uid();
select t.expect((select status = 'hidden' from videos where author_id = auth.uid()), 'owner hides own video');
update videos set status = 'live' where author_id = auth.uid();
select t.expect((select status = 'live' from videos where author_id = auth.uid()), 'owner puts it back');
update videos set status = 'removed' where author_id = auth.uid();
select t.expect((select status = 'hidden' from videos where author_id = auth.uid()), 'non-admin "removed" becomes hidden');
update videos set status = 'live' where author_id = auth.uid();
update videos set status = 'hidden' where author_id = '00000000-0000-0000-0000-00000000000b';
select t.expect((select status = 'hidden' from videos where author_id = '00000000-0000-0000-0000-00000000000b'), 'business can hide a video tagged to it');
update videos set status = 'live' where author_id = '00000000-0000-0000-0000-00000000000b';
commit;

-- D and E report B's video: third report removes it
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into profiles (display_name) values ('Dan');
insert into reports (video_id, reason) select id, 'offensive' from videos where author_id = '00000000-0000-0000-0000-00000000000b';
select t.expect((select count(*) from leads) = 0, 'unrelated user sees no leads');
select t.expect((select count(*) from reports) = 1, 'reporter sees only own report');
commit;
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
insert into profiles (display_name) values ('Eve');
insert into reports (video_id, reason) select id, 'offensive' from videos where author_id = '00000000-0000-0000-0000-00000000000b';
select t.expect((select count(*) from video_cards) = 1, 'removed video gone for others');
commit;
select t.expect((select status = 'removed' from videos where author_id = '00000000-0000-0000-0000-00000000000b'), 'three reports remove the video');

begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select t.expect((select count(*) from video_cards where author_id = auth.uid()) = 1, 'author still sees own removed video');
update videos set status = 'live' where author_id = auth.uid();
commit;
select t.expect((select status = 'removed' from videos where author_id = '00000000-0000-0000-0000-00000000000b'), 'author cannot un-remove');

-- anon: can read live videos, cannot write
begin; set local role anon;
select t.expect((select count(*) from video_cards where status = 'live') = 1, 'anon sees live videos');
select t.expect_fail($$select count(*) from leads$$, 'anon cannot read leads at all');
select t.expect_fail($$insert into profiles (display_name) values ('anon')$$, 'anon cannot create a profile');
select t.expect_fail($$select public.delete_my_account()$$, 'anon cannot call delete_my_account');
commit;

-- admin (set by hand) restores the video
update profiles set is_admin = true where id = '00000000-0000-0000-0000-00000000000e';
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select t.expect((select count(*) from reports) = 3, 'admin sees all reports');
update reports set resolved_at = now();
update videos set status = 'live' where author_id = '00000000-0000-0000-0000-00000000000b';
commit;
select t.expect((select status = 'live' from videos where author_id = '00000000-0000-0000-0000-00000000000b'), 'admin restores video');

-- B deletes their account
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.delete_my_account();
commit;
select t.expect((select count(*) from profiles where id = '00000000-0000-0000-0000-00000000000b') = 0, 'profile deleted');
select t.expect((select count(*) from videos) = 1, 'their videos deleted');
select t.expect((select count(*) from leads where name = 'Bob' and customer_id is null) = 1, 'business keeps the lead after customer leaves');
select t.expect((select like_count = 0 from videos), 'like removed with the account');
\echo ALL TESTS PASSED
