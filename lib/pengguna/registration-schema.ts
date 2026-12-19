import { z } from "zod";
import { passwordProblem } from "@/lib/security/password";
import { idSchema, roleKey } from "@/lib/security/schemas";

export const registrationSchema = z.object({
  name: z.string().trim().min(3, "Nama minimal 3 karakter.").max(120),
  nip: z.string().trim().regex(/^(?:\d{18})?$/, "Isi 18 digit NIP atau kosongkan."),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Email tidak valid.")),
  phone: z.string().trim().max(30).transform((s) => s.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^(?:0|\+?62)8\d{7,11}$/, "Gunakan nomor WhatsApp Indonesia yang aktif.")),
  opdId: z.guid("Pilih Perangkat Daerah."),
  jobTitle: z.string().trim().min(2, "Isi jabatan Anda.").max(120),
  password: z.string().max(72, "Kata sandi terlalu panjang."),
  confirm: z.string().max(72),
}).superRefine((v, ctx) => {
  const message = passwordProblem(v.password, v);
  if (message) ctx.addIssue({ code: "custom", path: ["password"], message });
  if (v.password !== v.confirm) ctx.addIssue({ code: "custom", path: ["confirm"], message: "Kata sandi tidak sama." });
});

export type Registration = z.infer<typeof registrationSchema>;
export const verifySchema = z.object({ id: idSchema, code: z.string().trim().regex(/^\d{6}$/, "Masukkan 6 digit kode verifikasi.") });
export const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ id: idSchema, decision: z.literal("approve"), role: roleKey.refine((v) => v !== "superadmin", "Superadmin hanya dapat dibuat secara internal.") }),
  z.object({ id: idSchema, decision: z.literal("reject"), reason: z.string().trim().min(1, "Isi alasan penolakan.").max(500) }),
]);
export type Decision = z.infer<typeof decisionSchema>;
