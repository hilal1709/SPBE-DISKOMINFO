import type { PoolClient } from "pg";
import { cached, TAGS } from "@/lib/cache";
import { getDb } from "@/lib/db";
import { fallbackDirectory, opdBook, type OpdDirectory } from "./directory";
import type { Actor } from "@/lib/access";

/** Perangkat Daerah per periode (server saja). */

function db() {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi (DATABASE_URL).");
  return pool;
}

async function loadDirectory(): Promise<OpdDirectory> {
  const [base, periods] = await Promise.all([
    db().query<{ code: string; name: string; active: boolean }>(
      `select o.code, coalesce(op.name, o.name) as name, coalesce(op.active, o.active, true) as active
       from opd o
       left join opd_periods op on op.opd_id = o.id and op.period_id = (select id from architecture_periods where is_active order by start_year desc limit 1)`,
    ),
    db().query<{ code: string; period: string; name: string; active: boolean }>(
      `select o.code, ap.name as period, op.name, op.active
       from opd_periods op join opd o on o.id = op.opd_id join architecture_periods ap on ap.id = op.period_id`,
    ),
  ]);
  const baseBy = new Map(base.rows.map((o) => [o.code, o]));
  const byPeriod: OpdDirectory["byPeriod"] = {};
  for (const row of periods.rows) {
    const same = baseBy.get(row.code);
    if (same && same.name === row.name && same.active === row.active) continue;
    (byPeriod[row.period] ??= {})[row.code] = [row.name, row.active];
  }
  return { base: base.rows, byPeriod };
}

export const opdDirectory = cached(loadDirectory, "opd/repo:directory", [TAGS.reference]);

/** Direktori OPD; bila database tidak tersedia, pakai daftar contoh. */
export async function opdDirectorySafe(): Promise<OpdDirectory> {
  try {
    const directory = await opdDirectory();
    if (directory.base.length) return directory;
  } catch {
    // Database tidak tersedia: lanjut ke daftar contoh.
  }
  return fallbackDirectory;
}

export const opdBookSafe = async () => opdBook(await opdDirectorySafe());

export type OpdPeriodRow = { id: string; code: string; name: string; active: boolean; /** Jumlah isian OPD ini pada periode tersebut. */ records: number };

const RECORD_TABLES = ["process_businesses", "services", "datasets", "applications", "infrastructures", "security_activities", "roadmap_items", "gap_analyses"];

export async function listOpdPeriod(periodId: string): Promise<OpdPeriodRow[]> {
  const records = RECORD_TABLES.map((t) => `(select count(*) from ${t} t where t.opd_id = o.id and t.period_id = $1)`).join(" + ");
  const { rows } = await db().query<OpdPeriodRow>(
    `select o.id, o.code, coalesce(op.name, o.name) as name, coalesce(op.active, o.active, true) as active, (${records})::int as records
     from opd o left join opd_periods op on op.opd_id = o.id and op.period_id = $1
     order by coalesce(op.active, o.active, true) desc, 3`,
    [periodId],
  );
  return rows;
}

async function tx<T>(run: (client: PoolClient) => Promise<T>) {
  const client = await db().connect();
  try {
    await client.query("begin");
    const result = await run(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function assertFreeName(client: PoolClient, periodId: string, name: string, opdId: string | null) {
  const { rows } = await client.query(
    "select 1 from opd_periods where period_id = $1 and lower(name) = lower($2) and ($3::uuid is null or opd_id <> $3) limit 1",
    [periodId, name, opdId],
  );
  if (rows.length) throw new Error(`Nama “${name}” sudah dipakai Perangkat Daerah lain pada periode ini.`);
}

async function logOpdEvent(client: PoolClient, actor: Actor, periodId: string, opdId: string, code: string, recordName: string, event: string, note: string) {
  await client.query(
    `insert into validation_history (actor_id, actor_name, from_status, to_status, note, domain, record_code, record_name, record_opd_id, event)
     values ($1, $2, 'approved', 'approved', $3, 'opd', $4, $5, $6, $7)`,
    [actor.id, actor.name, `[opd_period:${periodId}] ${note}`, code, recordName, opdId, event],
  );
}

export type OpdHistoryRow = { id: string; code: string; name: string; event: string; note: string; actor: string; createdAt: string };

export async function listOpdHistory(periodId: string): Promise<OpdHistoryRow[]> {
  const { rows } = await db().query(
    `select id, record_code as code, record_name as name, event, note, coalesce(actor_name, 'Sistem') as actor, created_at as "createdAt"
     from validation_history where domain = 'opd' and left(note, length($1)) = $1 order by created_at desc limit 100`,
    [`[opd_period:${periodId}]`],
  );
  return rows as OpdHistoryRow[];
}

/** Ubah nama dan keberlakuan satu OPD pada satu periode, sekaligus menyimpan snapshot sebelum/sesudah. */
export function saveOpdPeriod(periodId: string, opdId: string, name: string, active: boolean, actor: Actor) {
  return tx(async (client) => {
    const { rows } = await client.query(
      `select o.code, coalesce(op.name, o.name) as name, coalesce(op.active, o.active, true) as active
       from opd o left join opd_periods op on op.opd_id=o.id and op.period_id=$1 where o.id=$2 for update of o`,
      [periodId, opdId],
    );
    if (!rows[0]) throw new Error("Perangkat Daerah atau periode tidak ditemukan.");
    await assertFreeName(client, periodId, name, opdId);
    const { rowCount } = await client.query(
      `insert into opd_periods (opd_id, period_id, name, active)
       select o.id, ap.id, $3, $4 from opd o, architecture_periods ap where o.id = $2 and ap.id = $1
       on conflict (opd_id, period_id) do update set name = excluded.name, active = excluded.active`,
      [periodId, opdId, name, active],
    );
    if (!rowCount) throw new Error("Perangkat Daerah atau periode tidak ditemukan.");
    await logOpdEvent(client, actor, periodId, opdId, rows[0].code, name, "opd_updated", `Perubahan: ${JSON.stringify({ sebelum: { name: rows[0].name, active: rows[0].active }, sesudah: { name, active } })}`);
  });
}

/** OPD baru: berlaku pada periode yang dipilih, tidak berlaku pada periode lain (bisa diaktifkan kemudian). */
export function createOpd(periodId: string, code: string, name: string, actor: Actor) {
  return tx(async (client) => {
    const taken = await client.query("select code from opd where code = $1 or lower(name) = lower($2)", [code, name]);
    if (taken.rows.length) throw new Error(taken.rows[0].code === code ? `Kode ${code} sudah dipakai.` : `Nama “${name}” sudah terdaftar.`);
    await assertFreeName(client, periodId, name, null);
    const { rows } = await client.query("insert into opd (code, name, active) values ($1, $2, true) returning id", [code, name]);
    const { rowCount } = await client.query(
      "insert into opd_periods (opd_id, period_id, name, active) select $1, ap.id, $2, ap.id = $3 from architecture_periods ap",
      [rows[0].id, name, periodId],
    );
    if (!rowCount) throw new Error("Periode tidak ditemukan.");
    await logOpdEvent(client, actor, periodId, rows[0].id, code, name, "opd_created", "Perangkat Daerah ditambahkan untuk periode ini.");
    return rows[0].id as string;
  });
}

/** Gabungkan identitas OPD pada satu periode; ID record dan seluruh riwayatnya tetap dipertahankan. */
export function mergeOpdPeriod(periodId: string, sourceId: string, targetId: string, actor: Actor) {
  if (sourceId === targetId) throw new Error("Pilih OPD tujuan yang berbeda.");
  const tables = [
    "process_businesses", "services", "datasets", "applications", "infrastructures", "security_activities", "roadmap_items", "gap_analyses",
  ] as const;
  return tx(async (client) => {
    const { rows } = await client.query(
      `select o.id, o.code, coalesce(op.name, o.name) as name, coalesce(op.active, o.active, true) as active
       from opd o left join opd_periods op on op.opd_id = o.id and op.period_id = $1
       where o.id = any($2::uuid[]) order by o.id for update of o`,
      [periodId, [sourceId, targetId]],
    );
    const source = rows.find((r) => r.id === sourceId);
    const target = rows.find((r) => r.id === targetId);
    if (!source || !target) throw new Error("OPD sumber atau tujuan tidak ditemukan.");
    if (!target.active) throw new Error("OPD tujuan harus berlaku pada periode ini.");

    const moved: Record<string, number> = {};
    for (const table of tables) {
      const result = await client.query(`update ${table} set opd_id = $1 where opd_id = $2 and period_id = $3`, [targetId, sourceId, periodId]);
      moved[table] = result.rowCount ?? 0;
    }
    await client.query(
      `insert into opd_periods (opd_id, period_id, name, active)
       values ($1, $2, $3, false)
       on conflict (opd_id, period_id) do update set active = false`,
      [sourceId, periodId, source.name],
    );
    await logOpdEvent(client, actor, periodId, sourceId, source.code, `${source.name} → ${target.name}`, "opd_merged", `OPD ${source.code} digabungkan ke ${target.code}. ${JSON.stringify(moved)}`);
    return { source: source.code as string, target: target.code as string, moved };
  });
}

/** Hapus tampilan OPD dari satu periode dengan menonaktifkannya; rekaman tetap tersimpan untuk histori. */
export function removeOpdPeriod(periodId: string, opdId: string, actor: Actor) {
  return tx(async (client) => {
    const { rows } = await client.query(
      `select o.code, coalesce(op.name, o.name) as name, coalesce(op.active, o.active, true) as active
       from opd o left join opd_periods op on op.opd_id=o.id and op.period_id=$1 where o.id=$2 for update of o`,
      [periodId, opdId],
    );
    if (!rows[0]) throw new Error("Perangkat Daerah tidak ditemukan.");
    let records = 0;
    for (const table of RECORD_TABLES) {
      const result = await client.query(`select count(*)::int as n from ${table} where opd_id=$1 and period_id=$2`, [opdId, periodId]);
      records += Number(result.rows[0].n);
    }
    await client.query(
      `insert into opd_periods (opd_id, period_id, name, active) values ($1,$2,$3,false)
       on conflict (opd_id, period_id) do update set active=false`,
      [opdId, periodId, rows[0].name],
    );
    await logOpdEvent(client, actor, periodId, opdId, rows[0].code, rows[0].name, "opd_removed", `OPD dinonaktifkan pada periode ini; ${records} rekaman dipertahankan.`);
    return { records };
  });
}

/** Periode kosong memulai semua OPD sebagai tidak berlaku; salinan memakai keadaan periode sumber. */
export async function inheritOpd(client: PoolClient, periodId: string, sourceId: string | null) {
  await client.query(
    `insert into opd_periods (opd_id, period_id, name, active)
     select o.id, $1, coalesce(prev.name, o.name), coalesce(prev.active, false)
     from opd o
     left join opd_periods prev on prev.opd_id = o.id and prev.period_id = $2
     on conflict do nothing`,
    [periodId, sourceId],
  );
}

/**
 * Tolak OPD yang tidak berlaku pada periode rekaman (formulir hanya menyembunyikannya). `keep` = OPD rekaman lama,
 * yang tetap boleh dipakai agar rekaman lama bisa disimpan ulang.
 */
export async function assertOpdBerlaku(opdCode: string, period: string, keep?: string | null) {
  const book = await opdBookSafe();
  if (!book.has(opdCode) || opdCode === keep) return;
  if (!book.list(period).some((o) => o.code === opdCode)) throw new Error(`Perangkat Daerah “${book.name(opdCode, period)}” tidak berlaku pada periode ${period}.`);
}
