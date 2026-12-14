"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/blocks/status-badge";
import { EmptyState } from "@/components/blocks/empty-state";
import { Icon } from "@/components/icon";
import type { SubmissionStatus } from "@/lib/types";
import Link from "next/link";
import { ArrowRight01Icon, GridIcon, DatabaseIcon, PackageIcon, ServerStack01Icon, Shield01Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";

export type RelatedItem = {
  id: string;
  code: string;
  name: string;
  status?: SubmissionStatus;
  opd?: string;
  description?: string;
};

export type RelationshipListProps = {
  /** Judul section: "Layanan yang Didukung", "Data Terkait", dll */
  title: string;
  /** Items yang terhubung */
  items: RelatedItem[];
  /** Path untuk navigasi detail (mis: "/cms/layanan/[id]") */
  basePath: string;
  /** Jenis domain untuk warna & icon (probis|layanan|data|aplikasi|infrastruktur|keamanan) */
  domain?: string;
  /** Callback saat user klik item (optional) */
  onItemClick?: (item: RelatedItem) => void;
  /** Tampilkan count badge di title (default: true) */
  showCount?: boolean;
  /** Render custom item content (optional) */
  renderItem?: (item: RelatedItem) => React.ReactNode;
  /** Render empty state text (optional) */
  emptyText?: string;
};

/**
 * Reusable relationship list component untuk tampilkan M2M relationships.
 * Digunakan di detail pages (Probis, Layanan, Data, Aplikasi, Infrastruktur).
 *
 * @example
 * <RelationshipList
 *   title="Layanan yang Didukung"
 *   items={probis.layanan || []}
 *   basePath="/cms/layanan"
 *   domain="layanan"
 * />
 */
export function RelationshipList({
  title,
  items,
  basePath,
  domain,
  onItemClick,
  showCount = true,
  renderItem,
  emptyText,
}: RelationshipListProps) {
  const isEmpty = !items || items.length === 0;

  // Icon mapping per domain
  const domainIcons = {
    probis: ArrowRight01Icon,
    layanan: GridIcon,
    data: DatabaseIcon,
    aplikasi: PackageIcon,
    infrastruktur: ServerStack01Icon,
    keamanan: Shield01Icon,
  };

  const iconComponent = domain ? domainIcons[domain as keyof typeof domainIcons] || ArrowRight01Icon : ArrowRight01Icon;

  return (
    <Card className="border border-muted/50 bg-muted/30 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">{title}</h3>
          {showCount && (
            <Badge variant="muted" className="font-mono text-xs">
              {items.length}
            </Badge>
          )}
        </div>
      </div>

      {isEmpty ? (
        <EmptyState
          illustration="empty"
          title={emptyText || "Belum ada hubungan"}
          description={`Tidak ada ${title.toLowerCase()} untuk record ini.`}
        />
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="group flex items-center gap-2 rounded-lg border border-transparent p-2 transition-colors hover:border-primary/50 hover:bg-primary/5">
              <Icon icon={iconComponent} className="h-4 w-4 flex-shrink-0 text-muted-foreground" />

              {renderItem ? (
                renderItem(item)
              ) : (
                <Link href={`${basePath}/${item.id}`} className="flex flex-1 flex-col gap-0.5 hover:no-underline">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{item.code}</span>
                    {item.status && <StatusBadge status={item.status} />}
                  </div>
                  <p className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">{item.name}</p>
                  {item.description && <p className="text-xs text-muted-foreground line-clamp-1">{item.description}</p>}
                  {item.opd && <span className="text-xs text-muted-foreground">{item.opd}</span>}
                </Link>
              )}

              {onItemClick && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={() => onItemClick(item)}
                  aria-label={`Buka ${item.name}`}
                >
                  <Icon icon={ArrowRight02Icon} className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
