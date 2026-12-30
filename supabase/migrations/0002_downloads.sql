-- People who fill in the short form before a download are stored in the same table, with intent 'download'.
alter table public.enquiries drop constraint if exists enquiries_intent_check;
alter table public.enquiries add constraint enquiries_intent_check check (intent in ('enquiry', 'pricing', 'site_visit', 'commercial', 'download'));
