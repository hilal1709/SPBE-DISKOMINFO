import { matchRefs, type DepRef } from "@/lib/data/import";
import { inputProducers, institutions, type DataOption } from "@/lib/cms/dependencies";

/**
 * Kolom aliran data aplikasi (inputan & luaran data) menyimpan kode data dipisah baris; isian lama dari sebelum
 * tautan ke modul Data tetap disimpan apa adanya.
 */
export const flowLines = (value: string | null | undefined) => (value ?? "").split("\n").map((v) => v.trim()).filter(Boolean);

type Flow = { inputData?: string | null; outputData?: string | null };

/** NULL berarti supplier belum diisi. Daftar tersimpan (termasuk kosong) menghormati koreksi operator. */
export function savedSuppliers(options: DataOption[], record?: (Flow & { supplier?: string | null }) | null) {
  const original = inputProducers(options, flowLines(record?.inputData)).automatic;
  const saved = flowLines(record?.supplier);
  return {
    manual: institutions(saved, original),
    removed: record?.supplier == null ? [] : institutions(original, saved),
  };
}

export function changeSuppliers(selected: string[], producers: string[], manual: string[]) {
  // Instansi yang ditambahkan sebelum inputan dipilih tetap merupakan tambahan manual.
  const onlyAutomatic = institutions(producers, manual);
  return { manual: institutions(selected, onlyAutomatic), removed: institutions(producers, selected) };
}

export function supplierList(producers: string[], selection: ReturnType<typeof savedSuppliers>) {
  const automatic = institutions(producers, selection.removed);
  const names = institutions([...automatic, ...selection.manual]);
  return { names, value: names.length || selection.removed.length ? names.join("\n") : undefined };
}

/** Teks lama tetap ada di aliran, tetapi hanya kode data periode ini yang menjadi dependensi. */
export function flowCodes(flow: Flow, available?: ReadonlySet<string>) {
  const codes = [...flowLines(flow.inputData), ...flowLines(flow.outputData)];
  return new Set(available ? codes.filter((code) => available.has(code)) : codes);
}

export function usedDataCodes(manual: string[], automatic: ReadonlySet<string>) {
  return [...new Set([...automatic, ...manual])];
}

/** Relasi tersimpan mencakup aliran. Hanya sisanya yang perlu dipertahankan saat aliran berubah. */
export function manualDataCodes(record: Flow & { data: { id: string }[] }) {
  const automatic = flowCodes(record);
  return [...new Set(record.data.map((d) => d.id).filter((code) => !automatic.has(code)))];
}

/** Data lama dapat memiliki kode aliran yang belum ditautkan ke tabel dependensi. */
export function usedDataLinks(links: { id: string; name: string }[], names: Record<string, string>) {
  const byCode = new Map(links.map((d) => [d.id, d.name]));
  for (const [code, name] of Object.entries(names)) byCode.set(code, name);
  return Array.from(byCode, ([id, name]) => ({ id, name }));
}

/** Teks tampilan: "kode nama" untuk kode yang dikenal, selain itu teks aslinya. */
export const flowLabels = (value: string | null | undefined, names: Record<string, string>) => flowLines(value).map((v) => (names[v] ? `${v} ${names[v]}` : v));

/** Isian impor (kode atau nama data, dipisah baris/titik koma) → kode data periode yang sama; yang tidak cocok tetap teks. */
export function resolveFlow(raw: string | null, pool: DepRef[], opd: string | null) {
  if (!raw) return null;
  const { found, missing } = matchRefs(raw, pool, opd);
  return [...found, ...missing].join("\n") || null;
}
