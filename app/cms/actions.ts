"use server";
import { decide, type Decision } from "@/lib/cms/workflow";
import { assertUploadFile } from "@/lib/security/upload";
import { z } from "zod";
import { arg, idSchema, importOptions, importRows, isValid, noteSchema, refCode, refName, reviewArgs, saveOptions, yearSchema } from "@/lib/security/schemas";
import { fail, refresh, type ActionResult } from "@/lib/cms/result";
import { assertAiInput, assertAiQuota, assertImportQuota } from "@/lib/security/rate-limit";
import { suggestProbis as suggest, type ProbisSuggestion } from "@/lib/ai/probis-suggest";
import { assertPeriodIdWritable, assertPeriodReadable, assertPeriodWritable, can, currentActor, opdScope, periodScope, type Actor } from "@/lib/access";
import * as periods from "@/lib/probis/periods";
import { readUpload, validateRows, type ImportResult, type ImportRow } from "@/lib/probis/import";
import * as repo from "@/lib/probis/repo";
import * as aplikasiRepo from "@/lib/aplikasi/cms-repo";
import * as aplikasiRelRepo from "@/lib/aplikasi/relationship-repo";
import * as raaRepo from "@/lib/aplikasi/raa";
import * as infraRepo from "@/lib/infrastruktur/cms-repo";
import * as infraRelRepo from "@/lib/infrastruktur/relationship-repo";
import * as keamananRepo from "@/lib/keamanan/cms-repo";
import * as keamananRelRepo from "@/lib/keamanan/relationship-repo";
import * as relationshipMutations from "@/lib/integrasi/relationship-mutations";
import * as gapRepo from "@/lib/gap/cms-repo";
import * as rencanaRepo from "@/lib/peta-rencana/cms-repo";
import * as raiRepo from "@/lib/infrastruktur/rai";
import * as dataRepo from "@/lib/data/cms-repo";
import * as dataRelRepo from "@/lib/data/relationship-repo";
import * as radRepo from "@/lib/data/rad";
import * as layananRepo from "@/lib/layanan/cms-repo";
import * as layananRelRepo from "@/lib/layanan/relationship-repo";
import * as rabRepo from "@/lib/probis/rab";
import * as ralRepo from "@/lib/layanan/ral";
import type { RefKind, VersionedRef } from "@/lib/reference/versioned";
import type { RabStatus } from "@/lib/probis/rab-index";
import { diagramInput, makeProbisInput, type ProbisInput } from "@/lib/probis/schema";
import * as opdRepo from "@/lib/opd/repo";
import { assertOpdBerlaku, opdBookSafe } from "@/lib/opd/repo";
import { flagInactivePd, setPdBook } from "@/lib/probis/import";
import type { SubmissionStatus } from "@/lib/types";

export type { ActionResult } from "@/lib/cms/result";

/** Operator hanya boleh menyimpan untuk OPD-nya sendiri. */
async function assertOpd(opdCode: string) {
  const actor = await currentActor();
  const locked = can.lockedOpd(actor);
  if (locked && (await repo.opdIdOf(opdCode)) !== locked) throw new Error("Anda hanya dapat mengisi probis untuk OPD Anda.");
  return actor;
}

/** Indeks RAB untuk periode tertentu (versi RAB milik periode itu). */
async function rabFor() {
  return rabRepo.rabResolver(await rabRepo.loadRabSet());
}

export async function saveProbis(input: ProbisInput, options: { id?: string; submit: boolean }): Promise<ActionResult<{ id: string }>> {
  if (!isValid(saveOptions, options)) return { ok: false, error: "Data tidak valid." };
  const parsed = makeProbisInput((await rabFor())(input.period), { referencesOnly: true }).safeParse(input);
  if (!parsed.success) {
    const fields = Object.fromEntries(parsed.error.issues.toReversed().map((issue) => [String(issue.path[0]), issue.message]));
    return { ok: false, error: "Periksa kembali isian yang ditandai.", fields };
  }
  try {
    const actor = await assertOpd(parsed.data.opd);
    assertPeriodWritable(actor, parsed.data.period);
    let id: string;
    if (options.id) {
      const current = await repo.getProbis(options.id);
      if (!current) throw new Error("Probis tidak ditemukan.");
      await assertOpdBerlaku(parsed.data.opd, parsed.data.period, current.opdCode);
      if (!can.edit(actor, current)) throw new Error("Probis ini tidak dapat diubah pada status sekarang.");
      id = await repo.updateProbis(options.id, parsed.data, actor, options.submit);
    } else {
      if (!can.create(actor)) throw new Error("Peran Anda tidak dapat menambah probis.");
      await assertOpdBerlaku(parsed.data.opd, parsed.data.period);
      id = await repo.createProbis(parsed.data, actor, options.submit);
    }
    refresh();
    return { ok: true, data: { id } };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteProbis(id: string): Promise<ActionResult> {
  try {
    arg(idSchema, id);
    const actor = await currentActor();
    const current = await repo.getProbis(id);
    if (!current) throw new Error("Probis tidak ditemukan.");
    if (!can.edit(actor, current)) throw new Error("Hanya draf atau probis yang dikembalikan yang dapat dihapus.");
    if (current.status === "approved") throw new Error("Record yang tayang harus ditarik dari portal dulu sebelum dihapus.");
    await repo.deleteProbis(id, actor);
    refresh();
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Ajukan (operator), verifikasi (tim Bagian Organisasi), validasi (tim Diskominfo), atau kembalikan.
 * Tahap dicek terhadap status saat ini: verifikasi hanya dari "Diajukan", validasi hanya dari "Terverifikasi".
 */
export async function reviewProbis(id: string, decision: Decision, note?: string): Promise<ActionResult<{ status: SubmissionStatus }>> {
  try {
    ({ id, decision, note } = arg(reviewArgs, { id, decision, note }));
    const actor = await currentActor();
    const current = await repo.getProbis(id);
    if (!current) throw new Error("Probis tidak ditemukan.");
    const from = current.status;
    const { to, note: text } = await decide({ actor, domain: "probis", noun: "Probis", record: current, decision, note });
    await repo.transition(id, from, to, actor, text);
    refresh();
    return { ok: true, data: { status: to } };
  } catch (error) {
    return fail(error);
  }
}

export async function getProbisReviews(id: string) {
  if (!isValid(idSchema, id)) return [];
  const actor = await currentActor();
  const current = await repo.getProbis(id);
  if (!current || !can.read(actor, current.opdId, current.period)) return [];
  return repo.getReviews(id);
}

/** Diagram BPMN probis (CMS): dibaca siapa pun yang boleh membaca rekamannya. */
export async function getDiagramPreviews(id: string): Promise<ActionResult<repo.DiagramPreviews>> {
  try {
    arg(idSchema, id);
    const actor = await currentActor();
    const current = await repo.getProbis(id);
    if (!current || !can.read(actor, current.opdId, current.period)) throw new Error("Probis tidak ditemukan.");
    return { ok: true, data: await repo.getDiagramPreviews(id) };
  } catch (error) {
    return fail(error);
  }
}

/** Riwayat satu probis lintas periode (kode sama): nama, OPD, dan statusnya di tiap periode. */
export async function getProbisHistory(id: string): Promise<ActionResult<repo.ProbisHistoryItem[]>> {
  try {
    arg(idSchema, id);
    const actor = await currentActor();
    const current = await repo.getProbis(id);
    if (!current || !can.read(actor, current.opdId, current.period)) throw new Error("Probis tidak ditemukan.");
    return { ok: true, data: can.managePeriods(actor) ? await repo.probisHistory(current.code, opdScope(actor)) : [] };
  } catch (error) {
    return fail(error);
  }
}

/** Simpan diagram BPMN; aturan sama dengan menyunting rekamannya (draf/dikembalikan, OPD sendiri). */
export async function saveProbisDiagram(id: string, input: z.input<typeof diagramInput>): Promise<ActionResult<{ updatedAt: string }>> {
  try {
    arg(idSchema, id);
    const { version, xml, svg } = arg(diagramInput, input);
    const actor = await currentActor();
    const current = await repo.getProbis(id);
    if (!current || !can.read(actor, current.opdId, current.period)) throw new Error("Probis tidak ditemukan.");
    if (!can.edit(actor, current)) throw new Error("Diagram hanya dapat diubah saat probis masih draf atau dikembalikan.");
    const updatedAt = await repo.saveProbisDiagram(id, version, xml, svg, actor);
    refresh();
    return { ok: true, data: { updatedAt } };
  } catch (error) {
    return fail(error);
  }
}

export async function suggestProbis(input: { name: string; opd: string; note?: string; period?: string }): Promise<ActionResult<ProbisSuggestion>> {
  try {
    const actor = await currentActor();
    await assertAiQuota(actor.id);
    assertAiInput(input);
    if (input.period) assertPeriodReadable(actor, input.period);
    if (!input.opd) throw new Error("Pilih Perangkat Daerah dulu agar saran sesuai urusannya.");
    if (input.name.trim().length < 3) throw new Error("Isi nama proses bisnis terlebih dahulu.");
    const rab = (await rabFor())(input.period);
    return { ok: true, data: await suggest({ name: input.name.trim(), opd: input.opd, note: input.note?.trim() }, rab) };
  } catch (error) {
    return fail(error);
  }
}

/** Langkah 1 impor: baca berkas, validasi baris, kembalikan pratinjau. */
export async function previewImport(form: FormData): Promise<ActionResult<ImportResult>> {
  try {
    const actor = await currentActor();
    if (!can.import(actor)) throw new Error("Peran Anda tidak dapat mengimpor data.");
    await assertImportQuota(actor.id);
    const file = form.get("file");
    assertUploadFile(file, "Pilih berkas .xlsx atau .zip.");
    setPdBook(await opdBookSafe());
    const upload = readUpload(file.name, new Uint8Array(await file.arrayBuffer()));
    const locked = can.lockedOpd(actor);
    const [lockedOpd, existing, options, resolve] = await Promise.all([
      locked ? repo.opdCodeOf(locked) : null,
      repo.existingCodes(upload.rows.map((r) => r.code).filter((c): c is string => !!c), periodScope(actor)),
      periods.cmsPeriodOptions(actor),
      rabFor(),
    ]);
    return { ok: true, data: { file: upload.file, unsupported: upload.unsupported, rows: flagInactivePd(validateRows(upload.rows, { existing, lockedOpd, periods: options, rabFor: resolve })) } };
  } catch (error) {
    return fail(error);
  }
}

/** Langkah 2 impor: simpan baris tanpa galat. Validasi diulang di server. */
export async function commitImport(rows: ImportRow[], options: { status: "draft" | "submitted"; update: boolean }): Promise<ActionResult<{ created: number; updated: number; skipped: number }>> {
  try {
    arg(importRows, rows);
    arg(importOptions, options);
    await assertImportQuota((await currentActor()).id);
    const actor = await currentActor();
    if (!can.import(actor)) throw new Error("Peran Anda tidak dapat mengimpor data.");
    const locked = can.lockedOpd(actor);
    const [lockedOpd, existing, periodList, resolve] = await Promise.all([
      locked ? repo.opdCodeOf(locked) : null,
      repo.existingCodes(rows.map((r) => r.code).filter((c): c is string => !!c), periodScope(actor)),
      periods.cmsPeriodOptions(actor),
      rabFor(),
    ]);
    setPdBook(await opdBookSafe());
    const valid = flagInactivePd(validateRows(rows, { existing, lockedOpd, periods: periodList, rabFor: resolve })).filter((r) => !r.issues.some((i) => i.level === "error"));
    const values = valid.map((r) => ({
      ...makeProbisInput(resolve(r.period)).parse({
        opd: r.opd,
        name: r.name,
        description: r.description ?? undefined,
        probisStatus: r.probisStatus,
        period: r.period,
        rab3: r.rab3,
        rabL4: r.rabL4 ?? undefined,
        rabL5: r.rabL5 ?? undefined,
        strategicGoal: r.strategicGoal ?? undefined,
        iku: r.iku ?? undefined,
        ikuTarget: r.ikuTarget ?? undefined,
        ikuRealization: r.ikuRealization ?? undefined,
      }),
      code: r.code,
    }));
    if (!values.length) throw new Error("Tidak ada baris valid untuk diimpor.");
    for (const value of values) assertPeriodWritable(actor, value.period);
    const result = await repo.importRows(values, actor, options.status, options.update);
    refresh();
    return { ok: true, data: result };
  } catch (error) {
    return fail(error);
  }
}

/* ---------- Periode arsitektur ---------- */

async function periodAdmin() {
  const actor = await currentActor();
  if (!can.managePeriods(actor)) throw new Error("Hanya tim Diskominfo yang dapat mengelola periode.");
  return actor;
}

/** `importFrom` = id periode sumber data dan riwayat yang disalin. */
export async function createPeriod(start: number, end: number, importFrom?: string | null): Promise<ActionResult<{ name: string; copied: number }>> {
  try {
    arg(yearSchema, start);
    arg(yearSchema, end);
    if (importFrom) arg(idSchema, importFrom);
    const actor = await periodAdmin();
    const created = await periods.createPeriod(start, end, importFrom ? { periodId: importFrom } : undefined, periodScope(actor));
    refresh({ reference: true });
    return { ok: true, data: { name: created.name, copied: created.copied } };
  } catch (error) {
    return fail(error);
  }
}

export async function setActivePeriod(id: string): Promise<ActionResult> {
  try {
    arg(idSchema, id);
    const actor = await periodAdmin();
    if (actor.role !== "superadmin") throw new Error("Hanya superadmin yang dapat mengaktifkan atau menghapus periode.");
    await periods.setActivePeriod(id);
    refresh({ reference: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function deletePeriod(id: string): Promise<ActionResult> {
  try {
    arg(idSchema, id);
    const actor = await periodAdmin();
    if (actor.role !== "superadmin") throw new Error("Hanya superadmin yang dapat mengaktifkan atau menghapus periode.");
    await periods.deletePeriod(id);
    refresh({ reference: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/* ---------- Perangkat Daerah per periode ---------- */

const opdNameSchema = z.string().trim().min(3, "Nama Perangkat Daerah minimal 3 huruf.").max(160, "Nama terlalu panjang.");
const opdCodeSchema = z.string().trim().regex(/^[A-Z0-9]{2,20}$/, "Kode 2–20 huruf kapital/angka.");

export async function saveOpdPeriod(periodId: string, opdId: string, name: string, active: boolean): Promise<ActionResult> {
  try {
    arg(idSchema, periodId);
    arg(idSchema, opdId);
    const actor = await periodAdmin();
    await assertPeriodIdWritable(actor, periodId);
    await opdRepo.saveOpdPeriod(periodId, opdId, arg(opdNameSchema, name), arg(z.boolean(), active), actor);
    refresh({ reference: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function createOpd(periodId: string, code: string, name: string): Promise<ActionResult> {
  try {
    arg(idSchema, periodId);
    const actor = await periodAdmin();
    await assertPeriodIdWritable(actor, periodId);
    await opdRepo.createOpd(periodId, arg(opdCodeSchema, code), arg(opdNameSchema, name), actor);
    refresh({ reference: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** Hapus OPD dari periode terpilih secara aman (nonaktifkan); seluruh rekaman dan periode lain dipertahankan. */
export async function removeOpdPeriod(periodId: string, opdId: string): Promise<ActionResult<{ records: number }>> {
  try {
    arg(idSchema, periodId);
    arg(idSchema, opdId);
    const actor = await periodAdmin();
    await assertPeriodIdWritable(actor, periodId);
    const data = await opdRepo.removeOpdPeriod(periodId, opdId, actor);
    refresh({ reference: true });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Gabungkan isian dua OPD dalam satu periode tanpa menghapus record maupun jejak riwayatnya. */
export async function mergeOpdPeriod(periodId: string, sourceId: string, targetId: string): Promise<ActionResult<{ source: string; target: string; moved: Record<string, number> }>> {
  try {
    arg(idSchema, periodId);
    arg(idSchema, sourceId);
    arg(idSchema, targetId);
    const actor = await periodAdmin();
    await assertPeriodIdWritable(actor, periodId);
    const data = await opdRepo.mergeOpdPeriod(periodId, sourceId, targetId, actor);
    refresh({ reference: true });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Hapus semua data contoh (sebelum data asli diimpor). */
export async function clearSamples(): Promise<ActionResult<{ removed: number }>> {
  try {
    const actor = await currentActor();
    if (!can.managePeriods(actor)) throw new Error("Hanya tim Diskominfo yang dapat menghapus data contoh.");
    if (actor.role !== "superadmin") throw new Error("Hanya superadmin yang dapat menghapus data contoh lintas periode.");
    // Infrastruktur, aplikasi, data & layanan contoh dihapus dulu: tautannya ke probis contoh ikut terlepas.
    const removed = (await gapRepo.clearSamples()) + (await rencanaRepo.clearSamples()) + (await keamananRepo.clearSamples()) + (await infraRepo.clearSamples()) + (await aplikasiRepo.clearSamples()) + (await dataRepo.clearSamples()) + (await layananRepo.clearSamples()) + (await repo.clearSamples());
    refresh();
    return { ok: true, data: { removed } };
  } catch (error) {
    return fail(error);
  }
}

/* ---------- Referensi berversi (RAB untuk probis, RAL untuk layanan, RAD untuk data, RAA untuk aplikasi, RAI untuk infrastruktur) ---------- */

const refs = { rab: rabRepo.rab, ral: ralRepo.ral, rad: radRepo.rad, raa: raaRepo.raa, rai: raiRepo.rai } satisfies Record<RefKind, VersionedRef>;

async function refAdmin(kind: RefKind) {
  const actor = await currentActor();
  if (!can.manageReference(actor, kind)) throw new Error(`Hanya pengelola referensi arsitektur yang dapat mengubah ${refs[kind].label}.`);
  return actor;
}

const versionName = z.string("Data tidak valid.").trim().min(3, "Nama versi minimal 3 karakter.").max(120, "Nama versi maksimal 120 karakter.");
const nodePatch = z.object({ code: refCode.optional(), name: refName.optional(), parentId: idSchema.nullable().optional() }).strict();
function referencePeriod(actor: Actor, input?: string) {
  const period = arg(z.string().trim().min(1).max(100).optional(), input);
  if (period) assertPeriodWritable(actor, period);
  return period;
}

const run = async <T,>(kind: RefKind, task: (ref: VersionedRef, actor: Awaited<ReturnType<typeof refAdmin>>) => Promise<T>): Promise<ActionResult<T>> => {
  try {
    if (typeof kind !== "string" || !Object.hasOwn(refs, kind)) throw new Error("Jenis referensi tidak dikenal.");
    const actor = await refAdmin(kind);
    const data = await task(refs[kind], actor);
    refresh({ reference: true });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
};

export async function createRefVersion(kind: RefKind, fromId: string, name: string, note?: string) {
  return run(kind, (ref, actor) => ref.createVersion(arg(idSchema, fromId), arg(versionName, name), note == null ? null : arg(noteSchema, note), actor));
}

export async function updateRefNode(kind: RefKind, id: string, patch: { code?: string; name?: string; parentId?: string | null }, period?: string) {
  return run(kind, (ref, actor) => ref.updateNode(arg(idSchema, id), arg(nodePatch, patch), actor, referencePeriod(actor, period)));
}

export async function addRefNode(kind: RefKind, versionId: string, parentId: string | null, code: string, name: string, period?: string) {
  return run(kind, (ref, actor) => ref.addNode(arg(idSchema, versionId), arg(idSchema.nullable(), parentId), arg(refCode, code), arg(refName, name), actor, referencePeriod(actor, period)));
}

export async function deleteRefNode(kind: RefKind, id: string) {
  return run(kind, (ref, actor) => ref.deleteNode(arg(idSchema, id), actor));
}

export async function setRefNodeStatus(kind: RefKind, id: string, status: RabStatus, period?: string) {
  return run(kind, (ref, actor) => {
    if (status !== "berlaku" && status !== "tidak_berlaku") throw new Error("Status referensi tidak valid.");
    return ref.setNodeStatus(arg(idSchema, id), status, actor, referencePeriod(actor, period));
  });
}

export async function publishRefVersion(kind: RefKind, id: string) {
  return run(kind, (ref, actor) => ref.publishVersion(arg(idSchema, id), actor));
}

export async function deleteRefVersion(kind: RefKind, id: string) {
  return run(kind, (ref) => ref.deleteVersion(arg(idSchema, id)));
}

/** Pakai versi referensi lain untuk satu periode; RAB tiap probis / RAL tiap layanan dipetakan ulang otomatis. */
export async function setPeriodRefVersion(kind: RefKind, periodId: string, versionId: string) {
  return run(kind, async (ref, actor) => {
    await assertPeriodIdWritable(actor, arg(idSchema, periodId));
    return ref.remapPeriod(periodId, arg(idSchema, versionId), actor);
  });
}


/* ---------- Relationship Linking (Integrasi Domain) ---------- */

/**
 * Link/unlink relationships antara domain entities (M2M).
 * Digunakan oleh RelationshipManager component untuk save linking changes.
 *
 * @example
 * updateDomainRelationship({
 *   recordId: "probis-123",
 *   recordDomain: "probis",
 *   relationshipKey: "layanan",
 *   relatedIds: ["layanan-1", "layanan-2"]
 * })
 */
export async function updateDomainRelationship(input: {
  recordId: string;
  recordDomain: "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan";
  relationshipKey: string;
  relatedIds: string[];
}): Promise<ActionResult<{ linked: number; unlinked: number }>> {
  try {
    const parsed = z.object({
      recordId: z.string().uuid(),
      recordDomain: z.enum(["probis", "layanan", "data", "aplikasi", "infrastruktur", "keamanan"]),
      relationshipKey: z.string().min(1).max(32),
      relatedIds: z.array(z.string().uuid()).max(200),
    }).safeParse(input);
    if (!parsed.success) throw new Error("Data hubungan tidak valid.");
    const actor = await currentActor();
    const result = await relationshipMutations.updateDomainRelationship(
      actor, parsed.data.recordDomain, parsed.data.recordId, parsed.data.relationshipKey, parsed.data.relatedIds,
    );

    refresh();
    return { ok: true, data: result };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Fetch available items yang dapat dihubungkan untuk suatu domain.
 * Digunakan oleh RelationshipManager untuk populate checklist.
 *
 * Filter: Hanya tampilkan items dengan status = 'approved' (tervalidasi)
 * atau items dalam same period jika draft.
 *
 * @example
 * fetchLinkableItems({
 *   domain: "layanan",
 *   periodId: "period-123",
 *   excludeIds: ["existing-layanan-1", "existing-layanan-2"]
 * })
 */
export async function fetchLinkableItems(input: {
  domain: "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan";
  periodId: string;
  excludeIds?: string[];
}): Promise<ActionResult<Array<{ id: string; code: string; name: string; status: SubmissionStatus; opd?: string }>>> {
  try {
    const parsed = z.object({
      domain: z.enum(["probis", "layanan", "data", "aplikasi", "infrastruktur", "keamanan"]),
      periodId: z.string().uuid(),
      excludeIds: z.array(z.string().uuid()).max(200).optional(),
    }).safeParse(input);
    if (!parsed.success) throw new Error("Permintaan record tujuan tidak valid.");
    const actor = await currentActor();
    const availablePeriods = await periods.listPeriods();
    const selectedPeriod = availablePeriods.find((period) => period.id === parsed.data.periodId);
    if (!selectedPeriod) throw new Error("Periode tidak ditemukan.");
    assertPeriodWritable(actor, selectedPeriod.name);
    if (!can.edit(actor, { status: "draft", opdId: actor.opdId, period: selectedPeriod.name })) {
      throw new Error("Anda tidak memiliki akses untuk mengelola hubungan pada periode ini.");
    }
    if (!can.readAll(actor) && !actor.opdId) throw new Error("Akun belum memiliki cakupan OPD.");

    let items: Array<{ id: string; code: string; name: string; status: SubmissionStatus; opd?: string }> = [];

    switch (parsed.data.domain) {
      case "probis": {
        items = await repo.getApprovedProbisForLinking(actor, parsed.data.periodId);
        break;
      }
      case "layanan": {
        items = await layananRelRepo.getApprovedLayananForLinking(actor, parsed.data.periodId);
        break;
      }
      case "data": {
        items = await dataRelRepo.getApprovedDataForLinking(actor, parsed.data.periodId);
        break;
      }
      case "aplikasi": {
        items = await aplikasiRelRepo.getApprovedAplikasiForLinking(actor, parsed.data.periodId);
        break;
      }
      case "infrastruktur": {
        items = await infraRelRepo.getApprovedInfrastrukturForLinking(actor, parsed.data.periodId);
        break;
      }
      case "keamanan": {
        items = await keamananRelRepo.getApprovedKeamananForLinking(actor, parsed.data.periodId);
        break;
      }
    }

    // Filter out excluded items
    const excludeSet = new Set(parsed.data.excludeIds ?? []);
    const filtered = items.filter((item) => !excludeSet.has(item.id));

    return { ok: true, data: filtered };
  } catch (error) {
    return fail(error);
  }
}
