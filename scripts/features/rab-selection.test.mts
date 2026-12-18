import assert from "node:assert/strict";
import { test } from "node:test";
import { makeRabIndex, type RabNode } from "@/lib/probis/rab-index";
import { activePath, rabFields, ralFields, radFields, raaFields, raiFields } from "@/lib/reference/selection";
import { makeProbisInput } from "@/lib/probis/schema";
import { makeLayananInput } from "@/lib/layanan/schema";
import { makeDataInput } from "@/lib/data/schema";
import { makeAplikasiInput } from "@/lib/aplikasi/schema";
import { makeInfrastrukturInput } from "@/lib/infrastruktur/schema";

const { restore: restoreRab, select: selectRab } = rabFields;

function node(code: string, level: RabNode["level"], parent?: string, status: RabNode["status"] = "berlaku"): RabNode {
  return { code, name: code, level, parent, status };
}

const nodes = [
  node("sektor", 1), node("urusan", 2, "sektor"), node("utama", 3, "urusan"),
  node("baru", 4, "utama"), node("lama", 4, "utama", "tidak_berlaku"), node("akhir", 5, "baru"),
  node("lain", 3, "urusan"), node("nonaktif", 4, "lain", "tidak_berlaku"),
];
const rab = makeRabIndex(nodes);
const full = { rab3: "utama", rabL4: "baru", rabL5: "akhir" };
const empty = { rab3: "", rabL4: "", rabL5: "" };

test("pilihan L3 hingga L5 menghasilkan jalur lengkap berdasarkan induk dan turunan aktif tunggal", () => {
  for (const code of ["utama", "baru", "akhir"]) assert.deepEqual(selectRab(rab, code), full);
  assert.deepEqual(activePath(rab, "akhir").map((n) => n.code), ["sektor", "urusan", "utama", "baru", "akhir"]);
  assert.deepEqual(selectRab(rab, "lain"), { ...empty, rab3: "lain" });
  for (const code of ["lama", "asing", null]) assert.deepEqual(selectRab(rab, code), empty);
});

test("pengisian berhenti pada percabangan dan pilihan langsung L5 tetap mengisi L3–4", () => {
  const many = makeRabIndex([...nodes, node("lain4", 4, "utama"), node("lain5", 5, "baru")]);
  assert.deepEqual(selectRab(many, "utama"), { ...empty, rab3: "utama" });
  assert.deepEqual(selectRab(many, "baru"), { ...full, rabL5: "" });
  assert.deepEqual(selectRab(many, "lain5"), { ...full, rabL5: "lain5" });
});

test("edit dan pergantian periode hanya mempertahankan jalur yang masih valid", () => {
  assert.deepEqual(restoreRab(rab, full), full);
  assert.deepEqual(restoreRab(rab, { ...full, rabL5: "" }), { ...full, rabL5: "" });
  assert.deepEqual(restoreRab(rab, { ...full, rabL4: "teks lama" }), { ...empty, rab3: "utama" });
  const moved = makeRabIndex(nodes.map((n) => n.code === "baru" ? { ...n, parent: "lain" } : n));
  assert.deepEqual(restoreRab(moved, full), { ...empty, rab3: "utama" });
  assert.deepEqual(restoreRab(makeRabIndex([]), full), empty);
});

test("formulir menolak teks bebas, kode nonaktif dan salah cabang tanpa mengubah aturan impor", () => {
  const form = makeProbisInput(rab, { referencesOnly: true });
  const input = { opd: "OPD", name: "Probis uji", probisStatus: "new", period: "2026", ...full };
  assert.ok(form.safeParse(input).success);
  assert.ok(form.safeParse({ ...input, rabL4: "", rabL5: "" }).success);
  for (const change of [{ rab3: "lain" }, { rabL4: "lama" }, { rabL4: "" }, { rabL5: "asing" }]) {
    assert.equal(form.safeParse({ ...input, ...change }).success, false);
  }
  const old = { ...input, rabL5: "teks lama" };
  const noL5 = makeRabIndex(nodes.filter((n) => n.level < 5));
  assert.ok(makeProbisInput(noL5).safeParse(old).success);
  assert.equal(makeProbisInput(noL5, { referencesOnly: true }).safeParse(old).success, false);
  const inactive = makeRabIndex([node("sektor", 1, undefined, "tidak_berlaku"), ...nodes.slice(1)]);
  assert.deepEqual(selectRab(inactive, "akhir"), empty);
  assert.equal(makeProbisInput(inactive, { referencesOnly: true }).safeParse(input).success, false);
});

test("L2 tanpa anak hanya boleh menjadi klasifikasi utama untuk RAD, RAA, dan RAI", () => {
  const index = makeRabIndex([...nodes, node("daun", 2, "sektor"), node("cabang", 2, "sektor"), node("arsip", 3, "cabang", "tidak_berlaku")]);
  for (const fields of [rabFields, ralFields, radFields, raaFields, raiFields]) {
    assert.deepEqual(fields.select(index, "daun"), fields.write(fields.leafL2 ? "daun" : ""));
    assert.deepEqual(fields.select(index, "cabang"), fields.write());
    assert.deepEqual(fields.select(index, "urusan"), fields.write());
    assert.deepEqual(fields.select(makeRabIndex(nodes.slice(0, 6)), "sektor"), fields.write("utama", "baru", "akhir"));
  }
});

const common = { opd: "OPD", name: "Uji", period: "2026", probis: ["P"], uraian: "Uraian pengujian", tujuan: "Tujuan pengujian" };
const strict = { referencesOnly: true };
for (const [fields, schema, input] of [
  [ralFields, makeLayananInput(rab, rab, strict), { ...common, metode: "elektronik", target: ["asn"] }],
  [radFields, makeDataInput(rab, strict), { ...common, sifat: "terbuka", jenis: "statistik", validitas: "Harian", interoperabel: true }],
  [raaFields, makeAplikasiInput(rab, strict), { ...common, fungsi: "Fungsi pengujian", luaran: "Laporan", basis: "web", lisensi: "open_source", bahasa: "TS", pengembang: "PD" }],
  [raiFields, makeInfrastrukturInput(rab, strict), { ...common, probis: [], jenis: "fasilitas" }],
] as const) {
  test(`${fields.base} memvalidasi L4 dan L5, termasuk kode salah cabang, tidak aktif, dan teks lama`, () => {
    const selected = fields.select(rab, "akhir");
    assert.deepEqual(selected, fields.write("utama", "baru", "akhir"));
    const output = schema.parse({ ...input, ...selected });
    assert.equal(Reflect.get(output, fields.l4), "baru");
    assert.equal(Reflect.get(output, fields.l5), "akhir");
    assert.ok(schema.safeParse({ ...input, ...fields.write("utama") }).success);
    for (const invalid of [fields.write("lain", "baru"), fields.write("utama", "lama"), fields.write("utama", "", "akhir"), fields.write("lain", "teks lama")]) {
      assert.equal(schema.safeParse({ ...input, ...invalid }).success, false);
    }
  });
}
