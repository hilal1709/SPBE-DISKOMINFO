import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { assertPeriodWritable, can, type Actor } from "@/lib/permissions";
import { getDb } from "@/lib/db";
import { usedCodesSql } from "@/lib/cms/codes";
import type { RencanaIndicator, RencanaLink, RencanaRecord } from "@/lib/types";
import { copyLinks, LINKS_SQL, saveLinks } from "./links";
import type { Muatan, RencanaStatus } from "./muatan";
import type { IndicatorValues, RencanaValues } from "./schema";
import { cached, TAGS } from "@/lib/cache";
import { codeSequence, importBatch, insertMany, type ImportBatch } from "@/lib/cms/batch";

/**
 * Akses data CMS Peta Rencana (server saja). Dikelola langsung oleh Diskominfo (Admin Operator) tanpa alur verifikasi:
 * kegiatan tersimpan langsung tayang, `status` adalah status pelaksanaan.
 */

function db() {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi (DATABASE_URL).");
  return pool;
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

const SELECT = `
  select r.id, r.code, r.name, r.year, r.sasaran, r.inisiatif, r.muatan, r.program, r.target, r.jumlah::float as jumlah, r.satuan,
         r.status, r.realisasi, r.evaluation_note, r.source, r.source_ref, src.code as deferred_from,
         o.code as opd_code, coalesce(op.name, o.name) as opd_name, o.id as opd_id, ap.name as period, r.updated_at, r.is_sample,
         ${LINKS_SQL}
  from roadmap_items r
  join opd o on o.id = r.opd_id
  left join opd_periods op on op.opd_id = o.id and op.period_id = r.period_id
  join architecture_periods ap on ap.id = r.period_id
  left join roadmap_items src on src.id = r.deferred_from`;

type Row = Record<string, string | null> & { year: number; jumlah: number; updated_at: Date; is_sample: boolean; tautan: RencanaLink[] };

const toRecord = (r: Row): RencanaRecord => ({
  id: r.id!,
  code: r.code!,
  name: r.name!,
  year: r.year,
  sasaran: r.sasaran!,
  inisiatif: r.inisiatif,
  muatan: r.muatan as Muatan,
  program: r.program,
  target: r.target,
  jumlah: r.jumlah,
  satuan: r.satuan!,
  status: r.status as RencanaStatus,
  realisasi: r.realisasi,
  evaluasi: r.evaluation_note,
  source: r.source as RencanaRecord["source"],
  sourceRef: r.source_ref,
  deferredFrom: r.deferred_from,
  opdId: r.opd_id!,
  opdCode: r.opd_code!,
  opdName: r.opd_name!,
  period: r.period ?? "",
  updatedAt: r.updated_at.toISOString(),
  isSample: r.is_sample,
  tautan: r.tautan ?? [],
});

async function loadListRencana(period: string | null) {
  const { rows } = await db().query<Row>(`${SELECT} where ($1::text is null or ap.name = $1) order by ap.start_year desc, r.year, r.code`, [period]);
  return rows.map(toRecord);
}

export async function getRencana(id: string) {
  const { rows } = await db().query<Row>(`${SELECT} where r.id = $1`, [id]);
  return rows[0] ? toRecord(rows[0]) : null;
}

export type RencanaHistoryRow = { id: string; event: string; note: string; actor: string; createdAt: string };

export async function rencanaHistory(id: string): Promise<RencanaHistoryRow[]> {
  const { rows } = await db().query(
    `select h.id, h.event, h.note, coalesce(h.actor_name, 'Sistem') as actor, h.created_at as "createdAt"
     from validation_history h
     where h.domain='peta-rencana' and left(h.note, length($1::text)) = $1::text
     order by h.created_at desc limit 50`,
    [`[rencana_id:${id}]`],
  );
  return rows as RencanaHistoryRow[];
}

/** Ringkasan beranda CMS: jumlah per status dalam cakupan periode dan perubahan terbaru. */
async function loadRencanaSummary(period: string | null) {
  const [counts, flags, recent] = await Promise.all([
    db().query(
      "select r.status, count(*)::int as n from roadmap_items r join architecture_periods ap on ap.id = r.period_id where ($1::text is null or ap.name = $1) group by 1", [period],
    ),
    db().query("select count(*) filter (where is_sample)::int as samples from roadmap_items where ($1::text is null or period_id = (select id from architecture_periods where name = $1))", [period]),
    db().query("select r.id, r.name, r.status, r.updated_at, u.name as actor_name from roadmap_items r left join users u on u.id = coalesce(r.updated_by, r.created_by) where ($1::text is null or r.period_id = (select id from architecture_periods where name = $1)) order by r.updated_at desc limit 8", [period]),
  ]);
  return {
    samples: flags.rows[0].samples as number,
    counts: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])) as Partial<Record<RencanaStatus, number>>,
    recent: recent.rows.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      actorName: r.actor_name as string | null,
      status: r.status as RencanaStatus,
      createdAt: (r.updated_at as Date).toISOString(),
    })),
  };
}

async function ids(client: PoolClient, actor: Actor, v: Pick<RencanaValues, "opd" | "period">, batch?: ImportBatch) {
  const read = batch?.lookup ?? ((sql: string, params: unknown[]) => client.query(sql, params));
  const { rows } = await read("select (select id from opd where code = $1) as opd_id, (select id from architecture_periods where name = $2) as period_id", [v.opd, v.period]);
  if (!rows[0].opd_id) throw new Error("Perangkat daerah tidak ditemukan.");
  if (!rows[0].period_id) throw new Error(`Periode “${v.period}” belum terdaftar. Tambahkan di Pengaturan › Periode Arsitektur.`);
  if (!can.read(actor, rows[0].opd_id, v.period)) throw new Error("OPD tujuan di luar cakupan akun Anda.");
  assertPeriodWritable(actor, v.period);
  return { opd_id: rows[0].opd_id as string, period_id: rows[0].period_id as string };
}

/** ID kegiatan otomatis: GSK-PRN {singkatan muatan}.{urutan 3 digit}. */
async function nextCode(client: PoolClient, muatan: Muatan, batch?: ImportBatch) {
  const { rows: found } = await client.query("select abbr from muatan where key = $1", [muatan]);
  if (!found[0]) throw new Error("Muatan tidak ditemukan.");
  const prefix = `GSK-PRN ${found[0].abbr}.`;
  if (batch) return batch.code(prefix, 3);
  const { rows } = await client.query(usedCodesSql("roadmap_items"), [`${prefix}%`]);
  const max = rows.reduce((m, r) => Math.max(m, Number(String(r.code).slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

/** Kolom isian (urutan sama dengan $2…$16 di UPDATE). */
const columns = (v: RencanaValues) => [v.name, v.year, v.sasaran, v.inisiatif, v.muatan, v.program, v.target, v.jumlah, v.satuan, v.status, v.realisasi, v.evaluasi, v.source, v.sourceRef];
const COLS = "name, year, sasaran, inisiatif, muatan, program, target, jumlah, satuan, status, realisasi, evaluation_note, source, source_ref";
const N = COLS.split(", ").length;

export async function insertRencana(client: PoolClient, v: RencanaValues, actor: Actor, extra: { code?: string; deferredFrom?: string; sample?: boolean } = {}, batch?: ImportBatch) {
  const ref = await ids(client, actor, v, batch);
  const code = extra.code || (await nextCode(client, v.muatan, batch));
  const values = [code, ...columns(v), ref.opd_id, ref.period_id, actor.id, extra.deferredFrom ?? null, extra.sample ?? false];
  const { rows } = await client.query(
    `insert into roadmap_items (code, ${COLS}, opd_id, period_id, created_by, deferred_from, is_sample)
     values (${values.map((_, i) => `$${i + 1}`).join(",")}) returning id`,
    values,
  );
  if (v.tautan?.length) await saveLinks(client, rows[0].id, v.tautan);
  await logRencanaChange(client, actor, { id: rows[0].id, code, name: v.name, opdId: ref.opd_id, periodId: ref.period_id }, "created", createdDetail(v));
  return rows[0].id as string;
}

const HISTORY = ["actor_id", "actor_name", "from_status", "to_status", "note", "domain", "record_code", "record_name", "record_opd_id", "event"] as const;
type HistoryRecord = { id: string; code: string; name: string; opdId: string; periodId: string };

/** Satu baris riwayat, urutannya mengikuti HISTORY. */
const historyRow = (actor: Actor, record: HistoryRecord, event: string, detail: unknown) => [
  actor.id, actor.name, "approved", "approved", `[rencana_id:${record.id}][rencana_period:${record.periodId}] ${JSON.stringify(detail)}`, "peta-rencana", record.code, record.name, record.opdId, event,
];

const createdDetail = (v: RencanaValues) => ({ year: v.year, muatan: v.muatan, sasaran: v.sasaran, opd: v.opd, period: v.period, source: v.source, sourceRef: v.sourceRef, priorityBasis: v.evaluasi });

async function logRencanaChange(client: PoolClient, actor: Actor, record: HistoryRecord, event: string, detail: unknown) {
  await insertMany(client, "validation_history", HISTORY, [historyRow(actor, record, event, detail)]);
}

/**
 * Sisipkan banyak kegiatan baru dengan jumlah query tetap (impor massal Gap Analysis): tiap query ±100 ms, jadi
 * menyimpan satu per satu memakan menit. ID OPD dan periode sudah diketahui pemanggil. Mengembalikan ID sesuai urutan.
 */
export async function insertRencanaMany(client: PoolClient, rows: (RencanaValues & { opdId: string; periodId: string; isSample: boolean })[], actor: Actor) {
  if (!rows.length) return [];
  const { rows: found } = await client.query("select key, abbr from muatan where key = any($1)", [[...new Set(rows.map((v) => v.muatan))]]);
  const abbr = new Map(found.map((m) => [m.key as string, m.abbr as string]));
  const prefixes = rows.map((v) => {
    if (!abbr.has(v.muatan)) throw new Error("Muatan tidak ditemukan.");
    return `GSK-PRN ${abbr.get(v.muatan)}.`;
  });
  const next = codeSequence(client, "roadmap_items");
  await next.preload(prefixes);
  const items: unknown[][] = [];
  const links: unknown[][] = [];
  const history: unknown[][] = [];
  const created: string[] = [];
  for (const [i, v] of rows.entries()) {
    const id = randomUUID();
    const code = await next(prefixes[i]!, 3);
    created.push(id);
    items.push([id, code, ...columns(v), v.opdId, v.periodId, actor.id, v.isSample]);
    for (const l of v.tautan ?? []) links.push([id, l.domain, l.code]);
    history.push(historyRow(actor, { id, code, name: v.name, opdId: v.opdId, periodId: v.periodId }, "created", createdDetail(v)));
  }
  await insertMany(client, "roadmap_items", ["id", "code", ...COLS.split(", "), "opd_id", "period_id", "created_by", "is_sample"], items);
  await insertMany(client, "roadmap_item_links", ["roadmap_item_id", "domain", "record_code"], links);
  await insertMany(client, "validation_history", HISTORY, history);
  return created;
}

const UPDATE = `update roadmap_items set ${COLS.split(", ")
  .map((c, i) => `${c}=$${i + 2}`)
  .join(", ")}, opd_id=$${N + 2}, period_id=$${N + 3}, updated_by=$${N + 4}, updated_at = now()`;

export function createRencana(v: RencanaValues, actor: Actor) {
  return tx((client) => insertRencana(client, v, actor));
}

export function updateRencana(id: string, v: RencanaValues, actor: Actor) {
  return tx(async (client) => {
    const ref = await ids(client, actor, v);
    const old = await client.query(
      `select r.code, r.name, r.year, r.sasaran, r.muatan, r.status, r.opd_id, o.code as opd_code, ap.name as period_name
       from roadmap_items r join opd o on o.id=r.opd_id join architecture_periods ap on ap.id=r.period_id where r.id=$1 for update of r`,
      [id],
    );
    if (!old.rows[0] || !can.read(actor, old.rows[0].opd_id, old.rows[0].period_name)) throw new Error("Kegiatan rencana tidak ditemukan.");
    const { rowCount } = await client.query(`${UPDATE} where id = $1`, [id, ...columns(v), ref.opd_id, ref.period_id, actor.id]);
    if (!rowCount) throw new Error("Kegiatan rencana tidak ditemukan.");
    if (v.tautan) await saveLinks(client, id, v.tautan);
    await syncGap(client, id, v.status);
    await logRencanaChange(client, actor, { id, code: old.rows[0].code, name: v.name, opdId: ref.opd_id, periodId: ref.period_id }, "updated", {
      before: { name: old.rows[0].name, year: old.rows[0].year, sasaran: old.rows[0].sasaran, muatan: old.rows[0].muatan, status: old.rows[0].status, opd: old.rows[0].opd_code, period: old.rows[0].period_name },
      after: { name: v.name, year: v.year, sasaran: v.sasaran, muatan: v.muatan, status: v.status, opd: v.opd, period: v.period, target: v.target, source: v.source, sourceRef: v.sourceRef },
    });
    return id;
  });
}

export function deleteRencana(id: string, actor: Actor) {
  return tx(async (client) => {
    const { rows } = await client.query("select code, name, opd_id, period_id from roadmap_items where id=$1 for update", [id]);
    if (!rows[0]) throw new Error("Kegiatan rencana tidak ditemukan.");
    await logRencanaChange(client, actor, { id, code: rows[0].code, name: rows[0].name, opdId: rows[0].opd_id, periodId: rows[0].period_id }, "deleted", { name: rows[0].name, code: rows[0].code });
    // Temuan gap yang diusulkan lewat kegiatan ini kembali terbuka.
    await client.query("update gap_analyses set status = 'terbuka', roadmap_item_id = null, updated_at = now() where roadmap_item_id = $1 and status = 'diusulkan'", [id]);
    await client.query("delete from roadmap_items where id = $1", [id]);
  });
}

/** Status temuan gap mengikuti kegiatan usulannya: terlaksana → ditindaklanjuti, selain itu tetap diusulkan. */
async function syncGap(client: PoolClient, id: string, status: RencanaStatus) {
  await client.query(
    `update gap_analyses set status = case when $2 = 'terlaksana' then 'ditindaklanjuti' else 'diusulkan' end, updated_at = now()
     where roadmap_item_id = $1 and status in ('diusulkan', 'ditindaklanjuti')`,
    [id, status],
  );
}

/**
 * Alihkan kegiatan ke tahun berikutnya (notulen: usulan yang tidak ter-cover tahun berjalan dipindah ke periode
 * berikutnya). Kegiatan asal ditandai "ditunda", salinannya dibuat di tahun berikutnya — atau di periode berikutnya
 * bila sudah tahun terakhir periode.
 */
export function deferRencana(id: string, actor: Actor) {
  return tx(async (client) => {
    const { rows } = await client.query(
      `select r.*, ap.end_year, o.code as opd_code, ap.name as period_name from roadmap_items r
       join architecture_periods ap on ap.id = r.period_id join opd o on o.id = r.opd_id where r.id = $1 for update of r`,
      [id],
    );
    const r = rows[0];
    if (!r) throw new Error("Kegiatan rencana tidak ditemukan.");
    if (r.status === "terlaksana" || r.status === "batal") throw new Error("Kegiatan yang sudah terlaksana atau batal tidak bisa dialihkan.");
    const year = r.year + 1;
    let period = r.period_name as string;
    if (year > r.end_year) {
      const next = await client.query("select name from architecture_periods where start_year <= $1 and end_year >= $1", [year]);
      if (!next.rows[0]) throw new Error(`Periode yang memuat tahun ${year} belum terdaftar. Tambahkan di Pengaturan › Periode Arsitektur.`);
      period = next.rows[0].name;
    }
    assertPeriodWritable(actor, r.period_name);
    assertPeriodWritable(actor, period);
    await client.query("update roadmap_items set status = 'ditunda', updated_by = $2, updated_at = now() where id = $1", [id, actor.id]);
    await logRencanaChange(client, actor, { id, code: r.code, name: r.name, opdId: r.opd_id, periodId: r.period_id }, "deferred", { before: { year: r.year, status: r.status }, after: { year: r.year, status: "ditunda" }, plannedYear: year, plannedPeriod: period });
    const newId = await insertRencana(
      client,
      {
        opd: r.opd_code, period, year, sasaran: r.sasaran, inisiatif: r.inisiatif, muatan: r.muatan, program: r.program, name: r.name, target: r.target,
        jumlah: Number(r.jumlah), satuan: r.satuan, status: "direncanakan", realisasi: null, evaluasi: null, source: "usulan_tertunda", sourceRef: r.code,
      },
      actor,
      { deferredFrom: id, sample: r.is_sample },
    );
    await copyLinks(client, id, newId);
    return { newId, previous: r.status as RencanaStatus, year, period };
  });
}

/** Batalkan pengalihan: hapus salinan dan kembalikan status kegiatan asal. */
export function undoDefer(id: string, newId: string, previous: RencanaStatus) {
  return tx(async (client) => {
    await client.query("delete from roadmap_items where id = $1 and deferred_from = $2", [newId, id]);
    await client.query("update roadmap_items set status = $2, updated_at = now() where id = $1", [id, previous]);
  });
}

/** Simpan hasil impor dalam satu transaksi. Baris ber-ID yang sudah ada diperbarui bila `update` aktif. */
export function importRows(rows: (RencanaValues & { code?: string | null })[], actor: Actor, update: boolean) {
  return tx(async (client) => {
    let created = 0,
      updated = 0,
      skipped = 0;
    const codes = rows.map((r) => r.code).filter((c): c is string => !!c);
    const found = codes.length
      ? (await client.query("select r.id, r.code, r.opd_id, ap.name as period from roadmap_items r join architecture_periods ap on ap.id = r.period_id where r.code = any($1) for update of r", [codes])).rows
      : [];
    const byKey = new Map(found.map((r) => [`${r.code}|${r.period}`, r]));
    const batch = importBatch(client, "roadmap_items", codes);
    for (const row of rows) {
      const existing = row.code ? byKey.get(`${row.code}|${row.period}`) : undefined;
      if (existing) {
        if (!update) {
          skipped++;
          continue;
        }
        if (!can.read(actor, existing.opd_id, existing.period)) throw new Error("Kegiatan berada di luar cakupan akun Anda.");
        const ref = await ids(client, actor, row, batch);
        await client.query(`${UPDATE} where id = $1`, [existing.id, ...columns(row), ref.opd_id, ref.period_id, actor.id]);
        if (row.tautan) await saveLinks(client, existing.id, row.tautan);
        updated++;
      } else {
        await insertRencana(client, row, actor, { code: row.code ?? undefined }, batch);
        created++;
      }
    }
    await batch.flush();
    return { created, updated, skipped };
  });
}

/** Pasangan "ID|periode" yang sudah ada (pratinjau impor). */
export async function existingCodes(codes: string[], period: string | null) {
  if (!codes.length) return new Set<string>();
  const { rows } = await db().query("select r.code, ap.name as period from roadmap_items r join architecture_periods ap on ap.id = r.period_id where r.code = any($1) and ($2::text is null or ap.name = $2)", [codes, period]);
  return new Set(rows.map((r) => `${r.code}|${r.period}`));
}

/** Hapus seluruh kegiatan & indikator contoh. */
export async function clearSamples() {
  const [items, indicators] = await Promise.all([
    db().query("delete from roadmap_items where is_sample"),
    db().query("delete from roadmap_indicators where is_sample"),
  ]);
  return (items.rowCount ?? 0) + (indicators.rowCount ?? 0);
}

/* ── Indikator & target ── */

export async function listIndicatorsCms(period: string | null): Promise<RencanaIndicator[]> {
  const { rows } = await db().query(
    "select i.id, ap.name as period, i.sasaran, i.inisiatif, i.indikator, i.targets from roadmap_indicators i join architecture_periods ap on ap.id = i.period_id where ($1::text is null or ap.name = $1) order by ap.start_year desc, i.sasaran, i.indikator",
    [period],
  );
  return rows.map((r) => ({ id: r.id, period: r.period, sasaran: r.sasaran, inisiatif: r.inisiatif, indikator: r.indikator, targets: r.targets ?? {} }));
}

export async function saveIndicator(v: IndicatorValues, { sample = false } = {}) {
  const { rows } = await db().query("select id from architecture_periods where name = $1", [v.period]);
  if (!rows[0]) throw new Error(`Periode “${v.period}” belum terdaftar.`);
  const targets = JSON.stringify(Object.fromEntries(Object.entries(v.targets).filter(([, t]) => t)));
  if (v.id) {
    await db().query("update roadmap_indicators set period_id=$2, sasaran=$3, inisiatif=$4, indikator=$5, targets=$6, updated_at=now() where id=$1", [
      v.id, rows[0].id, v.sasaran, v.inisiatif, v.indikator, targets,
    ]);
    return v.id;
  }
  const res = await db().query(
    `insert into roadmap_indicators (period_id, sasaran, inisiatif, indikator, targets, is_sample) values ($1,$2,$3,$4,$5,$6)
     on conflict (period_id, sasaran, indikator) do update set inisiatif = excluded.inisiatif, targets = excluded.targets, updated_at = now() returning id`,
    [rows[0].id, v.sasaran, v.inisiatif, v.indikator, targets, sample],
  );
  return res.rows[0].id as string;
}

export async function deleteIndicator(id: string) {
  await db().query("delete from roadmap_indicators where id = $1", [id]);
}

/** Bacaan ber-cache (dibagi semua request, dibuang saat CMS menyimpan). */
export const rencanaSummary = cached(loadRencanaSummary, "peta-rencana/cms-repo:rencanaSummary", [TAGS.content]);
export const listRencana = cached(loadListRencana, "peta-rencana/cms-repo:listRencana", [TAGS.content]);
