-- =================================================================
-- Adv. Divya Toksiya Portfolio — Supabase Setup Script
-- Run this ONCE in: Supabase Dashboard -> SQL Editor -> New Query
-- =================================================================

-- 1. Create the single-row table storing live portfolio text/data
create table if not exists public.portfolio_content (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.portfolio_content enable row level security;

-- Drop old policies if re-running this script
drop policy if exists "Public can read portfolio content" on public.portfolio_content;
drop policy if exists "Authenticated admin can insert portfolio content" on public.portfolio_content;
drop policy if exists "Authenticated admin can update portfolio content" on public.portfolio_content;

-- Anyone visiting the website can READ the portfolio
create policy "Public can read portfolio content"
  on public.portfolio_content
  for select
  to anon, authenticated
  using (id = 'main');

-- Only signed-in admin accounts can INSERT or UPDATE
-- (Keep "Allow new users to sign up" turned OFF in Auth settings!)
create policy "Authenticated admin can insert portfolio content"
  on public.portfolio_content
  for insert
  to authenticated
  with check (id = 'main');

create policy "Authenticated admin can update portfolio content"
  on public.portfolio_content
  for update
  to authenticated
  using (id = 'main')
  with check (id = 'main');

-- 2. Create public Storage bucket for uploaded images (NOT inside DB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-media',
  'portfolio-media',
  true,
  10485760, -- 10 MB per image
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Drop old storage policies if re-running this script
drop policy if exists "Public can view portfolio media" on storage.objects;
drop policy if exists "Authenticated admin can upload portfolio media" on storage.objects;
drop policy if exists "Authenticated admin can update portfolio media" on storage.objects;
drop policy if exists "Authenticated admin can delete portfolio media" on storage.objects;

-- Anyone visiting the website can VIEW uploaded images
create policy "Public can view portfolio media"
  on storage.objects
  for select
  to public
  using (bucket_id = 'portfolio-media');

-- Only signed-in admin can UPLOAD, UPDATE, or DELETE images
create policy "Authenticated admin can upload portfolio media"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'portfolio-media');

create policy "Authenticated admin can update portfolio media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'portfolio-media')
  with check (bucket_id = 'portfolio-media');

create policy "Authenticated admin can delete portfolio media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'portfolio-media');

-- 3. Enquiry Inbox table (stores every consultation enquiry safely
--    even when WhatsApp is busy or closed)
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null default '',
  matter text not null default 'General Consultation',
  summary text not null default '',
  source text not null default 'form',
  status text not null default 'new' check (status in ('new', 'read', 'replied')),
  created_at timestamptz not null default now()
);

alter table public.enquiries enable row level security;

drop policy if exists "Public can submit enquiry" on public.enquiries;
drop policy if exists "Authenticated admin can read enquiries" on public.enquiries;
drop policy if exists "Authenticated admin can update enquiries" on public.enquiries;
drop policy if exists "Authenticated admin can delete enquiries" on public.enquiries;

-- Anyone visiting the website can SUBMIT an enquiry
create policy "Public can submit enquiry"
  on public.enquiries
  for insert
  to anon, authenticated
  with check (status = 'new');

-- Only signed-in admin can READ, UPDATE status, or DELETE enquiries
create policy "Authenticated admin can read enquiries"
  on public.enquiries
  for select
  to authenticated
  using (true);

create policy "Authenticated admin can update enquiries"
  on public.enquiries
  for update
  to authenticated
  using (true)
  with check (status in ('new', 'read', 'replied'));

create policy "Authenticated admin can delete enquiries"
  on public.enquiries
  for delete
  to authenticated
  using (true);

-- Refresh Supabase API schema cache immediately
notify pgrst, 'reload schema';
