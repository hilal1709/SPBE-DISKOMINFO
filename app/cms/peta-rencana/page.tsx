import { RencanaList } from "@/components/cms/peta-rencana/rencana-list";
import { can, cmsViewPeriod, currentActor, periodScope } from "@/lib/access";
import { gapSummary } from "@/lib/gap/cms-repo";
import { listRencana } from "@/lib/peta-rencana/cms-repo";
import { cmsPeriodOptions } from "@/lib/probis/periods";

export default async function RencanaListPage() {
  const actor = await currentActor();
  const period = periodScope(actor);
  const [rows, periods, gaps] = await Promise.all([listRencana(period), cmsPeriodOptions(actor), gapSummary(cmsViewPeriod(actor)).catch(() => null)]);
  return <RencanaList rows={rows} periods={periods} canManage={can.manageRencana(actor)} canExport={can.export(actor)} exportOwnOnly={!can.readAll(actor)} openHighGaps={gaps?.openHigh ?? 0} />;
}
