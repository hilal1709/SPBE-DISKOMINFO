import assert from "node:assert/strict";
import { isBuiltin } from "node:module";
import { test } from "node:test";
import { inputProducers, institutions, processAffairs, processSuggestions } from "@/lib/cms/dependencies";
import { applicationMatch } from "@/lib/infrastruktur/application-match";
import { changeSuppliers, savedSuppliers, supplierList } from "@/lib/aplikasi/data-flow";
import { makeAplikasiInput } from "@/lib/aplikasi/schema";
import { makeRabIndex } from "@/lib/probis/rab-index";

test("urusan otomatis membutuhkan satu urusan aktif untuk seluruh proses", () => {
  const active = [{ code: "U", name: "Pendidikan" }, { code: "V", name: "Kesehatan" }];
  const options = [{ code: "P1", rab2: "U" }, { code: "P2", rab2: "U" }, { code: "P3", rab2: "V" }, { code: "P4", rab2: "lama" }];
  assert.equal(processAffairs(options, ["P1", "P2"], active).automatic, "U");
  assert.deepEqual(processAffairs(options, ["P2", "P3"], active), { automatic: "", choices: active });
  assert.deepEqual(processAffairs(options, ["P1", "hilang"], active), { automatic: "", choices: [active[0]] });
  assert.deepEqual(processAffairs(options, ["P4"], active), { automatic: "", choices: [] });
  assert.equal(processAffairs(options, [], active).automatic, "");
});

test("saran dari beberapa layanan dibatasi pilihan yang sah dan belum dipilih", () => {
  const probis = ["P1", "P2", "P3"].map((code) => ({ code, name: code }));
  const layanan = [["P1", "P2", "di luar cakupan"], ["P2"], ["P3"]].map((codes, i) => ({ code: String(i), name: String(i), probis: codes }));
  const values = { layanan: ["0", "1"], probis: ["P1"] };
  assert.deepEqual(processSuggestions({ layanan, probis }, values), [probis[1]]);
  assert.deepEqual(values.probis, ["P1"]);
  assert.deepEqual(processSuggestions({ layanan, probis }, { layanan: [], probis: [] }), []);
});

test("supplier hanya mengikuti inputan, produsen teks menjadi saran dan tambahan manual tetap unik", () => {
  const data = [
    { code: "A", name: "A", producer: "Dinas A" },
    { code: "B", name: "B", producer: " dinas  A " },
    { code: "C", name: "C", legacyProducer: "Instansi C" },
    { code: "D", name: "D", producer: "Dinas D" },
  ];
  const sources = inputProducers(data, ["A", "B", "C", "teks"]);
  assert.deepEqual(sources, { automatic: ["Dinas A"], suggestions: ["Instansi C"] });
  assert.deepEqual(institutions([...sources.automatic, "DINAS A", "Manual"]), ["Dinas A", "Manual"]);
  assert.deepEqual(institutions(["Dinas A", "Manual"], ["dinas a"]), ["Manual"]);
  assert.deepEqual(inputProducers(data, []).automatic, []);
});

test("koreksi supplier tersimpan saat edit ulang, termasuk saat semua supplier otomatis dilepas", () => {
  const data = [{ code: "A", name: "Daftar A", producer: "Dinas A" }, { code: "B", name: "Daftar B", producer: "Dinas B" }];
  const producers = inputProducers(data, ["A"]).automatic;
  const schema = makeAplikasiInput(makeRabIndex([]), { referencesOnly: true }).shape.supplier;
  const reopen = (selected: string[]) => {
    const selection = changeSuppliers(selected, producers, []);
    const supplier = schema.parse(supplierList(producers, selection).value);
    return savedSuppliers(data, { inputData: "A", supplier });
  };
  const old = savedSuppliers(data, { inputData: "A", supplier: null });
  assert.deepEqual(supplierList(producers, old).names, ["Dinas A"]);
  assert.deepEqual(supplierList(producers, reopen([])).names, []);
  assert.deepEqual(supplierList(producers, reopen(["Manual"])).names, ["Manual"]);
  assert.deepEqual(supplierList(["Dinas A", "Dinas B"], reopen(["Manual"])).names, ["Dinas B", "Manual"]);
  assert.deepEqual(supplierList([], reopen(["Dinas A", "Manual"])).names, ["Manual"]);
  assert.deepEqual(supplierList([], changeSuppliers(["Dinas A"], producers, ["Dinas A"])).names, ["Dinas A"]);
});

// Node 20 didukung proyek. SQLite bawaan tersedia mulai Node 22.
const sqlite: string = "node:sqlite";
test("pencocokan SQL menghormati kode, jenis, periode, dan nama lama yang ambigu", { skip: !isBuiltin(sqlite) }, async () => {
  const { DatabaseSync } = await import(sqlite);
  // Hanya SELECT dengan data sintetis, tanpa koneksi ke basis data proyek.
  const db = new DatabaseSync(":memory:");
  try {
    const rows: { app: number; code: string }[] = db.prepare(`
      with infrastructures(id, period_id, code, kind, name) as (values
        (1,1,'X','server','Utama'), (2,1,'Y','fasilitas','Utama'), (3,2,'X','server','Utama'),
        (4,1,'Z','cloud','Utama'), (5,1,'P','jip','Jaringan'), (6,1,'Q','server','X')),
      applications(id, period_id, cloud, server, splp, jip) as (values
        (1,1,null,'utama',null,null), (2,1,null,' X ',null,null), (3,1,' UTAMA ',null,null,'P'),
        (4,2,null,'utama',null,null), (5,1,null,'Y','P',null), (6,1,null,'Jaringan',null,null))
      select a.id as app, i.code from applications a join infrastructures i on ${applicationMatch}
      order by app, i.code
    `).all();
    assert.deepEqual(rows.map((r) => [r.app, r.code]), [[2,"X"], [3,"P"], [3,"Z"], [4,"X"], [5,"Y"]]);
  } finally {
    db.close();
  }
});
