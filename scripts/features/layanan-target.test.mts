import assert from "node:assert/strict";
import { test } from "node:test";
import { allLayanan } from "@/lib/layanan/generate";
import { toTargets } from "@/lib/layanan/import";
import { countBy, emptyFilter, filterLayanan } from "@/lib/layanan/query";
import { formatTargets } from "@/lib/layanan/reference";
import { makeLayananInput } from "@/lib/layanan/schema";
import { makeRabIndex } from "@/lib/probis/rab-index";
import type { Layanan } from "@/lib/types";

test("form layanan menyimpan semua pilihan valid dan mewajibkan minimal satu target", () => {
  const ral = makeRabIndex([{ code: "RAL.01.01.01", name: "Uji", level: 3, status: "berlaku" }]);
  const schema = makeLayananInput(ral, makeRabIndex([]));
  const input = { opd: "OPD", name: "Layanan Uji", period: "2026", tujuan: "Tujuan layanan uji", metode: "hybrid", ral3: "RAL.01.01.01" };
  assert.deepEqual(schema.parse({ ...input, target: ["usaha", "masyarakat", "usaha"] }).target, ["masyarakat", "usaha"]);
  assert.deepEqual(schema.parse({ ...input, target: ["asn"] }).target, ["asn"]);
  for (const target of [[], ["masyarakat", "asing"]]) {
    const result = schema.safeParse({ ...input, target });
    assert.equal(result.error?.issues[0]?.path[0], "target");
  }
});

test("target hasil ekspor bisa dibaca kembali tanpa memecah label ASN/Pegawai", () => {
  const targets = ["masyarakat", "usaha", "asn", "pemerintah"] as const;
  assert.deepEqual(toTargets(formatTargets(targets)), { values: [...targets], guessed: false, unknown: [] });
  assert.deepEqual(toTargets("Masyarakat; UMKM\nASN dan Pemerintah, Asing"), { values: [...targets], guessed: true, unknown: ["Asing"] });
});

test("filter mencocokkan setiap target dan rekap menghitung satu layanan di tiap targetnya", () => {
  const sample = allLayanan()[0]!;
  const multi: Layanan = { ...sample, target: ["masyarakat", "usaha"] };
  const single: Layanan = { ...sample, target: ["asn"] };
  const rows = [multi, single];
  const filter = emptyFilter(sample.period);
  assert.deepEqual(filterLayanan(rows, { ...filter, target: ["usaha", "pemerintah"] }), [multi]);
  assert.deepEqual(filterLayanan(rows, { ...filter, target: ["masyarakat", "usaha"] }), [multi]);
  assert.deepEqual([...countBy(rows, "target")], [["masyarakat", 1], ["usaha", 1], ["asn", 1]]);
});
