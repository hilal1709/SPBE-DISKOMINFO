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

export async function getApprovedKeamananForLinking(actor: Actor, periodId: string): Promise<RelationshipItem[]> {
  const opdScope = can.lockedOpd(actor) || null;
  const { rows } = await db().query(
    `select k.id, k.code, k.name, k.status::text as status, coalesce(op.name, o.name) as opd_name
     from security_activities k join opd o on o.id = k.opd_id
     left join opd_periods op on op.opd_id = o.id and op.period_id = k.period_id
     where k.period_id = $1 and k.status = 'approved' and ($2::uuid is null or k.opd_id = $2) order by k.code`,
    [periodId, opdScope]
  );
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, status: r.status as SubmissionStatus, opdName: r.opd_name }));
}
