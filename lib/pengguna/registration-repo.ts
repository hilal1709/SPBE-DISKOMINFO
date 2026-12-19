import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { registrationDigest, sendRegistrationCode } from "@/lib/security/email-verification";
import { clear, hit } from "@/lib/security/rate-limit";
import { hashPassword, type OpdOption } from "./repo";
import type { Registration, Decision } from "./registration-schema";

function db() {
  const pool = getDb();
  if (!pool) throw new Error("Database belum terhubung.");
  return pool;
}

const directory = `select o.id, o.code, coalesce(p.name,o.name) as name, coalesce(p.active,o.active,true) as active
  from opd o left join opd_periods p on p.opd_id=o.id and p.period_id=(
    select id from architecture_periods where is_active order by start_year desc limit 1)`;

export async function registrationOpds() {
  return (await db().query<OpdOption>(`select id,code,name from (${directory}) d where active order by name`)).rows;
}

export async function startRegistration(v: Registration, ip: string) {
  if (ip !== "unknown" && !(await hit(`signup:ip:${ip}`, { limit: 20, windowSec: 900 })).ok)
    return { error: "Terlalu banyak permintaan. Coba lagi dalam 15 menit." };
  const cooldown = `signup:cooldown:${v.email}`;
  if (!(await hit(cooldown, { limit: 1, windowSec: 60 })).ok)
    return { error: "Tunggu satu menit sebelum meminta kode baru." };
  if (!(await hit(`signup:send:${v.email}`, { limit: 5, windowSec: 3600 })).ok)
    return { error: "Batas kirim tercapai. Coba lagi dalam satu jam." };

  const { rowCount } = await db().query(
    `select 1 from (${directory}) d where id=$1 and active
     and not exists (select 1 from users where lower(email)=$2)
     and not exists (select 1 from account_requests where email=$2 and status='submitted')`,
    [v.opdId, v.email]);
  const unavailable = { error: "Pengajuan tidak tersedia. Periksa OPD, akun yang sudah terdaftar, atau pengajuan yang masih menunggu." };
  if (!rowCount) return unavailable;

  const id = randomUUID();
  const passwordHash = await hashPassword(v.password);
  let codeHash: string;
  try {
    codeHash = await sendRegistrationCode(v.email, id);
  } catch {
    await clear(cooldown);
    return { error: "Kode belum bisa dikirim. Periksa email Anda atau hubungi pengelola SPBE." };
  }
  // Kirim ulang mengganti id sekaligus kode. Form lama tidak dapat memverifikasi data baru.
  const saved = await db().query(
    `insert into account_requests (id,email,name,nip,phone,job_title,opd_id,password_hash,code_hash)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     on conflict (email) where status in ('unverified','submitted') do update set
       id=excluded.id, name=excluded.name, nip=excluded.nip, phone=excluded.phone, job_title=excluded.job_title,
       opd_id=excluded.opd_id, password_hash=excluded.password_hash, code_hash=excluded.code_hash, attempts=0, created_at=now()
     where account_requests.status='unverified'`,
    [id, v.email, v.name, v.nip || null, v.phone, v.jobTitle, v.opdId, passwordHash, codeHash]);
  if (!saved.rowCount) return unavailable;
  await db().query("delete from account_requests where status='unverified' and created_at < now() - interval '1 day'");
  return { id, email: v.email };
}

export async function verifyRegistration(id: string, code: string) {
  const result = await db().query<{ status: string }>(
    `update account_requests set attempts=attempts+1,
       status=case when code_hash=$2 then 'submitted' else status end,
       verified_at=case when code_hash=$2 then now() end,
       code_hash=case when code_hash<>$2 then code_hash end
     where id=$1 and status='unverified' and attempts<5 and created_at>now()-interval '10 minutes'
       and not exists (select 1 from users where lower(users.email)=account_requests.email)
     returning status`, [id, registrationDigest(id, code)]);
  return result.rows[0]?.status === "submitted";
}

export type AccountRequest = {
  id: string; email: string; name: string; nip: string | null; phone: string; jobTitle: string;
  opd: string; status: "submitted" | "approved" | "rejected"; verifiedAt: string;
  reason: string | null; role: string | null; reviewer: string | null;
};

export async function listAccountRequests() {
  const { rows } = await db().query<AccountRequest>(
    `select r.id,r.email,r.name,r.nip,r.phone,r.job_title as "jobTitle",d.name as opd,r.status,
            r.verified_at::text as "verifiedAt",r.reason,r.assigned_role as role,u.name as reviewer
     from account_requests r join (${directory}) d on d.id=r.opd_id
     left join users u on u.id=r.reviewed_by
     where r.status<>'unverified' order by r.verified_at desc`);
  return rows;
}

/** Kunci pengajuan sebelum membuat akun. Dua peninjau tidak dapat memutuskan pengajuan yang sama. */
export async function decideRegistration(input: Decision, reviewer: string) {
  const client = await db().connect();
  try {
    await client.query("begin");
    const { rows } = await client.query<{ email: string }>(
      `select email from account_requests where id=$1 and status='submitted' and verified_at is not null for update`,
      [input.id]);
    if (!rows[0]) throw new Error("Pengajuan tidak tersedia atau sudah diproses.");
    if (input.decision === "approve") {
      const inserted = await client.query(
        `insert into users(email,name,opd_id,role,password_hash,email_verified_at,active,must_change_password,password_changed_at)
         select r.email,r.name,r.opd_id,$2,r.password_hash,r.verified_at,true,false,now()
         from account_requests r join (${directory}) d on d.id=r.opd_id and d.active
         where r.id=$1 and $2<>'superadmin' and not exists (select 1 from users u where lower(u.email)=r.email)
         on conflict (email) do nothing`, [input.id, input.role]);
      if (!inserted.rowCount) throw new Error("Email sudah digunakan atau OPD tidak aktif. Periksa pengajuan kembali.");
    }
    await client.query(
      `update account_requests set status=$2, assigned_role=$3, reason=$4, reviewed_by=$5,
       reviewed_at=now(), password_hash=null where id=$1`,
      [input.id, input.decision === "approve" ? "approved" : "rejected",
        input.decision === "approve" ? input.role : null, input.decision === "reject" ? input.reason : null, reviewer]);
    await client.query("commit");
    return rows[0].email;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
