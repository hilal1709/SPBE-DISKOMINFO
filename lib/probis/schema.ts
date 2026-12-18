import { z } from "zod";
import type { RabIndex } from "./rab-index";
import { rabFields } from "@/lib/reference/selection";

const optionalText = z.string().trim().max(2000).optional().transform((v) => v || null);

/**
 * Isian probis — kolom mengikuti template "Domain Arsitektur Proses Bisnis.xlsx".
 * Dibuat per versi RAB (versi milik periode tujuan); dipakai server action, impor, dan seed.
 */
export function makeProbisInput(rab: RabIndex, { referencesOnly = false } = {}) {
  return z
    .object({
      opd: z.string().trim().min(1, "Pilih Perangkat Daerah").max(40),
      name: z.string().trim().min(3, "Nama proses bisnis minimal 3 karakter").max(200),
      description: optionalText,
      probisStatus: z.enum(["new", "upgrade", "as_is"]),
      /** Keberadaan periode dicek di server (daftar periode dikelola di CMS). */
      period: z.string().trim().min(4, "Pilih periode arsitektur"),
      rab3: z
        .string()
        .refine((v) => rab.byCode.get(v)?.level === 3, "Pilih RAB Level 3")
        .refine((v) => { const node = rab.byCode.get(v); return !node || rab.active(node); }, "RAB Level 3 ini sudah tidak berlaku, pilih penggantinya"),
      rabL4: optionalText,
      rabL5: optionalText,
      strategicGoal: optionalText,
      iku: optionalText,
      ikuTarget: optionalText,
      ikuRealization: optionalText,
    })
    .superRefine((v, ctx) => {
      if (referencesOnly) return rabFields.validate(rab, v, ctx);
      // Impor dan seed tetap mendukung teks bila belum ada referensi di bawah induk.
      const check = (value: string | null, parent: string | null, path: "rabL4" | "rabL5", level: number) => {
        if (!value) return;
        const known = rab.byCode.get(value);
        if (known && !rab.active(known)) {
          ctx.addIssue({ code: "custom", path: [path], message: `RAB Level ${level} ini sudah tidak berlaku` });
        } else if (known ? known.level !== level || known.parent !== parent : rab.children(parent).length) {
          ctx.addIssue({ code: "custom", path: [path], message: `Pilih RAB Level ${level} di bawah ${parent || "level di atasnya"}` });
        }
      };
      check(v.rabL4, v.rab3, "rabL4", 4);
      check(v.rabL5, rab.byCode.get(v.rabL4 ?? "")?.level === 4 ? v.rabL4 : null, "rabL5", 5);
    });
}

export type ProbisInput = z.input<ReturnType<typeof makeProbisInput>>;
export type ProbisValues = z.output<ReturnType<typeof makeProbisInput>>;

const DIAGRAM_MAX = 2_000_000;

/** Isi SVG yang bisa menjalankan kode atau memuat sumber luar; dibuang sebelum disimpan. */
function cleanSvg(svg: string) {
  return svg
    .replace(/<\?xml[^>]*\?>/g, "")
    .replace(/<!DOCTYPE svg\b[^>[]*>/i, "")
    .replace(/<(script|foreignObject|iframe|object|embed)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|foreignObject|iframe|object|embed)\b[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(?:xlink:)?href\s*=\s*("|')(?!#)[^"']*\1/gi, "");
}

/** Diagram BPMN dari editor: XML BPMN 2.0 tanpa DTD/entitas (XXE), dan snapshot SVG tersanitasi. */
export const diagramInput = z.object({
  version: z.enum(["current", "previous"]).default("current"),
  xml: z
    .string("Diagram tidak valid.")
    .max(DIAGRAM_MAX, "Diagram terlalu besar (maks. 2 MB).")
    .refine((v) => /<(\w+:)?definitions\b/.test(v), "Berkas bukan diagram BPMN 2.0.")
    .refine((v) => !/<!(DOCTYPE|ENTITY)/i.test(v), "Diagram berisi deklarasi DTD yang tidak diizinkan."),
  svg: z
    .string("Diagram tidak valid.")
    .max(DIAGRAM_MAX, "Gambar diagram terlalu besar.")
    .refine((v) => /^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg\b[^>[]*>\s*)?<svg\b/.test(v), "Gambar diagram tidak valid.")
    .transform(cleanSvg),
});
