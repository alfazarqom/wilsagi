create table if not exists public.wisalgi_giveaway_entries (
  id uuid primary key default gen_random_uuid(),
  giveaway_id text not null references public.wisalgi_giveaways(id) on delete restrict,
  user_id uuid not null references public.wilsagi_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wisalgi_giveaway_entries_giveaway_user_key unique (giveaway_id, user_id)
);

create index if not exists wisalgi_giveaway_entries_user_created_idx
  on public.wisalgi_giveaway_entries (user_id, created_at desc);
create index if not exists wisalgi_giveaway_entries_giveaway_idx
  on public.wisalgi_giveaway_entries (giveaway_id);

alter table public.wisalgi_giveaway_entries enable row level security;
revoke all on table public.wisalgi_giveaway_entries from anon, authenticated;
grant select, insert, delete on table public.wisalgi_giveaway_entries to service_role;

create or replace function public.wilsagi_join_giveaway(p_giveaway_id text, p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_status text;
  v_start_date timestamptz;
  v_end_date timestamptz;
  v_entry_id uuid;
  v_created_at timestamptz;
  v_total_participants integer;
  v_now timestamptz := clock_timestamp();
begin
  if p_giveaway_id is null or btrim(p_giveaway_id) = '' or p_user_id is null then
    return jsonb_build_object('success', false, 'code', 'INVALID_ARGUMENT', 'message', 'Giveaway ID dan user ID wajib diisi.');
  end if;

  select g.status, g.start_date, g.end_date
    into v_status, v_start_date, v_end_date
  from public.wisalgi_giveaways as g
  where g.id = p_giveaway_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'code', 'GIVEAWAY_NOT_FOUND', 'message', 'Giveaway tidak ditemukan.');
  end if;
  if v_status <> 'active' then
    return jsonb_build_object('success', false, 'code', 'GIVEAWAY_NOT_ACTIVE', 'message', 'Giveaway tidak sedang aktif.');
  end if;
  if v_now < v_start_date then
    return jsonb_build_object('success', false, 'code', 'GIVEAWAY_NOT_STARTED', 'message', 'Periode giveaway belum dimulai.');
  end if;
  if v_now > v_end_date then
    return jsonb_build_object('success', false, 'code', 'GIVEAWAY_ENDED', 'message', 'Periode giveaway sudah berakhir.');
  end if;

  insert into public.wisalgi_giveaway_entries (giveaway_id, user_id)
  values (p_giveaway_id, p_user_id)
  on conflict (giveaway_id, user_id) do nothing
  returning id, created_at into v_entry_id, v_created_at;

  if v_entry_id is null then
    return jsonb_build_object('success', false, 'code', 'ALREADY_JOINED', 'message', 'Kamu sudah mengikuti giveaway ini.');
  end if;

  update public.wisalgi_giveaways
  set total_participants = total_participants + 1, updated_at = v_now
  where id = p_giveaway_id
  returning total_participants into v_total_participants;

  return jsonb_build_object(
    'success', true,
    'message', 'Berhasil mengikuti giveaway.',
    'entry', jsonb_build_object('id', v_entry_id, 'giveaway_id', p_giveaway_id, 'user_id', p_user_id, 'created_at', v_created_at),
    'total_participants', v_total_participants
  );
end;
$function$;

revoke all on function public.wilsagi_join_giveaway(text, uuid) from public, anon, authenticated;
grant execute on function public.wilsagi_join_giveaway(text, uuid) to service_role;
