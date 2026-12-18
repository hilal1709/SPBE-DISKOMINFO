import { applicationMatch } from "@/lib/infrastruktur/application-match";
import type { PoolClient } from "pg";
import { statusLabel, type ProbisStatus } from "@/lib/probis/reference";
import { readCoverage } from "./chain";
import { chainLabel, chainStages, ruleConfig, ruleKeys, type GapPriority, type GapRule } from "./rules";

/** Temuan hasil satu aturan (sebelum disimpan). */
export type Finding = { rule: GapRule; subject_code: string; subject_name: string; opd_id: string | null; sasaran: string | null; as_is: string; rekomendasi: string; priority: GapPriority };

/** Sasaran strategis probis pertama yang tertaut lewat tabel penghubung `table(col, process_business_id)`. */
const sasaranVia = (table: string, col: string, id: string) =>
  `(select pb.strategic_goal from ${table} j join process_businesses pb on pb.id = j.process_business_id where j.${col} = ${id} and pb.strategic_goal is not null limit 1)`;

const hasArray = (key: string) => `(jsonb_typeof(a.security->'${key}') = 'array' and jsonb_array_length(a.security->'${key}') > 0)`;

type ProbisRule = Extract<GapRule, `probis_${string}`>;
const isProbisRule = (rule: GapRule): rule is ProbisRule => ruleConfig[rule].subjectDomain === "probis";

function probisAction(rule: ProbisRule, status: ProbisStatus): string {
  switch (rule) {
    case "probis_tanpa_layanan": return "Perancangan layanan untuk";
    case "probis_tanpa_data": return "Pemetaan data untuk";
    case "probis_tanpa_aplikasi":
      if (status === "new") return "Pembangunan aplikasi pendukung";
      if (status === "upgrade") return "Pengembangan aplikasi pendukung";
      return "Penyediaan aplikasi pendukung";
    case "probis_tanpa_infra": return "Penyediaan infrastruktur pendukung";
    case "probis_tanpa_keamanan": return "Penerapan pengamanan untuk";
  }
}

/** Aturan selain kelengkapan probis membaca objek domain masing-masing. */
const queries: Record<Exclude<GapRule, ProbisRule>, string> = {
  layanan_belum_digital: `
    select s.code, s.name, s.opd_id, ${sasaranVia("service_process_businesses", "service_id", "s.id")},
           case s.method when 'tatap_muka' then 'Layanan masih tatap muka' else 'Layanan masih hybrid (sebagian tatap muka)' end,
           'Digitalisasi layanan ' || s.name, case s.method when 'tatap_muka' then 'tinggi' else 'sedang' end
    from services s
    where s.period_id = $1 and s.status = 'approved' and s.method in ('tatap_muka', 'hybrid')`,
  aplikasi_tanpa_infra: `
    select a.code, a.name, a.opd_id, ${sasaranVia("application_process_businesses", "application_id", "a.id")},
           'Belum ada infrastruktur tervalidasi yang menjalankan aplikasi ini', 'Penempatan ' || a.name || ' di pusat data/cloud pemerintah', 'sedang'
    from applications a
    where a.period_id = $1 and a.status = 'approved'
      and not exists (select 1 from infrastructure_applications ia join infrastructures i on i.id = ia.infrastructure_id and i.status = 'approved' where ia.application_id = a.id)
      and not exists (select 1 from infrastructures i where i.period_id = a.period_id and i.status = 'approved' and i.kind in ('cloud', 'server', 'fasilitas') and ${applicationMatch})`,
  aplikasi_tanpa_keamanan: `
    select a.code, a.name, a.opd_id, ${sasaranVia("application_process_businesses", "application_id", "a.id")},
           case when not ${hasArray("standar")} and not ${hasArray("audit")} then 'Belum mencantumkan standar maupun audit keamanan'
                when not ${hasArray("standar")} then 'Belum mencantumkan standar keamanan' else 'Belum pernah diaudit keamanannya' end,
           'Audit dan penerapan standar keamanan ' || a.name,
           case when exists (select 1 from application_services x where x.application_id = a.id) then 'tinggi' else 'sedang' end
    from applications a
    where a.period_id = $1 and a.status = 'approved' and not (${hasArray("standar")} and ${hasArray("audit")})`,
  layanan_tanpa_data: `
    select s.code, s.name, s.opd_id, ${sasaranVia("service_process_businesses", "service_id", "s.id")},
           'Belum ada data tervalidasi yang tertaut ke layanan ini', 'Pendataan data yang dihasilkan/dipakai layanan ' || s.name, 'rendah'
    from services s
    where s.period_id = $1 and s.status = 'approved'
      and not exists (select 1 from dataset_services x join datasets d on d.id = x.dataset_id and d.status = 'approved' where x.service_id = s.id)`,
  layanan_tanpa_aplikasi: `
    select s.code, s.name, s.opd_id, ${sasaranVia("service_process_businesses", "service_id", "s.id")},
           'Belum ada aplikasi tervalidasi yang mendukung layanan ini', 'Penyediaan aplikasi pendukung layanan ' || s.name,
           case s.method when 'elektronik' then 'tinggi' else 'sedang' end
    from services s
    where s.period_id = $1 and s.status = 'approved'
      and not exists (select 1 from application_services x join applications a on a.id = x.application_id and a.status = 'approved' where x.service_id = s.id)`,
  infra_tanpa_keamanan: `
    select i.code, i.name, i.opd_id, ${sasaranVia("infrastructure_process_businesses", "infrastructure_id", "i.id")},
           'Belum ada kegiatan Keamanan SPBE yang tertaut ke komponen ini', 'Penerapan standar dan audit keamanan untuk ' || i.name, 'sedang'
    from infrastructures i
    where i.period_id = $1 and i.status = 'approved'
      and not exists (
        select 1 from jsonb_each(case when jsonb_typeof(i.security) = 'object' then i.security else '{}'::jsonb end) e
        where jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) > 0)`,
  data_tidak_interoperabel: `
    select d.code, d.name, d.opd_id, ${sasaranVia("dataset_process_businesses", "dataset_id", "d.id")},
           'Data belum interoperabel', 'Integrasi ' || d.name || ' ke portal Satu Data', 'sedang'
    from datasets d
    where d.period_id = $1 and d.status = 'approved' and not d.interoperable`,
  data_tanpa_aplikasi: `
    select d.code, d.name, d.opd_id, ${sasaranVia("dataset_process_businesses", "dataset_id", "d.id")},
           'Belum ada aplikasi tervalidasi yang menghasilkan atau memakai data ini', 'Pengelolaan ' || d.name || ' melalui aplikasi', 'rendah'
    from datasets d
    where d.period_id = $1 and d.status = 'approved'
      and not exists (select 1 from application_datasets ad join applications a on a.id = ad.application_id and a.status = 'approved' where ad.dataset_id = d.id)`,
  standar_kedaluwarsa: `
    select sa.code, sa.name, sa.opd_id, null,
           'Masa berlaku berakhir ' || substring(sa.attributes->>'akhir', 9, 2) || '-' || substring(sa.attributes->>'akhir', 6, 2) || '-' || substring(sa.attributes->>'akhir', 1, 4), 'Pembaruan ' || sa.name, 'tinggi'
    from security_activities sa
    where sa.period_id = $1 and sa.status = 'approved' and sa.kind = 'standar'
      and case
        when sa.attributes->>'akhir' ~ '^\\d{4}-\\d{2}-\\d{2}$' then
          case when substring(sa.attributes->>'akhir', 1, 4)::int between 1 and 9999
                    and substring(sa.attributes->>'akhir', 6, 2)::int between 1 and 12
                    and substring(sa.attributes->>'akhir', 9, 2)::int between 1 and
                      case substring(sa.attributes->>'akhir', 6, 2)::int
                        when 2 then 28 + case when substring(sa.attributes->>'akhir', 1, 4)::int % 400 = 0
                                                   or (substring(sa.attributes->>'akhir', 1, 4)::int % 4 = 0 and substring(sa.attributes->>'akhir', 1, 4)::int % 100 <> 0) then 1 else 0 end
                        when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30 else 31 end
               then (sa.attributes->>'akhir')::date < current_date else false end
        else false end`,
};

const COLUMNS = ["subject_code", "subject_name", "opd_id", "sasaran", "as_is", "rekomendasi", "priority"] as const;

/** Jalankan semua aturan untuk satu periode. */
export async function detectGaps(client: PoolClient, periodId: string): Promise<Finding[]> {
  // Berurutan: satu koneksi transaksi tidak boleh menjalankan query paralel.
  const findings: Finding[] = [];
  const coverage = await readCoverage(client, periodId, null);
  for (const rule of ruleKeys) {
    if (isProbisRule(rule)) {
      const { stage } = ruleConfig[rule];
      for (const pb of coverage) {
        const priority = pb.assessment.byStage[stage];
        if (!priority) continue;
        findings.push({
          rule, subject_code: pb.code, subject_name: pb.name, opd_id: pb.opd_id, sasaran: pb.strategic_goal,
          as_is: `Probis ${statusLabel[pb.probis_status]} belum terhubung dengan ${chainLabel[stage].toLowerCase()} tervalidasi. ${pb.assessment.missing.length} dari ${chainStages.length} domain belum terpenuhi.`,
          rekomendasi: `${probisAction(rule, pb.probis_status)} ${pb.name}`, priority,
        });
      }
      continue;
    }
    const sql = queries[rule];
    const { rows } = await client.query({ text: sql, values: [periodId], rowMode: "array" });
    findings.push(...rows.map((r: unknown[]) => ({ rule, ...Object.fromEntries(COLUMNS.map((c, i) => [c, r[i]])) }) as Finding));
  }
  return findings;
}
