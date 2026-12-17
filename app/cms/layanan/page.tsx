import { LayananTable } from "@/components/cms/layanan/layanan-table";
import { currentActor, opdScope, periodScope } from "@/lib/access";
import { listLayanan } from "@/lib/layanan/cms-repo";
import { cmsPeriodOptions } from "@/lib/probis/periods";

export default async function LayananListPage() {
  const actor = await currentActor();
  const [rows, periods] = await Promise.all([listLayanan({ opdId: opdScope(actor), period: periodScope(actor) }), cmsPeriodOptions(actor)]);
  return <LayananTable rows={rows} actor={actor} periods={periods} />;
}
