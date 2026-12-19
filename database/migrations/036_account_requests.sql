-- Hanya persetujuan Superadmin yang menyalin pengajuan ke users.
create table account_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email))),
  name text not null,
  nip text,
  phone text not null,
  job_title text not null,
  opd_id uuid not null references opd(id),
  password_hash text,
  status text not null default 'unverified' check (status in ('unverified','submitted','approved','rejected')),
  created_at timestamptz not null default now(),
  code_hash text,
  attempts smallint not null default 0 check (attempts between 0 and 5),
  verified_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references users(id),
  assigned_role text check (assigned_role <> 'superadmin'),
  reason text,
  check ((status = 'unverified') = (verified_at is null)),
  check ((status = 'unverified') = (code_hash is not null)),
  check ((status in ('unverified','submitted')) = (password_hash is not null)),
  check ((status in ('approved','rejected')) = (reviewed_at is not null and reviewed_by is not null)),
  check ((status = 'approved') = (assigned_role is not null)),
  check ((status = 'rejected') = (reason is not null))
);

create unique index account_requests_open_email on account_requests(email)
  where status in ('unverified','submitted');
create index account_requests_status_created on account_requests(status, created_at);
alter table account_requests enable row level security;
