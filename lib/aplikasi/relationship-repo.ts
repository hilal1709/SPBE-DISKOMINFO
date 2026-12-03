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

export async function getApprovedAplikasiForLinking(actor: Actor, periodId: string): Promise<RelationshipItem[]> {
  const opdScope = can.lockedOpd(actor) || null;
  const { rows } = await db().query(
    `select a.id, a.code, a.name, a.status::text as status, coalesce(op.name, o.name) as opd_name
     from applications a join opd o on o.id = a.opd_id
     left join opd_periods op on op.opd_id = o.id and op.period_id = a.period_id
     where a.period_id = $1 and a.status = 'approved' and ($2::uuid is null or a.opd_id = $2) order by a.code`,
    [periodId, opdScope]
  );
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, status: r.status as SubmissionStatus, opdName: r.opd_name }));
}

export async function updateAplikasiProbis(appId: string, probisIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM application_process_businesses WHERE application_id = $1", [appId]);
    if (probisIds.length > 0) {
      const values = probisIds.map((pid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO application_process_businesses (application_id, process_business_id) VALUES ${values}`, [appId, ...probisIds]);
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

export async function updateAplikasiLayanan(appId: string, layananIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM application_services WHERE application_id = $1", [appId]);
    if (layananIds.length > 0) {
      const values = layananIds.map((lid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO application_services (application_id, service_id) VALUES ${values}`, [appId, ...layananIds]);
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

export async function updateAplikasiData(appId: string, dataIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM application_datasets WHERE application_id = $1", [appId]);
    if (dataIds.length > 0) {
      const values = dataIds.map((did, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO application_datasets (application_id, dataset_id) VALUES ${values}`, [appId, ...dataIds]);
    }
    await client.query("COMMIT");
    return { linked: dataIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateAplikasiInfrastruktur(appId: string, infraIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM infrastructure_applications WHERE application_id = $1", [appId]);
    if (infraIds.length > 0) {
      const values = infraIds.map((iid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO infrastructure_applications (application_id, infrastructure_id) VALUES ${values}`, [appId, ...infraIds]);
    }
    await client.query("COMMIT");
    return { linked: infraIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
