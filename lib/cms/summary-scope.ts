/** Kondisi yang sama untuk hitungan dan aktivitas terbaru. Riwayat tanpa rekaman
 * asal tidak memiliki periode yang dapat diverifikasi. */
export function summaryScope(alias: "pb" | "s" | "d" | "a" | "i", opdId: string | null, period: string | null) {
  const history = alias === "pb" ? "pr" : "vh";
  const matchPeriod = `($2::text is null or ${alias}.period_id = (select id from architecture_periods where name = $2))`;
  return {
    params: [opdId, period],
    scope: `where ($1::uuid is null or ${alias}.opd_id = $1) and ${matchPeriod}`,
    recentScope: `($1::uuid is null or coalesce(${alias}.opd_id, ${history}.record_opd_id) = $1) and ${matchPeriod}`,
  };
}
