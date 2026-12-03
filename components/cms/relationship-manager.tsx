"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/icon";
import { toast } from "sonner";
import type { SubmissionStatus } from "@/lib/types";

export type RelationshipItem = {
  id: string;
  code: string;
  name: string;
  status: SubmissionStatus;
  opd?: string;
};

export type RelationshipManagerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Relationship key (mis: "layanan", "data", etc) */
  relationshipKey: string;
  /** Display title */
  relationshipTitle: string;
  /** Currently linked item IDs */
  currentItemIds: string[];
  /** Domain type untuk fetch available items */
  domain: string;
  /** Base path untuk back-reference */
  basePath: string;
  /** Callback untuk save */
  onSave: (relationshipKey: string, itemIds: string[]) => Promise<void>;
  /** Is saving? */
  isLoading?: boolean;
  /** Validation rules */
  validation?: {
    minItems?: number;
    maxItems?: number;
    required?: boolean;
  };
};

/**
 * Modal dialog untuk link/unlink relationships.
 * Fetch available items dari server, tampilkan checklist, save changes.
 *
 * @example
 * <RelationshipManager
 *   open={open}
 *   onOpenChange={setOpen}
 *   relationshipKey="layanan"
 *   relationshipTitle="Layanan yang Didukung"
 *   currentItemIds={probis.layanan.map(l => l.id)}
 *   domain="layanan"
 *   basePath="/cms/layanan"
 *   onSave={handleSave}
 * />
 */
export function RelationshipManager({
  open,
  onOpenChange,
  relationshipKey,
  relationshipTitle,
  currentItemIds,
  domain,
  basePath,
  onSave,
  isLoading = false,
  validation,
}: RelationshipManagerProps) {
  const [availableItems, setAvailableItems] = useState<RelationshipItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(currentItemIds));
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch available items ketika dialog dibuka
  useEffect(() => {
    if (!open) return;

    const fetchAvailableItems = async () => {
      setIsLoadingItems(true);
      try {
        // TODO: Implement server action untuk fetch available items
        // Format: app/cms/actions.ts → fetchLinkableItems(domain: string)
        const response = await fetch(`/api/cms/linkable-items?domain=${domain}`);
        if (!response.ok) throw new Error("Failed to fetch items");

        const data = await response.json();
        setAvailableItems(data);
      } catch (err) {
        toast.error("Gagal memuat item yang dapat ditautkan");
        console.error(err);
      } finally {
        setIsLoadingItems(false);
      }
    };

    fetchAvailableItems();
  }, [open, domain]);

  const handleToggleItem = useCallback((itemId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  }, []);

  const handleSelectAll = useCallback((items: RelationshipItem[]) => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  }, [selectedIds]);

  const handleSave = async () => {
    // Validation checks
    if (validation?.required && selectedIds.size === 0) {
      toast.error(`${relationshipTitle} tidak boleh kosong`);
      return;
    }

    if (validation?.minItems && selectedIds.size < validation.minItems) {
      toast.error(`Minimal pilih ${validation.minItems} item`);
      return;
    }

    if (validation?.maxItems && selectedIds.size > validation.maxItems) {
      toast.error(`Maksimal pilih ${validation.maxItems} item`);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(relationshipKey, Array.from(selectedIds));
      toast.success("Hubungan berhasil disimpan");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan hubungan");
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  // Filter berdasarkan search query
  const filteredItems = availableItems.filter(
    (item) =>
      item.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.opd?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  const selectedCount = selectedIds.size;
  const isSelectAllIndeterminate = selectedCount > 0 && selectedCount < filteredItems.length;
  const isSelectAllChecked = selectedCount === filteredItems.length && filteredItems.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80svh] flex flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b bg-muted/50 px-6 py-4">
          <DialogTitle>Kelola {relationshipTitle}</DialogTitle>
          <DialogDescription>
            Pilih item yang ingin dihubungkan dengan record ini. Total dipilih: <Badge>{selectedCount}</Badge>
          </DialogDescription>
        </DialogHeader>

        {/* Search input */}
        <div className="border-b bg-background px-6 py-3">
          <div className="relative">
            <Icon icon="search" className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari kode atau nama..."
              className="pl-8"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Items list */}
        <div className="flex-1 overflow-y-auto">
          {isLoadingItems ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-sm text-muted-foreground">Memuat item...</div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <Icon icon="inbox" className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                <div className="text-sm text-muted-foreground">
                  {searchQuery ? "Tidak ada item yang cocok" : "Tidak ada item tersedia"}
                </div>
              </div>
            </div>
          ) : (
            <div className="px-6 py-4 space-y-2">
              {/* Select all checkbox */}
              <div className="flex items-center gap-2 pb-2 border-b mb-2">
                <Checkbox
                  checked={isSelectAllChecked}
                  indeterminate={isSelectAllIndeterminate}
                  onCheckedChange={() => handleSelectAll(filteredItems)}
                  id="select-all"
                />
                <label htmlFor="select-all" className="flex-1 cursor-pointer text-sm font-medium">
                  Pilih Semua ({filteredItems.length})
                </label>
              </div>

              {/* Items */}
              {filteredItems.map((item) => (
                <div key={item.id} className="flex items-start gap-3 rounded-lg border p-2 hover:bg-muted/50 transition-colors">
                  <Checkbox
                    checked={selectedIds.has(item.id)}
                    onCheckedChange={() => handleToggleItem(item.id)}
                    id={`item-${item.id}`}
                    className="mt-1"
                  />
                  <label htmlFor={`item-${item.id}`} className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{item.code}</span>
                      <Badge variant="outline" className="text-xs">
                        {item.status}
                      </Badge>
                    </div>
                    <p className="font-medium text-sm mt-0.5">{item.name}</p>
                    {item.opd && <p className="text-xs text-muted-foreground mt-0.5">{item.opd}</p>}
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="border-t bg-muted/50 px-6 py-4">
          <DialogClose asChild>
            <Button variant="outline">Batal</Button>
          </DialogClose>
          <Button
            onClick={handleSave}
            disabled={isSaving || isLoading || isLoadingItems}
            className="gap-2"
          >
            {isSaving && <Icon icon="loader" className="h-4 w-4 animate-spin" />}
            Simpan ({selectedCount})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
