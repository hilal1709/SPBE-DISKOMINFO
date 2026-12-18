import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { ProbisForm } from "@/components/cms/probis-form";
import { NoAccess } from "@/components/cms/no-access";
import { newRecordContext } from "@/lib/cms/record-page";

export default async function NewProbisPage() {
  const context = await newRecordContext();
  if (!context) return <NoAccess />;
  return <><ExistingRecordSearch domain="probis" /><ProbisForm record={null} {...context} /></>;
}
