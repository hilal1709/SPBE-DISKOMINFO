import { RencanaForm } from "@/components/cms/peta-rencana/rencana-form";
import { NoAccess } from "@/components/cms/no-access";
import { can } from "@/lib/access";
import { loadRecord } from "@/lib/cms/record-page";
import { getRencana, rencanaHistory } from "@/lib/peta-rencana/cms-repo";
import { periodOptions } from "@/lib/probis/periods";

export default async function EditRencanaPage({ params }: { params: Promise<{ id: string }> }) {
  const { actor, record } = await loadRecord(params, getRencana);
  if (!can.manageRencana(actor)) return <NoAccess />;
  const [periods, history] = await Promise.all([periodOptions(), rencanaHistory(record.id)]);
  return <RencanaForm record={record} periods={periods} history={history} />;
}
