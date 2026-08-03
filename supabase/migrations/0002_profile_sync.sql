-- Keep public.profiles in step with auth.users after the row is first created.
--
-- Why this exists, measured 2026-08-03 on the live project: Supabase links a second OAuth
-- identity to an existing user when the email matches. Signing in with Google and then
-- with X produced ONE auth.users row, not two — so the link is an UPDATE, and 0001's
-- trigger only fired on INSERT. The session correctly reported the X handle and avatar
-- while public.profiles still held the Google name and photo.
--
-- 0001 states the invariant this restores: "the panel reads the session and public pages
-- read this table, and they must not disagree about a name." Phase 2 renders bylines from
-- this table, so a stale row becomes a wrong byline on a public page.

-- Replaces the 0001 body. Same signature and same trigger name, so 0001 still applies
-- cleanly to a fresh database and this migration layers on top of it.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  raw_provider text := coalesce(new.raw_app_meta_data ->> 'provider', '');
  resolved_provider text;
  resolved_handle text;
begin
  resolved_provider := case
    when raw_provider in ('twitter', 'x') then 'x'
    when raw_provider = 'google' then 'google'
    else null
  end;

  -- On INSERT an unrecognized provider means a provider was enabled that the bounty
  -- forbids, and failing the signup is the correct, loud outcome — that is 0001's rule
  -- and it is kept.
  --
  -- On UPDATE it must NOT raise. This trigger now fires on ordinary auth.users updates,
  -- and an exception there would abort the write inside GoTrue — turning a cosmetic
  -- profile-sync problem into a user who cannot authenticate at all. Skipping the sync
  -- is recoverable; blocking the update is not.
  if resolved_provider is null then
    if TG_OP = 'INSERT' then
      raise exception 'unsupported auth provider: %', raw_provider;
    end if;
    return new;
  end if;

  resolved_handle := nullif(trim(coalesce(
    meta ->> 'user_name',
    meta ->> 'preferred_username',
    ''
  )), '');

  insert into public.profiles (id, provider, display_name, handle, avatar_url)
  values (
    new.id,
    resolved_provider,
    coalesce(
      nullif(trim(coalesce(meta ->> 'full_name', '')), ''),
      nullif(trim(coalesce(meta ->> 'name', '')), ''),
      resolved_handle,
      'Annotated user'
    ),
    resolved_handle,
    nullif(trim(coalesce(meta ->> 'avatar_url', meta ->> 'picture', '')), '')
  )
  on conflict (id) do update set
    provider     = excluded.provider,
    display_name = excluded.display_name,
    handle       = excluded.handle,
    avatar_url   = excluded.avatar_url,
    updated_at   = now();

  return new;
end;
$$;

-- Fires only when the identity metadata actually changed. auth.users is written on every
-- token refresh and every sign-in; without this guard the trigger would run constantly and
-- rewrite an identical row each time, for no benefit and measurable cost.
create trigger on_auth_user_updated
  after update on auth.users
  for each row
  when (
    old.raw_user_meta_data is distinct from new.raw_user_meta_data
    or old.raw_app_meta_data is distinct from new.raw_app_meta_data
  )
  execute function public.handle_new_user();

-- One-time backfill for rows that drifted before the trigger above existed.
--
-- The trigger only fires when metadata CHANGES, which is correct going forward but leaves
-- the already-stale row untouched: re-authenticating with the same provider rewrites the
-- same metadata, so there is no change to react to. Without this, the first linked account
-- stays wrong permanently.
--
-- Idempotent, and safe to re-run: it writes the same values the trigger would.
update public.profiles p set
  provider = case
    when coalesce(u.raw_app_meta_data ->> 'provider', '') in ('twitter', 'x') then 'x'
    else 'google'
  end,
  display_name = coalesce(
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'name', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'user_name',
                         u.raw_user_meta_data ->> 'preferred_username', '')), ''),
    'Annotated user'
  ),
  handle = nullif(trim(coalesce(u.raw_user_meta_data ->> 'user_name',
                                u.raw_user_meta_data ->> 'preferred_username', '')), ''),
  avatar_url = nullif(trim(coalesce(u.raw_user_meta_data ->> 'avatar_url',
                                    u.raw_user_meta_data ->> 'picture', '')), ''),
  updated_at = now()
from auth.users u
where u.id = p.id
  and coalesce(u.raw_app_meta_data ->> 'provider', '') in ('twitter', 'x', 'google');
