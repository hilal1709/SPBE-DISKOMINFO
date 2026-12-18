import { notFound } from "next/navigation";
import { can, currentActor, type Actor } from "@/lib/access";
import { formOpdId } from "@/lib/cms/guards";
import { isUuid } from "@/lib/constants";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { opdCodeOf, opdIdOf } from "@/lib/probis/repo";

/**
 * Halaman ubah CMS: id harus UUID, isian harus ada, dan milik OPD pengguna (atau `readAll`); selain itu 404 agar
 * keberadaan rekaman OPD lain tidak terungkap.
 */
export async function loadRecord<T extends { period: string; opdId?: string | null }>(params: Promise<{ id: string }>, get: (id: string) => Promise<T | null>) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [actor, record] = await Promise.all([currentActor(), get(id)]);
  if (!record || !can.read(actor, record.opdId, record.period)) notFound();
  return { actor, record };
}

/** Props form isian yang sama di semua domain: kode OPD terkunci (pengguna OPD) dan pilihan periode. */
export async function formContext(actor: Actor, mode: "create" | "edit" = "edit") {
  const locked = formOpdId(actor, mode);
  const [lockedOpd, periods] = await Promise.all([locked ? opdCodeOf(locked) : null, cmsPeriodOptions(actor)]);
  if (locked && !lockedOpd) notFound();
  return { lockedOpd, periods };
}

export async function newRecordContext() {
  const actor = await currentActor();
  return can.create(actor) ? formContext(actor, "create") : null;
}

export async function actorForSave(opdCode: string, recordId?: string) {
  const actor = await currentActor();
  const locked = formOpdId(actor, recordId ? "edit" : "create");
  if (locked && (await opdIdOf(opdCode)) !== locked) throw new Error("Anda hanya dapat mengisi data untuk OPD Anda.");
  return actor;
}
