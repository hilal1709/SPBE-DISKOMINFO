"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { registrationSchema, verifySchema } from "@/lib/pengguna/registration-schema";
import { startRegistration, verifyRegistration } from "@/lib/pengguna/registration-repo";
import { clientIp } from "@/lib/security/rate-limit";

export type RegistrationResult = {
  error?: string;
  fields?: Record<string, string>;
  id?: string;
  email?: string;
  submitted?: boolean;
};

export async function register(form: FormData): Promise<RegistrationResult> {
  if (!(form instanceof FormData)) return { error: "Form pendaftaran tidak valid." };
  const parsed = registrationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return {
    error: "Periksa isian yang ditandai.",
    fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])),
  };
  const ip = clientIp(await headers());
  try {
    return await startRegistration(parsed.data, ip);
  } catch {
    return { error: "Pendaftaran sedang tidak tersedia. Coba lagi nanti." };
  }
}

export async function confirmRegistration(input: unknown): Promise<RegistrationResult> {
  const parsed = verifySchema.safeParse(input);
  if (!parsed.success) return { error: "Masukkan 6 digit kode verifikasi." };
  try {
    if (!await verifyRegistration(parsed.data.id, parsed.data.code))
      return { error: "Kode salah, kedaluwarsa, atau sudah digunakan. Coba lagi atau kirim ulang kode." };
    revalidatePath("/cms/pengaturan/pengajuan-akun");
    return { submitted: true };
  } catch {
    return { error: "Verifikasi sedang tidak tersedia. Silakan coba lagi." };
  }
}
