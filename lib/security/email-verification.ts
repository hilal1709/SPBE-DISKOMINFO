import { createHmac, randomInt } from "node:crypto";

export function registrationDigest(id: string, code: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("Layanan verifikasi belum dikonfigurasi.");
  return createHmac("sha256", secret).update(`registration:${id}:${code}`).digest("hex");
}

async function sendEmail(email: string, subject: string, text: string) {
  const { RESEND_API_KEY, EMAIL_FROM } = process.env;
  if (!RESEND_API_KEY || !EMAIL_FROM) throw new Error("Pengirim email belum dikonfigurasi.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: EMAIL_FROM, to: [email], subject, text }),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  });
  if (!response.ok) throw new Error("Pengiriman email gagal.");
}

export async function sendRegistrationCode(email: string, id: string) {
  const code = randomInt(1_000_000).toString().padStart(6, "0");
  const hash = registrationDigest(id, code);
  await sendEmail(email, "Verifikasi pendaftaran CMS SPBE Gresik",
    `Kode pendaftaran Anda adalah ${code}.\n\nMasukkan kode ini di halaman pendaftaran dalam 10 menit. Jangan bagikan kode kepada siapa pun. Jika Anda tidak mendaftar, abaikan email ini.`);
  return hash;
}

export async function notifyDecision(email: string, reason: string | null) {
  const message = reason
    ? `Pengajuan akun Anda ditolak.\n\nAlasan dari Superadmin\n${reason}\n\nPerbaiki data dan ajukan kembali melalui halaman Daftar akun.`
    : "Pengajuan akun Anda disetujui. Silakan masuk ke CMS SPBE Gresik dengan email dan kata sandi yang Anda daftarkan.";
  await sendEmail(email, reason ? "Pengajuan akun SPBE Gresik ditolak" : "Akun SPBE Gresik sudah aktif", message);
}
