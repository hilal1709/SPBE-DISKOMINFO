"use server";

import { can, currentActor, opdScope } from "@/lib/access";
import { getKeamanan, securityUsages } from "@/lib/keamanan/cms-repo";
import { getProbisWithRelationships } from "@/lib/probis/repo";
import { idSchema, isValid } from "@/lib/security/schemas";

export async function listIncomingLinks(domain: "probis" | "keamanan", id: string) {
  if (!isValid(idSchema, id)) return [];
  const actor = await currentActor();
  const scope = opdScope(actor);
  if (domain === "keamanan") {
    const record = await getKeamanan(id);
    if (!record || !can.read(actor, record.opdId, record.period)) return [];
    return securityUsages(id, scope);
  }
  if (domain !== "probis") return [];
  const record = await getProbisWithRelationships(id, scope);
  if (!record || !can.read(actor, record.opdId, record.period)) return [];
  const labels = { layanan: "Layanan", data: "Data", aplikasi: "Aplikasi", infrastruktur: "Infrastruktur" };
  return (Object.keys(labels) as (keyof typeof labels)[]).flatMap((key) =>
    record[key].map(({ code, name }) => ({ domain: labels[key], code, name })),
  );
}
