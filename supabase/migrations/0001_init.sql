-- Personal events app: core schema.
-- Only the server (Supabase secret key) reads or writes these tables. RLS is on
-- with no policies, so the browser-facing roles can see nothing.

create type event_kind as enum ('birthday', 'anniversary', 'function');
create type function_type as enum ('festival', 'celebration', 'other');
create type card_format as enum ('surprise', 'letter', 'scrapbook');
create type card_status as enum ('draft', 'ready', 'sent', 'archived');
create type delivery_channel as enum ('email', 'whatsapp', 'instagram', 'link');
create type delivery_status as enum ('pending', 'sending', 'sent', 'failed');
create type note_kind as enum ('joke', 'memory', 'trait', 'avoid');

create table friends (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) > 0),
  nickname      text,
  tier          smallint not null default 2 check (tier between 1 and 3),
  relationship  text,
  timezone      text not null default 'Asia/Kolkata',
  phone_e164    text check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email         text,
  instagram     text,
  language      text,
  archived_at   timestamptz,
  created_at    timestamptz not null default now()
);

create table friend_notes (
  id          uuid primary key default gen_random_uuid(),
  friend_id   uuid not null references friends on delete cascade,
  kind        note_kind not null,
  body        text not null,
  ai_allowed  boolean not null default true,
  created_at  timestamptz not null default now()
);
create index on friend_notes (friend_id);

-- One row per thing worth celebrating. The kind decides which fields apply:
--   birthday     friend_id; year = birth year, optional; always yearly
--   anniversary  friend_id, optional partner; year = start year, optional; always yearly
--   function     function_type; one-off dates need a year (Diwali moves every year)
create table events (
  id                 uuid primary key default gen_random_uuid(),
  kind               event_kind not null,
  function_type      function_type,
  title              text not null check (length(trim(title)) > 0),
  month              smallint not null check (month between 1 and 12),
  day                smallint not null,
  year               smallint check (year between 1900 and 2200),
  repeats_yearly     boolean not null,
  friend_id          uuid references friends on delete cascade,
  partner_friend_id  uuid references friends on delete set null,
  partner_name       text,
  created_at         timestamptz not null default now(),

  unique (id, kind),
  constraint events_real_date check (
    day between 1 and case
      when month in (4, 6, 9, 11) then 30
      when month = 2 then case
        when year is null or (year % 4 = 0 and (year % 100 <> 0 or year % 400 = 0)) then 29
        else 28 end
      else 31 end
  ),
  constraint events_fields_match_kind check (
    case kind
      when 'birthday' then friend_id is not null and function_type is null and repeats_yearly
        and partner_friend_id is null and partner_name is null
      when 'anniversary' then friend_id is not null and function_type is null and repeats_yearly
        and partner_friend_id is distinct from friend_id
      when 'function' then function_type is not null and friend_id is null
        and partner_friend_id is null and partner_name is null
        and (repeats_yearly or year is not null)
    end
  )
);
create unique index one_birthday_per_friend on events (friend_id) where kind = 'birthday';
create index on events (month, day);

create table cards (
  id                 uuid primary key default gen_random_uuid(),
  event_id           uuid not null,
  event_kind         event_kind not null,
  friend_id          uuid not null references friends on delete cascade,
  year               smallint not null,
  format             card_format not null default 'surprise',
  template_id        text,
  template_snapshot  jsonb,
  content            jsonb not null default '{}',
  track              jsonb,
  token              text not null unique check (length(token) >= 22),
  status             card_status not null default 'draft',
  send_at            timestamptz,
  first_opened_at    timestamptz,
  revoked_at         timestamptz,
  created_at         timestamptz not null default now(),

  -- Keeps event_kind honest: it must match the event it points at.
  foreign key (event_id, event_kind) references events (id, kind) on delete cascade,
  constraint one_card_per_person_per_event_year unique (event_id, friend_id, year),
  constraint cards_template_before_ready check (
    status = 'draft' or format <> 'surprise'
    or (template_id is not null and template_snapshot is not null)
  )
);
-- The promise of the app: a friend never gets the same birthday template twice.
create unique index birthday_template_never_repeats
  on cards (friend_id, template_id) where event_kind = 'birthday';
create index on cards (send_at) where status = 'ready';

create table media (
  id             uuid primary key default gen_random_uuid(),
  friend_id      uuid references friends on delete set null,
  storage_path   text not null unique,
  drive_file_id  text,
  width          integer not null check (width > 0),
  height         integer not null check (height > 0),
  caption        text,
  created_at     timestamptz not null default now()
);

create table card_media (
  card_id   uuid not null references cards on delete cascade,
  media_id  uuid not null references media on delete cascade,
  position  smallint not null,
  primary key (card_id, media_id)
);

-- Written before sending, so a retried job cannot email someone twice.
create table deliveries (
  id        uuid primary key default gen_random_uuid(),
  card_id   uuid not null references cards on delete cascade,
  channel   delivery_channel not null,
  status    delivery_status not null default 'pending',
  attempts  smallint not null default 0,
  sent_at   timestamptz,
  error     text,
  unique (card_id, channel)
);

create table ai_drafts (
  id              uuid primary key default gen_random_uuid(),
  card_id         uuid not null references cards on delete cascade,
  tone            text not null,
  prompt_version  text not null,
  output          text not null,
  chosen          boolean not null default false,
  created_at      timestamptz not null default now()
);

alter table friends      enable row level security;
alter table friend_notes enable row level security;
alter table events       enable row level security;
alter table cards        enable row level security;
alter table media        enable row level security;
alter table card_media   enable row level security;
alter table deliveries   enable row level security;
alter table ai_drafts    enable row level security;

revoke all on friends, friend_notes, events, cards, media, card_media, deliveries, ai_drafts
  from anon, authenticated;
