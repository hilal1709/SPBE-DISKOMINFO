import { ExistingRecordSearch } from "@/components/cms/existing-record-search";
import { KeamananForm } from "@/components/cms/keamanan/keamanan-form";
import { NoAccess } from "@/components/cms/no-access";
import { newRecordContext } from "@/lib/cms/record-page";
import { kegiatanKeys, type Kegiatan } from "@/lib/keamanan/jenis";

export default async function NewKeamananPage({ searchParams }: { searchParams: Promise<{ kegiatan?: string }> }) {
  const context = await newRecordContext();
  if (!context) return <NoAccess />;
  const { kegiatan } = await searchParams;
  const jenis = (kegiatanKeys as readonly string[]).includes(kegiatan ?? "") ? (kegiatan as Kegiatan) : null;
  return <><ExistingRecordSearch domain="keamanan" /><KeamananForm record={null} initialJenis={jenis} {...context} /></>;
}
