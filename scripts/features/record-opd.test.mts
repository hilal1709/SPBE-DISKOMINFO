import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RecordOpdField } from "@/components/cms/record-opd-field";
import { formOpdId } from "@/lib/cms/guards";
import { fallbackDirectory } from "@/lib/opd/directory";
import { can, type Actor } from "@/lib/permissions";

const actor: Actor = {
  id: "user", name: "Pengguna", role: "kustom", roleName: "Kustom",
  opdId: "opd-a", demo: false, perms: ["create"],
};

test("ikatan OPD berlaku saat menambah data meski akun dapat melihat semua OPD", () => {
  const global: Actor = { ...actor, perms: ["create", "readAll"] };
  for (const user of [actor, global]) {
    assert.equal(can.create(user), true);
    assert.equal(formOpdId(user, "create"), "opd-a");
  }
  assert.equal(formOpdId(actor, "edit"), "opd-a");
  assert.equal(formOpdId(global, "edit"), null);
  assert.equal(can.create({ ...actor, perms: ["readAll"] }), false);
  assert.equal(can.create({ ...actor, opdId: null }), false);
  const unbound = { ...global, opdId: null };
  assert.equal(can.create(unbound), true);
  assert.equal(formOpdId(unbound, "create"), null);
});

test("OPD terikat tampil sebagai nama tanpa kontrol pilihan", () => {
  const opd = fallbackDirectory.base[0];
  const render = (locked: boolean) => renderToStaticMarkup(createElement(RecordOpdField, {
    label: "Instansi", value: locked ? opd.code : "", period: "2026", locked, onChange: () => {},
  }));
  const field = render(true);
  assert.ok(field.includes(opd.name));
  assert.doesNotMatch(field, /<button|<select|combobox|Pilih Perangkat Daerah/);
  assert.match(render(false), /role="combobox"/);
});
