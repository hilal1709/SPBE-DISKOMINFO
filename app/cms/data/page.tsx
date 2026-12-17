import { DataList } from "@/components/cms/data/data-list";
import { currentActor, opdScope, periodScope } from "@/lib/access";
import { listData } from "@/lib/data/cms-repo";
import { cmsPeriodOptions } from "@/lib/probis/periods";

export default async function DataListPage() {
  const actor = await currentActor();
  const [rows, periods] = await Promise.all([listData({ opdId: opdScope(actor), period: periodScope(actor) }), cmsPeriodOptions(actor)]);
  return <DataList rows={rows} actor={actor} periods={periods} />;
}
