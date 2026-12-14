import type { PoolClient } from "pg";

/** Kunci transaksi untuk perubahan periode aktif dan penetapan versi referensi. */
export async function lockPeriodReferences(client: PoolClient) {
  await client.query("select pg_advisory_xact_lock(1322022, 1)");
}

/** Ambil sebelum membaca referensi periode yang akan dipakai untuk menyimpan isian. */
export async function lockRecordPeriods(client: PoolClient, names: string[]) {
  await client.query("select id from architecture_periods where name = any($1) order by id for share", [[...new Set(names)]]);
}
