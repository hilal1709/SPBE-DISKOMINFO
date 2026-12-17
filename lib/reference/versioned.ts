import type { PoolClient } from "pg";
import { can, type Actor } from "@/lib/permissions";
import { cached, TAGS } from "@/lib/cache";
import { getDb } from "@/lib/db";
import { makeRabIndex, type RabIndex, type RabLevel, type RabNode, type RabSet, type RabStatus } from "@/lib/probis/rab-index";
import { lockPeriodReferences } from "./period-lock";

/**
 * Referensi berversi (server saja) — dipakai RAB (proses bisnis), RAL (layanan), RAD (data), RAA (aplikasi), dan RAI (infrastruktur).
 * Tiap periode memakai satu versi. Revisi langsung RAB/RAI memakai versi khusus periode yang disunting.
 */

export type RefKind = "rab" | "ral" | "rad" | "raa" | "rai";

type Config = {
  /** "RAB" / "RAL" — juga awalan kode. */
  label: string;
  /** Contoh format kode untuk pesan galat. */
  codeExample: string;
  refTable: string;
  versionTable: string;
  changeTable: string;
  /** Kolom versi di architecture_periods. */
  periodColumn: string;
  sampleSet: RabSet;
  activePeriodEdits?: { secondaryUsage?: { table: string; column: string; level: number } };
  /**
   * Tabel pemakai referensi. Kolomnya mengikuti pola `<col>_id` (L3), `<col>4_id`, `<col>5_id`,
   * `<col>_l4`, `<col>_l5` (teks bebas L4/L5), dan `<col>_review` (perlu pemetaan ulang).
   */
  usage: { table: string; col: string; unit: string };
  /** Level node yang boleh dipakai sebagai `<col>_id`. Bawaan L3; RAD, RAA & RAI juga menerima L2 yang tidak memiliki turunan. */
  leafLevels?: number[];
};

export type VersionInfo = {
  id: string;
  name: string;
  note: string | null;
  status: "draft" | "published";
  basedOn: string | null;
  periods: string[];
  nodeCount: number;
  createdAt: string;
  publishedAt: string | null;
};

/** Node yang dikelola di CMS; `used` = jumlah probis/layanan yang memakainya. */
export type ManagedNode = RabNode & { id: string; parentId: string | null; used: number; originCode: string | null };

export type RefChange = { id: string; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; actorName: string | null; createdAt: string };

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

type NodeRow = { id: string; code: string; name: string; level: RabLevel; parent: string | null; status: RabStatus; version_id: string };
const toNode = (r: NodeRow): RabNode => ({ id: r.id, code: r.code, name: r.name, level: r.level, ...(r.parent && { parent: r.parent }), status: r.status });

/** Indeks referensi untuk periode tertentu (atau versi aktif). */
export function refResolver(set: RabSet) {
  const indexes = new Map(set.versions.map((v) => [v.id, makeRabIndex(v.nodes)]));
  const fallback = indexes.get(set.activeVersion) ?? makeRabIndex([]);
  return (period?: string | null): RabIndex => indexes.get(set.periodVersion[period ?? ""] ?? set.activeVersion) ?? fallback;
}

export function makeVersionedRef(cfg: Config) {
  const { label: L, refTable: R, versionTable: V, changeTable: C, periodColumn: P } = cfg;
  const U = cfg.usage;
  const secondary = cfg.activePeriodEdits?.secondaryUsage;
  const referenceUsers = [
    { table: U.table, columns: [`${U.col}_id`, `${U.col}4_id`, `${U.col}5_id`] },
    ...(secondary ? [{ table: secondary.table, columns: [secondary.column] }] : []),
  ];
  const leafLevels = cfg.leafLevels ?? [3];
  const CODE = new RegExp(`^${L}(\\.\\d{2}){1,5}$`);
  const usedBy = (alias: string) => `${alias}.${U.col}_id = r.id or ${alias}.${U.col}4_id = r.id or ${alias}.${U.col}5_id = r.id`;
  const NODE_SELECT = `select r.id, r.code, r.name, r.level, p.code as parent, r.status, r.version_id from ${R} r left join ${R} p on p.id = r.parent_id`;

  /** Versi yang dipakai periode + versi periode aktif (dibagi semua request sampai referensi berubah). */
  const loadSet = cached(async (): Promise<RabSet> => {
    const periods = await db().query(`select name, ${P} as version, coalesce(is_active, false) as active from architecture_periods where ${P} is not null`);
    if (!periods.rows.length) return cfg.sampleSet;
    const ids = [...new Set(periods.rows.map((p) => p.version as string))];
    const [versions, nodes] = await Promise.all([
      db().query(`select id, name from ${V} where id = any($1)`, [ids]),
      db().query<NodeRow>(`${NODE_SELECT} where r.version_id = any($1) order by r.code`, [ids]),
    ]);
    const active = periods.rows.find((p) => p.active) ?? periods.rows.at(-1)!;
    return {
      versions: versions.rows.map((v) => ({ id: v.id, name: v.name, nodes: nodes.rows.filter((n) => n.version_id === v.id).map(toNode) })),
      periodVersion: Object.fromEntries(periods.rows.map((p) => [p.name, p.version])),
      activeVersion: active.version,
    };
  }, `ref-set:${R}`, [TAGS.reference]);

  /** Seperti `loadSet`, tetapi kembali ke referensi bawaan bila database tidak tersedia. */
  async function setSafe(): Promise<RabSet> {
    try {
      return await loadSet();
    } catch {
      return cfg.sampleSet;
    }
  }

  async function listVersions(period: string | null = null): Promise<VersionInfo[]> {
    const { rows } = await db().query(
      `select v.id, v.name, v.note, v.status, b.name as based_on, v.created_at, v.published_at,
              (select count(*)::int from ${R} r where r.version_id = v.id) as nodes,
              coalesce((select array_agg(ap.name order by ap.start_year) from architecture_periods ap where ap.${P} = v.id and ($1::text is null or ap.name = $1)), '{}') as periods
       from ${V} v left join ${V} b on b.id = v.based_on
       ${cfg.activePeriodEdits ? `where $1::text is null or not v.is_period_revision or exists (select 1 from architecture_periods ap where ap.${P} = v.id and ap.name = $1)` : ""}
       order by v.created_at`,
      [period],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      note: r.note,
      status: r.status,
      basedOn: r.based_on,
      periods: r.periods,
      nodeCount: r.nodes,
      createdAt: r.created_at.toISOString(),
      publishedAt: r.published_at?.toISOString() ?? null,
    }));
  }

  async function versionNodes(versionId: string, period: string | null = null): Promise<ManagedNode[]> {
    // Hitung pemakaian sekali untuk seluruh tabel pemakai (bukan subquery OR per node yang memindai tabel tiap node).
    const { rows } = await db().query(
      `with usage as (
         select ref, count(*)::int as n from (
           ${referenceUsers.flatMap(({ table, columns }) => columns.map((column) => `select ${column} as ref from ${table} where ($2::text is null or period_id = (select id from architecture_periods where name = $2))`)).join(" union all ")}
         ) u where ref is not null group by ref)
       select r.id, r.code, r.name, r.level, r.status, r.parent_id, p.code as parent, o.code as origin_code, coalesce(usage.n, 0) as used
       from ${R} r
       left join ${R} p on p.id = r.parent_id
       left join ${R} o on o.id = r.origin_id
       left join usage on usage.ref = r.id
       where r.version_id = $1 order by r.code`,
      [versionId, period],
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      level: r.level,
      status: r.status,
      parentId: r.parent_id,
      ...(r.parent && { parent: r.parent }),
      used: r.used,
      originCode: r.origin_code,
    }));
  }

  async function versionChanges(versionId: string, period: string | null = null): Promise<RefChange[]> {
    const { rows } = await db().query(`select id, action, before, after, actor_name, created_at from ${C}
      where version_id = $1 and ($2::text is null or after->>'periode' is null or after->>'periode' = $2)
      order by created_at desc limit 200`, [versionId, period]);
    return rows.map((r) => ({ id: r.id, action: r.action, before: r.before, after: r.after, actorName: r.actor_name, createdAt: r.created_at.toISOString() }));
  }

  async function log(client: PoolClient, versionId: string, nodeId: string | null, action: string, before: object | null, after: object | null, actor: Actor) {
    await client.query(`insert into ${C} (version_id, node_id, action, before, after, actor_name) values ($1, $2, $3, $4, $5, $6)`, [
      versionId,
      nodeId,
      action,
      before && JSON.stringify(before),
      after && JSON.stringify(after),
      actor.name,
    ]);
  }

  async function versionOf(client: PoolClient, versionId: string, lock = false) {
    const { rows } = await client.query(`select id, name, status from ${V} where id = $1${lock ? " for update" : ""}`, [versionId]);
    if (!rows[0]) throw new Error(`Versi ${L} tidak ditemukan.`);
    return rows[0] as { id: string; name: string; status: "draft" | "published" };
  }

  async function copyNodes(client: PoolClient, fromId: string, toId: string) {
    await client.query(`insert into ${R} (code, name, level, status, version_id, origin_id) select code, name, level, status, $1, id from ${R} where version_id = $2`, [toId, fromId]);
    await client.query(
      `update ${R} c set parent_id = np.id
       from ${R} o join ${R} np on np.origin_id = o.parent_id and np.version_id = $1
       where c.version_id = $1 and o.version_id = $2 and c.origin_id = o.id`,
      [toId, fromId],
    );
  }

  /** Salin seluruh pohon versi sumber menjadi versi draf baru; tiap node mencatat asalnya (origin_id). */
  function createVersion(fromId: string, name: string, note: string | null, actor: Actor) {
    return tx(async (client) => {
      const clean = name.trim();
      if (clean.length < 3) throw new Error("Nama versi minimal 3 karakter.");
      await versionOf(client, fromId, true);
      const { rows } = await client.query(`insert into ${V} (name, note, status, based_on) values ($1, $2, 'draft', $3) returning id`, [clean, note?.trim() || null, fromId]).catch((error) => {
        if (error.code === "23505") throw new Error(`Nama versi “${clean}” sudah dipakai.`);
        throw error;
      });
      const id = rows[0].id as string;
      await copyNodes(client, fromId, id);
      await log(client, id, null, "buat_versi", null, { dari: fromId, nama: clean }, actor);
      return id;
    });
  }

  async function nodeOf(client: PoolClient, id: string) {
    const { rows } = await client.query(
      `select r.id, r.code, r.name, r.level, r.status, r.parent_id, r.version_id, p.code as parent_code
       from ${R} r left join ${R} p on p.id = r.parent_id where r.id = $1`,
      [id],
    );
    if (!rows[0]) throw new Error(`Node ${L} tidak ditemukan.`);
    return rows[0] as { id: string; code: string; name: string; level: number; status: RabStatus; parent_id: string | null; version_id: string; parent_code: string | null };
  }

  async function editContext(client: PoolClient, versionId: string, actor: Actor, expectedPeriod?: string) {
    if (cfg.activePeriodEdits) await lockPeriodReferences(client);
    const version = await versionOf(client, versionId, true);
    if (!cfg.activePeriodEdits || version.status === "draft") return { version, period: null };

    const { rows: [period] } = await client.query<{ id: string; name: string; version_id: string | null }>(
      `select id, name, ${P} as version_id from architecture_periods
       where name = $1 and (is_active or $2::boolean) for update`,
      [expectedPeriod ?? null, can.managePeriods(actor) && !!expectedPeriod && expectedPeriod === actor.selectedPeriod],
    );
    if (!period || period.version_id !== versionId || period.name !== expectedPeriod) {
      throw new Error(`Edit langsung hanya tersedia pada versi ${L} periode aktif atau periode pilihan yang diizinkan. Muat ulang halaman.`);
    }
    return { version, period };
  }

  async function periodRevision(client: PoolClient, version: { id: string; name: string }, period: { id: string; name: string }, actor: Actor) {
    const outsideUsage = referenceUsers.map(({ table, columns }) =>
      `exists (select 1 from ${table} u join ${R} n on n.id in (${columns.map((column) => `u.${column}`).join(", ")})
               where n.version_id = $1 and u.period_id is distinct from $2)`,
    );
    const { rows: [{ reusable }] } = await client.query<{ reusable: boolean }>(
      `select v.is_period_revision
              and not exists (select 1 from architecture_periods where ${P} = $1 and id <> $2)
              and not exists (select 1 from ${R} n join ${R} source on source.id = n.origin_id where source.version_id = $1)
              and not (${outsideUsage.join(" or ")}) as reusable
       from ${V} v where v.id = $1`,
      [version.id, period.id],
    );
    if (reusable) return version.id;

    let revision: { id: string; name: string } | undefined;
    for (let n = 1; !revision; n++) {
      const suffix = ` · ${period.name}${n > 1 ? ` (${n})` : ""}`;
      const name = `${version.name.slice(0, 120 - suffix.length)}${suffix}`;
      const { rows } = await client.query<{ id: string; name: string }>(
        `insert into ${V} (name, note, status, based_on, published_at, is_period_revision)
         select $2, note, 'published', id, now(), true from ${V} where id = $1
         on conflict (name) do nothing returning id, name`,
        [version.id, name],
      );
      revision = rows[0];
    }

    const { id, name } = revision;
    await copyNodes(client, version.id, id);
    for (const { table, columns } of referenceUsers) {
      const sets = columns.map((column) =>
        `${column} = coalesce((select n.id from ${R} n where n.version_id = $1 and n.origin_id = u.${column}), u.${column})`,
      );
      await client.query(
        `update ${table} u set ${sets.join(", ")} where u.period_id = $2
         and exists (select 1 from ${R} n where n.version_id = $1 and n.origin_id in (${columns.map((column) => `u.${column}`).join(", ")}))`,
        [id, period.id],
      );
    }
    await client.query(`update architecture_periods set ${P} = $2 where id = $1`, [period.id, id]);
    await log(client, id, null, "revisi_periode", null, { dari: version.id, nama: name, periode: period.name }, actor);
    return id;
  }

  async function copiedNodeId(client: PoolClient, versionId: string, originalId: string): Promise<string> {
    const { rows: [node] } = await client.query<{ id: string }>(
      `select id from ${R} where version_id = $1 and origin_id = $2`,
      [versionId, originalId],
    );
    if (!node) throw new Error("Induk dan entri harus berada di versi yang sama.");
    return node.id;
  }

  /** Validasi posisi entri yang ditautkan setelah hierarki berubah, sebelum transaksi disimpan. */
  async function assertLinkedHierarchy(client: PoolClient, periodId: string, affected: string[]) {
    const c = U.col;
    const { rows } = await client.query(
      `select 1 from ${U.table} u
       left join ${R} main on main.id = u.${c}_id
       left join ${R} l4 on l4.id = u.${c}4_id
       left join ${R} l5 on l5.id = u.${c}5_id
       where u.period_id = $1 and (
         (main.id = any($2) and not (main.level = 3 or
           (main.level = any($3) and not exists (select 1 from ${R} child where child.parent_id = main.id)))) or
         (l4.id = any($2) and (l4.level <> 4 or l4.parent_id is distinct from main.id)) or
         (l5.id = any($2) and (l5.level <> 5 or l5.parent_id is distinct from l4.id))
       ) limit 1`,
      [periodId, affected, leafLevels],
    );
    if (rows.length) throw new Error(`Perubahan hierarki membuat tautan ${U.unit} ke ${L} tidak valid.`);
    if (secondary) {
      const { rowCount } = await client.query(
        `select 1 from ${secondary.table} u join ${R} n on n.id = u.${secondary.column}
         where u.period_id = $1 and n.id = any($2) and n.level <> $3 limit 1`,
        [periodId, affected, secondary.level],
      );
      if (rowCount) throw new Error(`Perubahan hierarki membuat tautan layanan ke ${L} tidak valid.`);
    }
  }

  async function parentInfo(client: PoolClient, versionId: string, parentId: string | null) {
    if (!parentId) return { level: 0, code: null as string | null };
    const { rows } = await client.query(`select level, code, version_id from ${R} where id = $1`, [parentId]);
    if (!rows[0] || rows[0].version_id !== versionId) throw new Error("Induk harus berada di versi yang sama.");
    return { level: rows[0].level as number, code: rows[0].code as string };
  }

  /** Peringatan (bukan penghalang) bila kode tidak mengikuti pola induknya. */
  function codeWarnings(code: string, level: number, parentCode: string | null) {
    const warnings: string[] = [];
    if (parentCode && !code.startsWith(`${parentCode}.`)) warnings.push(`Kode ${code} tidak diawali kode induk ${parentCode}.`);
    if (code.split(".").length - 1 !== level) warnings.push(`Kode ${code} tidak sesuai Level ${level}.`);
    return warnings;
  }

  async function assertUniqueCode(client: PoolClient, versionId: string, code: string, exceptId?: string) {
    const { rows } = await client.query(`select id from ${R} where version_id = $1 and code = $2 and id <> coalesce($3::uuid, '00000000-0000-0000-0000-000000000000')`, [versionId, code, exceptId ?? null]);
    if (rows.length) throw new Error(`Kode ${code} sudah dipakai di versi ini.`);
  }

  /** Memindah induk menggeser level node beserta turunannya (maksimal Level 5). */
  function updateNode(id: string, patch: { code?: string; name?: string; parentId?: string | null }, actor: Actor, expectedPeriod?: string) {
    return tx(async (client) => {
      const { version, period } = await editContext(client, (await nodeOf(client, id)).version_id, actor, expectedPeriod);
      let node = await nodeOf(client, id);
      const name = patch.name?.trim();
      const code = patch.code?.trim().toUpperCase();
      const moving = patch.parentId !== undefined && patch.parentId !== node.parent_id;
      const renaming = name !== undefined && name !== node.name;
      const recoding = !!code && code !== node.code;
      if (version.status === "published" && !period && (recoding || moving)) {
        throw new Error("Versi yang sudah terbit hanya boleh dikoreksi namanya. Buat versi baru untuk mengubah kode atau induk.");
      }
      if (!renaming && !recoding && !moving) return { versionId: version.id, warnings: codeWarnings(node.code, node.level, node.parent_code) };

      let parentId = patch.parentId ?? null;
      if (period) {
        const revisionId = await periodRevision(client, version, period, actor);
        if (revisionId !== version.id) {
          id = await copiedNodeId(client, revisionId, id);
          node = await nodeOf(client, id);
          if (moving && parentId) parentId = await copiedNodeId(client, revisionId, parentId);
        }
      }
      const warnings: string[] = [];

      if (renaming) {
        if (name.length < 2) throw new Error(`Nama ${L} terlalu pendek.`);
        await client.query(`update ${R} set name = $2 where id = $1`, [id, name]);
        await log(client, node.version_id, id, "ubah_nama", { kode: node.code, nama: node.name }, { kode: node.code, nama: name }, actor);
      }

      let level = node.level;
      let parentCode = node.parent_code;
      if (moving) {
        if (parentId === id) throw new Error("Node tidak bisa menjadi induk dirinya sendiri.");
        const descendants = await client.query(`with recursive d(id) as (select id from ${R} where parent_id = $1 union select r.id from ${R} r join d on r.parent_id = d.id) select id from d`, [id]);
        if (parentId && descendants.rows.some((r) => r.id === parentId)) throw new Error("Induk baru tidak boleh turunan node ini.");
        const descendantIds = descendants.rows.map((r) => r.id as string);
        const parent = await parentInfo(client, node.version_id, parentId);
        const delta = parent.level + 1 - node.level;
        const deepest = await client.query(`select coalesce(max(level), 0) as m from ${R} where id = any($1)`, [descendantIds]);
        if (Math.max(node.level, deepest.rows[0].m) + delta > 5) throw new Error("Pemindahan membuat level melebihi Level 5.");
        await client.query(`update ${R} set parent_id = $2, level = level + $3 where id = $1`, [id, parentId, delta]);
        if (delta) await client.query(`update ${R} set level = level + $2 where id = any($1)`, [descendantIds, delta]);
        if (period) {
          const affected = [id, ...descendantIds];
          if (parentId && parent.level === 2 && leafLevels.includes(2)) affected.push(parentId);
          await assertLinkedHierarchy(client, period.id, affected);
        }
        level = parent.level + 1;
        parentCode = parent.code;
        await log(client, node.version_id, id, "pindah_induk", { kode: node.code, induk: node.parent_code, level: node.level }, { kode: node.code, induk: parent.code, level }, actor);
      }

      if (recoding) {
        if (!CODE.test(code)) throw new Error(`Format kode harus seperti ${cfg.codeExample}.`);
        await assertUniqueCode(client, node.version_id, code, id);
        await client.query(`update ${R} set code = $2 where id = $1`, [id, code]);
        if (period && (level === 4 || level === 5)) {
          await client.query(
            `update ${U.table} set ${U.col}_l${level} = $2 where ${U.col}${level}_id = $1 and period_id = $3`,
            [id, code, period.id],
          );
        }
        await log(client, node.version_id, id, "ubah_kode", { kode: node.code }, { kode: code }, actor);
      }
      warnings.push(...codeWarnings(code ?? node.code, level, parentCode));
      return { versionId: node.version_id, warnings };
    });
  }

  function addNode(versionId: string, parentId: string | null, code: string, name: string, actor: Actor, expectedPeriod?: string) {
    return tx(async (client) => {
      const { version, period } = await editContext(client, versionId, actor, expectedPeriod);
      if (!period && version.status !== "draft") throw new Error(`Tambah ${L} hanya di versi draf.`);
      const clean = code.trim().toUpperCase();
      if (!CODE.test(clean)) throw new Error(`Format kode harus seperti ${cfg.codeExample}.`);
      if (name.trim().length < 2) throw new Error(`Nama ${L} terlalu pendek.`);
      if (period) {
        versionId = await periodRevision(client, version, period, actor);
        if (versionId !== version.id && parentId) parentId = await copiedNodeId(client, versionId, parentId);
      }
      const parent = await parentInfo(client, versionId, parentId);
      if (parent.level >= 5) throw new Error("Level 5 adalah level terdalam.");
      await assertUniqueCode(client, versionId, clean);
      const { rows } = await client.query(`insert into ${R} (code, name, level, parent_id, version_id) values ($1, $2, $3, $4, $5) returning id`, [clean, name.trim(), parent.level + 1, parentId, versionId]);
      if (period && parentId && parent.level === 2 && leafLevels.includes(2)) {
        await assertLinkedHierarchy(client, period.id, [parentId]);
      }
      await log(client, versionId, rows[0].id, "tambah", null, { kode: clean, nama: name.trim(), induk: parent.code, level: parent.level + 1 }, actor);
      return { id: rows[0].id as string, versionId, warnings: codeWarnings(clean, parent.level + 1, parent.code) };
    });
  }

  function setNodeStatus(id: string, status: RabStatus, actor: Actor, expectedPeriod?: string) {
    return tx(async (client) => {
      const { version, period } = await editContext(client, (await nodeOf(client, id)).version_id, actor, expectedPeriod);
      const node = await nodeOf(client, id);
      if (!period && version.status !== "draft") throw new Error(`Status ${L} diubah lewat versi draf baru.`);
      if (node.status === status) return { versionId: version.id };
      const versionId = period ? await periodRevision(client, version, period, actor) : version.id;
      if (versionId !== version.id) id = await copiedNodeId(client, versionId, id);
      await client.query(`update ${R} set status = $2 where id = $1`, [id, status]);
      await log(client, versionId, id, status === "berlaku" ? "aktifkan" : "nonaktif", { kode: node.code, status: node.status }, { kode: node.code, status }, actor);
      return { versionId };
    });
  }

  /**
   * Hapus node yang baru ditambahkan di versi draf (mis. salah ketik). Node hasil salinan versi sebelumnya
   * tidak dihapus agar garis keturunan pemetaan tetap utuh — tandai "tidak berlaku" sebagai gantinya.
   */
  function deleteNode(id: string, actor: Actor) {
    return tx(async (client) => {
      const node = await nodeOf(client, id);
      const version = await versionOf(client, node.version_id, true);
      if (version.status !== "draft") throw new Error(`${L} hanya bisa dihapus di versi draf.`);
      const { rows } = await client.query(
        `select r.origin_id,
                exists (select 1 from ${R} c where c.parent_id = r.id) as has_children,
                exists (select 1 from ${U.table} u where ${usedBy("u")}) as used,
                exists (select 1 from ${R} d where d.origin_id = r.id) as has_descendant_versions
         from ${R} r where r.id = $1`,
        [id],
      );
      const info = rows[0];
      if (info.has_children) throw new Error("Hapus atau pindahkan dulu turunannya.");
      if (info.used) throw new Error(`${L} ini dipakai ${U.unit}. Tandai tidak berlaku sebagai gantinya.`);
      if (info.origin_id || info.has_descendant_versions) throw new Error(`${L} ini berasal dari versi sebelumnya. Tandai tidak berlaku agar pemetaan antarversi tetap utuh.`);
      await client.query(`delete from ${R} where id = $1`, [id]);
      await log(client, node.version_id, null, "hapus", { kode: node.code, nama: node.name, induk: node.parent_code }, null, actor);
    });
  }

  /** Terbitkan versi draf setelah memeriksa konsistensi hierarki. */
  function publishVersion(id: string, actor: Actor) {
    return tx(async (client) => {
      const version = await versionOf(client, id, true);
      if (version.status !== "draft") throw new Error("Versi ini sudah terbit.");
      const broken = await client.query(
        `select r.code from ${R} r left join ${R} p on p.id = r.parent_id
         where r.version_id = $1 and ((r.parent_id is null and r.level <> 1) or (p.id is not null and r.level <> p.level + 1))`,
        [id],
      );
      if (broken.rows.length) throw new Error(`Hierarki tidak konsisten: ${broken.rows.slice(0, 5).map((r) => r.code).join(", ")}.`);
      // Minimal satu node yang bisa dipilih isian (bawaan L3; RAA baru sampai L2).
      const leaves = await client.query(`select count(*)::int as n from ${R} where version_id = $1 and level = any($2) and status = 'berlaku'`, [id, leafLevels]);
      if (!leaves.rows[0].n) throw new Error(`Versi harus memiliki minimal satu ${L} Level ${leafLevels.join("/")} yang berlaku.`);
      await client.query(`update ${V} set status = 'published', published_at = now() where id = $1`, [id]);
      await log(client, id, null, "terbit", null, { nama: version.name }, actor);
    });
  }

  function deleteVersion(id: string) {
    return tx(async (client) => {
      const version = await versionOf(client, id, true);
      if (version.status !== "draft") throw new Error("Hanya versi draf yang dapat dihapus.");
      const used = await client.query(`select count(*)::int as n from architecture_periods where ${P} = $1`, [id]);
      if (used.rows[0].n) throw new Error("Versi masih dipakai periode.");
      await client.query(`update ${R} set origin_id = null where origin_id in (select id from ${R} where version_id = $1)`, [id]);
      await client.query(`delete from ${V} where id = $1`, [id]);
    });
  }

  /**
   * Pindahkan periode ke versi lain dan petakan ulang referensi setiap probis/layanannya melalui garis
   * keturunan node (origin_id), ke depan maupun ke belakang. Yang tidak punya padanan berlaku ditandai
   * `<col>_review` agar dipetakan ulang secara manual.
   */
  function remapPeriod(periodId: string, versionId: string, actor: Actor) {
    return tx(async (client) => {
      await lockPeriodReferences(client);
      const version = await versionOf(client, versionId);
      if (version.status !== "published") throw new Error("Hanya versi yang sudah terbit yang bisa dipakai periode.");
      const period = (await client.query(`select id, name, ${P} as version from architecture_periods where id = $1 for update`, [periodId])).rows[0];
      if (!period) throw new Error("Periode tidak ditemukan.");
      if (period.version === versionId) return { total: 0, mapped: 0, review: 0 };

      const target = new Map((await client.query(`select id, code, level, status, parent_id from ${R} where version_id = $1`, [versionId])).rows.map((r) => [r.id as string, r]));
      const parents = new Set([...target.values()].map((r) => r.parent_id as string | null).filter(Boolean));
      // Garis keturunan: pasangan (node, leluhur) mengikuti origin_id.
      const lineage = (
        await client.query(
          `with recursive lin(node, anc) as (
             select id, origin_id from ${R} where origin_id is not null
             union select l.node, r.origin_id from lin l join ${R} r on r.id = l.anc where r.origin_id is not null)
           select node, anc from lin`,
        )
      ).rows as { node: string; anc: string }[];
      const forward = new Map<string, string>();
      const backward = new Map<string, string>();
      for (const { node, anc } of lineage) {
        if (target.has(node) && !forward.has(anc)) forward.set(anc, node);
        if (target.has(anc) && !backward.has(node)) backward.set(node, anc);
      }
      const map = (id: string | null) => (id ? (target.has(id) ? id : (forward.get(id) ?? backward.get(id) ?? null)) : null);

      const c = U.col;
      const rows = (await client.query(`select id, ${c}_id as l3, ${c}4_id as l4id, ${c}5_id as l5id, ${c}_l4 as t4, ${c}_l5 as t5 from ${U.table} where period_id = $1`, [periodId])).rows;
      const updates = rows.map((p) => {
        const n3 = map(p.l3);
        const t3 = n3 ? target.get(n3) : undefined;
        const ok3 = !!t3 && t3.status === "berlaku" && (t3.level === 3 || (leafLevels.includes(t3.level) && !parents.has(n3)));
        const n4 = map(p.l4id);
        const t4 = n4 ? target.get(n4) : undefined;
        const ok4 = !p.l4id || (!!t4 && t4.level === 4 && t4.parent_id === n3 && t4.status === "berlaku");
        const n5 = map(p.l5id);
        const t5 = n5 ? target.get(n5) : undefined;
        const ok5 = !p.l5id || (!!t5 && t5.level === 5 && t5.parent_id === n4 && t5.status === "berlaku");
        return {
          id: p.id,
          l3: ok3 ? n3 : p.l3,
          l4: p.l4id ? (ok4 ? n4 : null) : null,
          l5: p.l5id ? (ok5 ? n5 : null) : null,
          t4: p.l4id && ok4 ? t4!.code : p.t4,
          t5: p.l5id && ok5 ? t5!.code : p.t5,
          review: !(ok3 && ok4 && ok5),
        };
      });

      for (let i = 0; i < updates.length; i += 1000) {
        const batch = updates.slice(i, i + 1000);
        await client.query(
          `update ${U.table} t set ${c}_id = u.l3, ${c}4_id = u.l4, ${c}5_id = u.l5, ${c}_l4 = u.t4, ${c}_l5 = u.t5, ${c}_review = u.review, updated_at = now()
           from unnest($1::uuid[], $2::uuid[], $3::uuid[], $4::uuid[], $5::text[], $6::text[], $7::boolean[]) as u(id, l3, l4, l5, t4, t5, review)
           where t.id = u.id`,
          [batch.map((u) => u.id), batch.map((u) => u.l3), batch.map((u) => u.l4), batch.map((u) => u.l5), batch.map((u) => u.t4), batch.map((u) => u.t5), batch.map((u) => u.review)],
        );
      }
      await client.query(`update architecture_periods set ${P} = $2 where id = $1`, [periodId, versionId]);
      const review = updates.filter((u) => u.review).length;
      await log(client, versionId, null, "pakai_periode", null, { periode: period.name, [U.unit]: updates.length, perlu_pemetaan: review }, actor);
      return { total: updates.length, mapped: updates.length - review, review };
    });
  }

  return {
    label: L,
    editsActivePeriod: !!cfg.activePeriodEdits,
    loadSet,
    setSafe,
    listVersions,
    versionNodes,
    versionChanges,
    createVersion,
    updateNode,
    addNode,
    setNodeStatus,
    deleteNode,
    publishVersion,
    deleteVersion,
    remapPeriod,
  };
}

export type VersionedRef = ReturnType<typeof makeVersionedRef>;
