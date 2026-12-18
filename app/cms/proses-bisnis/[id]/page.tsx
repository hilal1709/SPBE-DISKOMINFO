import { ProbisForm } from "@/components/cms/probis-form";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor, opdScope } from "@/lib/access";
import { formContext, loadRecord } from "@/lib/cms/record-page";
import { getProbisWithRelationships } from "@/lib/probis/repo";
import { ProbisRelationships } from "@/components/cms/probis-relationships";

export default async function EditProbisPage({ params }: { params: Promise<{ id: string }> }) {
  const { actor, record } = await loadRecord(params, async (id) => getProbisWithRelationships(id, opdScope(await currentActor())));
  if (!can.edit(actor, record)) return <NoAccess title="Probis ini tidak dapat diubah" description="Hanya draf atau probis yang dikembalikan yang bisa diubah oleh pemiliknya." />;
  return <div className="grid gap-5"><ProbisForm record={record} {...await formContext(actor)} /><ProbisRelationships record={record} periodId={record.periodId} relationships={record} /></div>;
}
