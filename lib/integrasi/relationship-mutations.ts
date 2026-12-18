import type { PoolClient } from "pg";
import type { Actor } from "@/lib/access";
import { can } from "@/lib/permissions";
import { getDb } from "@/lib/db";

type Domain = "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan";

const tables: Record<Domain, string> = {
  probis: "process_businesses",
  layanan: "services",
  data: "datasets",
  aplikasi: "applications",
  infrastruktur: "infrastructures",
  keamanan: "security_activities",
};

const links: Record<string, { table: string; owner: string; target: string; domain: Domain; symmetric?: boolean }> = {
  "probis:layanan": { table: "service_process_businesses", owner: "process_business_id", target: "service_id", domain: "layanan" },
  "probis:data": { table: "dataset_process_businesses", owner: "process_business_id", target: "dataset_id", domain: "data" },
  "probis:aplikasi": { table: "application_process_businesses", owner: "process_business_id", target: "application_id", domain: "aplikasi" },
  "probis:infrastruktur": { table: "infrastructure_process_businesses", owner: "process_business_id", target: "infrastructure_id", domain: "infrastruktur" },
  "layanan:probis": { table: "service_process_businesses", owner: "service_id", target: "process_business_id", domain: "probis" },
  "layanan:data": { table: "dataset_services", owner: "service_id", target: "dataset_id", domain: "data" },
  "layanan:aplikasi": { table: "application_services", owner: "service_id", target: "application_id", domain: "aplikasi" },
  "data:probis": { table: "dataset_process_businesses", owner: "dataset_id", target: "process_business_id", domain: "probis" },
  "data:layanan": { table: "dataset_services", owner: "dataset_id", target: "service_id", domain: "layanan" },
  "data:aplikasi": { table: "application_datasets", owner: "dataset_id", target: "application_id", domain: "aplikasi" },
  "aplikasi:probis": { table: "application_process_businesses", owner: "application_id", target: "process_business_id", domain: "probis" },
  "aplikasi:layanan": { table: "application_services", owner: "application_id", target: "service_id", domain: "layanan" },
  "aplikasi:data": { table: "application_datasets", owner: "application_id", target: "dataset_id", domain: "data" },
  "aplikasi:infrastruktur": { table: "infrastructure_applications", owner: "application_id", target: "infrastructure_id", domain: "infrastruktur" },
  "infrastruktur:probis": { table: "infrastructure_process_businesses", owner: "infrastructure_id", target: "process_business_id", domain: "probis" },
  "infrastruktur:aplikasi": { table: "infrastructure_applications", owner: "infrastructure_id", target: "application_id", domain: "aplikasi" },
  "infrastruktur:data": { table: "infrastructure_datasets", owner: "infrastructure_id", target: "dataset_id", domain: "data" },
  "infrastruktur:infrastruktur": { table: "infrastructure_links", owner: "source_id", target: "target_id", domain: "infrastruktur" },
};

async function transact<T>(run: (client: PoolClient) => Promise<T>) {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi.");
  const client = await pool.connect();
  try {
    await client.query("begin");
    const value = await run(client);
    await client.query("commit");
    return value;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/** Ganti satu kumpulan relasi tervalidasi, setelah izin record, periode, OPD, dan target dicek dalam transaksi. */
export function updateDomainRelationship(actor: Actor, recordDomain: Domain, recordId: string, key: string, rawIds: string[]) {
  const link = links[`${recordDomain}:${key}`];
  if (!link) throw new Error("Hubungan antar-domain tidak dikenal.");
  const ids = [...new Set(rawIds)];
  if (ids.length > 200) throw new Error("Maksimal 200 hubungan dapat disimpan sekaligus.");

  return transact(async (client) => {
    const { rows } = await client.query(
      `select r.id, r.opd_id, r.status, r.period_id, ap.name as period
       from ${tables[recordDomain]} r join architecture_periods ap on ap.id = r.period_id where r.id = $1 for update of r`,
      [recordId],
    );
    const source = rows[0];
    if (!source || !can.read(actor, source.opd_id, source.period)) throw new Error("Record tidak ditemukan.");
    if (!can.edit(actor, { status: source.status, opdId: source.opd_id, period: source.period })) {
      throw new Error("Anda tidak memiliki akses untuk mengubah hubungan record ini.");
    }

    if (recordDomain === "infrastruktur" && key === "infrastruktur" && ids.includes(recordId)) {
      throw new Error("Komponen infrastruktur tidak dapat dihubungkan ke dirinya sendiri.");
    }
    const opd = can.lockedOpd(actor);
    if (ids.length) {
      const found = await client.query(
        `select id from ${tables[link.domain]} where id = any($1::uuid[]) and period_id = $2 and status = 'approved'
           and ($3::uuid is null or opd_id = $3) order by id for share`,
        [ids, source.period_id, opd],
      );
      if (found.rowCount !== ids.length) throw new Error("Sebagian record tujuan tidak tersedia, tidak tervalidasi, di luar cakupan OPD, atau berbeda periode.");
    }

    // Pertahankan tautan di luar cakupan dan tujuan yang belum dapat dipilih.
    const removed = await client.query(
      `delete from ${link.table} j using ${tables[link.domain]} t
       where j.${link.owner} = $1 and j.${link.target} = t.id and t.period_id = $2
         and t.status = 'approved' and ($3::uuid is null or t.opd_id = $3)`,
      [recordId, source.period_id, opd],
    );
    if (ids.length) {
      const tuples = ids.map((_, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`insert into ${link.table} (${link.owner}, ${link.target}) values ${tuples}`, [recordId, ...ids]);
    }
    return { linked: ids.length, unlinked: removed.rowCount ?? 0 };
  });
}
