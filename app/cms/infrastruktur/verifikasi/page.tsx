import { InfrastrukturReviewQueue } from "@/components/cms/infrastruktur/infrastruktur-detail";
import { NoAccess } from "@/components/cms/no-access";
import { can, cmsViewPeriod, currentActor, opdScope, stageStatus } from "@/lib/access";
import { listInfrastruktur } from "@/lib/infrastruktur/cms-repo";

export default async function InfrastrukturVerifikasiPage() {
  const actor = await currentActor();
  if (!can.review(actor, "verifikasi", "infrastruktur")) return <NoAccess title="Halaman ini untuk Verifikator Infrastruktur Diskominfo" />;
  const rows = await listInfrastruktur({ opdId: opdScope(actor), period: cmsViewPeriod(actor), statuses: [stageStatus.verifikasi] });
  return <InfrastrukturReviewQueue rows={rows} actor={actor} stage="verifikasi" />;
}
