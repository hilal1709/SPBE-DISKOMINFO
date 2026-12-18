"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RelationshipList, type RelatedItem } from "@/components/blocks/relationship-list";
import { RelationshipManager } from "@/components/cms/relationship-manager";
import { Icon } from "@/components/icon";
import { AddCircleIcon, NetworkIcon } from "@hugeicons/core-free-icons";
import type { SubmissionStatus } from "@/lib/types";

export type RelationshipConfig = {
  /** Unique key untuk section ini (mis: "layanan", "data", dll) */
  key: string;
  /** Judul section: "Layanan yang Didukung", "Data Terkait", dll */
  title: string;
  /** Items yang sudah terhubung */
  items: RelatedItem[];
  /** Path untuk navigasi detail */
  basePath: string;
  /** Domain type */
  domain: string;
  /** ID periode untuk membatasi kandidat relasi */
  periodId: string;
  /** Is this relationship editable? */
  editable?: boolean;
  /** Callback untuk save linking changes */
  onSaveRelationships?: (relationshipKey: string, itemIds: string[]) => Promise<void>;
  /** Is form in loading state? */
  isLoading?: boolean;
  /** Text if no items (custom) */
  emptyText?: string;
  /** Validation rules */
  validation?: {
    minItems?: number;
    maxItems?: number;
    required?: boolean;
  };
};

export type RelationshipSectionProps = {
  /** Objek yang memiliki relationships */
  record: {
    id: string;
    code: string;
    name: string;
    status?: SubmissionStatus;
  };
  /** Daftar relationship configs */
  relationships: RelationshipConfig[];
  /** Apakah form/page dalam mode edit? */
  isEditable?: boolean;
  /** Callback untuk update relationships */
  onUpdate?: (relationshipKey: string, itemIds: string[]) => Promise<void>;
  /** Is form in loading state? */
  isLoading?: boolean;
};

/**
 * Reusable relationship section component untuk integrate ke detail pages.
 * Menampilkan multiple relationship types dengan option edit/unlink.
 *
 * @example
 * <RelationshipSection
 *   record={probis}
 *   relationships={[
 *     {
 *       key: "layanan",
 *       title: "Layanan yang Didukung",
 *       items: probis.layanan || [],
 *       basePath: "/cms/layanan",
 *       domain: "layanan",
 *       editable: probis.status === 'draft' || probis.status === 'rejected',
 *     },
 *     {
 *       key: "data",
 *       title: "Data Terkait",
 *       items: probis.data || [],
 *       basePath: "/cms/data",
 *       domain: "data",
 *       editable: probis.status === 'draft' || probis.status === 'rejected',
 *     },
 *   ]}
 *   isEditable={probis.status === 'draft' || probis.status === 'rejected'}
 *   onUpdate={handleUpdateRelationships}
 * />
 */
export function RelationshipSection({
  record,
  relationships,
  isEditable: isEditableForm = false,
  onUpdate,
  isLoading = false,
}: RelationshipSectionProps) {
  const [openManagerKey, setOpenManagerKey] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const handleSaveRelationships = async (relationshipKey: string, itemIds: string[]) => {
    if (!onUpdate) return;

    setSavingKey(relationshipKey);
    try {
      await onUpdate(relationshipKey, itemIds);
      setOpenManagerKey(null);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="mb-4">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Icon icon={NetworkIcon} className="h-5 w-5" />
          Hubungan Antar-Domain
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {record.code} — {record.name}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {relationships.map((rel) => {
          const isEditable = isEditableForm && rel.editable !== false;
          const hasValidationError = rel.validation?.required && (!rel.items || rel.items.length === 0);

          return (
            <div key={rel.key}>
              <div className="flex items-start justify-between">
                <RelationshipList
                  title={rel.title}
                  items={rel.items || []}
                  basePath={rel.basePath}
                  domain={rel.domain}
                  emptyText={rel.emptyText}
                  showCount={true}
                />

                {isEditable && (
                  <div className="ml-2 flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isLoading || savingKey === rel.key}
                      onClick={() => setOpenManagerKey(rel.key)}
                      className="whitespace-nowrap"
                    >
                      <Icon icon={AddCircleIcon} className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  </div>
                )}
              </div>

              {/* Validation error display */}
              {hasValidationError && (
                <div className="mt-2 rounded-lg border border-alert/50 bg-alert/5 p-3">
                  <p className="text-xs font-medium text-alert">
                    ⚠️ {rel.title} wajib memiliki minimal {rel.validation?.minItems || 1} item
                  </p>
                </div>
              )}

              {/* Relationship Manager Modal */}
              {openManagerKey === rel.key && (
                <RelationshipManager
                  open={openManagerKey === rel.key}
                  onOpenChange={(open) => !open && setOpenManagerKey(null)}
                  relationshipKey={rel.key}
                  relationshipTitle={rel.title}
                  currentItemIds={rel.items.filter((i) => i.status === "approved").map((i) => i.id)}
                  domain={rel.domain}
                  periodId={rel.periodId}
                  onSave={handleSaveRelationships}
                  isLoading={savingKey === rel.key}
                  validation={rel.validation}
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
