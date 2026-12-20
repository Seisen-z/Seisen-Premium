begin;

-- A session can add its time to an existing free key instead of creating a new one.
alter table public.free_key_sessions add column extend_key text;

notify pgrst, 'reload schema';
commit;
