import type { PoolClient } from "pg";

// Kumpulan tabel dan kolom tetap ini bukan masukan pengguna.
const records = ["process_businesses", "services", "datasets", "applications", "infrastructures", "security_activities", "roadmap_items", "roadmap_indicators", "gap_analyses"] as const;
const links = [
  ["service_process_businesses", "service_id", "services", "process_business_id", "process_businesses"],
  ["dataset_process_businesses", "dataset_id", "datasets", "process_business_id", "process_businesses"],
  ["dataset_services", "dataset_id", "datasets", "service_id", "services"],
  ["application_process_businesses", "application_id", "applications", "process_business_id", "process_businesses"],
  ["application_services", "application_id", "applications", "service_id", "services"],
  ["application_datasets", "application_id", "applications", "dataset_id", "datasets"],
  ["infrastructure_links", "infrastructure_id", "infrastructures", "target_id", "infrastructures"],
  ["infrastructure_applications", "infrastructure_id", "infrastructures", "application_id", "applications"],
  ["infrastructure_datasets", "infrastructure_id", "infrastructures", "dataset_id", "datasets"],
  ["infrastructure_process_businesses", "infrastructure_id", "infrastructures", "process_business_id", "process_businesses"],
] as const;

/** Dipanggil dalam transaksi pembuatan periode; kegagalan apa pun membatalkan seluruh salinan. */
export async function copyPeriod(client: Pick<PoolClient, "query">, sourceId: string, targetId: string) {
  await client.query("create temporary table period_copy_ids (kind text not null, old_id uuid not null, new_id uuid not null, primary key (kind, old_id)) on commit drop");
  for (const table of records) {
    await client.query(`insert into period_copy_ids select $1, id, gen_random_uuid() from ${table} where period_id = $2`, [table, sourceId]);
  }
  const invalidGap = await client.query(
    `select 1 from gap_analyses g left join period_copy_ids m on m.kind = 'roadmap_items' and m.old_id = g.roadmap_item_id
     where g.period_id = $1 and g.roadmap_item_id is not null and m.old_id is null limit 1`, [sourceId],
  );
  if (invalidGap.rowCount) throw new Error("Tautan gap analysis menunjuk ke luar periode sumber; perbaiki sebelum menyalin.");
  let copied = 0;
  for (const table of records) {
    const extra = table === "process_businesses" ? ", 'copied_from', t.id" : table === "roadmap_items" ? ", 'deferred_from', null" : table === "gap_analyses" ? ", 'roadmap_item_id', (select new_id from period_copy_ids where kind = 'roadmap_items' and old_id = t.roadmap_item_id)" : "";
    const result = await client.query(
      `insert into ${table} select (jsonb_populate_record(null::${table}, to_jsonb(t) || jsonb_build_object('id', m.new_id, 'period_id', $2::uuid${extra}))).*
       from ${table} t join period_copy_ids m on m.kind = $3 and m.old_id = t.id where t.period_id = $1`,
      [sourceId, targetId, table],
    );
    copied += result.rowCount ?? 0;
  }
  await client.query(
    `update roadmap_items dest set deferred_from = coalesce(parent.new_id, src.deferred_from)
     from period_copy_ids m join roadmap_items src on src.id = m.old_id
     left join period_copy_ids parent on parent.kind = 'roadmap_items' and parent.old_id = src.deferred_from
     where m.kind = 'roadmap_items' and dest.id = m.new_id and src.deferred_from is not null`,
  );
  for (const [table, left, leftTable, right, rightTable] of links) {
    const missing = await client.query(
      `select 1 from ${table} t join period_copy_ids a on a.kind = $1 and a.old_id = t.${left}
       left join period_copy_ids b on b.kind = $2 and b.old_id = t.${right} where b.old_id is null limit 1`,
      [leftTable, rightTable],
    );
    if (missing.rowCount) throw new Error(`Tautan ${table} menunjuk ke luar periode sumber; perbaiki sebelum menyalin.`);
    await client.query(
      `insert into ${table} (${left}, ${right}) select a.new_id, b.new_id from ${table} t
       join period_copy_ids a on a.kind = $1 and a.old_id = t.${left}
       join period_copy_ids b on b.kind = $2 and b.old_id = t.${right}`,
      [leftTable, rightTable],
    );
  }
  await client.query(
    `insert into roadmap_item_links (roadmap_item_id, domain, record_code)
     select m.new_id, l.domain, l.record_code from roadmap_item_links l
     join period_copy_ids m on m.kind = 'roadmap_items' and m.old_id = l.roadmap_item_id`,
  );
  const histories = [
    ["probis_reviews", "process_business_id", "process_businesses"],
    ["validation_history", "service_id", "services"],
    ["validation_history", "dataset_id", "datasets"],
    ["validation_history", "application_id", "applications"],
    ["validation_history", "infrastructure_id", "infrastructures"],
    ["validation_history", "security_activity_id", "security_activities"],
  ] as const;
  for (const [table, column, kind] of histories) {
    await client.query(
      `insert into ${table} select (jsonb_populate_record(null::${table}, to_jsonb(h) || jsonb_build_object('id', gen_random_uuid(), '${column}', m.new_id))).*
       from ${table} h join period_copy_ids m on m.kind = $1 and m.old_id = h.${column}`,
      [kind],
    );
  }
  return copied;
}
