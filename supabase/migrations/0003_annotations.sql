-- Annotations.
--
-- One row per published clip. Phase 2 only writes `article` rows, but the table is shaped
-- for all three source types now: the columns that differ between them (a text selection
-- vs. a clip's start/end times and stored media) are additive, and splitting the table
-- later would mean migrating live rows and rewriting every read.
--
-- Two of the bounty's three hard requirements live in this table rather than in the UI:
-- `source_url` is the link-back, and the row's `id` is what makes a unique public page
-- exist to put a "File a claim" button on. The third — the sidebar being the primary
-- surface — is the extension's problem, not the database's.

create table public.annotations (
  id uuid primary key default gen_random_uuid(),

  -- References profiles, not auth.users, and this is deliberate. Every read of an
  -- annotation joins the author's public identity, and anonymous clients cannot see
  -- auth.users at all. Pointing at the public mirror means the landing page's join is a
  -- plain foreign key rather than a privileged lookup.
  author_id uuid not null references public.profiles (id) on delete cascade,

  -- Constrained rather than free text, for the same reason as profiles.provider: the
  -- bounty names exactly three source types, so a fourth value is a bug and the database
  -- is the last place that can still say so. 'unsupported' is deliberately absent — it is
  -- a detection outcome in the panel, never something that can be published.
  source_type text not null check (source_type in ('youtube', 'podcast', 'article')),

  -- Hard requirement #3. Not null, no default, no escape hatch: an annotation that cannot
  -- link back to its source is exactly the thing the bounty says must not exist.
  source_url  text not null,
  -- Denormalized from source_url so the landing page and the Phase 5 feed can show the
  -- publication's domain without parsing a URL in every render.
  source_host text not null,

  -- Article metadata. All nullable on purpose. A paywalled or JS-rendered article may
  -- yield none of them, and CHECKLIST.md §5 requires that to degrade gracefully rather
  -- than publish an empty clip or fail — so "we couldn't find the author" has to be a
  -- representable state, not an error.
  title        text,
  author_name  text,
  publication  text,
  published_at timestamptz,

  -- The clipped payload. For an article this is the user's text selection and nothing
  -- else — "only the selection, not the full page" is a checklist box.
  quote text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Publishing an empty clip is a checklist failure, so the database says so too. The
  -- panel disables Publish for the same condition; this is the copy that cannot be
  -- bypassed by anything holding a valid token.
  --
  -- Scoped to articles because a YouTube or podcast clip's payload is stored media, not
  -- text, and will get its own constraint in Phase 4.
  constraint annotations_article_needs_quote
    check (source_type <> 'article' or length(btrim(coalesce(quote, ''))) > 0)
);

comment on table public.annotations is
  'Published clips. Publicly readable; the landing page and feed read this table anonymously.';

create index annotations_created_at_idx on public.annotations (created_at desc);
create index annotations_author_id_idx on public.annotations (author_id);

alter table public.annotations enable row level security;

-- Readable by anyone, signed in or not. A verbatim copy of profiles_select_public, which
-- Phase 1 verified anonymously against the live project (HTTP 200 with only the anon key).
-- This is what makes an annotation landing page work for a logged-out visitor, which is
-- both a checklist box and the premise of sharing one at all.
create policy annotations_select_public
  on public.annotations for select
  using (true);

-- Unlike profiles, this table DOES need an insert policy. Profile rows are written by a
-- security-definer trigger, so 0001 deliberately leaves clients no way to forge one.
-- Annotations are written by the extension as the signed-in user, so the check has to be
-- here: you may only create rows that credit you.
create policy annotations_insert_own
  on public.annotations for insert
  with check ((select auth.uid()) = author_id);

create policy annotations_update_own
  on public.annotations for update
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy annotations_delete_own
  on public.annotations for delete
  using ((select auth.uid()) = author_id);

-- Timestamps are set by the database, never by the client, and this is a correctness
-- control rather than tidiness.
--
-- `created_at` has a default, but a default is only a default: PostgREST forwards whatever
-- columns the client sends, and RLS checks `author_id` alone. So a signed-in user could
-- insert a row with `created_at` set to the year 3000 and — once Phase 5 orders the feed
-- by `created_at desc`, which the index above already anticipates — pin their own
-- annotation to the top of everyone's feed permanently. Nothing else in the schema would
-- notice.
--
-- Overwriting on INSERT closes that. Carrying OLD.created_at forward on UPDATE closes the
-- same hole for an edit, which would otherwise let the row be back- or forward-dated after
-- the fact.
--
-- SECURITY INVOKER (the default) is correct here: the trigger needs no privileges the
-- writer lacks, and marking it DEFINER would hand every writer this function's rights for
-- no gain. `search_path` is still pinned — the body resolves `now()`, and an empty path
-- means a planted function cannot shadow it.
create function public.set_annotation_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if TG_OP = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger annotations_set_timestamps
  before insert or update on public.annotations
  for each row execute function public.set_annotation_timestamps();
