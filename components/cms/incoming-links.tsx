"use client";

import { useEffect, useState } from "react";
import { listIncomingLinks } from "@/app/cms/incoming-actions";
import { DetailSection } from "@/components/blocks/detail-dialog";
import { Skeleton } from "@/components/ui/skeleton";

export function IncomingLinks({ domain, id }: { domain: "probis" | "keamanan"; id: string }) {
  const [links, setLinks] = useState<Awaited<ReturnType<typeof listIncomingLinks>> | "error" | null>(null);
  useEffect(() => {
    let current = true;
    listIncomingLinks(domain, id).then(
      (rows) => { if (current) setLinks(rows); },
      () => { if (current) setLinks("error"); },
    );
    return () => { current = false; };
  }, [domain, id]);
  if (!links) return <Skeleton className="h-12" />;
  if (links === "error") return <p className="text-sm text-muted-foreground">Relasi belum bisa dimuat.</p>;
  if (!links.length) return null;
  return (
    <DetailSection title="Digunakan oleh">
      <ul className="grid gap-2 text-sm wrap-anywhere">
        {links.map((link) => (
          <li key={link.domain + link.code}>
            <span className="text-xs text-muted-foreground">{link.domain} · {link.code}</span>
            <p>{link.name}</p>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}
