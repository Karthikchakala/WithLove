-- Personal events app: core schema.
-- Only the server (Supabase secret key) reads or writes these tables. RLS is on
-- with no policies, so the browser-facing roles can see nothing.

create type event_kind as enum (
  'birthday', 'letter', 'memory', 'special_day', 'festival', 'anniversary', 'other'
);
-- 'forwarded' is set by hand, after the owner has passed the link on.
create type card_status as enum ('draft', 'ready', 'forwarded', 'archived');
create type note_kind as enum ('joke', 'memory', 'trait', 'avoid');

create table friends (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) > 0),
  nickname      text,
  tier          smallint not null default 2 check (tier between 1 and 3),
  relationship  text,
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

-- One row per thing on the calendar. The kind decides who it is for and which date fields apply:
--   birthday     one friend; year = birth year, optional; always yearly
--   anniversary  one friend, optional partner; year = start year, optional; always yearly
--   special_day  one friend; yearly or one-time
--   letter       one friend; one-time; date optional ("whenever I choose to send it")
--   memory       any number of friends; one-time; date optional
--   festival     any number of friends; one-time, because dates like Diwali move every year
--   other        any number of friends; yearly or one-time
create table events (
  id                 uuid primary key default gen_random_uuid(),
  kind               event_kind not null,
  title              text not null check (length(trim(title)) > 0),
  month              smallint check (month between 1 and 12),
  day                smallint,
  year               smallint check (year between 1900 and 2200),
  repeats_yearly     boolean not null,
  friend_id          uuid references friends on delete cascade,
  partner_friend_id  uuid references friends on delete set null,
  partner_name       text,
  -- 0 = on the day, 1 = the day before. Empty = no reminders.
  remind_days_before smallint[] not null default '{1,0}'
    check (remind_days_before <@ '{0,1,2,3,7,14}'::smallint[]),
  created_at         timestamptz not null default now(),

  unique (id, kind),
  constraint events_real_date check (
    (month is null) = (day is null)
    and (month is null or day between 1 and case
      when month in (4, 6, 9, 11) then 30
      when month = 2 then case
        when year is null or (year % 4 = 0 and (year % 100 <> 0 or year % 400 = 0)) then 29
        else 28 end
      else 31 end)
  ),
  constraint events_date_present check (
    case when month is null then kind in ('letter', 'memory') and year is null and not repeats_yearly
    else repeats_yearly or year is not null end
  ),
  constraint events_fields_match_kind check (
    (friend_id is not null) = (kind in ('birthday', 'anniversary', 'special_day', 'letter'))
    and (kind = 'anniversary' or (partner_friend_id is null and partner_name is null))
    and (partner_friend_id is null or partner_friend_id <> friend_id)
    and case
      when kind in ('birthday', 'anniversary') then repeats_yearly
      when kind in ('letter', 'memory', 'festival') then not repeats_yearly
      else true end
  )
);
create unique index one_birthday_per_friend on events (friend_id) where kind = 'birthday';

-- Who a memory, festival or other event is for. Each person still gets their own link.
create table event_recipients (
  event_id    uuid not null,
  event_kind  event_kind not null check (event_kind in ('memory', 'festival', 'other')),
  friend_id   uuid not null references friends on delete cascade,
  primary key (event_id, friend_id),
  foreign key (event_id, event_kind) references events (id, kind) on delete cascade
);

-- One private page for one person, for one occurrence of an event.
create table cards (
  id                 uuid primary key default gen_random_uuid(),
  event_id           uuid not null,
  event_kind         event_kind not null,
  friend_id          uuid not null references friends on delete cascade,
  year               smallint not null,
  -- The real calendar date this year (29 February becomes 28 February when needed).
  occurs_on          date,
  template_id        text,
  template_snapshot  jsonb,
  content            jsonb not null default '{}',
  track              jsonb,
  token              text not null unique check (length(token) >= 22),
  status             card_status not null default 'draft',
  forwarded_at       timestamptz,
  first_opened_at    timestamptz,
  revoked_at         timestamptz,
  created_at         timestamptz not null default now(),

  -- Keeps event_kind honest: it must match the event it points at.
  foreign key (event_id, event_kind) references events (id, kind) on delete cascade,
  constraint one_card_per_person_per_event_year unique (event_id, friend_id, year),
  constraint cards_date_matches_year check (extract(year from occurs_on) = year),
  constraint cards_date_present check (occurs_on is not null or event_kind in ('letter', 'memory')),
  constraint cards_template_before_ready check (
    status = 'draft' or (template_id is not null and template_snapshot is not null)
  )
);
-- The promise of the app: a friend never gets the same birthday template twice.
create unique index birthday_template_never_repeats
  on cards (friend_id, template_id) where event_kind = 'birthday';
create index on cards (occurs_on) where revoked_at is null;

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

-- Reminder emails to the owner. Nothing is ever sent to friends.
-- The row is written before sending, so a retried job cannot remind twice.
create table reminders (
  card_id      uuid not null references cards on delete cascade,
  days_before  smallint not null,
  attempts     smallint not null default 1,
  sent_at      timestamptz,
  error        text,
  created_at   timestamptz not null default now(),
  primary key (card_id, days_before)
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
alter table event_recipients enable row level security;
alter table cards        enable row level security;
alter table media        enable row level security;
alter table card_media   enable row level security;
alter table reminders    enable row level security;
alter table ai_drafts    enable row level security;

revoke all on friends, friend_notes, events, event_recipients, cards, media, card_media, reminders, ai_drafts
  from anon, authenticated;
