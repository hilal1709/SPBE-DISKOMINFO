import { assertPeriodWritable, can, type Actor } from "@/lib/permissions";
import type { SubmissionStatus } from "@/lib/types";

/** Ikatan akun menentukan OPD data baru, sedangkan perubahan mengikuti cakupan akses rekaman. */
export function formOpdId(actor: Actor, mode: "create" | "edit") {
  return mode === "create" && actor.opdId ? actor.opdId : can.lockedOpd(actor);
}

/** Periksa ID tujuan yang benar-benar akan disimpan, termasuk hasil pemetaan kode saat impor. */
export function assertRecordTarget(actor: Actor, opdId: string, period: string, mode: "create" | "edit") {
  const locked = formOpdId(actor, mode);
  if (!opdId || (locked && locked !== opdId)) throw new Error("OPD tujuan di luar cakupan akun Anda.");
  assertPeriodWritable(actor, period);
}

/** Status awal baris impor dari klien: hanya draf atau diajukan (tervalidasi tetap lewat alur review). */
export function importStatus(status: unknown): "draft" | "submitted" {
  if (status !== "draft" && status !== "submitted") throw new Error("Status impor tidak valid.");
  return status;
}

/** Impor hanya boleh menimpa rekaman yang boleh disunting aktor (OPD sendiri, status draf/dikembalikan). */
export function assertImportUpdate(actor: Actor, existing: { code: string; status: SubmissionStatus; opd_id: string | null }) {
  if (!can.edit(actor, { status: existing.status, opdId: existing.opd_id })) {
    throw new Error(`ID ${existing.code} milik OPD lain atau sedang/sudah ditinjau, sehingga tidak dapat ditimpa lewat impor.`);
  }
}

/** Gunakan OPD dan periode dari baris terkunci, bukan dari formulir atau profil pengguna. */
export function assertStillEditable(actor: Actor, record: { status: SubmissionStatus; opdId: string; period: string }) {
  if (!can.edit(actor, record)) throw new Error("Rekaman tidak dapat disunting. Muat ulang halaman.");
}

/** Pilihan ajukan juga berlaku pada data lama; simpan draf tidak menarik status review yang sudah ada. */
export function importUpdateStatus(current: SubmissionStatus, requested: SubmissionStatus): SubmissionStatus {
  return importStatus(requested) === "submitted" && submittable.has(current) ? "submitted" : current;
}

const submittable = new Set<SubmissionStatus>(["draft", "rejected"]);

/** Status setelah formulir disimpan: "Ajukan" hanya dari Draf/Dikembalikan (record tayang ditarik lewat aksi Tarik). */
export function submitTarget(from: SubmissionStatus, submit: boolean): SubmissionStatus {
  if (!submit) return from;
  if (!submittable.has(from)) throw new Error(from === "approved" ? "Record ini sudah tayang. Simpan tanpa mengajukan, atau tarik dari portal dulu." : "Record ini sudah diajukan.");
  return "submitted";
}
