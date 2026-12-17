import assert from "node:assert/strict";
import { test } from "node:test";
import { assertPeriodReadable, assertPeriodWritable, can, cmsViewPeriod, defaultGrants, periodScope, type Actor } from "@/lib/permissions";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { decide } from "@/lib/cms/workflow";

const actor: Actor = { id: "user", name: "Pengguna", role: "admin", roleName: "Admin", opdId: null, demo: false, perms: ["create", "editAny", "validate"], activePeriod: "2025–2029" };
const previous = { id: "record", status: "approved" as const, period: "2020–2024" };

test("tanpa izin periode, izin ubah dan validasi tidak berlaku di periode nonaktif", async () => {
  assert.throws(() => assertPeriodWritable(actor, previous.period), /Kelola periode/);
  assert.equal(can.edit(actor, previous), false);
  await assert.rejects(decide({ actor, domain: "probis", noun: "Probis", record: previous, decision: "withdraw", note: "alasan" }), /Kelola periode/);
  assert.doesNotThrow(() => assertPeriodWritable(actor, actor.activePeriod!));
  const superadmin = { ...actor, role: "superadmin" as const, perms: defaultGrants.superadmin };
  assert.doesNotThrow(() => assertPeriodWritable(superadmin, previous.period));
  assert.equal(can.edit(superadmin, previous), true);
});

test("izin periode berlaku untuk peran bawaan dan kustom, terpisah dari akses semua OPD", () => {
  for (const role of [...Object.keys(defaultGrants), "peran_kustom"]) {
    for (const granted of [false, true]) {
      const user: Actor = {
        ...actor, role, selectedPeriod: previous.period,
        perms: granted ? ["periods", "readAll", "editAny"] : ["readAll", "editAny"],
      };
      const all = role === "superadmin" || granted;
      assert.equal(can.managePeriods(user), all);
      assert.equal(periodScope(user), all ? null : previous.period);
      assert.equal(can.read(user, "opd", previous.period), true);
      assert.equal(can.read(user, "opd", actor.activePeriod!), all);
      assert.equal(can.edit(user, previous), all);
      assert.equal(can.edit(user, { ...previous, period: actor.activePeriod! }), all);
      if (all) assert.doesNotThrow(() => assertPeriodReadable(user, actor.activePeriod!));
      else assert.throws(() => assertPeriodReadable(user, actor.activePeriod!));
      if (!all) assert.throws(() => assertPeriodWritable(user, previous.period));
    }
  }
});

test("izin periode tidak memperluas cakupan OPD atau memberi izin edit", () => {
  const user: Actor = { ...actor, selectedPeriod: previous.period, opdId: "a", perms: ["periods"] };
  assert.equal(can.read(user, "a", actor.activePeriod!), true);
  assert.equal(can.read(user, "b", actor.activePeriod!), false);
  assert.equal(can.edit(user, { status: "draft", opdId: "a", period: actor.activePeriod! }), false);
});

test("batas periode tetap berlaku bersama batas OPD dan tidak boleh kosong", () => {
  const user = { ...actor, selectedPeriod: previous.period, opdId: "a" };
  assert.equal(can.read(user, "a", previous.period), true);
  assert.equal(can.read(user, "b", previous.period), false);
  assert.equal(can.read(user, "a", actor.activePeriod!), false);
  assert.equal(periodScope(actor), actor.activePeriod);
  assert.throws(() => periodScope({ ...actor, activePeriod: undefined }));
  assert.throws(() => periodScope({ ...actor, selectedPeriod: "__all" }));
});

test("form dan impor hanya menawarkan periode login walaupun periode aktif berbeda", async () => {
  const selectedPeriod = previous.period;
  const options = await cmsPeriodOptions({ ...actor, selectedPeriod });
  assert.deepEqual(options, { periods: [selectedPeriod], active: selectedPeriod });
});

test("periode awal mengikuti login, dan hanya pengelola dapat beralih atau melihat semua", () => {
  for (const role of ["superadmin", "admin", "operator_opd"] as const) {
    const user = { ...actor, role, perms: defaultGrants[role], selectedPeriod: previous.period };
    assert.equal(cmsViewPeriod(user), previous.period);
    assert.equal(cmsViewPeriod(user, actor.activePeriod), role === "operator_opd" ? previous.period : actor.activePeriod);
    assert.equal(cmsViewPeriod(user, "__all"), role === "operator_opd" ? previous.period : null);
  }
});

test("pengelola periode mengikuti izin dan status data saat mengubah periode nonaktif", async () => {
  const user: Actor = { ...actor, role: "kustom", opdId: "a", perms: ["periods", "edit"] };
  const draft = { ...previous, status: "draft" as const, opdId: "a" };
  assert.equal(can.edit(user, draft), true);
  assert.equal(can.edit(user, { ...draft, opdId: "b" }), false);
  assert.equal(can.edit({ ...user, perms: ["periods", "editAny"] }, { ...draft, opdId: "b" }), false);
  assert.equal(can.edit(user, { ...draft, status: "approved" }), false);
  assert.equal(can.edit({ ...user, perms: ["periods"] }, draft), false);
  const input = { actor: user, domain: "probis", noun: "Probis", record: draft, decision: "submit" } as const;
  assert.equal((await decide(input)).to, "submitted");
  await assert.rejects(decide({ ...input, actor: { ...user, perms: ["periods"] } }), /tidak dapat diajukan/);
});
