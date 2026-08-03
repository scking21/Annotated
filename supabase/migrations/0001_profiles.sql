-- Public profiles.
--
-- Supabase keeps identity in `auth.users`, which is not readable by anonymous clients and
-- should not be — it holds emails and provider tokens. But the bounty requires public
-- annotation pages and a public feed that show who made each annotation, readable
-- without an account. So the renderable subset is mirrored into a public table.
--
-- Created in Phase 1 rather than Phase 5, because populating it at signup costs one
-- trigger while backfilling it later costs a migration against live rows.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,

  -- Which of the two permitted providers this account came from. Constrained rather than
  -- free text: the bounty allows X and Google only, so a third value is a bug, and the
  -- database is the last place that can still say so.
  provider text not null check (provider in ('x', 'google')),

  -- Never null. The panel and the landing page both render this, and a null here would
  -- surface as a blank byline on a public page.
  display_name text not null,

  -- `@name`. X always has one; Google never does. Not unique — two people can hold the
  -- same handle on different providers, and Phase 5's profile URLs are keyed on `id`.
  handle text,
  avatar_url text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Publicly readable identity for annotation pages and the feed. Mirrors auth.users.';

alter table public.profiles enable row level security;

-- Readable by anyone, signed in or not. This is what makes annotation landing pages work
-- for a logged-out visitor — a hard requirement, and the thing Phase 2 depends on.
--
-- Policy names are bare identifiers rather than quoted strings with spaces. Quoted
-- identifiers survive a file fine but not a copy-paste through anything that applies
-- typographic quotes, and the resulting error points at the *next* line, which sends you
-- looking in the wrong place.
create policy profiles_select_public
  on public.profiles for select
  using (true);

-- A user may edit only their own row. There is deliberately no insert policy: rows are
-- created by the trigger below, so a client cannot forge a profile for another user.
create policy profiles_update_own
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Populate on signup.
--
-- `security definer` is required: the trigger runs as the anonymous signup request, which
-- has no rights on `public.profiles`. `search_path` is pinned to empty and every name
-- below is schema-qualified, so a table planted on a mutable search_path cannot hijack a
-- function running with elevated rights.
create function public.handle_new_user()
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
  -- Supabase still names the provider 'twitter' internally. The product, the spec, and
  -- `AUTH_PROVIDERS` in packages/shared all say 'x'. Normalize here so exactly one place
  -- knows about the discrepancy.
  resolved_provider := case
    when raw_provider in ('twitter', 'x') then 'x'
    when raw_provider = 'google' then 'google'
    else null
  end;

  -- A provider outside the permitted two means someone enabled one in the Supabase
  -- dashboard that the spec forbids. Fail loudly at signup rather than quietly writing an
  -- account the product is not allowed to have.
  if resolved_provider is null then
    raise exception 'unsupported auth provider: %', raw_provider;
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
    -- Mirrors toSessionUser() in packages/shared/src/auth.ts: full_name, then name, then
    -- the handle, then a generic label. Kept in step deliberately — the panel reads the
    -- session and public pages read this table, and they must not disagree about a name.
    coalesce(
      nullif(trim(coalesce(meta ->> 'full_name', '')), ''),
      nullif(trim(coalesce(meta ->> 'name', '')), ''),
      resolved_handle,
      'Annotated user'
    ),
    resolved_handle,
    nullif(trim(coalesce(meta ->> 'avatar_url', meta ->> 'picture', '')), '')
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
