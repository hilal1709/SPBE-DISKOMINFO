"use server";
import { arg, editOptions, idSchema, isValid, noteSchema, periodName } from "@/lib/security/schemas";
import { z } from "zod";
import { assertPeriodReadable, assertPeriodWritable, can, currentActor, opdScope, type Actor } from "@/lib/access";
import { chainCoverage, chainDetail, type ChainDetail, type ChainRow } from "@/lib/gap/chain";
import { pack, type Packed } from "@/lib/pack";
import { fail, refresh, type ActionResult } from "@/lib/cms/result";
import * as repo from "@/lib/gap/cms-repo";
import { gapInput, type GapInput } from "@/lib/gap/schema";
import { rencanaInput, type RencanaInput } from "@/lib/peta-rencana/schema";
import { assertOpdBerlaku } from "@/lib/opd/repo";
import { sasaranStrategis } from "@/lib/probis/reference";

/** Gap Analysis dikelola Diskominfo (Admin Operator) dan tim Diskominfo, sama dengan Peta Rencana. */
async function manager() {
  const actor = await currentActor();
  if (!can.manageRencana(actor)) throw new Error("Gap Analysis dikelola oleh Admin Operator Diskominfo.");
  return actor;
}

async function assertGapWritable(actor: Actor, id: string) {
  const record = await repo.getGap(id);
  if (!record || !can.read(actor, record.opdId, record.period)) throw new Error("Temuan tidak ditemukan.");
  assertPeriodWritable(actor, record.period);
}

const gapStatusArgs = z.object({ id: idSchema, status: z.enum(["terbuka", "diabaikan"], "Data tidak valid."), note: noteSchema.optional() });

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) => Object.fromEntries(issues.map((issue) => [String(issue.path[0]), issue.message]));

/** Kelengkapan arsitektur tiap proses bisnis tervalidasi untuk satu periode. */
export async function chainAction(period: string): Promise<ActionResult<Packed<ChainRow>>> {
  try {
    arg(periodName, period);
    const actor = await currentActor();
    if (!can.viewGap(actor)) throw new Error("Anda tidak memiliki akses ke Gap Analysis.");
    assertPeriodReadable(actor, period);
    return { ok: true, data: pack(await chainCoverage(period, opdScope(actor))) };
  } catch (error) {
    return fail(error);
  }
}

/** Nama layanan, data, aplikasi, infrastruktur, dan keamanan yang tersambung ke satu proses bisnis. */
export async function chainDetailAction(period: string, code: string): Promise<ActionResult<ChainDetail>> {
  try {
    arg(periodName, period);
    arg(z.string().trim().min(1).max(64), code);
    const actor = await currentActor();
    if (!can.viewGap(actor)) throw new Error("Anda tidak memiliki akses ke Gap Analysis.");
    assertPeriodReadable(actor, period);
    return { ok: true, data: await chainDetail(period, opdScope(actor), code) };
  } catch (error) {
    return fail(error);
  }
}

/** Temuan gap satu periode, dibatasi pada OPD akun bila tidak memiliki hak baca semua OPD. */
export async function gapRecordsAction(period: string) {
  try {
    arg(periodName, period);
    const actor = await currentActor();
    if (!can.viewGap(actor)) throw new Error("Anda tidak memiliki akses ke Gap Analysis.");
    assertPeriodReadable(actor, period);
    return { ok: true as const, data: await repo.listGaps(period, opdScope(actor)) };
  } catch (error) {
    return fail(error);
  }
}

/** Pindai ulang kesenjangan satu periode dari data tervalidasi semua domain. */
export async function scanGapAction(period: string): Promise<ActionResult<{ created: number; updated: number; closed: number; total: number }>> {
  try {
    arg(periodName, period);
    const actor = await manager();
    assertPeriodWritable(actor, period);
    const result = await repo.scanGaps(period, actor);
    refresh();
    return { ok: true, data: result };
  } catch (error) {
    return fail(error);
  }
}

export async function saveGapAction(input: GapInput, options: { id?: string }): Promise<ActionResult<{ id: string }>> {
  if (!isValid(editOptions, options)) return { ok: false, error: "Data tidak valid." };
  const parsed = gapInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Periksa kembali isian yang ditandai.", fields: fieldErrors(parsed.error.issues) };
  try {
    const actor = await manager();
    assertPeriodWritable(actor, parsed.data.period);
    if (options.id) await assertGapWritable(actor, options.id);
    if (parsed.data.opd) await assertOpdBerlaku(parsed.data.opd, parsed.data.period);
    const id = await repo.saveGap(parsed.data, actor, options.id);
    refresh();
    return { ok: true, data: { id } };
  } catch (error) {
    return fail(error);
  }
}

/** Abaikan (wajib catatan) atau buka kembali temuan. */
export async function setGapStatusAction(id: string, status: "terbuka" | "diabaikan", note?: string): Promise<ActionResult> {
  try {
    ({ id, status, note } = arg(gapStatusArgs, { id, status, note }));
    const actor = await manager();
    await assertGapWritable(actor, id);
    const text = note?.trim() || null;
    if (status === "diabaikan" && !text) throw new Error("Tuliskan alasan temuan ini diabaikan.");
    await repo.setGapStatus(id, status, text, actor);
    refresh();
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteGapAction(id: string): Promise<ActionResult> {
  try {
    arg(idSchema, id);
    const actor = await manager();
    await assertGapWritable(actor, id);
    await repo.deleteGap(id);
    refresh();
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** Jadikan temuan usulan kegiatan Peta Rencana (asal "Hasil gap analysis"). */
export async function proposeGapAction(id: string, input: RencanaInput): Promise<ActionResult<{ roadmapId: string }>> {
  if (!isValid(idSchema, id)) return { ok: false, error: "Data tidak valid." };
  const parsed = rencanaInput.safeParse({ ...input, source: "gap" });
  if (!parsed.success) return { ok: false, error: "Periksa kembali isian kegiatan.", fields: fieldErrors(parsed.error.issues) };
  try {
    const actor = await manager();
    await assertGapWritable(actor, id);
    assertPeriodWritable(actor, parsed.data.period);
    const roadmapId = await repo.proposeToRoadmap(id, parsed.data, actor);
    refresh();
    return { ok: true, data: { roadmapId } };
  } catch (error) {
    return fail(error);
  }
}

/** Kedua mode hanya mengimpor ID yang telah ditinjau, termasuk saat filter aktif. */
export async function bulkImportGapsAction(input: { period: string; mode: "all" | "selected"; ids: string[]; sasaran?: string }): Promise<ActionResult<{ imported: number; duplicates: number; skipped: number; eligible: number }>> {
  const parsed = z.object({
    period: periodName,
    mode: z.enum(["all", "selected"]),
    ids: z.array(idSchema).min(1, "Pilih sedikitnya satu temuan.").max(20000, "Persempit filter hingga maksimal 20.000 temuan."),
    sasaran: z.enum(sasaranStrategis, "Pilih sasaran strategis yang berlaku.").optional(),
  }).refine((v) => v.mode !== "selected" || v.ids.length <= 5000, "Pilih maksimal 5.000 temuan per impor pilihan.").safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const actor = await manager();
    assertPeriodWritable(actor, parsed.data.period);
    const result = await repo.importGapsToRoadmap(parsed.data.period, [...new Set(parsed.data.ids)], actor, parsed.data.sasaran);
    refresh();
    return { ok: true, data: result };
  } catch (error) {
    return fail(error);
  }
}

/** Tolak usulan roadmap tanpa menghapus kegiatan atau tautan histori temuan. */
export async function rejectGapProposalAction(id: string, note: string): Promise<ActionResult> {
  try {
    arg(idSchema, id);
    arg(noteSchema, note);
    const actor = await manager();
    await assertGapWritable(actor, id);
    await repo.rejectGapProposal(id, note.trim(), actor);
    refresh();
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
