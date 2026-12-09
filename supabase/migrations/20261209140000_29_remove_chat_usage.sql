-- The landing-page chat was removed, so its daily message counter is no longer needed (undoes migration 28).
drop function if exists public.chat_hit(text, integer, integer);
drop table if exists public.chat_usage;
