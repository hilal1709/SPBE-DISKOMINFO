-- Akun lama juga perlu membuktikan kepemilikan email pada login berikutnya.
alter table users
  add column email_verified_at timestamptz,
  add column email_code_hash text,
  add column email_code_sent_at timestamptz,
  add column email_code_attempts smallint not null default 0;

create function reset_email_verification() returns trigger language plpgsql as $$
begin
  if new.email is distinct from old.email then
    new.email_verified_at := null;
  end if;
  new.email_code_hash := null;
  new.email_code_sent_at := null;
  new.email_code_attempts := 0;
  return new;
end;
$$;

create trigger reset_email_verification
before update of email, password_hash, active on users
for each row when (new.email is distinct from old.email
  or new.password_hash is distinct from old.password_hash
  or new.active is distinct from old.active)
execute function reset_email_verification();
