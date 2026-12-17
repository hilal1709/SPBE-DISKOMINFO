import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { DataForm } from "@/components/cms/data/data-form";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor } from "@/lib/access";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { opdCodeOf } from "@/lib/probis/repo";

export default async function NewDataPage() {
  const actor = await currentActor();
  if (!can.create(actor)) return <NoAccess />;
  const locked = can.lockedOpd(actor);
  return <><ExistingRecordSearch domain="data" /><DataForm record={null} lockedOpd={locked ? await opdCodeOf(locked) : null} periods={await cmsPeriodOptions(actor)} /></>;
}
