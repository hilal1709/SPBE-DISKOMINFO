/**
 * Layanan Relationship Repository
 * Scope 2 - Domain Integration
 */

import { getDb } from "@/lib/db";
import type { Actor } from "@/lib/access";
import { can } from "@/lib/permissions";
import type { SubmissionStatus } from "@/lib/types";

type RelationshipItem = {
  id: string;
  code: string;
  name: string;
  status: SubmissionStatus;
  opdName?: string;
};

function db() {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi");
  return pool;
}

export async function getApprovedLayananForLinking(actor: Actor, periodId: string): Promise<RelationshipItem[]> {
  const opdScope = can.lockedOpd(actor) || null;
  const { rows } = await db().query(
    `select s.id, s.code, s.name, s.status::text as status, coalesce(op.name, o.name) as opd_name
     from services s
     join opd o on o.id = s.opd_id
     left join opd_periods op on op.opd_id = o.id and op.period_id = s.period_id
     where s.period_id = $1 and s.status = 'approved' and ($2::uuid is null or s.opd_id = $2)
     order by s.code`,
    [periodId, opdScope]
  );
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, status: r.status as SubmissionStatus, opdName: r.opd_name }));
}

export async function updateLayananProbis(layananId: string, probisIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM service_process_businesses WHERE service_id = $1", [layananId]);
    if (probisIds.length > 0) {
      const values = probisIds.map((pid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO service_process_businesses (service_id, process_business_id) VALUES ${values}`, [layananId, ...probisIds]);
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

export async function updateLayananData(layananId: string, dataIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM dataset_services WHERE service_id = $1", [layananId]);
    if (dataIds.length > 0) {
      const values = dataIds.map((did, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO dataset_services (service_id, dataset_id) VALUES ${values}`, [layananId, ...dataIds]);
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

export async function updateLayananAplikasi(layananId: string, aplikasiIds: string[]): Promise<{ linked: number; unlinked: number }> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("DELETE FROM application_services WHERE service_id = $1", [layananId]);
    if (aplikasiIds.length > 0) {
      const values = aplikasiIds.map((aid, i) => `($1, $${i + 2})`).join(", ");
      await client.query(`INSERT INTO application_services (service_id, application_id) VALUES ${values}`, [layananId, ...aplikasiIds]);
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
