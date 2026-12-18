import { RencanaImport } from "@/components/cms/peta-rencana/rencana-import";
import { NoAccess } from "@/components/cms/no-access";
import { can, currentActor } from "@/lib/access";

export default async function RencanaImportPage() {
  const actor = await currentActor();
  if (!can.importRencana(actor) && !can.exportRencana(actor)) return <NoAccess />;
  return <RencanaImport canImport={can.importRencana(actor)} canExport={can.exportRencana(actor)} />;
}
