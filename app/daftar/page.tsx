import type { Metadata } from "next";
import { connection } from "next/server";
import { EmptyState } from "@/components/blocks/empty-state";
import { registrationOpds } from "@/lib/pengguna/registration-repo";
import { noIndex } from "@/lib/seo";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = { title: "Daftar akun", ...noIndex };

export default async function RegisterPage() {
  await connection();
  const opds = await registrationOpds().catch(() => []);
  if (!opds.length) return (
    <main className="grid min-h-svh place-items-center p-5">
      <EmptyState illustration="error" title="Pendaftaran belum tersedia" description="Daftar Perangkat Daerah belum bisa dimuat. Coba lagi nanti.">
        <a href="/login" className="text-sm font-medium text-link underline">Kembali ke login</a>
      </EmptyState>
    </main>
  );
  return <RegistrationForm opds={opds} />;
}
