import { RencanaForm } from "@/components/cms/peta-rencana/rencana-form";
import { NoAccess } from "@/components/cms/no-access";
import { can, canReadPeriod, currentActor } from "@/lib/access";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { getGap } from "@/lib/gap/cms-repo";

export default async function NewRencanaPage({ searchParams }: { searchParams: Promise<{ gap?: string }> }) {
  const actor = await currentActor();
  if (!can.manageRencana(actor)) return <NoAccess />;
  const params = await searchParams;
  const [periods, gap] = await Promise.all([cmsPeriodOptions(actor), params.gap ? getGap(params.gap) : null]);
  if (params.gap && (!gap || !canReadPeriod(actor, gap.period) || gap.status !== "terbuka")) return <NoAccess title="Temuan tidak dapat diusulkan" description="Temuan tidak ditemukan atau sudah memiliki status lain." />;
  return <RencanaForm record={null} periods={periods} gap={gap ?? undefined} />;
}
