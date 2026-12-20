begin;

-- Harden free_key_checkpoint: require active, unclaimed, incomplete session within 24h.
create or replace function public.free_key_checkpoint(p_cp text, p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.free_key_sessions;
begin
 select * into s from public.free_key_sessions
  where cp = p_cp
    and key is null
    and done < need
    and created_at > now() - interval '24 hours'
  for update;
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

-- Periodic cleanup helper for old sessions and hashes (older than 7 days).
create or replace function public.free_key_cleanup()
returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.free_key_sessions where created_at < now() - interval '7 days';
 delete from public.free_key_hashes where created_at < now() - interval '7 days';
end $$;
revoke all on function public.free_key_cleanup() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
