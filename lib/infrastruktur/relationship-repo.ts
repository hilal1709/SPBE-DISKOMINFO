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

export async function getApprovedInfrastrukturForLinking(actor: Actor, periodId: string): Promise<RelationshipItem[]> {
  const opdScope = can.lockedOpd(actor) || null;
  const { rows } = await db().query(
    `select i.id, i.code, i.name, i.status::text as status, coalesce(op.name, o.name) as opd_name
     from infrastructures i join opd o on o.id = i.opd_id
     left join opd_periods op on op.opd_id = o.id and op.period_id = i.period_id
     where i.period_id = $1 and i.status = 'approved' and ($2::uuid is null or i.opd_id = $2) order by i.code`,
    [periodId, opdScope]
  );
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, status: r.status as SubmissionStatus, opdName: r.opd_name }));
}

export async function updateInfrastrukturProbis(infraId: string, probisIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM infrastructure_process_businesses WHERE infrastructure_id = $1", [infraId]);
    if (probisIds.length > 0) {
      const values = probisIds.map((pid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO infrastructure_process_businesses (infrastructure_id, process_business_id) VALUES ${values}`, [infraId, ...probisIds]);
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

export async function updateInfrastrukturAplikasi(infraId: string, appIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM infrastructure_applications WHERE infrastructure_id = $1", [infraId]);
    if (appIds.length > 0) {
      const values = appIds.map((aid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO infrastructure_applications (infrastructure_id, application_id) VALUES ${values}`, [infraId, ...appIds]);
    }
    await client.query("COMMIT");
    return { linked: appIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateInfrastrukturData(infraId: string, dataIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM infrastructure_datasets WHERE infrastructure_id = $1", [infraId]);
    if (dataIds.length > 0) {
      const values = dataIds.map((did, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO infrastructure_datasets (infrastructure_id, dataset_id) VALUES ${values}`, [infraId, ...dataIds]);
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

export async function updateInfrastrukturLinks(infraId: string, relatedIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM infrastructure_links WHERE source_id = $1", [infraId]);
    if (relatedIds.length > 0) {
      const values = relatedIds.map((rid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO infrastructure_links (source_id, target_id) VALUES ${values}`, [infraId, ...relatedIds]);
    }
    await client.query("COMMIT");
    return { linked: relatedIds.length, unlinked: rowCount || 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
