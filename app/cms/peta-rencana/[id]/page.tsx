import { RencanaForm } from "@/components/cms/peta-rencana/rencana-form";
import { NoAccess } from "@/components/cms/no-access";
import { can } from "@/lib/access";
import { formContext, loadRecord } from "@/lib/cms/record-page";
import { getRencana, rencanaHistory } from "@/lib/peta-rencana/cms-repo";

export default async function EditRencanaPage({ params }: { params: Promise<{ id: string }> }) {
  const { actor, record } = await loadRecord(params, getRencana);
  if (!can.manageRencana(actor)) return <NoAccess />;
  const [context, history] = await Promise.all([formContext(actor), rencanaHistory(record.id)]);
  return <RencanaForm canManageMuatan={can.manageMuatan(actor)} record={record} {...context} history={history} />;
}
