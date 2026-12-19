-- Reel Span Digital: public enquiry intake and private admin access.
-- Apply with Supabase CLI or the SQL editor before enabling the API route.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_type text not null check (enquiry_type in ('project', 'contact')),
  name text not null check (char_length(trim(name)) between 2 and 120),
  email text not null check (char_length(trim(email)) between 3 and 254),
  organisation text,
  telephone text,
  country text,
  service text,
  description text,
  existing_website text,
  objective text,
  budget text,
  timeline text,
  subject text,
  message text,
  privacy_consent boolean not null default false check (privacy_consent = true),
  status text not null default 'new' check (status in ('new', 'in_progress', 'responded', 'closed', 'spam')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enquiries_project_fields check (
    enquiry_type <> 'project'
    or (
      country is not null
      and service is not null
      and description is not null
      and objective is not null
      and budget is not null
      and timeline is not null
    )
  ),
  constraint enquiries_contact_fields check (
    enquiry_type <> 'contact'
    or (subject is not null and message is not null)
  )
);

create index if not exists enquiries_created_at_idx
  on public.enquiries (created_at desc);

create index if not exists enquiries_status_created_at_idx
  on public.enquiries (status, created_at desc);

create index if not exists enquiries_email_idx
  on public.enquiries (lower(email));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

alter table public.admin_users enable row level security;
alter table public.enquiries enable row level security;

drop policy if exists "Admins can read their own admin record" on public.admin_users;
create policy "Admins can read their own admin record"
  on public.admin_users for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Public can submit enquiries" on public.enquiries;
create policy "Public can submit enquiries"
  on public.enquiries for insert
  to anon, authenticated
  with check (
    privacy_consent = true
    and char_length(trim(name)) between 2 and 120
    and char_length(trim(email)) between 3 and 254
  );

drop policy if exists "Admins can read enquiries" on public.enquiries;
create policy "Admins can read enquiries"
  on public.enquiries for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admins can update enquiries" on public.enquiries;
create policy "Admins can update enquiries"
  on public.enquiries for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Deliberately no public SELECT, UPDATE, or DELETE policy.
-- Add admin identities explicitly to public.admin_users after creating their
-- Supabase Auth accounts. Never expose a service-role key in browser code.
