import { LayananReviewQueue } from "@/components/cms/layanan/layanan-detail";
import { NoAccess } from "@/components/cms/no-access";
import { can, cmsViewPeriod, currentActor, opdScope, stageStatus } from "@/lib/access";
import { listLayanan } from "@/lib/layanan/cms-repo";

export default async function LayananVerifikasiPage() {
  const actor = await currentActor();
  if (!can.review(actor, "verifikasi", "layanan")) return <NoAccess title="Halaman ini untuk tim verifikasi" />;
  const rows = await listLayanan({ opdId: opdScope(actor), period: cmsViewPeriod(actor), statuses: [stageStatus.verifikasi] });
  return <LayananReviewQueue rows={rows} actor={actor} stage="verifikasi" />;
}
