import type { PoolClient } from "pg";
import { assertStillEditable } from "@/lib/cms/guards";
import { assertPeriodWritable, can, type Actor, type ReviewDomain } from "@/lib/permissions";
import type { SubmissionStatus } from "@/lib/types";

const targets: Record<ReviewDomain, { table: string; history: string; fk: string }> = {
  probis: { table: "process_businesses", history: "probis_reviews", fk: "process_business_id" },
  layanan: { table: "services", history: "validation_history", fk: "service_id" },
  data: { table: "datasets", history: "validation_history", fk: "dataset_id" },
  aplikasi: { table: "applications", history: "validation_history", fk: "application_id" },
  infrastruktur: { table: "infrastructures", history: "validation_history", fk: "infrastructure_id" },
  keamanan: { table: "security_activities", history: "validation_history", fk: "security_activity_id" },
};

/** Pemeriksaan ulang dalam transaksi. OPD, periode, atau status bisa berubah sejak halaman dibuka. */
export async function lockRecord(client: PoolClient, domain: ReviewDomain, id: string, actor: Actor, mode: "edit" | "review") {
  const { rows: [record] } = await client.query<{ status: SubmissionStatus; opdId: string; period: string }>(
    `select r.status::text as status, r.opd_id as "opdId", ap.name as period
     from ${targets[domain].table} r join architecture_periods ap on ap.id = r.period_id
     where r.id = $1 for update of r`,
    [id],
  );
  if (!record || !can.read(actor, record.opdId, record.period)) throw new Error("Rekaman tidak ditemukan.");
  assertPeriodWritable(actor, record.period);
  if (mode === "edit") assertStillEditable(actor, record);
  return record.status;
}

/** Kunci hanya pasangan kode dan periode yang akan diperiksa oleh impor. */
export async function lockImportRecords(client: PoolClient, domain: ReviewDomain, actor: Actor, input: { code?: string | null; period: string }[]) {
  type Existing = { id: string; code: string; period: string; status: SubmissionStatus; opd_id: string | null };
  const keyed = input.filter((r) => r.code);
  if (!keyed.length) return new Map<string, Existing>();
  const { rows } = await client.query<Existing>(
    `select r.id, r.code, r.status::text as status, r.opd_id, ap.name as period
     from ${targets[domain].table} r join architecture_periods ap on ap.id = r.period_id
     where (r.code, ap.name) in (select * from unnest($1::text[], $2::text[]))
       and ($3::uuid is null or r.opd_id = $3)
     order by r.id for update of r`,
    [keyed.map((r) => r.code), keyed.map((r) => r.period), can.lockedOpd(actor)],
  );
  return new Map(rows.map((r) => [`${r.code}|${r.period}`, r]));
}

/**
 * Hapus record dan catat log penghapusan dalam satu transaksi (B11). Riwayat lama tetap tersimpan karena FK riwayat
 * ON DELETE SET NULL dan snapshot nama/kode/OPD diisi trigger (migrasi 026).
 */
export async function deleteWithAudit(client: PoolClient, domain: ReviewDomain, id: string, actor: Actor) {
  const t = targets[domain];
  const status = await lockRecord(client, domain, id, actor, "edit");
  if (status === "approved") throw new Error("Record yang tayang harus ditarik dari portal dulu sebelum dihapus.");
  await client.query(
    `insert into ${t.history} (${t.fk}, actor_id, actor_name, from_status, to_status, note, event) values ($1, $2, $3, $4, $4, 'Dihapus', 'deleted')`,
    [id, actor.id, actor.name, status],
  );
  await client.query(`delete from ${t.table} where id = $1`, [id]);
}
