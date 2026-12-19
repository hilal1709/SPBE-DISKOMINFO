import assert from "node:assert/strict";
import { test } from "node:test";
import type { PoolClient } from "pg";
import { cmsNav, flattenNav, navFor } from "@/lib/navigation";
import { insertRencana } from "@/lib/peta-rencana/cms-repo";
import { rencanaInput } from "@/lib/peta-rencana/schema";
import { roleGrant, storedPermissions } from "@/lib/pengguna/grants";
import { allPermissions, can, canAssignRole, canWritePeriod, defaultGrants, togglePermission, type Actor, type Permission } from "@/lib/permissions";

const actor = (...perms: Permission[]): Actor => ({
  id: "uji", name: "Uji", role: "kustom_uji", roleName: "Uji", opdId: "opd-a", demo: false, activePeriod: "2025–2029", perms,
});
const menu = (user: Actor) => flattenNav(navFor(cmsNav, user)).map((item) => item.href);
const read = (keys: string[]) => roleGrant("kustom_uji", "Uji", keys)!.perms;

test("izin lama tetap berlaku, pencabutan sebagian tetap tersimpan saat dibaca dan disalin", () => {
  const old = ["periods", "rencana", "export", "view.gap"];
  assert.deepEqual(new Set(read(old)), new Set([...old, "opd", "rencana.indikator", "rencana.muatan", "import.rencana", "export.rencana", "manage.gap", "export.gap"]));
  assert.deepEqual(new Set(read(storedPermissions(old))), new Set(old));
  assert.deepEqual(read(storedPermissions([])), []);
  assert.deepEqual(read(storedPermissions(read(old))), read(old));
  assert.equal(read(["rencana", "export"]).some((p) => p.endsWith(".gap")), false);
  assert.throws(() => storedPermissions(["tidak.dikenal"]));
  for (const perms of Object.values(defaultGrants)) {
    assert.deepEqual(new Set(read(storedPermissions(perms))), new Set(perms));
  }
});

test("akun dan pengaturan hak akses terpisah meski semua izin disalin", () => {
  const user = actor(...allPermissions);
  assert.equal(can.manageUsers(user), true);
  assert.equal(can.manageAccess(user), false);
  assert.ok(menu(user).includes("/cms/pengaturan/pengguna"));
  assert.ok(!menu(user).includes("/cms/pengaturan/hak-akses"));
  assert.ok(menu({ ...user, role: "superadmin" }).includes("/cms/pengaturan/hak-akses"));
  assert.deepEqual(roleGrant("superadmin", null, [])?.perms, allPermissions);
  assert.deepEqual(roleGrant("superadmin", "Administrator Utama", []), { label: "Administrator Utama", perms: allPermissions });
  assert.equal(roleGrant("operator_opd", "Operator Wilayah", null)?.label, "Operator Wilayah");
  assert.deepEqual(roleGrant("operator_opd", "Operator Wilayah", null)?.perms, roleGrant("operator_opd", null, null)?.perms);
});

test("pengajuan akun memiliki izin dan menu tersendiri", () => {
  const reviewer = actor("accountRequests");
  assert.ok(can.reviewAccountRequests(reviewer));
  assert.ok(menu(reviewer).includes("/cms/pengaturan/pengajuan-akun"));
  assert.ok(!menu(reviewer).includes("/cms/pengaturan/pengguna"));
  assert.ok(!menu(reviewer).includes("/cms/pengaturan/hak-akses"));
  assert.ok(!can.reviewAccountRequests(actor("users")));
  assert.ok(!defaultGrants.admin.includes("accountRequests"));
  assert.ok(defaultGrants.superadmin.includes("accountRequests"));
  assert.deepEqual(read(storedPermissions(["accountRequests"])), ["accountRequests"]);
  assert.ok(canAssignRole(reviewer, "kustom_uji", ["accountRequests"]));
  assert.ok(!canAssignRole(reviewer, "admin", ["users"]));
  assert.ok(!canAssignRole(reviewer, "superadmin", []));
  assert.ok(canAssignRole({ ...reviewer, role: "superadmin" }, "admin", ["users"]));
});

test("pengelola OPD tanpa izin periode hanya dapat mengubah periode aktif dalam sesi", () => {
  const user = actor("opd");
  assert.ok(can.manageOpd(user));
  assert.ok(menu(user).includes("/cms/pengaturan/opd"));
  assert.ok(!menu(user).includes("/cms/pengaturan/periode"));
  assert.ok(canWritePeriod(user, user.activePeriod!));
  assert.ok(!canWritePeriod(user, "2020–2024"));
  assert.ok(!canWritePeriod({ ...user, selectedPeriod: "2020–2024" }, user.activePeriod!));
  assert.ok(!can.manageOpd(actor("periods")));
});

test("setiap izin Peta Rencana dapat diberikan sendiri tanpa modul lain", () => {
  const cases = [
    ["rencana", can.manageRencana, "baru"],
    ["rencana.indikator", can.manageIndicators, "indikator"],
    ["rencana.muatan", can.manageMuatan, "muatan"],
    ["import.rencana", can.importRencana, "impor"],
    ["export.rencana", can.exportRencana, "impor"],
  ] as const;
  for (const [key, , path] of cases) {
    const user = actor(key);
    for (const [other, check] of cases) assert.equal(check(user), other === key);
    assert.deepEqual(menu(user).filter((href) => href.startsWith("/cms/peta-rencana/")), [`/cms/peta-rencana/${path}`]);
    assert.ok(!can.manageGap(user) && !can.import(user) && !can.export(user));
  }
  assert.ok(!can.importRencana(actor("import")) && !can.exportRencana(actor("export")));
});

test("kelola dan ekspor gap memerlukan akses baca, usulan juga memerlukan kelola kegiatan", () => {
  for (const key of ["manage.gap", "export.gap"] as const) {
    assert.throws(() => storedPermissions([key]));
    assert.ok(togglePermission([], key, true).includes("view.gap"));
  }
  assert.deepEqual(togglePermission(["view.gap", "export.gap", "manage.gap", "rencana"], "view.gap", false), ["rencana"]);
  assert.ok(!can.manageGap(actor("manage.gap")) && !can.exportGap(actor("export.gap")));
  assert.ok(can.exportGap(actor("view.gap", "export.gap")));
  assert.ok(!can.exportGap(actor("view.gap", "export")));
  assert.ok(can.manageGap(actor("view.gap", "manage.gap")));
  assert.ok(!can.proposeGap(actor("view.gap", "manage.gap")));
  assert.ok(!can.proposeGap(actor("view.gap", "rencana")));
  assert.ok(can.proposeGap(actor("view.gap", "manage.gap", "rencana")));
});

test("ekspor Keamanan lintas OPD memerlukan izin tambahan, impor tetap berdiri sendiri", () => {
  assert.ok(can.exportKeamanan(actor("export")));
  assert.ok(!can.exportKeamanan(actor("export", "readAll")));
  assert.ok(!menu(actor("export", "readAll")).includes("/cms/keamanan/impor"));
  assert.ok(menu(actor("import", "readAll")).includes("/cms/keamanan/impor"));
  assert.ok(can.exportKeamanan(actor("export", "readAll", "view.keamanan")));
});

test("penyimpanan kegiatan lewat impor menolak OPD lain sebelum menulis", async () => {
  const user = actor("import.rencana");
  const client = {
    async query(sql: string) {
      assert.match(sql, /^select .*from opd /);
      return { rows: [{ opd_id: "opd-b", period_id: "periode" }] };
    },
  } as unknown as PoolClient;
  const value = rencanaInput.parse({ opd: "B", period: user.activePeriod, year: 2026, sasaran: "Uji", muatan: "data", name: "Kegiatan" });
  await assert.rejects(insertRencana(client, value, user), /OPD tujuan/);
});
