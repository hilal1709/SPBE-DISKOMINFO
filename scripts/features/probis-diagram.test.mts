import assert from "node:assert/strict";
import { test } from "node:test";
import { diagramVersions } from "@/lib/probis/reference";
import { diagramInput } from "@/lib/probis/schema";

test("Upgrade memiliki diagram sebelumnya dan baru, status lain hanya satu", () => {
  assert.deepEqual(diagramVersions("upgrade").map((v) => v.value), ["previous", "current"]);
  for (const status of ["new", "as_is"] as const) {
    assert.deepEqual(diagramVersions(status).map((v) => v.value), ["current"]);
  }
});

test("simpanan lama tetap di versi utama dan kedua versi melewati validasi BPMN yang sama", () => {
  const input = { xml: "<bpmn:definitions/>", svg: '<svg onload="alert(1)"></svg>' };
  assert.equal(diagramInput.parse(input).version, "current");
  assert.equal(diagramInput.safeParse({ ...input, version: "lain" }).success, false);
  for (const version of ["previous", "current"]) {
    assert.deepEqual(diagramInput.parse({ ...input, version }), { version, xml: input.xml, svg: "<svg></svg>" });
    assert.equal(diagramInput.safeParse({ ...input, version, xml: "<!DOCTYPE x>" + input.xml }).success, false);
  }
});
