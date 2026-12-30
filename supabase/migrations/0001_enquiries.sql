-- Leads captured by the website. Only the server (service role) can write or read;
-- row level security is on with no policies, so the public anon key has no access.
create table if not exists public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  intent        text not null check (intent in ('enquiry', 'pricing', 'site_visit', 'commercial')),
  name          text not null check (char_length(name) between 2 and 80),
  phone         text not null check (char_length(phone) between 8 and 20),
  email         text check (char_length(email) <= 120),
  configuration text,
  floor         text,
  unit          text,
  visit_date    date,
  message       text check (char_length(message) <= 1000),
  consent       boolean not null check (consent),
  source_path   text,
  status        text not null default 'new'
);
create index if not exists enquiries_created_at_idx on public.enquiries (created_at desc);
alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon, authenticated;
