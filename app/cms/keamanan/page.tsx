import { KeamananList } from "@/components/cms/keamanan/keamanan-list";
import { currentActor, opdScope, periodScope } from "@/lib/access";
import { listKeamanan } from "@/lib/keamanan/cms-repo";
import { cmsPeriodOptions } from "@/lib/probis/periods";

export default async function KeamananListPage() {
  const actor = await currentActor();
  const [rows, periods] = await Promise.all([listKeamanan({ opdId: opdScope(actor), period: periodScope(actor) }), cmsPeriodOptions(actor)]);
  return <KeamananList rows={rows} actor={actor} periods={periods} />;
}
