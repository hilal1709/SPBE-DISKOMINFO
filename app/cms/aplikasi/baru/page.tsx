import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { AplikasiForm } from "@/components/cms/aplikasi/aplikasi-form";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor } from "@/lib/access";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { opdCodeOf } from "@/lib/probis/repo";

export default async function NewAplikasiPage() {
  const actor = await currentActor();
  if (!can.create(actor)) return <NoAccess />;
  const locked = can.lockedOpd(actor);
  return <><ExistingRecordSearch domain="aplikasi" /><AplikasiForm record={null} lockedOpd={locked ? await opdCodeOf(locked) : null} periods={await cmsPeriodOptions(actor)} /></>;
}
