import { RencanaForm } from "@/components/cms/peta-rencana/rencana-form";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor } from "@/lib/access";
import { formContext } from "@/lib/cms/record-page";
import { getGap } from "@/lib/gap/cms-repo";

export default async function NewRencanaPage({ searchParams }: { searchParams: Promise<{ gap?: string }> }) {
  const actor = await currentActor();
  if (!can.manageRencana(actor)) return <NoAccess />;
  const params = await searchParams;
  if (params.gap && !can.proposeGap(actor)) return <NoAccess />;
  const [context, gap] = await Promise.all([formContext(actor), params.gap ? getGap(params.gap) : null]);
  if (params.gap && (!gap || !can.read(actor, gap.opdId, gap.period) || gap.status !== "terbuka")) return <NoAccess title="Temuan tidak dapat diusulkan" description="Temuan tidak ditemukan atau sudah memiliki status lain." />;
  return <RencanaForm canManageMuatan={can.manageMuatan(actor)} record={null} {...context} gap={gap ?? undefined} />;
}
