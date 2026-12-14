"use client";

import { useRouter } from "next/navigation";
import { updateDomainRelationship } from "@/app/cms/actions";
import { RelationshipSection, type RelationshipConfig } from "@/components/cms/relationship-section";
import type { ProbisRecord } from "@/lib/types";

type Linked = { id: string; code: string; name: string; status: "draft" | "submitted" | "verified" | "approved" | "rejected" | "archived"; opdName?: string };

export function ProbisRelationships({
  record,
  periodId,
  relationships,
}: {
  record: ProbisRecord;
  periodId: string;
  relationships: { layanan: Linked[]; data: Linked[]; aplikasi: Linked[]; infrastruktur: Linked[] };
}) {
  const router = useRouter();
  const config: RelationshipConfig[] = [
    { key: "layanan", title: "Layanan yang didukung", items: relationships.layanan, basePath: "/cms/layanan", domain: "layanan", periodId },
    { key: "data", title: "Data terkait", items: relationships.data, basePath: "/cms/data", domain: "data", periodId },
    { key: "aplikasi", title: "Aplikasi pendukung", items: relationships.aplikasi, basePath: "/cms/aplikasi", domain: "aplikasi", periodId },
    { key: "infrastruktur", title: "Infrastruktur pendukung", items: relationships.infrastruktur, basePath: "/cms/infrastruktur", domain: "infrastruktur", periodId },
  ];

  return <RelationshipSection
    record={record}
    relationships={config}
    isEditable
    onUpdate={async (relationshipKey, relatedIds) => {
      const result = await updateDomainRelationship({ recordId: record.id, recordDomain: "probis", relationshipKey, relatedIds });
      if (!result.ok) throw new Error(result.error);
      router.refresh();
    }}
  />;
}
