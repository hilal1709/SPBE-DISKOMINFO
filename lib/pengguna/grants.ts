import { getDb } from "@/lib/db";
import { allPermissions, defaultsFor, isPermission, lockedRole, type Permission } from "@/lib/permissions";
import { builtinRoles, isBuiltinRole, roleLabel, type RoleInfo } from "@/lib/roles";
import type { Role } from "@/lib/types";

/** Peran (bawaan + kustom) dan hak aksesnya. Hak akses tersimpan di role_access; peran tanpa baris memakai bawaan. Server saja. */
export type RoleGrant = RoleInfo & { perms: Permission[]; custom: boolean; updatedAt: string | null };

// Penanda internal di text[] membedakan izin lama yang tergabung dari pencabutan eksplisit.
const splitVersion = "@v2";
export function storedPermissions(perms: string[]) {
  if (!perms.every(isPermission)) throw new Error("Izin tidak dikenal. Muat ulang halaman.");
  if (!perms.includes("view.gap") && (perms.includes("manage.gap") || perms.includes("export.gap")))
    throw new Error("Aktifkan Lihat Gap Analysis untuk mengelola atau mengekspor temuan.");
  return [splitVersion, ...new Set(perms)];
}

function effectivePermissions(list: string[]) {
  const keys = new Set(list);
  if (!keys.has(splitVersion)) {
    if (keys.has("periods")) keys.add("opd");
    if (keys.has("rencana")) {
      keys.add("rencana.indikator").add("rencana.muatan").add("import.rencana");
      if (keys.has("view.gap")) keys.add("manage.gap");
    }
    if (keys.has("export")) {
      keys.add("export.rencana");
      if (keys.has("view.gap")) keys.add("export.gap");
    }
  }
  return allPermissions.filter((p) => keys.has(p));
}
const builtinInfo = (key: Role): RoleInfo => ({ key, label: roleLabel[key as keyof typeof roleLabel], description: null, builtin: true });

function db() {
  const pool = getDb();
  if (!pool) throw new Error("Database belum dikonfigurasi (DATABASE_URL).");
  return pool;
}

/** Semua peran: bawaan dulu, lalu kustom urut nama. Tanpa database hanya peran bawaan. */
export async function listRoles(): Promise<RoleInfo[]> {
  const builtin = builtinRoles.map(builtinInfo);
  const pool = getDb();
  if (!pool) return builtin;
  try {
    const { rows } = await pool.query<{ key: string; label: string; description: string | null }>("select key, label, description from custom_roles order by label");
    const overrides = new Map(rows.map((r) => [r.key, r]));
    return [
      ...builtin.map((r) => ({ ...r, ...(overrides.get(r.key) ?? {}) })),
      ...rows.filter((r) => !isBuiltinRole(r.key)).map((r) => ({ ...r, builtin: false })),
    ];
  } catch {
    return builtin;
  }
}

/** Hak akses efektif dari baris custom_roles/role_access yang sudah dibaca. Null bila peran sudah tidak ada. */
export function roleGrant(role: Role, customLabel: string | null, permissions: string[] | null): { label: string; perms: Permission[] } | null {
  if (role === lockedRole) return { label: customLabel ?? roleLabel.superadmin, perms: allPermissions };
  const label = customLabel ?? (isBuiltinRole(role) ? roleLabel[role] : null);
  if (!label) return null;
  return { label, perms: permissions ? effectivePermissions(permissions) : defaultsFor(role) };
}

/** Peran beserta hak akses efektifnya, untuk sesi. Null bila peran sudah tidak ada. */
export async function roleAccess(role: Role): Promise<{ label: string; perms: Permission[] } | null> {
  const pool = getDb();
  if (!pool) return isBuiltinRole(role) ? { label: roleLabel[role], perms: defaultsFor(role) } : null;
  const { rows } = await pool.query<{ label: string | null; permissions: string[] | null }>(
    "select (select label from custom_roles where key = $1) as label, (select permissions from role_access where role = $1) as permissions",
    [role],
  );
  return roleGrant(role, rows[0]?.label ?? null, rows[0]?.permissions ?? null);
}

export async function listGrants(): Promise<RoleGrant[]> {
  const [roles, { rows }] = await Promise.all([
    listRoles(),
    db().query<{ role: string; permissions: string[]; updated_at: Date }>("select role, permissions, updated_at from role_access"),
  ]);
  const saved = new Map(rows.map((r) => [r.role, r]));
  return roles.map((info) => {
    const row = info.key === lockedRole ? undefined : saved.get(info.key);
    return {
      ...info,
      perms: row ? effectivePermissions(row.permissions) : defaultsFor(info.key),
      custom: !!row && info.builtin,
      updatedAt: row?.updated_at.toISOString() ?? null,
    };
  });
}

export async function roleExists(role: Role) {
  return (await listRoles()).some((r) => r.key === role);
}

export async function saveGrants(role: Role, perms: string[], actorId: string | null) {
  if (role === lockedRole) throw new Error("Hak akses Superadmin tidak dapat diubah.");
  if (!(await roleExists(role))) throw new Error("Peran tidak dikenal.");
  await db().query(
    `insert into role_access (role, permissions, updated_by, updated_at) values ($1, $2, $3, now())
     on conflict (role) do update set permissions = excluded.permissions, updated_by = excluded.updated_by, updated_at = now()`,
    [role, storedPermissions(perms), actorId],
  );
}

/** Kembalikan peran bawaan ke hak akses bawaan. */
export async function resetGrants(role: Role) {
  if (!isBuiltinRole(role) || role === lockedRole) throw new Error("Peran ini tidak dapat dikembalikan ke bawaan.");
  await db().query("delete from role_access where role = $1", [role]);
}

/* ---------- Peran kustom ---------- */

const slug = (label: string) =>
  label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40) || "peran";

const sameLabel = async (label: string, except?: string) => {
  return (await listRoles()).some((r) => r.key !== except && r.label.toLowerCase() === label.toLowerCase());
};

/** Buat peran kustom; izin awal disalin dari peran lain (opsional). */
export async function createRole(input: { label: string; description: string | null; copyFrom: Role | null }, actorId: string | null) {
  if (await sameLabel(input.label)) throw new Error("Nama peran sudah dipakai.");
  const base = `kustom_${slug(input.label)}`;
  const { rows } = await db().query<{ key: string }>("select key from custom_roles where key = $1 or key like $1 || '\\_%'", [base]);
  const taken = new Set(rows.map((r) => r.key));
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}_${i}`;

  const perms = input.copyFrom ? ((await roleAccess(input.copyFrom))?.perms ?? []) : [];
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("insert into custom_roles (key, label, description, created_by) values ($1, $2, $3, $4)", [key, input.label, input.description, actorId]);
    await client.query("insert into role_access (role, permissions, updated_by) values ($1, $2, $3)", [key, storedPermissions(perms), actorId]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  return key;
}

export async function updateRole(key: Role, input: { label: string; description: string | null }) {
  if (await sameLabel(input.label, key)) throw new Error("Nama peran sudah dipakai.");
  if (isBuiltinRole(key)) {
    await db().query(
      `insert into custom_roles (key, label, description) values ($1, $2, $3)
       on conflict (key) do update set label = excluded.label, description = excluded.description`,
      [key, input.label, input.description],
    );
    return;
  }
  const { rowCount } = await db().query("update custom_roles set label = $2, description = $3 where key = $1", [key, input.label, input.description]);
  if (!rowCount) throw new Error("Peran tidak ditemukan.");
}

/** Hapus peran kustom yang tidak lagi dipakai akun mana pun. */
export async function deleteRole(key: Role) {
  if (isBuiltinRole(key)) throw new Error("Peran bawaan tidak dapat dihapus.");
  const { rows } = await db().query<{ n: number }>("select count(*)::int as n from users where role = $1", [key]);
  if (rows[0]!.n) throw new Error(`Peran masih dipakai ${rows[0]!.n} akun. Pindahkan akun tersebut ke peran lain terlebih dahulu.`);
  await db().query("delete from role_access where role = $1", [key]);
  await db().query("delete from custom_roles where key = $1", [key]);
}
