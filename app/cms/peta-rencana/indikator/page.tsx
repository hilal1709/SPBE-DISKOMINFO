import { IndicatorEditor } from "@/components/cms/peta-rencana/indicator-editor";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor, periodScope } from "@/lib/access";
import { listIndicatorsCms } from "@/lib/peta-rencana/cms-repo";
import { cmsPeriodOptions } from "@/lib/probis/periods";

export default async function RencanaIndicatorPage() {
  const actor = await currentActor();
  if (!can.manageIndicators(actor)) return <NoAccess />;
  const [rows, periods] = await Promise.all([listIndicatorsCms(periodScope(actor)), cmsPeriodOptions(actor)]);
  return <IndicatorEditor rows={rows} periods={periods} canManage />;
}
