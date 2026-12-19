import { ALL_CMS_PERIODS } from "@/lib/cms/list-navigation";
import type { RefKind } from "@/lib/reference/versioned";
import type { BuiltinRole, ProbisRecord, Role, SubmissionStatus } from "@/lib/types";

/** Tahap pemeriksaan: verifikasi (Bagian Organisasi) lalu validasi (Diskominfo). */
export type ReviewStage = "verifikasi" | "validasi";

/**
 * Domain arsitektur yang diperiksa. Bagian Organisasi memverifikasi Probis & Layanan; domain Data diverifikasi
 * Diskominfo (Admin Verifikator Referensi Arsitektur & Domain Data), domain Aplikasi, Infrastruktur, dan Keamanan oleh
 * Admin Verifikator masing-masing di Diskominfo — notulen 1 Juli 2026 & Detailing Requirement.
 */
export type ReviewDomain = "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan";

/** Katalog hak akses yang dapat diatur per peran di Pengaturan → Hak Akses. */
export const permissionCatalog = [
  { group: "Data ajuan", key: "readAll", label: "Lihat data semua OPD", hint: "Tanpa izin ini hanya data OPD sendiri" },
  { group: "Data ajuan", key: "create", label: "Tambah data" },
  { group: "Data ajuan", key: "edit", label: "Ubah ajuan draf atau dikembalikan" },
  { group: "Data ajuan", key: "editAny", label: "Ubah data pada status apa pun" },
  { group: "Data ajuan", key: "import", label: "Impor Excel enam domain" },
  { group: "Data ajuan", key: "export", label: "Ekspor data enam domain" },
  { group: "Data ajuan", key: "view.keamanan", label: "Ekspor Keamanan lintas OPD", hint: "Memerlukan izin ekspor data dan akses semua OPD." },
  { group: "Verifikasi", key: "verify.probis", label: "Verifikasi Proses Bisnis" },
  { group: "Verifikasi", key: "verify.layanan", label: "Verifikasi Layanan" },
  { group: "Verifikasi", key: "verify.data", label: "Verifikasi Data" },
  { group: "Verifikasi", key: "verify.aplikasi", label: "Verifikasi Aplikasi" },
  { group: "Verifikasi", key: "verify.infrastruktur", label: "Verifikasi Infrastruktur" },
  { group: "Verifikasi", key: "verify.keamanan", label: "Verifikasi Keamanan" },
  { group: "Verifikasi", key: "validate", label: "Validasi akhir (tayang di portal)" },
  { group: "Referensi", key: "ref.rab", label: "Kelola referensi RAB" },
  { group: "Referensi", key: "ref.ral", label: "Kelola referensi RAL" },
  { group: "Referensi", key: "ref.rad", label: "Kelola referensi RAD" },
  { group: "Referensi", key: "ref.raa", label: "Kelola referensi RAA" },
  { group: "Referensi", key: "ref.rai", label: "Kelola referensi RAI" },
  { group: "Gap Analysis", key: "view.gap", label: "Lihat Gap Analysis", hint: "Jika dicabut, izin kelola dan ekspor gap juga dicabut." },
  { group: "Gap Analysis", key: "manage.gap", label: "Kelola temuan dan pindai gap", hint: "Untuk mengusulkan atau menolak kegiatan, perlu izin kelola kegiatan Peta Rencana." },
  { group: "Gap Analysis", key: "export.gap", label: "Ekspor Gap Analysis" },
  { group: "Peta Rencana", key: "rencana", label: "Kelola kegiatan Peta Rencana" },
  { group: "Peta Rencana", key: "rencana.indikator", label: "Kelola Indikator & Target" },
  { group: "Peta Rencana", key: "rencana.muatan", label: "Kelola Muatan", hint: "Perubahan muatan berlaku untuk semua periode." },
  { group: "Peta Rencana", key: "import.rencana", label: "Impor kegiatan Peta Rencana", hint: "Termasuk memperbarui kegiatan melalui Excel." },
  { group: "Peta Rencana", key: "export.rencana", label: "Ekspor Peta Rencana dan indikator" },
  { group: "Pengaturan", key: "periods", label: "Kelola periode arsitektur", hint: "Bisa berganti periode dan mengubah data periode nonaktif sesuai izin data" },
  { group: "Pengaturan", key: "opd", label: "Kelola Perangkat Daerah", hint: "Tambah, ubah, nonaktifkan, dan gabungkan OPD pada periode yang dapat diubah." },
  { group: "Pengaturan", key: "users", label: "Kelola akun pengguna", hint: "Hanya Superadmin yang dapat mengatur peran dan hak akses." },
  { group: "Pengaturan", key: "accountRequests", label: "Tinjau pengajuan akun", hint: "Setujui atau tolak pengajuan akun yang telah memverifikasi email." },
] as const;

export type Permission = (typeof permissionCatalog)[number]["key"];
export const allPermissions: Permission[] = permissionCatalog.map((p) => p.key);
export const isPermission = (key: string): key is Permission => (allPermissions as string[]).includes(key);

export function togglePermission(current: Permission[], key: Permission, enabled: boolean) {
  const next = new Set(current);
  if (enabled) {
    next.add(key);
    if (key === "manage.gap" || key === "export.gap") next.add("view.gap");
  } else {
    next.delete(key);
    if (key === "view.gap") {
      next.delete("manage.gap");
      next.delete("export.gap");
    }
  }
  return [...next];
}

const except = (...keys: Permission[]) => allPermissions.filter((k) => !keys.includes(k));

/**
 * Hak akses bawaan (sheet Functional Requirement + notulen): operator OPD mengisi data dinasnya, Bagian Organisasi
 * memverifikasi probis & layanan, verifikator Diskominfo memverifikasi domainnya, tim validasi (Diskominfo)
 * memvalidasi akhir, pimpinan hanya melihat. Dipakai bila peran belum diatur di database.
 */
export const defaultGrants: Record<BuiltinRole, Permission[]> = {
  operator_opd: ["create", "edit", "import", "export", "export.rencana"],
  organisasi: ["readAll", "verify.probis", "verify.layanan", "export", "export.rencana"],
  validator_data: ["readAll", "verify.data", "export", "export.rencana", "ref.rab", "ref.ral", "ref.rad", "ref.raa", "ref.rai", "view.gap", "export.gap", "view.keamanan"],
  validator_aplikasi: ["readAll", "verify.aplikasi", "export", "export.rencana", "ref.raa", "view.gap", "export.gap", "view.keamanan"],
  validator_infrastruktur: ["readAll", "verify.infrastruktur", "export", "export.rencana", "ref.rai", "view.gap", "export.gap", "view.keamanan"],
  validator_keamanan: ["readAll", "verify.keamanan", "export", "export.rencana", "view.gap", "export.gap", "view.keamanan"],
  operator_diskominfo: ["readAll", "export", "rencana", "rencana.indikator", "rencana.muatan", "import.rencana", "export.rencana", "view.gap", "manage.gap", "export.gap", "view.keamanan"],
  admin: except("editAny", "verify.probis", "verify.layanan", "verify.data", "verify.aplikasi", "verify.infrastruktur", "verify.keamanan", "users", "accountRequests"),
  pimpinan: ["readAll", "view.gap", "view.keamanan"],
  superadmin: allPermissions,
};

/** Hak akses bawaan sebuah peran; peran kustom mulai tanpa izin. */
export const defaultsFor = (role: Role): Permission[] => (role in defaultGrants ? defaultGrants[role as BuiltinRole] : []);

/** Superadmin selalu memegang semua hak akses agar tidak ada yang terkunci di luar CMS. */
export const lockedRole: Role = "superadmin";

export const canAssignRole = (actor: Pick<Actor, "role" | "perms">, role: Role, perms: readonly Permission[]) =>
  actor.role === lockedRole || (role !== lockedRole && perms.every((p) => actor.perms.includes(p)));

/** Pengguna yang sedang bertindak di CMS. `id` null untuk mode demo (tanpa sesi). `perms` & `roleName` dimuat dari peran. */
export type Actor = {
  id: string | null; name: string; role: Role; roleName: string; opdId: string | null; demo: boolean; perms: Permission[];
  /** Masih memakai sandi sementara dari admin. */
  mustChangePassword?: boolean;
  /** Periode aktif global, dimuat ulang pada setiap permintaan CMS. */
  activePeriod?: string;
  /** Periode yang dipilih saat masuk, menjadi batas akses bagi pengguna tanpa izin kelola periode. */
  selectedPeriod?: string;
};

/** Pengelola periode dapat melihat semua periode (null). Izin readAll hanya mengatur OPD. */
export function periodScope(actor: Actor): string | null {
  if (can.managePeriods(actor)) return null;
  const period = actor.selectedPeriod ?? actor.activePeriod;
  if (!period || period === ALL_CMS_PERIODS) throw new Error("Periode sesi tidak valid. Silakan masuk kembali.");
  return period;
}

/** Pilihan awal CMS berasal dari sesi. Hanya pengelola periode boleh menggantinya. */
export function cmsViewPeriod(actor: Actor, requested?: string | null): string | null {
  const locked = periodScope(actor);
  if (locked) return locked;
  if (requested === ALL_CMS_PERIODS) return null;
  return requested || actor.selectedPeriod || actor.activePeriod || null;
}

export function canReadPeriod(actor: Actor, period: string) {
  const scope = periodScope(actor);
  return scope === null || scope === period;
}

export function assertPeriodReadable(actor: Actor, period: string) {
  if (!canReadPeriod(actor, period)) throw new Error("Periode tidak sesuai dengan pilihan saat masuk.");
}

export const canWritePeriod = (actor: Actor, period: string) =>
  can.managePeriods(actor) || (!!actor.activePeriod && actor.activePeriod === period && canReadPeriod(actor, period));

export function assertPeriodWritable(actor: Actor, period: string) {
  if (canWritePeriod(actor, period)) return;
  if (period !== actor.activePeriod) throw new Error("Perubahan data periode nonaktif memerlukan izin Kelola periode arsitektur.");
  throw new Error("Periode tidak sesuai dengan pilihan saat masuk.");
}

/** Nama tim pemeriksa per domain dan tahap (untuk teks antrean & beranda). */
const verifierTeam: Partial<Record<ReviewDomain, string>> = {
  data: "Verifikator Data Diskominfo",
  aplikasi: "Verifikator Aplikasi Diskominfo",
  infrastruktur: "Verifikator Infrastruktur Diskominfo",
  keamanan: "Verifikator Keamanan Diskominfo",
};
export const reviewTeam = (stage: ReviewStage, domain: ReviewDomain = "probis") =>
  stage === "validasi" ? "Diskominfo" : (verifierTeam[domain] ?? "Bagian Organisasi");

const editable = new Set(["draft", "rejected"]);
const has = (a: Pick<Actor, "perms">, p: Permission) => a.perms.includes(p);

const inOpd = (a: Actor, opdId: string | null | undefined) =>
  has(a, "readAll") || (!!a.opdId && a.opdId === opdId);

/** Pemeriksaan hak akses CMS; izin per peran diatur di Pengaturan → Hak Akses, aturan per baris (status, OPD) tetap di sini. */
export const can = {
  readAll: (a: Actor) => has(a, "readAll"),
  /** Boleh membaca rincian (riwayat review, dsb.) baris milik OPD ini? */
  read: (a: Actor, opdId: string | null | undefined, period: string) =>
    canReadPeriod(a, period) && inOpd(a, opdId),
  create: (a: Actor) => has(a, "create") && (!!a.opdId || has(a, "readAll")),
  edit: (a: Actor, r: Pick<ProbisRecord, "status"> & { opdId?: string | null; period?: string }) =>
    (!r.period || canWritePeriod(a, r.period)) && inOpd(a, r.opdId) &&
    (has(a, "editAny") || (editable.has(r.status) && has(a, "edit"))),
  /** Ajukan hanya dari Draf/Dikembalikan, termasuk untuk Superadmin (B9/B16): record tayang ditarik lewat `withdraw`. */
  submit: (a: Actor, r: Pick<ProbisRecord, "status"> & { opdId?: string | null }) => editable.has(r.status) && can.edit(a, r),
  /** Tarik record tayang dari portal (kembali ke Draf, alasan wajib): tim validasi atau Superadmin. */
  withdraw: (a: Actor, r: Pick<ProbisRecord, "status">) => r.status === "approved" && (has(a, "validate") || has(a, "editAny")),
  /** Tim verifikasi: diajukan → terverifikasi / dikembalikan. */
  verify: (a: Actor, domain: ReviewDomain = "probis") => has(a, `verify.${domain}`),
  /** Tim validasi: terverifikasi → tervalidasi (tayang di portal) / dikembalikan. */
  validate: (a: Actor) => has(a, "validate"),
  import: (a: Actor) => has(a, "import"),
  export: (a: Actor) => has(a, "export"),
  managePeriods: (a: Actor) => a.role === lockedRole || has(a, "periods"),
  /** Pengelola referensi arsitektur per jenis; tanpa jenis = salah satu referensi. */
  manageReference: (a: Actor, kind?: RefKind) => (kind ? has(a, `ref.${kind}`) : a.perms.some((p) => p.startsWith("ref."))),
  exportKeamanan: (a: Pick<Actor, "perms">) => has(a, "export") && (!has(a, "readAll") || has(a, "view.keamanan")),
  manageRencana: (a: Actor) => has(a, "rencana"),
  manageIndicators: (a: Actor) => has(a, "rencana.indikator"),
  manageMuatan: (a: Actor) => has(a, "rencana.muatan"),
  importRencana: (a: Actor) => has(a, "import.rencana"),
  exportRencana: (a: Actor) => has(a, "export.rencana"),
  viewGap: (a: Actor) => has(a, "view.gap"),
  manageGap: (a: Actor) => can.viewGap(a) && has(a, "manage.gap"),
  exportGap: (a: Actor) => can.viewGap(a) && has(a, "export.gap"),
  proposeGap: (a: Actor) => can.manageGap(a) && can.manageRencana(a),
  manageOpd: (a: Actor) => has(a, "opd"),
  manageUsers: (a: Actor) => has(a, "users"),
  reviewAccountRequests: (a: Pick<Actor, "perms">) => has(a, "accountRequests"),
  manageAccess: (a: Pick<Actor, "role" | "perms">) => a.role === lockedRole && has(a, "users"),
  /** null hanya untuk akses lintas OPD. Akun tanpa cakupan tidak boleh membuka filter. */
  lockedOpd: (a: Actor) => {
    if (has(a, "readAll")) return null;
    if (!a.opdId) throw new Error("Akun belum memiliki cakupan OPD.");
    return a.opdId;
  },
  /** Boleh bertindak pada tahap ini? */
  review: (a: Actor, stage: ReviewStage, domain: ReviewDomain = "probis") => (stage === "verifikasi" ? can.verify(a, domain) : can.validate(a)),
};

/** Status yang antre di tiap tahap. */
export const stageStatus: Record<ReviewStage, SubmissionStatus> = { verifikasi: "submitted", validasi: "verified" };

/** Tahap pemeriksaan untuk status probis (bila sedang antre). */
export const stageOf = (status: SubmissionStatus): ReviewStage | null =>
  status === "submitted" ? "verifikasi" : status === "verified" ? "validasi" : null;

/** Status tujuan keputusan pemeriksaan; keputusan yang tidak cocok dengan tahapnya ditolak, bukan dianggap "setujui". */
export const reviewTarget = (decision: unknown, stage: ReviewStage): SubmissionStatus => {
  if (decision === "reject") return "rejected";
  if (decision === "verify" && stage === "verifikasi") return "verified";
  if (decision === "validate" && stage === "validasi") return "approved";
  throw new Error("Keputusan pemeriksaan tidak valid untuk tahap ini.");
};
