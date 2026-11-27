import { z } from "zod";
import { domainKeys } from "@/lib/domains";
import { sourceKeys, statusKeys } from "./muatan";

const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

/** Isian kegiatan Peta Rencana (kolom tabel Peta Rencana SPBE Gresik + kolom evaluasi & realisasi dari notulen). */
export const makeRencanaInput = (existing?: { period: string; year: number } | null) => z
  .object({
    opd: z.string().trim().min(1, "Pilih perangkat daerah pelaksana").max(40),
    /** Keberadaan periode dicek di server (daftar periode dikelola di CMS). */
    period: z.string().trim().min(4, "Pilih periode arsitektur"),
    year: z.coerce.number().int("Tahun tidak valid").min(2000, "Tahun tidak valid").max(2100, "Tahun tidak valid"),
    sasaran: z.string().trim().min(3, "Pilih sasaran strategis").max(500),
    inisiatif: optional(250),
    /** Keberadaan muatan dicek di server (daftar muatan dikelola di CMS). */
    muatan: z.string().trim().min(1, "Pilih muatan").max(60),
    program: optional(250),
    name: z.string().trim().min(3, "Nama kegiatan minimal 3 karakter").max(250),
    target: optional(500),
    jumlah: z.coerce.number().positive("Jumlah harus lebih dari 0").default(1),
    satuan: z.string().trim().min(1).max(40).default("Kegiatan"),
    status: z.enum(statusKeys).default("direncanakan"),
    realisasi: optional(2000),
    evaluasi: optional(2000),
    source: z.enum(sourceKeys).default("manual"),
    sourceRef: optional(120),
    /** Entri arsitektur terkait. Tidak dikirim (impor) = tautan yang ada tidak diubah. */
    tautan: z.array(z.object({ domain: z.enum(domainKeys), code: z.string().trim().min(1).max(60) })).max(80).optional(),
  })
  .superRefine((v, ctx) => {
    const [start, end] = v.period.split(/[–-]/).map(Number);
    if (start && end && (v.year < start || v.year > end) && !(existing?.period === v.period && existing.year === v.year)) ctx.addIssue({ code: "custom", path: ["year"], message: `Tahun harus di dalam periode ${v.period}` });
    if (v.status === "terlaksana" && !v.realisasi) ctx.addIssue({ code: "custom", path: ["realisasi"], message: "Isi realisasi untuk kegiatan yang terlaksana" });
  });

export const rencanaInput = makeRencanaInput();

export type RencanaInput = z.input<typeof rencanaInput>;
export type RencanaValues = z.output<typeof rencanaInput>;

export const indicatorInput = z.object({
  id: z.string().uuid().optional(),
  period: z.string().trim().min(4, "Pilih periode arsitektur"),
  sasaran: z.string().trim().min(3, "Pilih sasaran strategis"),
  inisiatif: optional(250),
  indikator: z.string().trim().min(2, "Isi nama indikator").max(250),
  targets: z.record(z.string().regex(/^\d{4}$/), z.string().trim().max(60)).default({}),
});

export type IndicatorValues = z.output<typeof indicatorInput>;

/** Isian muatan (master): kunci dibuat dari label saat baru. Singkatan dipakai di ID otomatis GSK-PRN {singkatan}.nnn. */
export const muatanInput = z.object({
  key: z.string().trim().max(60).optional(),
  label: z.string().trim().min(2, "Nama minimal 2 karakter").max(40, "Nama maksimal 40 karakter"),
  abbr: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,5}$/, "Singkatan 2–5 huruf/angka"),
  tone: z.string().regex(/^--brand-(teal|sky|yellow|amber|orange)$/, "Pilih warna"),
});
export type MuatanValues = z.infer<typeof muatanInput>;
