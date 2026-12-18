import assert from "node:assert/strict";
import { test } from "node:test";
import type { PoolClient } from "pg";
import { insertRencanaMany } from "../../lib/peta-rencana/cms-repo";

test("impor massal: jumlah query tetap dan nomor kegiatan berurutan", async () => {
  const queries: { sql: string; params: unknown[] }[] = [];
  const client = {
    async query(sql: string, params: unknown[] = []) {
      queries.push({ sql, params });
      if (sql.includes("from muatan")) return { rows: [{ key: "data", abbr: "DAT" }] };
      if (sql.startsWith("select code")) return { rows: [{ code: "GSK-PRN DAT.007" }] };
      return { rows: [] };
    },
  } as unknown as PoolClient;

  const row = {
    opd: "DISKOMINFO", opdId: "opd-1", periodId: "periode-1", period: "2025–2029", year: 2025, sasaran: "Sasaran", inisiatif: null,
    muatan: "data" as const, program: null, name: "Kegiatan", target: "Target", jumlah: 1, satuan: "Kegiatan", status: "direncanakan" as const,
    realisasi: null, evaluasi: null, source: "gap" as const, sourceRef: "GSK-GAP DAT.001", tautan: [{ domain: "layanan" as const, code: "L-1" }],
  };
  const ids = await insertRencanaMany(client, Array.from({ length: 200 }, (_, i) => ({ ...row, isSample: i % 2 === 0 })), { id: "u-1", name: "Uji" } as never);

  assert.equal(new Set(ids).size, 200);
  assert.equal(queries.length, 5); // muatan, kode terpakai, kegiatan, tautan, riwayat
  const [, , items, links, history] = queries;
  assert.match(items!.sql, /created_by, is_sample\)/);
  assert.deepEqual(items!.params.filter((p) => typeof p === "boolean"), Array.from({ length: 200 }, (_, i) => i % 2 === 0));
  const codes = items!.params.filter((p) => typeof p === "string" && p.startsWith("GSK-PRN "));
  assert.equal(codes[0], "GSK-PRN DAT.008");
  assert.equal(codes.at(-1), "GSK-PRN DAT.207");
  assert.equal(links!.params.length, 200 * 3);
  assert.equal(history!.params.length, 200 * 10);
});
