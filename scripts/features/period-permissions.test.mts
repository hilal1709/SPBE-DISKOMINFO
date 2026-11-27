import assert from "node:assert/strict";
import { test } from "node:test";
import { assertPeriodWritable, can, type Actor } from "@/lib/permissions";
import { decide } from "@/lib/cms/workflow";

const actor: Actor = { id: "user", name: "Pengguna", role: "admin", roleName: "Admin", opdId: null, demo: false, perms: ["create", "editAny", "validate"], activePeriod: "2025–2029" };
const previous = { id: "record", status: "approved" as const, period: "2020–2024" };

test("periode nonaktif hanya dapat diubah oleh superadmin", async () => {
  assert.throws(() => assertPeriodWritable(actor, previous.period), /superadmin/);
  assert.equal(can.edit(actor, previous), false);
  await assert.rejects(decide({ actor, domain: "probis", noun: "Probis", record: previous, decision: "withdraw", note: "alasan" }), /superadmin/);
  assert.doesNotThrow(() => assertPeriodWritable(actor, actor.activePeriod!));
  const superadmin = { ...actor, role: "superadmin" as const };
  assert.doesNotThrow(() => assertPeriodWritable(superadmin, previous.period));
  assert.equal(can.edit(superadmin, previous), true);
});
