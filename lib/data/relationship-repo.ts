import { getDb } from "@/lib/db";
import type { Actor } from "@/lib/access";
import { can } from "@/lib/permissions";
import type { SubmissionStatus } from "@/lib/types";

type RelationshipItem = { id: string; code: string; name: string; status: SubmissionStatus; opdName?: string };

function db() {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi");
  return pool;
}

export async function getApprovedDataForLinking(actor: Actor, periodId: string): Promise<RelationshipItem[]> {
  const opdScope = can.lockedOpd(actor) || null;
  const { rows } = await db().query(
    `select d.id, d.code, d.name, d.status::text as status, coalesce(op.name, o.name) as opd_name
     from datasets d join opd o on o.id = d.opd_id
     left join opd_periods op on op.opd_id = o.id and op.period_id = d.period_id
     where d.period_id = $1 and d.status = 'approved' and ($2::uuid is null or d.opd_id = $2) order by d.code`,
    [periodId, opdScope]
  );
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, status: r.status as SubmissionStatus, opdName: r.opd_name }));
}

export async function updateDataProbis(dataId: string, probisIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM dataset_process_businesses WHERE dataset_id = $1", [dataId]);
    if (probisIds.length > 0) {
      const values = probisIds.map((pid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO dataset_process_businesses (dataset_id, process_business_id) VALUES ${values}`, [dataId, ...probisIds]);
    }
    await client.query("COMMIT");
    return { linked: probisIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateDataLayanan(dataId: string, layananIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM dataset_services WHERE dataset_id = $1", [dataId]);
    if (layananIds.length > 0) {
      const values = layananIds.map((lid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO dataset_services (dataset_id, service_id) VALUES ${values}`, [dataId, ...layananIds]);
    }
    await client.query("COMMIT");
    return { linked: layananIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateDataAplikasi(dataId: string, aplikasiIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM application_datasets WHERE dataset_id = $1", [dataId]);
    if (aplikasiIds.length > 0) {
      const values = aplikasiIds.map((aid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO application_datasets (dataset_id, application_id) VALUES ${values}`, [dataId, ...aplikasiIds]);
    }
    await client.query("COMMIT");
    return { linked: aplikasiIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
