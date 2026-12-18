import { RencanaList } from "@/components/cms/peta-rencana/rencana-list";
import { can, cmsViewPeriod, currentActor, opdScope, periodScope } from "@/lib/access";
import { gapSummary } from "@/lib/gap/cms-repo";
import { listRencana } from "@/lib/peta-rencana/cms-repo";
import { cmsPeriodOptions } from "@/lib/probis/periods";

export default async function RencanaListPage() {
  const actor = await currentActor();
  const period = periodScope(actor);
  const [rows, periods, gaps] = await Promise.all([
    listRencana(period),
    cmsPeriodOptions(actor),
    can.manageRencana(actor) && can.viewGap(actor) ? gapSummary(cmsViewPeriod(actor), opdScope(actor)).catch(() => null) : null,
  ]);
  return <RencanaList rows={rows} periods={periods} canManage={can.manageRencana(actor)} canImport={can.importRencana(actor)} canExport={can.exportRencana(actor)} opdScope={opdScope(actor)} openHighGaps={gaps?.openHigh ?? 0} />;
}
