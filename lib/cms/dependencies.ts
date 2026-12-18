type Option = { code: string; name: string };
export type ServiceOption = Option & { probis?: string[] };
export type DataOption = Option & { producer?: string | null; legacyProducer?: string | null };

export function processSuggestions(options: { layanan: ServiceOption[]; probis: Option[] }, values: { layanan: string[]; probis: string[] }) {
  const services = new Set(values.layanan);
  const suggested = new Set(options.layanan.flatMap((s) => services.has(s.code) ? s.probis ?? [] : []));
  for (const code of values.probis) suggested.delete(code);
  // Daftar pilihan sudah dibatasi menurut OPD, periode, dan aturan validasi tiap domain.
  return options.probis.filter((p) => suggested.has(p.code));
}

export function processAffairs(options: { code: string; rab2?: string | null }[], selected: string[], active: Option[]) {
  const byCode = new Map(options.map((p) => [p.code, p.rab2]));
  const codes = new Set(selected.map((code) => byCode.get(code)));
  const choices = active.filter((o) => codes.has(o.code));
  return { choices, automatic: codes.size === 1 ? choices[0]?.code ?? "" : "" };
}

const institutionKey = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export function institutions(names: string[], excluded: string[] = []) {
  const seen = new Set(excluded.map(institutionKey));
  return names.map((name) => name.trim()).filter((name) => {
    const key = institutionKey(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function inputProducers(options: DataOption[], inputs: string[]) {
  const selected = new Set(inputs);
  const sources = options.filter((d) => selected.has(d.code));
  const automatic = institutions(sources.map((d) => d.producer ?? ""));
  const suggestions = institutions(sources.map((d) => d.producer ? "" : d.legacyProducer ?? ""), automatic);
  return { automatic, suggestions };
}
