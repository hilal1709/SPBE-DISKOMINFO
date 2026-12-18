import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { InfrastrukturForm } from "@/components/cms/infrastruktur/infrastruktur-form";
import { NoAccess } from "@/components/cms/no-access";
import { newRecordContext } from "@/lib/cms/record-page";
import { jenisKeys, type InfraJenis } from "@/lib/infrastruktur/jenis";

export default async function NewInfrastrukturPage({ searchParams }: { searchParams: Promise<{ komponen?: string }> }) {
  const context = await newRecordContext();
  if (!context) return <NoAccess />;
  const { komponen } = await searchParams;
  const jenis = (jenisKeys as readonly string[]).includes(komponen ?? "") ? (komponen as InfraJenis) : null;
  return <><ExistingRecordSearch domain="infrastruktur" /><InfrastrukturForm record={null} initialJenis={jenis} {...context} /></>;
}
