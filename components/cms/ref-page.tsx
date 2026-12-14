import { NoAccess } from "@/components/cms/no-access";
import { RefManager } from "@/components/cms/ref-manager";
import { can, currentActor } from "@/lib/access";
import type { RefKind, VersionedRef } from "@/lib/reference/versioned";

/** Isi halaman Pengaturan › Referensi RAB/RAL/RAD/RAA/RAI (server). */
export async function RefPage({ kind, repo, versi }: { kind: RefKind; repo: VersionedRef; versi?: string }) {
  const actor = await currentActor();
  if (!can.manageReference(actor, kind)) return <NoAccess title="Halaman ini untuk pengelola referensi arsitektur" />;
  const versions = await repo.listVersions();
  const activePeriod = actor.activePeriod;
  const active = repo.editsActivePeriod && activePeriod
    ? versions.find((v) => v.status === "published" && v.periods.includes(activePeriod))
    : undefined;
  const latest = [...versions].reverse();
  const preferred = repo.editsActivePeriod ? active ?? latest.find((v) => v.status === "published") : latest.find((v) => v.status === "draft");
  const current = versions.find((v) => v.id === versi) ?? preferred ?? latest[0];
  if (!current) return <NoAccess title={`Belum ada versi ${repo.label}`} description="Jalankan migrasi database terlebih dahulu." />;
  const [nodes, changes] = await Promise.all([repo.versionNodes(current.id), repo.versionChanges(current.id)]);
  return (
    <RefManager
      key={current.id}
      kind={kind}
      versions={versions}
      current={current}
      nodes={nodes}
      changes={changes}
      editsActivePeriod={repo.editsActivePeriod}
      activePeriod={active?.id === current.id ? activePeriod : undefined}
      hasActiveVersion={!!active}
    />
  );
}
