import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { AplikasiForm } from "@/components/cms/aplikasi/aplikasi-form";
import { NoAccess } from "@/components/cms/no-access";
import { newRecordContext } from "@/lib/cms/record-page";

export default async function NewAplikasiPage() {
  const context = await newRecordContext();
  if (!context) return <NoAccess />;
  return <><ExistingRecordSearch domain="aplikasi" /><AplikasiForm record={null} {...context} /></>;
}
