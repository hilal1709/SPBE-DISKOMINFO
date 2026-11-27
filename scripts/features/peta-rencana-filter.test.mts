import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFilter, filterFromParams, filterRencana, filterToParams, sanitizeFilter, withRencanaStatus, yearsWithRecords } from "@/lib/peta-rencana/query";
import { makeRencanaInput, rencanaInput } from "@/lib/peta-rencana/schema";
import type { Rencana } from "@/lib/types";

const period = "2025–2029";
const sasaran = ["Sasaran A"];
const filter = { ...emptyFilter(period), tahun: ["2026"], pd: ["DISKOMINFO"], muatan: ["aplikasi"], sasaran };

test("tahun kegiatan hasil salinan tetap dapat dilihat dan disimpan tanpa membolehkan tahun baru di luar periode", () => {
  const values = { opd: "PD", period, year: 2022, sasaran: "Sasaran", muatan: "aplikasi", name: "Kegiatan", jumlah: 1, satuan: "Kegiatan", status: "direncanakan", source: "manual" };
  assert.equal(rencanaInput.safeParse(values).success, false);
  assert.equal(makeRencanaInput({ period, year: 2022 }).safeParse(values).success, true);
  assert.equal(makeRencanaInput({ period, year: 2022 }).safeParse({ ...values, year: 2023 }).success, false);
  const rows = [{ period, year: 2022 }];
  assert.ok(yearsWithRecords(period, rows).includes("2022"));
  assert.deepEqual(sanitizeFilter({ ...emptyFilter(period), tahun: ["2022"] }, { periods: [period], defaultPeriod: period, pd: new Set(), sasaran: new Set(), muatan: new Set(), status: new Set(), rows }).tahun, ["2022"]);
});

test("kartu status memilih satu status dan mempertahankan filter lain tanpa mutasi", () => {
  const before = JSON.stringify(filter);
  const next = withRencanaStatus(filter, "berjalan");
  assert.deepEqual(next, { ...filter, status: ["berjalan"] });
  assert.equal(JSON.stringify(filter), before);
  assert.deepEqual(filterFromParams(filterToParams(next, period, sasaran), period, sasaran), next);
});

test("klik ulang melepas status; klik kartu lain mengganti status, bukan menggabungkannya", () => {
  const first = withRencanaStatus(filter, "terlaksana");
  assert.deepEqual(withRencanaStatus(first, "terlaksana"), filter);
  assert.deepEqual(withRencanaStatus(first, "ditunda"), { ...filter, status: ["ditunda"] });
  assert.deepEqual(withRencanaStatus({ ...filter, status: ["berjalan", "ditunda"] }, "berjalan"), { ...filter, status: ["berjalan"] });
});

test("status memfilter katalog, hitungan kartu tetap meliputi semua status dalam cakupan lain", () => {
  const rows = [
    { id: "done", period, year: 2026, opd: "DISKOMINFO", muatan: "aplikasi", sasaran: sasaran[0], status: "terlaksana" },
    { id: "running", period, year: 2026, opd: "DISKOMINFO", muatan: "aplikasi", sasaran: sasaran[0], status: "berjalan" },
    { id: "other-opd", period, year: 2026, opd: "DINSOS", muatan: "aplikasi", sasaran: sasaran[0], status: "terlaksana" },
    { id: "other-year", period, year: 2027, opd: "DISKOMINFO", muatan: "aplikasi", sasaran: sasaran[0], status: "terlaksana" },
  ] as Rencana[];
  const selected = withRencanaStatus(filter, "terlaksana");
  assert.deepEqual(filterRencana(rows, selected).map((r) => r.id), ["done"]);
  assert.deepEqual(filterRencana(rows, selected, { except: "status" }).map((r) => r.id), ["done", "running"]);
  assert.deepEqual(filterRencana(rows, withRencanaStatus(selected, "ditunda")), []);
  assert.equal(filterRencana(rows, { ...selected, status: [] }).length, 2);
});
