-- Run after schema.sql (or 002 on existing projects).
create table if not exists public.weather_responses (
  participant_id uuid primary key,
  submitted_at timestamptz not null default now(),
  answers jsonb not null
);
alter table public.weather_responses enable row level security;
revoke all on public.weather_responses from public, anon, authenticated;
grant select on public.weather_responses to authenticated;
drop policy if exists "researchers read weather responses" on public.weather_responses;
create policy "researchers read weather responses" on public.weather_responses
  for select to authenticated using (public.is_researcher());

-- Store one complete survey atomically. Retrying the same submission is safe.
create or replace function public.submit_weather_response(p_id uuid, p_answers jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb;
  remaining text[] := array['cold','storm','hot','mild'];
begin
  if jsonb_array_length(p_answers) is distinct from 4 then
    raise exception 'Expected four answers';
  end if;
  for item in select jsonb_array_elements(p_answers) loop
    if (item->>'state' = any(remaining)
        and item->'rating' <@ '[1,2,3,4,5]'::jsonb
        and jsonb_typeof(item->'rating') = 'number'
        and jsonb_typeof(item->'suggestion') = 'string'
        and item->>'suggestion' ~ '[^[:space:]]'
        and length(item->>'suggestion') <= 5000
        and jsonb_array_length(item->'selected') between 1 and 4
        and item->'selected' <@ '["cold","storm","hot","mild"]'::jsonb
        and jsonb_array_length(item->'selected') =
          (select count(distinct value) from jsonb_array_elements_text(item->'selected'))
    ) is not true then
      raise exception 'Invalid weather answer';
    end if;
    remaining := array_remove(remaining, item->>'state');
  end loop;
  insert into public.weather_responses(participant_id, answers) values (p_id, p_answers)
  on conflict (participant_id) do nothing;
end;
$$;
revoke all on function public.submit_weather_response(uuid,jsonb) from public;
grant execute on function public.submit_weather_response(uuid,jsonb) to anon, authenticated;
