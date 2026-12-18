"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WorkflowSquare10Icon } from "@hugeicons/core-free-icons";
import { getDiagramPreviews } from "@/app/cms/actions";
import { DetailSection } from "@/components/blocks/detail-dialog";
import { EmptyState } from "@/components/blocks/empty-state";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { diagramVersions, type ProbisStatus } from "@/lib/probis/reference";
import type { DiagramPreviews } from "@/lib/probis/repo";

/**
 * Pratinjau diagram di pop-up detail probis CMS. SVG tersimpan ditampilkan lewat <img> (data URI), jadi
 * isinya tidak pernah dieksekusi sebagai DOM halaman.
 */
export function DiagramPreview({ id, status, hasDiagram, editable }: { id: string; status: ProbisStatus; hasDiagram: boolean; editable: boolean }) {
  const [previews, setPreviews] = useState<DiagramPreviews | null>();
  useEffect(() => {
    if (!hasDiagram) return;
    let active = true;
    getDiagramPreviews(id)
      .then((r) => active && setPreviews(r.ok ? r.data : null))
      .catch(() => active && setPreviews(null));
    return () => {
      active = false;
    };
  }, [id, hasDiagram]);

  const base = `/cms/proses-bisnis/${id}/diagram`;
  return diagramVersions(status).map(({ value, label }) => {
    const svg = hasDiagram && previews?.[value];
    const href = value === "previous" ? `${base}?version=previous` : base;
    return (
      <DetailSection key={value} title={label}>
        {hasDiagram && previews === undefined ? (
          <Skeleton className="h-40 w-full" />
        ) : hasDiagram && previews === null ? (
          <EmptyState size="sm" illustration="error" title="Pratinjau gagal dimuat">
            <Button asChild variant="outline" size="sm"><Link href={href}>Buka diagram</Link></Button>
          </EmptyState>
        ) : svg ? (
          <div className="flex flex-col gap-3">
            <Link href={href} className="block overflow-hidden rounded-lg border bg-white p-2 transition-shadow hover:shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt={label} className="mx-auto max-h-56 w-auto" />
            </Link>
            <Button asChild variant="outline" size="sm" className="self-start">
              <Link href={href} aria-label={`${editable ? "Ubah" : "Lihat"} ${label.toLowerCase()}`}>
                <Icon icon={WorkflowSquare10Icon} size={16} />
                {editable ? "Ubah diagram" : "Lihat diagram"}
              </Link>
            </Button>
          </div>
        ) : (
          <EmptyState size="sm" title="Belum ada diagram">
            {editable && (
              <Button asChild size="sm">
                <Link href={href} aria-label={`Buat ${label.toLowerCase()} dari template`}>Mulai dari template</Link>
              </Button>
            )}
          </EmptyState>
        )}
      </DetailSection>
    );
  });
}
