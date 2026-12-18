import { usedCodesSql } from "@/lib/cms/codes";
import type { PoolClient } from "pg";
import type { Actor } from "@/lib/access";
import { assertPeriodWritable, can } from "@/lib/permissions";
import { getDb } from "@/lib/db";
import { insertRencana, insertRencanaMany } from "@/lib/peta-rencana/cms-repo";
import { muatanConfig, type DefaultMuatan } from "@/lib/peta-rencana/muatan";
import type { RencanaValues } from "@/lib/peta-rencana/schema";
import type { GapRecord } from "@/lib/types";
import { detectGaps } from "./detect";
import { ruleConfig, type GapPriority, type GapRule, type GapStatus } from "./rules";
import type { GapValues } from "./schema";
import { cached, TAGS } from "@/lib/cache";

/** Akses data Gap Analysis (server saja). Dikelola Diskominfo (Admin Operator), tanpa alur verifikasi. */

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
  select g.id, g.code, ap.name as period, g.opd_id, o.code as opd_code, coalesce(op.name, o.name) as opd_name, g.domain, g.rule, g.subject_code, g.subject_name, g.sasaran,
         g.as_is, g.target, g.rekomendasi, g.priority, g.status, g.note, g.roadmap_item_id, r.code as roadmap_code, r.status as roadmap_status,
         g.updated_at, g.is_sample
  from gap_analyses g
  join architecture_periods ap on ap.id = g.period_id
  left join opd o on o.id = g.opd_id
  left join opd_periods op on op.opd_id = o.id and op.period_id = g.period_id
  left join roadmap_items r on r.id = g.roadmap_item_id`;

type Row = Record<string, string | null> & { updated_at: Date; is_sample: boolean };

const toRecord = (r: Row): GapRecord => ({
  id: r.id!,
  code: r.code!,
  period: r.period!,
  opdId: r.opd_id,
  opdCode: r.opd_code,
  opdName: r.opd_name,
  domain: r.domain as DefaultMuatan,
  rule: r.rule,
  subjectCode: r.subject_code,
  subjectName: r.subject_name!,
  sasaran: r.sasaran,
  asIs: r.as_is!,
  target: r.target!,
  rekomendasi: r.rekomendasi!,
  priority: r.priority as GapPriority,
  status: r.status as GapStatus,
  note: r.note,
  roadmapId: r.roadmap_item_id,
  roadmapCode: r.roadmap_code,
  roadmapStatus: r.roadmap_status as GapRecord["roadmapStatus"],
  updatedAt: r.updated_at.toISOString(),
  isSample: r.is_sample,
});

const order = "order by case g.priority when 'tinggi' then 0 when 'sedang' then 1 else 2 end, g.domain, g.subject_name";

async function loadListGaps(period?: string, opdId?: string | null) {
  const where = period ? "where g.period_id = (select id from architecture_periods where name = $1) and ($2::uuid is null or g.opd_id = $2)" : "";
  const values = period ? [period, opdId ?? null] : [];
  const { rows } = await db().query<Row>(`${SELECT} ${where} ${order}`, values);
  return rows.map(toRecord);
}

export async function getGap(id: string) {
  const { rows } = await db().query<Row>(`${SELECT} where g.id = $1`, [id]);
  return rows[0] ? toRecord(rows[0]) : null;
}

/** Ringkasan sesuai cakupan periode (beranda CMS & peringatan di Peta Rencana). */
async function loadGapSummary(period: string | null, opdId: string | null) {
  const { rows } = await db().query(
    `select g.status, count(*)::int as n, count(*) filter (where g.priority = 'tinggi')::int as high, count(*) filter (where g.is_sample)::int as samples
     from gap_analyses g join architecture_periods ap on ap.id = g.period_id where ($1::text is null or ap.name = $1)
       and ($2::uuid is null or g.opd_id = $2) group by 1`,
    [period, opdId],
  );
  const by = Object.fromEntries(rows.map((r) => [r.status, r])) as Partial<Record<GapStatus, { n: number; high: number }>>;
  return { counts: Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<GapStatus, number>>, openHigh: by.terbuka?.high ?? 0, samples: rows.reduce((total, row) => total + row.samples, 0) };
}

async function periodId(client: PoolClient, period: string) {
  const { rows } = await client.query("select id from architecture_periods where name = $1", [period]);
  if (!rows[0]) throw new Error(`Periode “${period}” belum terdaftar.`);
  return rows[0].id as string;
}

/** Penomoran GSK-GAP {singkatan domain}.{urutan} untuk satu transaksi (banyak temuan sekaligus). */
async function codeMaker(client: PoolClient) {
  const { rows } = await client.query(usedCodesSql("gap_analyses"), ["GSK-GAP %"]);
  const max = new Map<string, number>();
  for (const { code } of rows) {
    const m = String(code).match(/^GSK-GAP ([A-Z]+)\.(\d+)$/);
    if (m) max.set(m[1]!, Math.max(max.get(m[1]!) ?? 0, Number(m[2])));
  }
  return (domain: DefaultMuatan) => {
    const abbr = muatanConfig[domain].abbr;
    const n = (max.get(abbr) ?? 0) + 1;
    max.set(abbr, n);
    return `GSK-GAP ${abbr}.${String(n).padStart(3, "0")}`;
  };
}

/**
 * Pindai kesenjangan satu periode. Temuan baru disimpan terbuka; temuan terbuka yang masih ada diperbarui kondisinya;
 * temuan terbuka yang subjeknya sudah memenuhi target ditutup otomatis. Temuan yang diusulkan/diabaikan tidak disentuh.
 */
export function scanGaps(period: string, actor: Actor | null, { sample = false } = {}) {
  return tx(async (client) => {
    const pid = await periodId(client, period);
    const scope = actor && can.lockedOpd(actor);
    if (actor && !can.readAll(actor) && !scope) throw new Error("Akun belum memiliki OPD.");
    const findings = (await detectGaps(client, pid)).filter((f) => !scope || f.opd_id === scope);
    // Kunci temuan unik per periode. Kenali juga kunci OPD lain tanpa mengubah temuannya.
    const { rows: existing } = await client.query("select id, rule, subject_code, status, opd_id from gap_analyses where period_id = $1 and rule is not null", [pid]);
    const byKey = new Map(existing.map((r) => [`${r.rule}|${r.subject_code}`, r]));
    const next = await codeMaker(client);
    const seen = new Set(findings.map((f) => `${f.rule}|${f.subject_code}`));
    // Ratusan temuan sekaligus: simpan massal lewat unnest agar satu pemindaian = beberapa query saja.
    const fresh = findings.filter((f) => !byKey.has(`${f.rule}|${f.subject_code}`));
    const open = findings.flatMap((f) => {
      const found = byKey.get(`${f.rule}|${f.subject_code}`);
      return found?.status === "terbuka" && (!scope || found.opd_id === scope) ? [{ ...f, id: found.id }] : [];
    });
    if (fresh.length) {
      const col = <K extends keyof (typeof fresh)[number]>(k: K) => fresh.map((f) => f[k]);
      await client.query(
        `insert into gap_analyses (code, opd_id, domain, rule, subject_code, subject_name, sasaran, as_is, target, rekomendasi, priority, period_id, created_by, is_sample)
         select t.*, $12::uuid, $13::uuid, $14::boolean
         from unnest($1::text[], $2::uuid[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[], $9::text[], $10::text[], $11::text[])
           as t(code, opd_id, domain, rule, subject_code, subject_name, sasaran, as_is, target, rekomendasi, priority)`,
        [
          fresh.map((f) => next(ruleConfig[f.rule].domain)), col("opd_id"), fresh.map((f) => ruleConfig[f.rule].domain), col("rule"), col("subject_code"), col("subject_name"),
          col("sasaran"), col("as_is"), fresh.map((f) => ruleConfig[f.rule].target), col("rekomendasi"), col("priority"), pid, actor?.id ?? null, sample,
        ],
      );
    }
    if (open.length)
      await client.query(
        `update gap_analyses g set subject_name = v.subject_name, sasaran = coalesce(v.sasaran, g.sasaran), as_is = v.as_is,
           opd_id = v.opd_id, priority = coalesce(v.priority, g.priority), updated_at = now()
         from unnest($1::uuid[], $2::text[], $3::text[], $4::text[], $5::uuid[], $6::text[]) as v(id, subject_name, sasaran, as_is, opd_id, priority)
         where g.id = v.id and g.status = 'terbuka'`,
        [open.map((f) => f.id), open.map((f) => f.subject_name), open.map((f) => f.sasaran), open.map((f) => f.as_is), open.map((f) => f.opd_id),
          open.map((f) => ruleConfig[f.rule].subjectDomain === "probis" ? f.priority : null)],
      );
    const created = fresh.length;
    const updated = open.length;
    const resolved = existing.filter((r) => (!scope || r.opd_id === scope) && r.status === "terbuka" && !seen.has(`${r.rule}|${r.subject_code}`)).map((r) => r.id);
    if (resolved.length)
      await client.query("update gap_analyses set status = 'ditindaklanjuti', note = 'Tertutup otomatis: kondisi target terpenuhi saat pemindaian', updated_at = now() where id = any($1) and status = 'terbuka'", [resolved]);
    return { created, updated, closed: resolved.length, total: findings.length };
  });
}

async function opdId(client: PoolClient, code: string | null) {
  if (!code) return null;
  const { rows } = await client.query("select id from opd where code = $1", [code]);
  if (!rows[0]) throw new Error("Perangkat Daerah tidak ditemukan.");
  return rows[0].id as string;
}

/** Simpan temuan manual (baru) atau ubah isian temuan yang ada. */
export function saveGap(v: GapValues, actor: Actor, id?: string) {
  return tx(async (client) => {
    const [pid, opd] = await Promise.all([periodId(client, v.period), opdId(client, v.opd)]);
    if (!can.read(actor, opd, v.period)) throw new Error("Perangkat Daerah di luar cakupan akun Anda.");
    const values = [pid, opd, v.domain, v.subjectName, v.sasaran, v.asIs, v.target, v.rekomendasi, v.priority, actor.id];
    if (id) {
      const { rowCount } = await client.query(
        "update gap_analyses set period_id=$2, opd_id=$3, domain=$4, subject_name=$5, sasaran=$6, as_is=$7, target=$8, rekomendasi=$9, priority=$10, updated_by=$11, updated_at=now() where id=$1",
        [id, ...values],
      );
      if (!rowCount) throw new Error("Temuan tidak ditemukan.");
      return id;
    }
    const next = await codeMaker(client);
    const { rows } = await client.query(
      "insert into gap_analyses (code, period_id, opd_id, domain, subject_name, sasaran, as_is, target, rekomendasi, priority, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id",
      [next(v.domain), ...values],
    );
    return rows[0].id as string;
  });
}

export async function setGapStatus(id: string, status: "terbuka" | "diabaikan", note: string | null, actor: Actor) {
  const { rowCount } = await db().query(
    "update gap_analyses set status = $2, note = $3, updated_by = $4, updated_at = now() where id = $1 and status in ('terbuka', 'diabaikan')",
    [id, status, note, actor.id],
  );
  if (!rowCount) throw new Error("Temuan yang sudah diusulkan ke Peta Rencana tidak bisa diubah statusnya di sini.");
}

/** Tolak usulan dengan menyimpan alasan dan tautan roadmap sebagai jejak keputusan. */
export function rejectGapProposal(id: string, note: string, actor: Actor) {
  return tx(async (client) => {
    const { rows } = await client.query(
      `select g.status, g.roadmap_item_id, r.code as roadmap_code, r.name as roadmap_name, r.opd_id, r.period_id, ap.name as period
       from gap_analyses g left join roadmap_items r on r.id=g.roadmap_item_id
       left join architecture_periods ap on ap.id=r.period_id where g.id=$1 for update of g`,
      [id],
    );
    if (rows[0]?.status !== "diusulkan") throw new Error("Temuan ini bukan usulan Peta Rencana yang masih menunggu keputusan.");
    if (rows[0].roadmap_item_id) {
      if (!can.read(actor, rows[0].opd_id, rows[0].period)) throw new Error("Kegiatan di luar cakupan akun Anda.");
      assertPeriodWritable(actor, rows[0].period);
      await client.query(
        `update roadmap_items set status='batal', evaluation_note=concat_ws(E'\\n', nullif(evaluation_note, ''), $2), updated_by=$3, updated_at=now()
         where id=$1 and status in ('direncanakan', 'berjalan', 'ditunda')`,
        [rows[0].roadmap_item_id, `Usulan ditolak: ${note}`, actor.id],
      );
      await client.query(
        `insert into validation_history (actor_id, actor_name, from_status, to_status, note, domain, record_code, record_name, record_opd_id, event)
         values ($1,$2,'approved','approved',$3,'peta-rencana',$4,$5,$6,'proposal_rejected')`,
        [actor.id, actor.name, `[rencana_id:${rows[0].roadmap_item_id}][rencana_period:${rows[0].period_id}] ${JSON.stringify({ alasan: note, status: "batal" })}`, rows[0].roadmap_code, rows[0].roadmap_name, rows[0].opd_id],
      );
    }
    await client.query(
      "update gap_analyses set status='diabaikan', note=$2, updated_by=$3, updated_at=now() where id=$1",
      [id, `Usulan ditolak: ${note}`, actor.id],
    );
  });
}

export async function deleteGap(id: string) {
  const { rowCount } = await db().query("delete from gap_analyses where id = $1 and rule is null", [id]);
  if (!rowCount) throw new Error("Hanya temuan manual yang bisa dihapus; temuan otomatis cukup diabaikan.");
}

/** Jadikan temuan usulan Peta Rencana: kegiatan baru bersumber gap, temuan berstatus diusulkan. */
export function proposeToRoadmap(id: string, v: RencanaValues, actor: Actor) {
  return tx(async (client) => {
    const { rows } = await client.query("select code, status, rule, subject_code, is_sample from gap_analyses where id = $1 for update", [id]);
    if (!rows[0]) throw new Error("Temuan tidak ditemukan.");
    if (rows[0].status !== "terbuka") throw new Error("Hanya temuan terbuka yang bisa diusulkan.");
    const subject = ruleConfig[rows[0].rule as GapRule]?.subjectDomain;
    const tautan = subject && rows[0].subject_code ? [...(v.tautan ?? []), { domain: subject, code: rows[0].subject_code as string }] : v.tautan;
    const roadmapId = await insertRencana(client, { ...v, tautan, source: "gap", sourceRef: rows[0].code }, actor, { sample: rows[0].is_sample });
    await client.query("update gap_analyses set status = 'diusulkan', roadmap_item_id = $2, updated_by = $3, updated_at = now() where id = $1", [id, roadmapId, actor.id]);
    return roadmapId;
  });
}

/** Import gap terbuka secara atomik. Item yang tidak lagi memenuhi syarat atau sudah punya sumber roadmap dilewati. */
export function importGapsToRoadmap(period: string, ids: string[], actor: Actor, fallbackSasaran?: string) {
  return tx(async (client) => {
    const pid = await periodId(client, period);
    if (!can.readAll(actor) && !actor.opdId) throw new Error("Akun belum memiliki OPD.");
    const { rows } = await client.query(
      `select g.id, g.code, g.domain, g.rule, g.subject_code, g.is_sample,
              coalesce(nullif(btrim(g.sasaran), ''), $4::text) as sasaran, g.rekomendasi, g.target, g.priority,
              ap.start_year, o.id as opd_id, o.code as opd_code
       from gap_analyses g
       join architecture_periods ap on ap.id = g.period_id
       join opd o on o.id = g.opd_id
       left join opd_periods op on op.opd_id = o.id and op.period_id = g.period_id
       where g.period_id = $1 and g.status = 'terbuka' and g.roadmap_item_id is null
         and ($3::uuid is null or g.opd_id = $3)
         and char_length(coalesce(nullif(btrim(g.sasaran), ''), $4::text)) between 3 and 500
         and char_length(btrim(g.rekomendasi)) >= 3 and char_length(g.rekomendasi) <= 250 and char_length(g.target) <= 500
         and coalesce(op.active, o.active, true)
         and g.id = any($2::uuid[])
       order by g.code for update of g`,
      [pid, ids, can.lockedOpd(actor), fallbackSasaran ?? null],
    );
    // Semua dikerjakan massal: jumlah query tetap, berapa pun temuannya.
    const prior = await client.query(
      "select distinct on (source_ref) source_ref, id, is_sample, opd_id from roadmap_items where period_id = $1 and source = 'gap' and source_ref = any($2) order by source_ref, created_at",
      [pid, rows.map((row) => row.code)],
    );
    const existing = new Map(prior.rows.map((r) => [r.source_ref as string, r]));
    const fresh = rows.filter((row) => !existing.has(row.code) && muatanConfig[row.domain as DefaultMuatan]);
    const values = fresh.map((row) => {
      const muatan = row.domain as DefaultMuatan;
      const subjectDomain = row.rule ? ruleConfig[row.rule as GapRule]?.subjectDomain : undefined;
      const value: RencanaValues = {
        opd: row.opd_code as string,
        period,
        year: Number(row.start_year),
        sasaran: row.sasaran as string,
        inisiatif: null,
        muatan,
        program: null,
        name: row.rekomendasi as string,
        target: row.target as string,
        jumlah: 1,
        satuan: "Kegiatan",
        status: "direncanakan",
        realisasi: null,
        evaluasi: `Usulan otomatis dari Gap Analysis ${row.code}. Prioritas saat diusulkan: ${String(row.priority)}. ${row.target}`,
        source: "gap",
        sourceRef: row.code as string,
        tautan: subjectDomain && row.subject_code ? [{ domain: subjectDomain, code: row.subject_code as string }] : [],
      };
      return { ...value, opdId: row.opd_id as string, periodId: pid, isSample: row.is_sample as boolean };
    });
    const created = await insertRencanaMany(client, values, actor);
    const linked = [
      ...fresh.map((row, i) => [row.id as string, created[i]!]),
      ...rows.flatMap((row) => {
        const priorItem = existing.get(row.code);
        return priorItem && priorItem.is_sample === row.is_sample && priorItem.opd_id === row.opd_id ? [[row.id as string, priorItem.id as string]] : [];
      }),
    ];
    if (linked.length)
      await client.query(
        `update gap_analyses g set status = 'diusulkan', roadmap_item_id = v.item, updated_by = $3, updated_at = now()
         from unnest($1::uuid[], $2::uuid[]) as v(id, item) where g.id = v.id`,
        [linked.map(([id]) => id), linked.map(([, item]) => item), actor.id],
      );
    const imported = created.length;
    const duplicates = linked.length - imported;
    const eligible = rows.length;
    return { imported, duplicates, skipped: Math.max(0, ids.length - imported - duplicates), eligible };
  });
}

export async function clearSamples() {
  const { rowCount } = await db().query("delete from gap_analyses where is_sample");
  return rowCount ?? 0;
}

/** Ringkasan ber-cache (dibagi semua request, dibuang saat CMS menyimpan). */
export const gapSummary = cached(loadGapSummary, "gap/cms-repo:gapSummary", [TAGS.content]);
/** Tanpa cache: daftar temuan >2 MB, melebihi batas Data Cache Next.js (unstable_cache menolaknya). */
export const listGaps = loadListGaps;
