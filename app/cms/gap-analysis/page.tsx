import { GapDashboard } from "@/components/cms/gap/gap-dashboard";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor, opdScope } from "@/lib/access";
import { chainCoverage } from "@/lib/gap/chain";
import { pack } from "@/lib/pack";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { listGaps } from "@/lib/gap/cms-repo";
import { canWritePeriod } from "@/lib/permissions";
import { opdCodeOf } from "@/lib/probis/repo";

/** Gap Analysis: kelengkapan layanan, data, aplikasi, infrastruktur, dan keamanan tiap proses bisnis tervalidasi. */
export default async function GapPage() {
  const actor = await currentActor();
  if (!can.viewGap(actor)) return <NoAccess />;
  const periods = await cmsPeriodOptions(actor);
  const selectedPeriod = periods.active;
  const scope = opdScope(actor);
  const [rows, gaps, lockedOpd] = await Promise.all([chainCoverage(selectedPeriod, scope), listGaps(selectedPeriod, scope), scope ? opdCodeOf(scope) : null]);
  const canManage = can.manageGap(actor) && canWritePeriod(actor, selectedPeriod) && (!scope || !!lockedOpd);
  return <GapDashboard initial={{ period: selectedPeriod, data: pack(rows), gaps }} periods={periods} canExport={can.exportGap(actor)} canPropose={canManage && can.proposeGap(actor)} canManage={canManage} lockedOpd={lockedOpd} />;
}
