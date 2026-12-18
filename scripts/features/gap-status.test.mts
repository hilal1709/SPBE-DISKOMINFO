import assert from "node:assert/strict";
import { test } from "node:test";
import type { PoolClient } from "pg";
import type { ChainRow } from "@/lib/gap/chain";
import { detectGaps } from "@/lib/gap/detect";
import { filterCoverage, filterFindings, findingProbisStatus, importBlocker } from "@/lib/gap/filters";
import { gapInput } from "@/lib/gap/schema";
import type { GapRecord } from "@/lib/types";
import { assessProbis, chainStages, ruleConfig } from "@/lib/gap/rules";
import { pack, unpack } from "@/lib/pack";

const base = { name: "Proses", opd: "A", opdName: "Dinas A", priority: "tinggi" as const, layanan: 1, data: 0, aplikasi: 0, infrastruktur: 0, keamanan: 0 };
const rows: ChainRow[] = [
  { ...base, code: "P1", probisStatus: "new" },
  { ...base, code: "P2", probisStatus: "upgrade" },
  { ...base, code: "P3", probisStatus: "as_is" },
  { ...base, code: "P4", opd: "B", opdName: "Dinas B", probisStatus: "new" },
];

test("matriks dan ekspor gap menggabungkan filter OPD dan status probis", () => {
  const data = unpack(pack(rows));
  assert.deepEqual(filterCoverage(data, [], []), rows);
  assert.deepEqual(filterCoverage(data, ["A"], ["new", "upgrade"]), rows.slice(0, 2));
  assert.deepEqual(filterCoverage(data, [], ["as_is"]), [rows[2]]);
  assert.deepEqual(filterCoverage(data, ["B"], ["upgrade"]), []);
});

test("status probis hanya melekat pada temuan proses bisnis di dalam cakupan", () => {
  const byCode = new Map(filterCoverage(rows, ["A"], []).map((r) => [r.code, r.probisStatus]));
  assert.equal(findingProbisStatus({ rule: "probis_tanpa_layanan", subjectCode: "P1" }, byCode), "new");
  assert.equal(findingProbisStatus({ rule: "probis_tanpa_aplikasi", subjectCode: "P2" }, byCode), "upgrade");
  assert.equal(findingProbisStatus({ rule: "probis_tanpa_aplikasi", subjectCode: "P4" }, byCode), undefined);
  assert.equal(findingProbisStatus({ rule: "layanan_tanpa_data", subjectCode: "P1" }, byCode), undefined);
  assert.equal(findingProbisStatus({ rule: null, subjectCode: null }, byCode), undefined);
});

const manual: GapRecord = {
  id: "manual", period: "2025–2029", code: "G1", opdId: "opd-a", opdName: "Dinas A", opdCode: "A", domain: "manajemen",
  subjectName: "Kapasitas SDM", subjectCode: null, rule: null, sasaran: null, asIs: "Belum ada pelatihan", target: "Petugas terlatih",
  rekomendasi: "Pelatihan operator", priority: "tinggi", status: "terbuka", isSample: false, roadmapId: null,
  roadmapCode: null, roadmapStatus: null, note: null, updatedAt: "",
};

test("filter tinggi berlaku terpisah pada matriks dan temuan, termasuk temuan manual tanpa probis", () => {
  const data: ChainRow[] = [rows[0], { ...rows[1], priority: "sedang" }, { ...rows[2], priority: null }];
  const byCode = new Map(data.map((r) => [r.code, r.probisStatus]));
  assert.deepEqual(filterCoverage(data, [], [], ["tinggi"]), [rows[0]]);
  assert.deepEqual(filterCoverage(data, [], [], []), data);
  const gap: GapRecord = { ...manual, id: "gap", subjectCode: "P1", rule: "probis_tanpa_data", priority: "sedang" };
  assert.deepEqual(filterFindings([manual, gap], [], [], ["tinggi"], byCode), [manual]);
  assert.deepEqual(filterFindings([manual, gap], ["A"], ["new"], ["sedang"], byCode), [gap]);
  assert.deepEqual(filterFindings([manual], [], [], ["tinggi"], new Map()), [manual]);
  assert.deepEqual(filterFindings([manual], ["B"], [], [], byCode), []);
});

test("temuan manual dan contoh bisa dipilih, sedangkan temuan tertutup, tertaut, atau OPD tidak aktif tetap diblokir", () => {
  const active = new Set(["A"]);
  const input = { ...manual, opd: manual.opdCode, sasaran: "" };
  assert.ok(gapInput.safeParse(input).success);
  assert.ok(!gapInput.safeParse({ ...input, rekomendasi: "" }).success);
  assert.equal(importBlocker(manual, active), null);
  assert.equal(importBlocker({ ...manual, isSample: true }, active), null);
  assert.ok(importBlocker({ ...manual, status: "diabaikan" }, active));
  assert.ok(importBlocker({ ...manual, roadmapId: "R1" }, active));
  assert.ok(importBlocker(manual, new Set()));
  assert.ok(importBlocker({ ...manual, opdCode: null }, active));
  assert.ok(importBlocker({ ...manual, sasaran: "AB" }, active));
  assert.ok(importBlocker({ ...manual, rekomendasi: "  " }, active));
  assert.ok(importBlocker({ ...manual, rekomendasi: "x".repeat(251) }, active));
});

test("tepat tiga domain kosong menaikkan semua prioritas dan dua domain kembali mengikuti aturan dasar", () => {
  const two = { layanan: 1, data: 0, aplikasi: 4, infrastruktur: 0, keamanan: 2 };
  for (const status of ["as_is", "upgrade", "new"] as const) {
    const three = assessProbis(status, { ...two, keamanan: 0 });
    assert.equal(three.overall, "tinggi");
    assert.deepEqual(three.byStage, { data: "tinggi", infrastruktur: "tinggi", keamanan: "tinggi" });
    const partial = assessProbis(status, two);
    assert.equal(partial.overall, "sedang");
    assert.deepEqual(partial.byStage, { data: status === "as_is" ? "sedang" : "rendah", infrastruktur: "sedang" });
    assert.equal(assessProbis(status, { ...two, data: 1, infrastruktur: 1 }).overall, null);
  }
  const mixed = assessProbis("as_is", { ...two, layanan: 0, infrastruktur: 1 });
  assert.equal(mixed.overall, "tinggi");
  assert.deepEqual(mixed.byStage, { layanan: "tinggi", data: "sedang" });
});

test("pemindaian menghasilkan satu temuan untuk tiap domain yang kosong pada probis tervalidasi", async () => {
  const pb = {
    code: "AS", name: "Perencanaan", probis_status: "as_is", opd_id: "opd-a", strategic_goal: "Sasaran A",
    layanan: 0, data: 0, aplikasi: 0, infrastruktur: 0, keamanan: 0,
  };
  const complete = { ...pb, code: "lengkap", layanan: 2, data: 1, aplikasi: 1, infrastruktur: 1, keamanan: 2 };
  const coverage = [
    pb, complete,
    ...chainStages.map((stage) => ({ ...complete, code: stage, [stage]: 0 })),
    ...["new", "upgrade"].map((status) => ({ ...complete, code: status, probis_status: status, aplikasi: 0 })),
  ];
  let reads = 0;
  const client = {
    async query(sql: string | { text: string }, params: unknown[]) {
      if (typeof sql !== "string") return { rows: [] };
      reads++;
      assert.deepEqual(params, ["periode-a", null, null]);
      assert.match(sql, /p\.period_id = \$1 and p\.status = 'approved'/);
      assert.doesNotMatch(sql, /p\.probis_status\s+in/i);
      return { rows: coverage };
    },
  } as unknown as PoolClient;

  const findings = await detectGaps(client, "periode-a");
  assert.equal(reads, 1);
  const forCode = (code: string) => findings.filter((f) => f.subject_code === code);
  assert.deepEqual(forCode("lengkap"), []);
  assert.deepEqual(forCode("AS").map((f) => ruleConfig[f.rule].stage), chainStages);
  assert.deepEqual(forCode("AS").map((f) => f.priority), Array(5).fill("tinggi"));
  for (const f of forCode("AS")) {
    assert.match(f.as_is, /AS-IS/);
    assert.equal(f.opd_id, pb.opd_id);
    assert.equal(f.sasaran, pb.strategic_goal);
    assert.equal(ruleConfig[f.rule].subjectDomain, "probis");
    assert.equal(ruleConfig[f.rule].domain, ruleConfig[f.rule].stage);
  }
  for (const stage of chainStages) assert.deepEqual(forCode(stage).map((f) => ruleConfig[f.rule].stage), [stage]);
  assert.deepEqual(chainStages.map((stage) => forCode(stage)[0]?.priority), ["tinggi", "sedang", "tinggi", "sedang", "tinggi"]);
  assert.deepEqual(forCode("new").map((f) => f.priority), ["tinggi"]);
  assert.deepEqual(forCode("upgrade").map((f) => f.priority), ["sedang"]);
});
