import assert from "node:assert/strict";
import { test } from "node:test";
import { flowCodes, manualDataCodes, usedDataCodes, usedDataLinks } from "@/lib/aplikasi/data-flow";

const available = new Set(["A", "B", "C", "D"]);

test("data input, luaran, dan tambahan manual digabung berdasarkan kode", () => {
  const flow = { inputData: " A \r\nB\nA", outputData: "B\nC\n" };
  assert.deepEqual(usedDataCodes(["D", "B", "D"], flowCodes(flow, available)), ["A", "B", "C", "D"]);
  assert.deepEqual(usedDataCodes(["D"], flowCodes({}, available)), ["D"]);
});

test("melepas satu arah mempertahankan kode di arah lain serta tambahan manual saat edit", () => {
  const saved = { inputData: "A\nB", outputData: "B", data: [{ id: "A" }, { id: "B" }, { id: "D" }] };
  const manual = manualDataCodes(saved);
  assert.deepEqual(manual, ["D"]);
  assert.deepEqual(usedDataCodes(manual, flowCodes({ outputData: saved.outputData }, available)), ["B", "D"]);
  assert.deepEqual(usedDataCodes(manual, flowCodes({ inputData: "", outputData: "" }, available)), ["D"]);
});

test("teks lama dan kode yang tidak tersedia di periode ini tidak dijadikan tautan", () => {
  const flow = { inputData: "A\nCatatan bebas", outputData: "Z\nB" };
  assert.deepEqual([...flowCodes(flow, available)], ["A", "B"]);
  assert.deepEqual([...flowCodes(flow, new Set(["Z"]))], ["Z"]);
});

test("daftar dan detail menampilkan juga kode aliran lama yang belum tertaut, tanpa duplikasi", () => {
  const data = usedDataLinks([{ id: "A", name: "Satu" }, { id: "D", name: "Manual" }], { A: "Satu", B: "Dua" });
  assert.deepEqual(data, [{ id: "A", name: "Satu" }, { id: "D", name: "Manual" }, { id: "B", name: "Dua" }]);
  assert.deepEqual(manualDataCodes({ data, inputData: "A", outputData: "B" }), ["D"]);
});
