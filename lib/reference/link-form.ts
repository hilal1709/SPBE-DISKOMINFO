import type { PoolClient } from "pg";

const tables = {
  rab: "process_businesses",
  ral: "services",
  rad: "datasets",
  raa: "applications",
  rai: "infrastructures",
} as const;

/** Cek ulang dalam transaksi agar perubahan versi tidak mengubah pilihan form menjadi teks bebas. */
export async function linkFormReference(
  client: PoolClient, kind: keyof typeof tables, id: string, fourth: string | null, fifth: string | null,
) {
  const refs = `${kind}_references`;
  const result = await client.query(
    `update ${tables[kind]} t
     set ${kind}4_id = l4.id, ${kind}5_id = l5.id, ${kind}_l4 = l4.code, ${kind}_l5 = l5.code
     from ${refs} main
     join architecture_periods ap on ap.${kind}_version_id = main.version_id
     join ${refs} parent on parent.id = main.parent_id and parent.version_id = main.version_id and parent.status = 'berlaku'
     left join ${refs} root on root.id = parent.parent_id and root.version_id = main.version_id and root.status = 'berlaku'
     left join ${refs} l4 on l4.parent_id = main.id and l4.version_id = main.version_id
       and l4.level = 4 and l4.code = $2 and l4.status = 'berlaku'
     left join ${refs} l5 on l5.parent_id = l4.id and l5.version_id = main.version_id
       and l5.level = 5 and l5.code = $3 and l5.status = 'berlaku'
     where t.id = $1 and t.period_id = ap.id and t.${kind}_id = main.id and main.status = 'berlaku'
       and ((main.level = 3 and parent.level = 2 and root.level = 1)
         or ($4::boolean and main.level = 2 and parent.level = 1 and not exists (select 1 from ${refs} where parent_id = main.id)))
       and ($2::text is null or l4.id is not null) and ($3::text is null or l5.id is not null)`,
    [id, fourth, fifth, kind !== "rab" && kind !== "ral"],
  );
  if (result.rowCount !== 1) throw new Error(`Pilihan ${kind.toUpperCase()} sudah tidak tersedia. Muat ulang lalu pilih kembali.`);
}
