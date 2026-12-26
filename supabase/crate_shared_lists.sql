-- Shared playlists in Crate. Runs in the Engineers Toolkit's Supabase project, apart from the Toolkit's own tables:
-- one table and two functions, all named crate_, and nothing of the Toolkit's is read or changed.
-- d is locked on the phones with a key that never comes here, so what is stored can't be read. id is worked out from
-- the same invite, so only phones that have the invite can ask for a list. The table itself is closed to everyone.
-- Saving a change to this file does not change the live database.
--
-- To take it all out again:
--   drop function public.crate_list_sync(text,bigint,text); drop function public.crate_list_drop(text); drop table public.crate_lists;

create table public.crate_lists (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  v  bigint not null,
  d  text not null check (octet_length(d) <= 700000),
  at timestamptz not null default now()
);
alter table public.crate_lists enable row level security;
revoke all on public.crate_lists from public, anon, authenticated;

-- Read: p_d left out. Answers {v} if the phone already has that version, {v,d} if there is a newer one, {v:0} if there is none.
-- Write: p_have is the version the change was made on. Answers {v,ok:true}, or like a read if someone else got there first.
create function public.crate_list_sync(p_id text, p_have bigint, p_d text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.crate_lists; n bigint;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{64}$' then raise exception 'bad id'; end if;
  if p_d is not null then
    if octet_length(p_d) > 700000 then raise exception 'too big'; end if;
    -- keeps Crate from ever filling the space it shares with the Toolkit
    if pg_catalog.pg_total_relation_size('public.crate_lists') > 100000000 then raise exception 'full'; end if;
    -- versions follow the clock, so a list that was removed and made again never repeats one
    n := greatest((extract(epoch from clock_timestamp()) * 1000)::bigint, coalesce(p_have, 0) + 1);
    if coalesce(p_have, 0) = 0 then
      insert into public.crate_lists (id, v, d) values (p_id, n, p_d) on conflict (id) do nothing;
    else
      update public.crate_lists set v = n, d = p_d, at = now() where id = p_id and v = p_have;
    end if;
    if found then return json_build_object('v', n, 'ok', true); end if;
  end if;
  select * into r from public.crate_lists where id = p_id;
  if not found then return json_build_object('v', 0); end if;
  if r.v = p_have then return json_build_object('v', r.v); end if;
  return json_build_object('v', r.v, 'd', r.d);
end $$;

-- the last person to leave a list takes it with them
create function public.crate_list_drop(p_id text) returns void
language sql security definer set search_path = '' as $$ delete from public.crate_lists where id = p_id $$;

revoke all on function public.crate_list_sync(text,bigint,text), public.crate_list_drop(text) from public, authenticated;
grant execute on function public.crate_list_sync(text,bigint,text), public.crate_list_drop(text) to anon;
