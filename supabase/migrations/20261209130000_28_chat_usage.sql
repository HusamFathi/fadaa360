-- Landing-page chat support (Edge Function chat-support).
--
-- Anyone can open the chat without an account, and every answer costs money, so the function counts messages:
--   - per visitor per day (the key is a hash of the visitor's IP address, never the address itself)
--   - for the whole site per day (a hard cap on the daily spend)
-- Days follow Benghazi time. Rows older than 30 days are deleted.
--
-- Only the Edge Function (service role) can call chat_hit. The table has no policies, so nobody else can read it.

create table if not exists public.chat_usage (
  day  date not null,
  key  text not null,        -- 'all' for the site total, otherwise a hash of the visitor's IP
  hits integer not null default 0,
  primary key (day, key)
);

alter table public.chat_usage enable row level security;

create or replace function public.chat_hit(p_key text, p_visitor_limit integer, p_day_limit integer)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'Africa/Tripoli')::date;
  v_visitor integer;
  v_all integer;
begin
  insert into public.chat_usage (day, key, hits) values (v_day, p_key, 1)
  on conflict (day, key) do update set hits = public.chat_usage.hits + 1
  returning hits into v_visitor;
  if v_visitor > p_visitor_limit then
    return 'visitor_limit';
  end if;

  insert into public.chat_usage (day, key, hits) values (v_day, 'all', 1)
  on conflict (day, key) do update set hits = public.chat_usage.hits + 1
  returning hits into v_all;
  if v_all > p_day_limit then
    return 'daily_limit';
  end if;

  -- First message of the day: tidy up old rows
  if v_all = 1 then
    delete from public.chat_usage where day < v_day - 30;
  end if;
  return 'ok';
end;
$$;

revoke all on function public.chat_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.chat_hit(text, integer, integer) to service_role;
