"use server";

import { clearPeriodChoice } from "@/lib/cms/session-period";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";

/** Hanya path internal ("/keamanan"), bukan URL luar ("//situs-lain", "https://…"). */
const safePath = (value: FormDataEntryValue | null) => (typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "/cms");

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!(formData instanceof FormData)) return { error: "Isi email dan kata sandi" };
  const email = formData.get("email");
  const password = formData.get("password");
  const period = formData.get("period");
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password || typeof period !== "string" || !period) {
    return { error: "Isi email, kata sandi, dan periode" };
  }
  try {
    await signIn("credentials", {
      email,
      password,
      period,
      redirectTo: safePath(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin" && "code" in error) {
        switch (error.code) {
          case "unavailable":
            return { error: "Layanan login sedang tidak tersedia" };
          case "locked":
            return { error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi" };
        }
      }
      return { error: "Email atau kata sandi tidak valid" };
    }
    throw error;
  }
  return {};
}

export async function logout() {
  await clearPeriodChoice();
  await signOut({ redirectTo: "/" });
}
