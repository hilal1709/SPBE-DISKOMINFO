import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { getDb } from "@/lib/db";
import { rai } from "@/lib/infrastruktur/rai";
import { ral } from "@/lib/layanan/ral";
import type { Actor } from "@/lib/permissions";
import { createPeriod, setActivePeriod } from "@/lib/probis/periods";
import { rab } from "@/lib/probis/rab";

const url = new URL(process.env.REFERENCE_TEST_DATABASE_URL ?? "postgres://localhost/");
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.pathname !== "/spbe_reference_test") {
  throw new Error("REFERENCE_TEST_DATABASE_URL harus menunjuk database lokal spbe_reference_test.");
}
process.env.DATABASE_URL = url.toString();

const actor: Actor = { id: null, name: "Penguji", role: "superadmin", roleName: "Superadmin", opdId: null, demo: false, perms: [] };

test("revisi terbit RAB dan RAI mengisolasi periode aktif dan menjaga tautan", async () => {
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  const suffix = randomUUID();
  const activeName = `Uji aktif ${suffix}`;
  const oldName = `Uji lama ${suffix}`;
  const fixtures: string[] = [];
  const one = async <T extends pg.QueryResultRow>(sql: string, args: unknown[] = []) => {
    const { rows: [row] } = await client.query<T>(sql, args);
    assert.ok(row);
    return row;
  };
  const add = async (kind: "rab" | "rai", version: string, code: string, level: number, parent?: string) => {
    const row = await one<{ id: string }>(
      `insert into ${kind}_references (version_id, code, name, level, parent_id)
       values ($1, $2, $2, $3, $4) returning id`,
      [version, code, level, parent ?? null],
    );
    return row.id;
  };
  const prior = (await client.query<{ id: string }>("select id from architecture_periods where is_active")).rows[0];
  const rabSource = await one<{ id: string }>(
    "insert into rab_versions (name, status, published_at) values ($1, 'published', now()) returning id",
    [`Uji RAB ${suffix}`],
  );
  const raiSource = await one<{ id: string }>(
    "insert into rai_versions (name, status, published_at) values ($1, 'published', now()) returning id",
    [`Uji RAI ${suffix}`],
  );
  try {
    const rab1 = await add("rab", rabSource.id, "RAB.90", 1);
    const rab2 = await add("rab", rabSource.id, "RAB.90.01", 2, rab1);
    await add("rab", rabSource.id, "RAB.90.02", 2, rab1);
    const rab3 = await add("rab", rabSource.id, "RAB.90.01.01", 3, rab2);
    const otherRab3 = await add("rab", rabSource.id, "RAB.90.01.02", 3, rab2);
    const rab4 = await add("rab", rabSource.id, "RAB.90.01.01.01", 4, rab3);
    const rab5 = await add("rab", rabSource.id, "RAB.90.01.01.01.01", 5, rab4);
    const rai1 = await add("rai", raiSource.id, "RAI.90", 1);
    const rai2 = await add("rai", raiSource.id, "RAI.90.01", 2, rai1);
    const otherRai2 = await add("rai", raiSource.id, "RAI.90.02", 2, rai1);
    const { id: opd } = await one<{ id: string }>("select id from opd limit 1");

    for (const [name, start] of [[activeName, 2080], [oldName, 2075]] as const) {
      const { id } = await one<{ id: string }>(
        `insert into architecture_periods (name, start_year, end_year, rab_version_id, rai_version_id)
         values ($1, $2, $2, $3, $4) returning id`,
        [name, start, rabSource.id, raiSource.id],
      );
      fixtures.push(id);
      await client.query(
        `insert into process_businesses (code, name, opd_id, period_id, rab_id, rab4_id, rab5_id, rab_l4, rab_l5, rab_review)
         values ($1, 'Probis tertaut', $3, $4, $5, $6, $7, 'RAB.90.01.01.01', 'RAB.90.01.01.01.01', true),
                ($2, 'Probis bebas', $3, $4, $5, null, null, 'Teks bebas', null, false)`,
        [`uji-linked-${id}`, `uji-text-${id}`, opd, id, rab3, rab4, rab5],
      );
      await client.query(
        "insert into services (code, name, opd_id, period_id, rab_id) values ($1, 'Layanan', $2, $3, $4)",
        [`uji-service-${id}`, opd, id, rab2],
      );
      await client.query(
        "insert into infrastructures (code, kind, name, opd_id, period_id, rai_id) values ('UJI-INFRA', 'server', 'Server', $1, $2, $3)",
        [opd, id, rai2],
      );
    }
    const [active, old] = fixtures;
    await setActivePeriod(old);
    await assert.rejects(rab.updateNode(rab3, { name: "Kedaluwarsa" }, actor, activeName), /periode aktif/);
    await setActivePeriod(active);
    await assert.rejects(rab.updateNode(rab3, { name: "Tanpa konteks periode" }, actor), /periode aktif/);
    await assert.rejects(rab.updateNode(rab3, { code: "RAB.90.01.02", name: "Gagal" }, actor, activeName), /sudah dipakai/);
    await assert.rejects(rai.addNode(raiSource.id, rai2, "RAI.90.01.01", "Turunan", actor, activeName), /tautan infrastruktur/);
    assert.deepEqual(
      await one("select rab_version_id, rai_version_id from architecture_periods where id = $1", [active]),
      { rab_version_id: rabSource.id, rai_version_id: raiSource.id },
    );
    assert.equal((await rab.updateNode(rab3, {}, actor, activeName)).versionId, rabSource.id);

    const attempts = await Promise.allSettled([
      rab.updateNode(rab4, { code: "RAB.90.01.01.07" }, actor, activeName),
      rab.updateNode(rab4, { code: "RAB.90.01.01.07" }, actor, activeName),
    ]);
    const saved = attempts.filter((result) => result.status === "fulfilled");
    assert.equal(saved.length, 1);
    assert.match(String(attempts.find((result) => result.status === "rejected")?.reason), /periode aktif/);
    const editedRab = saved[0].value.versionId;
    assert.notEqual(editedRab, rabSource.id);
    const activeRab = await rab.versionNodes(editedRab);
    const idFor = (code: string) => activeRab.find((node) => node.code === code)!.id;
    const recordSql = "select rab_id, rab4_id, rab5_id, rab_l4, rab_l5, rab_review from process_businesses where code = $1";
    assert.deepEqual(await one(recordSql, [`uji-linked-${active}`]), {
      rab_id: idFor("RAB.90.01.01"), rab4_id: idFor("RAB.90.01.01.07"), rab5_id: idFor("RAB.90.01.01.01.01"),
      rab_l4: "RAB.90.01.01.07", rab_l5: "RAB.90.01.01.01.01", rab_review: true,
    });
    assert.deepEqual(await one(recordSql, [`uji-linked-${old}`]), {
      rab_id: rab3, rab4_id: rab4, rab5_id: rab5, rab_l4: "RAB.90.01.01.01", rab_l5: "RAB.90.01.01.01.01", rab_review: true,
    });
    assert.deepEqual(await one("select rab_l4, rab4_id from process_businesses where code = $1", [`uji-text-${active}`]), { rab_l4: "Teks bebas", rab4_id: null });
    assert.deepEqual(await one("select rab_id from services where period_id = $1", [active]), { rab_id: idFor("RAB.90.01") });
    assert.deepEqual(await one("select rab_id from services where period_id = $1", [old]), { rab_id: rab2 });
    await assert.rejects(rab.updateNode(idFor("RAB.90.01.01.07"), { parentId: idFor("RAB.90.01.02") }, actor, activeName), /tautan probis/);
    await assert.rejects(rab.updateNode(idFor("RAB.90"), { parentId: idFor("RAB.90.01") }, actor, activeName), /turunan/);
    await assert.rejects(rab.updateNode(idFor("RAB.90.01"), { parentId: null }, actor, activeName), /tautan probis|tautan layanan/);
    const moved = await rab.updateNode(idFor("RAB.90.01.01"), { name: "Nama aktif", parentId: idFor("RAB.90.02") }, actor, activeName);
    assert.equal(moved.versionId, editedRab);
    assert.equal((await rab.versionNodes(editedRab)).find((node) => node.code === "RAB.90.01.01")?.parent, "RAB.90.02");
    assert.equal((await rab.versionChanges(editedRab)).filter((change) => change.action === "revisi_periode").length, 1);
    await assert.rejects(rab.updateNode(otherRab3, { name: "Nama periode lama" }, actor, activeName), /periode aktif/);

    const added = await rai.addNode(raiSource.id, otherRai2, "RAI.90.02.01", "Turunan", actor, activeName);
    const copiedRai2 = (await rai.versionNodes(added.versionId)).find((node) => node.code === "RAI.90.01")!;
    assert.equal((await rai.setNodeStatus(copiedRai2.id, "tidak_berlaku", actor, activeName)).versionId, added.versionId);
    assert.deepEqual(await one("select rai_id from infrastructures where period_id = $1", [active]), { rai_id: copiedRai2.id });
    assert.deepEqual(await one("select rai_id from infrastructures where period_id = $1", [old]), { rai_id: rai2 });
    assert.deepEqual(await one("select status from rai_references where id = $1", [rai2]), { status: "berlaku" });
    assert.deepEqual(await one("select status from rai_references where id = $1", [copiedRai2.id]), { status: "tidak_berlaku" });

    const nextPeriod = await createPeriod(2095, 2099);
    fixtures.push(nextPeriod.id);
    assert.deepEqual(await one("select rab_version_id, rai_version_id from architecture_periods where id = $1", [nextPeriod.id]),
      { rab_version_id: rabSource.id, rai_version_id: raiSource.id });

    const draft = await rab.createVersion(editedRab, `Uji draf ${suffix}`, null, actor);
    assert.equal((await rab.addNode(draft, null, "RAB.91", "Draf", actor)).versionId, draft);
    await rab.deleteVersion(draft);
    const olderRal = (await ral.listVersions()).find((version) => version.status === "published")!;
    const ralNode = (await ral.versionNodes(olderRal.id))[0];
    assert.equal((await ral.updateNode(ralNode.id, { name: ralNode.name }, actor)).versionId, olderRal.id);
    await assert.rejects(ral.addNode(olderRal.id, null, "RAL.90", "RAL", actor), /hanya di versi draf/);
  } finally {
    if (prior) await setActivePeriod(prior.id);
    for (const table of ["services", "process_businesses", "infrastructures"]) {
      await client.query(`delete from ${table} where period_id = any($1)`, [fixtures]);
    }
    await client.query("delete from architecture_periods where id = any($1)", [fixtures]);
    await client.query("delete from rab_versions where id = $1 or based_on = $1", [rabSource.id]);
    await client.query("delete from rai_versions where id = $1 or based_on = $1", [raiSource.id]);
    await client.end();
    await getDb()?.end();
  }
});
