import { DiagramWorkspace } from "@/components/cms/bpmn/diagram-workspace";
import { can } from "@/lib/access";
import { loadRecord } from "@/lib/cms/record-page";
import { getProbis, getProbisDiagram } from "@/lib/probis/repo";

/** Editor diagram BPMN probis; peninjau dan rekaman yang terkunci mendapat viewer hanya-baca. */
export default async function ProbisDiagramPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const { actor, record } = await loadRecord(params, getProbis);
  const version = record.probisStatus === "upgrade" && (await searchParams).version === "previous" ? "previous" : "current";
  const xml = await getProbisDiagram(record.id, version);
  return (
    <DiagramWorkspace key={`${record.id}-${version}`} id={record.id} code={record.code} name={record.name} status={record.status}
      probisStatus={record.probisStatus} version={version} xml={xml} editable={can.edit(actor, record)} />
  );
}
