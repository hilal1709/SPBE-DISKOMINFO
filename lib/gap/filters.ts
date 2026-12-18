import type { ProbisStatus } from "@/lib/probis/reference";
import type { GapRecord } from "@/lib/types";
import { muatanConfig } from "@/lib/peta-rencana/muatan";
import type { ChainRow } from "./chain";
import { ruleConfig, type GapRule } from "./rules";

/** Cakupan matriks dan ekspor, setelah pembatasan periode serta hak akses di server. */
export function filterCoverage(rows: ChainRow[], opd: string[], statuses: string[], priorities: string[] = []) {
  return rows.filter((r) => (!opd.length || opd.includes(r.opd)) && (!statuses.length || statuses.includes(r.probisStatus))
    && (!priorities.length || (r.priority && priorities.includes(r.priority))));
}

export function filterFindings(gaps: GapRecord[], opd: string[], statuses: string[], priorities: string[], byCode: Map<string, ProbisStatus>) {
  return gaps.filter((g) => {
    if (opd.length && (!g.opdCode || !opd.includes(g.opdCode))) return false;
    if (priorities.length && !priorities.includes(g.priority)) return false;
    if (!statuses.length) return true;
    const status = findingProbisStatus(g, byCode);
    return !!status && statuses.includes(status);
  });
}

/** Sasaran yang kosong dapat dilengkapi saat meninjau impor. */
export function importBlocker(g: GapRecord, activeOpds: Set<string>) {
  if (g.roadmapId || g.status === "diusulkan") return "Sudah diusulkan";
  if (g.status !== "terbuka") return "Temuan tidak terbuka";
  if (!g.opdCode) return "OPD belum diisi";
  if (!activeOpds.has(g.opdCode)) return "OPD tidak aktif pada periode ini";
  const goal = g.sasaran?.trim();
  if (goal && (goal.length < 3 || goal.length > 500)) return "Sasaran harus terdiri dari 3–500 karakter";
  if (g.rekomendasi.trim().length < 3) return "Rekomendasi kurang dari 3 karakter";
  if (g.rekomendasi.length > 250) return "Rekomendasi melebihi 250 karakter";
  if (g.target.length > 500) return "Target melebihi 500 karakter";
  if (!muatanConfig[g.domain]) return "Domain tidak dikenal";
  return null;
}

/** Hanya temuan dengan objek proses bisnis yang memiliki satu status probis. */
export function findingProbisStatus(gap: Pick<GapRecord, "rule" | "subjectCode">, byCode: Map<string, ProbisStatus>) {
  if (gap.rule && gap.subjectCode && ruleConfig[gap.rule as GapRule]?.subjectDomain === "probis") return byCode.get(gap.subjectCode);
}
