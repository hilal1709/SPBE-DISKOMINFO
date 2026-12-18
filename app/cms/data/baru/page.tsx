import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { DataForm } from "@/components/cms/data/data-form";
import { NoAccess } from "@/components/cms/no-access";
import { newRecordContext } from "@/lib/cms/record-page";

export default async function NewDataPage() {
  const context = await newRecordContext();
  if (!context) return <NoAccess />;
  return <><ExistingRecordSearch domain="data" /><DataForm record={null} {...context} /></>;
}
