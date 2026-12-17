import { GapDashboard } from "@/components/cms/gap/gap-dashboard";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor, opdScope } from "@/lib/access";
import { chainCoverage } from "@/lib/gap/chain";
import { pack } from "@/lib/pack";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { listGaps } from "@/lib/gap/cms-repo";

/** Gap Analysis: kelengkapan layanan, data, aplikasi, infrastruktur, dan keamanan tiap proses bisnis tervalidasi. */
export default async function GapPage() {
  const actor = await currentActor();
  if (!can.viewGap(actor)) return <NoAccess />;
  const periods = await cmsPeriodOptions(actor);
  const selectedPeriod = periods.active;
  const [rows, gaps] = await Promise.all([chainCoverage(selectedPeriod, opdScope(actor)), listGaps(selectedPeriod, opdScope(actor))]);
  return <GapDashboard initial={{ period: selectedPeriod, data: pack(rows), gaps }} periods={periods} canExport={can.export(actor)} canManage={can.manageRencana(actor)} />;
}
