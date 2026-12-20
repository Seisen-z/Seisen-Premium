begin;

-- Free key checkpoints: one session per key request, one row per used Linkvertise hash.
create table public.free_key_sessions (
 id uuid primary key default gen_random_uuid(),
 hours int not null check (hours in (8,12,24)),
 need int not null check (need > 0),
 done int not null default 0,
 cp text unique,
 cp_at timestamptz,
 key text,
 created_at timestamptz not null default now()
);
create table public.free_key_hashes (
 hash text primary key,
 created_at timestamptz not null default now()
);
alter table public.free_key_sessions enable row level security;
alter table public.free_key_hashes enable row level security;

-- Counts one checkpoint: the pending token is used up and the hash can never count twice.
create function public.free_key_checkpoint(p_cp text, p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.free_key_sessions;
begin
 select * into s from public.free_key_sessions where cp = p_cp for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 begin
  insert into public.free_key_hashes(hash) values (p_hash);
 exception when unique_violation then
  return jsonb_build_object('status','used');
 end;
 update public.free_key_sessions set done = done + 1, cp = null, cp_at = null where id = s.id;
 return jsonb_build_object('status','ok','id',s.id,'hours',s.hours,'done',s.done + 1,'need',s.need);
end $$;
revoke all on function public.free_key_checkpoint(text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
