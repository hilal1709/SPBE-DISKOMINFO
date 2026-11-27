import assert from "node:assert/strict";
import { test } from "node:test";
import pg from "pg";
import { copyPeriod } from "@/lib/probis/copy-period";

const url = process.env.PERIOD_TEST_DATABASE_URL;
if (!url || !url.includes("spbe_period_test")) throw new Error("PERIOD_TEST_DATABASE_URL harus menunjuk database uji spbe_period_test.");

test("salinan periode mempertahankan data, relasi, dan riwayat tanpa mengubah sumber", async () => {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("begin");
    const { rows: [source, target] } = await client.query("insert into architecture_periods (name,start_year,end_year) values ('uji sumber',2080,2084),('uji tujuan',2085,2089) returning id");
    const { rows: [opd] } = await client.query("select id from opd limit 1");
    const { rows: [pb] } = await client.query("insert into process_businesses (code,name,opd_id,period_id,status,iku_realization) values ('UJI-PB','Sumber',$1,$2,'approved','42') returning id", [opd.id, source.id]);
    const { rows: [service] } = await client.query("insert into services (code,name,opd_id,period_id,status) values ('UJI-SVC','Layanan',$1,$2,'approved') returning id", [opd.id, source.id]);
    await client.query("insert into service_process_businesses values ($1,$2)", [service.id, pb.id]);
    await client.query("insert into probis_reviews (process_business_id,actor_name,to_status,note) values ($1,'Penguji','approved','Riwayat lama')", [pb.id]);
    const { rows: [data] } = await client.query("insert into datasets (code,name,opd_id,sifat,jenis,validitas,period_id) values ('UJI-DATA','Data',$1,'terbuka','statistik','tahunan',$2) returning id", [opd.id, source.id]);
    const { rows: [app] } = await client.query("insert into applications (code,name,description,function_desc,output,basis,license,language,opd_id,developer,period_id) values ('UJI-APP','Aplikasi','Deskripsi','Fungsi','Keluaran','web','open_source','JS',$1,'Pengembang',$2) returning id", [opd.id, source.id]);
    const { rows: [infra] } = await client.query("insert into infrastructures (code,kind,name,opd_id,period_id) values ('UJI-INFRA','server','Server',$1,$2) returning id", [opd.id, source.id]);
    const { rows: [security] } = await client.query("insert into security_activities (code,kind,name,opd_id,period_id) values ('UJI-SEC','audit','Audit',$1,$2) returning id", [opd.id, source.id]);
    await client.query("insert into dataset_services values ($1,$2)", [data.id, service.id]);
    await client.query("insert into application_datasets values ($1,$2)", [app.id, data.id]);
    await client.query("insert into infrastructure_applications values ($1,$2)", [infra.id, app.id]);
    await client.query("insert into validation_history (security_activity_id,actor_name,to_status,note) values ($1,'Penguji','approved','Riwayat keamanan')", [security.id]);
    const { rows: [roadmap] } = await client.query("insert into roadmap_items (code,period_id,opd_id,sasaran,muatan,name,year,realisasi) values ('UJI-PLAN',$1,$2,'Sasaran','aplikasi','Rencana',2080,'Selesai') returning id", [source.id, opd.id]);
    await client.query("insert into roadmap_item_links values ($1,'aplikasi','UJI-APP')", [roadmap.id]);
    await client.query("insert into gap_analyses (code,period_id,domain,subject_name,as_is,target,rekomendasi,priority,roadmap_item_id) values ('UJI-GAP',$1,'aplikasi','Subjek','Awal','Target','Perbaiki','tinggi',$2)", [source.id, roadmap.id]);
    await client.query("insert into roadmap_indicators (period_id,sasaran,indikator,targets) values ($1,'Sasaran','Indikator','{\"2080\":\"42\"}')", [source.id]);
    const count = await copyPeriod(client, source.id, target.id);
    assert.equal(count, 9);
    const { rows: [copy] } = await client.query(
      `select p.id, p.status::text, p.iku_realization, p.copied_from, s.id as service_id, h.note
       from process_businesses p join service_process_businesses l on l.process_business_id=p.id
       join services s on s.id=l.service_id join probis_reviews h on h.process_business_id=p.id
       where p.period_id=$1 and s.period_id=$1`, [target.id],
    );
    assert.ok(copy);
    assert.notEqual(copy.id, pb.id);
    assert.notEqual(copy.service_id, service.id);
    assert.equal(copy.copied_from, pb.id);
    assert.equal(copy.status, "approved");
    assert.equal(copy.iku_realization, "42");
    assert.equal(copy.note, "Riwayat lama");
    const relations = await client.query(`select count(*)::int as n from datasets d
      join dataset_services ds on ds.dataset_id=d.id join services s on s.id=ds.service_id
      join application_datasets ad on ad.dataset_id=d.id join applications a on a.id=ad.application_id
      join infrastructure_applications ia on ia.application_id=a.id join infrastructures i on i.id=ia.infrastructure_id
      where d.period_id=$1 and s.period_id=$1 and a.period_id=$1 and i.period_id=$1`, [target.id]);
    assert.equal(relations.rows[0].n, 1);
    const plan = await client.query(`select r.year,r.realisasi,g.roadmap_item_id=r.id as linked,l.record_code,i.targets->>'2080' as target
      from roadmap_items r join gap_analyses g on g.roadmap_item_id=r.id and g.period_id=r.period_id
      join roadmap_item_links l on l.roadmap_item_id=r.id join roadmap_indicators i on i.period_id=r.period_id where r.period_id=$1`, [target.id]);
    assert.deepEqual(plan.rows[0], { year: 2080, realisasi: "Selesai", linked: true, record_code: "UJI-APP", target: "42" });
    assert.equal((await client.query("select h.note from validation_history h join security_activities s on s.id=h.security_activity_id where s.period_id=$1", [target.id])).rows[0].note, "Riwayat keamanan");
    await client.query("update process_businesses set name='Salinan' where id=$1", [copy.id]);
    assert.equal((await client.query("select name from process_businesses where id=$1", [pb.id])).rows[0].name, "Sumber");
  } finally {
    await client.query("rollback");
    await client.end();
  }
});

test("tautan lintas periode membatalkan seluruh salinan", async () => {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("begin");
    const { rows: [source, target, other] } = await client.query("insert into architecture_periods (name,start_year,end_year) values ('uji sumber silang',2080,2084),('uji tujuan silang',2085,2089),('uji lain',2075,2079) returning id");
    const { rows: [opd] } = await client.query("select id from opd limit 1");
    const { rows: [pb] } = await client.query("insert into process_businesses (code,name,opd_id,period_id) values ('UJI-CROSS-PB','Probis',$1,$2) returning id", [opd.id, other.id]);
    const { rows: [service] } = await client.query("insert into services (code,name,opd_id,period_id) values ('UJI-CROSS-SVC','Layanan',$1,$2) returning id", [opd.id, source.id]);
    await client.query("insert into service_process_businesses values ($1,$2)", [service.id, pb.id]);
    await client.query("savepoint before_copy");
    await assert.rejects(copyPeriod(client, source.id, target.id), /luar periode sumber/);
    await client.query("rollback to savepoint before_copy");
    const result = await client.query("select count(*)::int as n from services where period_id=$1", [target.id]);
    assert.equal(result.rows[0].n, 0);
  } finally {
    await client.query("rollback");
    await client.end();
  }
});
