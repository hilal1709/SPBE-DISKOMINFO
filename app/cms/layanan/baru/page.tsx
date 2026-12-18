import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { LayananForm } from "@/components/cms/layanan/layanan-form";
import { NoAccess } from "@/components/cms/no-access";
import { newRecordContext } from "@/lib/cms/record-page";

export default async function NewLayananPage() {
  const context = await newRecordContext();
  if (!context) return <NoAccess />;
  return <><ExistingRecordSearch domain="layanan" /><LayananForm record={null} {...context} /></>;
}
