import * as XLSX from "xlsx";
import { forbidden, xlsxResponse } from "@/lib/export/xlsx-response";
import { can, currentActor, opdScope, periodScope } from "@/lib/access";
import { chainCoverage } from "@/lib/gap/chain";
import { filterCoverage } from "@/lib/gap/filters";
import { chainLabel, chainStages, priorityConfig } from "@/lib/gap/rules";
import { statusLabel } from "@/lib/probis/reference";
import { periodOptions } from "@/lib/probis/periods";
import { periodName } from "@/lib/security/schemas";

/** Ekspor matriks kelengkapan proses bisnis (Ada/Belum per domain) untuk satu periode. */
export async function GET(request: Request) {
  const actor = await currentActor().catch(() => null);
  if (!actor || !can.export(actor) || !can.viewGap(actor)) return forbidden();
  const params = new URL(request.url).searchParams;
  const asked = params.get("period");
  const period = periodScope(actor) ?? (asked && periodName.safeParse(asked).success ? asked : actor.selectedPeriod ?? (await periodOptions()).active);
  const rows = filterCoverage(await chainCoverage(period, opdScope(actor)), params.getAll("opd"), params.getAll("probisStatus"), params.getAll("priority"));
  const header = ["ID", "Proses bisnis", "Perangkat Daerah", "Status Probis", ...chainStages.map((s) => chainLabel[s]), "Kelengkapan", "Prioritas"];
  const body = rows.map((r) => {
    const have = chainStages.filter((s) => r[s]).length;
    return [r.code, r.name, r.opdName, statusLabel[r.probisStatus], ...chainStages.map((s) => (r[s] ? "Ada" : "Belum")), `${have}/${chainStages.length}`, r.priority ? priorityConfig[r.priority].label : ""];
  });
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
  sheet["!cols"] = [{ wch: 18 }, { wch: 48 }, { wch: 40 }, { wch: 16 }, ...chainStages.map(() => ({ wch: 14 })), { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(book, sheet, "Gap Analysis");
  return xlsxResponse(book, `gap-analysis-${period}`);
}
