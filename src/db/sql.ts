/**
 * The back office schema as plain SQL. Every statement is idempotent, so it
 * runs safely on every cold start (see ready() in ./index.ts) and is also the
 * Supabase migration (scripts/db-sql.mjs writes it to supabase/migrations).
 * Keep it in step with ./schema.ts.
 *
 * Row level security is on for every table with no policies: Supabase's
 * public API keys can read nothing. The site connects as the database owner,
 * which bypasses RLS.
 */
export const SCHEMA_SQL = `
create table if not exists visitors (
  id text primary key,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  visits integer not null default 1
);

create table if not exists sessions (
  id text primary key,
  visitor_id text not null,
  site text not null default 'main',
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  seconds integer not null default 0,
  pages integer not null default 0,
  country text,
  region text,
  city text,
  lat double precision,
  lng double precision,
  ip text,
  device text,
  browser text,
  os text,
  referrer text,
  utm jsonb,
  landing text,
  "returning" boolean not null default false,
  alerted boolean not null default false,
  tg_msg_id bigint
);
alter table sessions add column if not exists tg_msg_id bigint;
alter table sessions add column if not exists ip text;
alter table sessions add column if not exists site text not null default 'main';
create index if not exists sessions_site_idx on sessions (site, started_at);
create index if not exists sessions_started_idx on sessions (started_at);

create table if not exists events (
  id serial primary key,
  session_id text not null,
  at timestamptz not null default now(),
  type text not null,
  path text,
  name text,
  detail text
);
create index if not exists events_session_idx on events (session_id);
create index if not exists events_at_idx on events (at);

create table if not exists messages (
  id serial primary key,
  at timestamptz not null default now(),
  kind text not null,
  name text not null,
  contact text not null,
  budget text,
  body text not null,
  brief text,
  session_id text,
  status text not null default 'new',
  notified boolean not null default false
);
create index if not exists messages_at_idx on messages (at);

create table if not exists settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- the Office: projects, tasks, leads, outreach, reading, workouts, grad school, notes
create table if not exists items (
  id serial primary key,
  kind text not null,
  title text not null,
  status text not null default '',
  priority integer not null default 0,
  due date,
  project_id integer,
  data jsonb not null default '{}'::jsonb,
  sort double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_kind_idx on items (kind, status);
create index if not exists items_due_idx on items (due);

create table if not exists item_events (
  id serial primary key,
  item_id integer not null,
  at timestamptz not null default now(),
  text text not null
);
create index if not exists item_events_item_idx on item_events (item_id, at);

create table if not exists login_attempts (
  id serial primary key,
  ip text,
  at timestamptz not null default now(),
  ok boolean not null default false
);
create index if not exists login_attempts_at_idx on login_attempts (at);

-- notes and selfies left by visitors in Aadam OS and on the phone; shown only once approved
create table if not exists guest_posts (
  id serial primary key,
  kind text not null,
  name text not null default '',
  body text not null default '',
  rating integer,
  image bytea,
  mime text,
  status text not null default 'pending',
  ip text,
  session_id text,
  created_at timestamptz not null default now()
);
create index if not exists guest_posts_status_idx on guest_posts (kind, status, created_at);

-- client house tours: what the Office knows about each house. Links, codes and comments stay in the homes app.
create table if not exists home_links (
  slug text primary key,
  lead_id integer,
  fee text not null default '',
  renews date,
  comments_read_at timestamptz,
  log jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- the Office's own notifications: the list, what has been read, and the devices that get them
create table if not exists notices (
  id serial primary key,
  at timestamptz not null default now(),
  kind text not null,
  site text not null default 'main',
  title text not null,
  body text not null default '',
  href text not null default '/office',
  tag text unique,
  read_at timestamptz
);
create index if not exists notices_unread_idx on notices (id) where read_at is null;

create table if not exists push_devices (
  id serial primary key,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  epoch text not null,
  created_at timestamptz not null default now()
);

alter table visitors enable row level security;
alter table sessions enable row level security;
alter table events enable row level security;
alter table messages enable row level security;
alter table settings enable row level security;
alter table items enable row level security;
alter table item_events enable row level security;
alter table login_attempts enable row level security;
alter table guest_posts enable row level security;
alter table home_links enable row level security;
alter table notices enable row level security;
alter table push_devices enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on visitors, sessions, events, messages, settings, items, item_events, login_attempts, guest_posts, home_links, notices, push_devices from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on visitors, sessions, events, messages, settings, items, item_events, login_attempts, guest_posts, home_links, notices, push_devices from authenticated;
  end if;
end $$;
`;
