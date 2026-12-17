import { cached, TAGS } from "@/lib/cache";
import { getDb } from "@/lib/db";

/** Lencana menu CMS dan banner data contoh: jumlah per status + data contoh tiap domain, dalam satu query (server saja). */
export type BadgeDomain = "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan" | "rencana" | "gap";
export type CmsBadges = Record<BadgeDomain, { submitted: number; verified: number; samples: number }>;

/** Tabel yang dibatasi OPD pengguna; peta rencana & gap analysis dibaca utuh seperti ringkasannya. */
const scoped: [BadgeDomain, string][] = [
  ["probis", "process_businesses"],
  ["layanan", "services"],
  ["data", "datasets"],
  ["aplikasi", "applications"],
  ["infrastruktur", "infrastructures"],
  ["keamanan", "security_activities"],
];

async function loadBadges(opdId: string | null, period: string | null): Promise<CmsBadges> {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi (DATABASE_URL).");
  const inPeriod = "($2::text is null or period_id = (select id from architecture_periods where name = $2))";
  const where = `where ($1::uuid is null or opd_id = $1) and ${inPeriod}`;
  const parts = [
    ...scoped.map(
      ([domain, table]) =>
        `select '${domain}', count(*) filter (where status::text = 'submitted')::int, count(*) filter (where status::text = 'verified')::int, count(*) filter (where is_sample)::int from ${table} ${where}`,
    ),
    `select 'rencana', 0, 0, count(*) filter (where is_sample)::int from roadmap_items where ${inPeriod}`,
    `select 'gap', 0, 0, count(*) filter (where is_sample)::int from gap_analyses where ${inPeriod}`,
  ];
  const { rows } = await pool.query<{ domain: BadgeDomain; submitted: number; verified: number; samples: number }>(
    `select domain, submitted, verified, samples from (${parts.join(" union all ")}) b(domain, submitted, verified, samples)`,
    [opdId, period],
  );
  return Object.fromEntries(rows.map(({ domain, ...n }) => [domain, n])) as CmsBadges;
}

export const cmsBadges = cached(loadBadges, "cms:badges", [TAGS.content]);
