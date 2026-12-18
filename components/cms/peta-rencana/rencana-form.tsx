"use client";
import { ArchitectureLinks } from "@/components/peta-rencana/architecture-links";
import { UnsavedGuard } from "@/components/cms/unsaved-guard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Cancel01Icon, CheckmarkCircle02Icon, FloppyDiskIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { saveRencana } from "@/app/cms/peta-rencana/actions";
import { proposeGapAction } from "@/app/cms/gap-analysis/actions";
import { Segmented } from "@/components/blocks/segmented";
import { Icon } from "@/components/icon";
import { Illustration } from "@/components/illustrations/illustration";
import { MOTION_OK, gsap, useGSAP } from "@/components/motion/gsap";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMuatan } from "@/components/peta-rencana/muatan-context";
import { sourceLabel, statusConfig, statusKeys, type Muatan, type RencanaSource, type RencanaStatus } from "@/lib/peta-rencana/muatan";
import { yearsOf } from "@/lib/peta-rencana/query";
import { inisiatifBySasaran } from "@/lib/peta-rencana/sasaran";
import type { RencanaInput } from "@/lib/peta-rencana/schema";
import { ikuBySasaran, sasaranStrategis, type PeriodOptions } from "@/lib/probis/reference";
import type { RencanaLink, RencanaRecord } from "@/lib/types";
import type { GapRecord } from "@/lib/types";
import type { RencanaHistoryRow } from "@/lib/peta-rencana/cms-repo";
import { ruleConfig, type GapRule } from "@/lib/gap/rules";
import { useOpd } from "@/components/opd/opd-context";
import { cn } from "@/lib/utils";

type Values = {
  opd: string;
  period: string;
  year: string;
  sasaran: string;
  inisiatif: string;
  muatan: Muatan | "";
  program: string;
  name: string;
  target: string;
  jumlah: string;
  satuan: string;
  status: RencanaStatus;
  realisasi: string;
  evaluasi: string;
  source: RencanaSource;
  sourceRef: string;
  tautan: RencanaLink[];
};

const fromRecord = (r: RencanaRecord | null, active: string, gap?: GapRecord): Values => {
  const subjectDomain = gap?.rule ? ruleConfig[gap.rule as GapRule]?.subjectDomain : undefined;
  const startYear = gap?.period.split(/[–-]/).map(Number)[0];
  return {
  opd: r?.opdCode ?? gap?.opdCode ?? "",
  period: r?.period || gap?.period || active,
  year: r ? String(r.year) : gap?.period ? String(startYear ?? "") : "",
  sasaran: r?.sasaran ?? gap?.sasaran ?? "",
  inisiatif: r?.inisiatif ?? "",
  muatan: r?.muatan ?? gap?.domain ?? "",
  program: r?.program ?? "",
  name: r?.name ?? gap?.rekomendasi ?? "",
  target: r?.target ?? gap?.target ?? "",
  jumlah: r ? String(r.jumlah) : "1",
  satuan: r?.satuan ?? "Kegiatan",
  status: r?.status ?? "direncanakan",
  realisasi: r?.realisasi ?? "",
  evaluasi: r?.evaluasi ?? "",
  source: r?.source ?? (gap ? "gap" : "manual"),
  sourceRef: r?.sourceRef ?? gap?.code ?? "",
  tautan: r?.tautan ?? (gap?.subjectCode && subjectDomain ? [{ domain: subjectDomain, code: gap.subjectCode, name: gap.subjectName }] : []),
};
};

/** Form kegiatan Peta Rencana: muatan → sasaran & inisiatif → kegiatan & target, lalu evaluasi & realisasi terpisah. */
export function RencanaForm({ canManageMuatan, lockedOpd, record, periods: { periods, active }, gap, history = [] }: { canManageMuatan: boolean; lockedOpd: string | null; record: RencanaRecord | null; periods: PeriodOptions; gap?: GapRecord; history?: RencanaHistoryRow[] }) {
  const opd = useOpd();
  const muatanBook = useMuatan();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Values>(() => {
    const initial = fromRecord(record, active, gap);
    return { ...initial, opd: lockedOpd ?? initial.opd };
  });
  const [showRoadmapIllustration, setShowRoadmapIllustration] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, startSaving] = useTransition();
  const [done, setDone] = useState(false);
  const sasaranIndex = sasaranStrategis.indexOf(values.sasaran);
  const periodYears = yearsOf(values.period);
  const originalYear = record?.period === values.period ? String(record.year) : "";
  const years = originalYear && !periodYears.includes(originalYear) ? [originalYear, ...periodYears] : periodYears;

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  /** Pilih sasaran: inisiatif bawaan diisi bila masih kosong atau masih bawaan sasaran sebelumnya. */
  const pickSasaran = (sasaran: string) => {
    const i = sasaranStrategis.indexOf(sasaran);
    setValues((v) => ({ ...v, sasaran, inisiatif: !v.inisiatif || inisiatifBySasaran.includes(v.inisiatif) ? (inisiatifBySasaran[i] ?? v.inisiatif) : v.inisiatif }));
    setErrors((e) => ({ ...e, sasaran: "" }));
  };

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from("[data-muatan]", { opacity: 0, y: 10, stagger: 0.03, duration: 0.35, ease: "power2.out", clearProps: "all" });
      });
    },
    { scope: picker },
  );

  const submit = () => {
    startSaving(async () => {
      const input = { ...values, muatan: values.muatan || undefined, tautan: values.tautan.map(({ domain, code }) => ({ domain, code })) } as RencanaInput;
      const result = gap && !record ? await proposeGapAction(gap.id, input) : await saveRencana(input, { id: record?.id });
      if (!result.ok) {
        setErrors(result.fields ?? {});
        toast.error(result.error);
        const first = Object.keys(result.fields ?? {})[0];
        if (first) form.current?.querySelector(`[data-field="${first}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      setDone(true);
    });
  };

  const text = (key: "name" | "program" | "inisiatif" | "target", label: string, placeholder: string, description?: string) => (
    <Field data-field={key} data-invalid={!!errors[key] || undefined} className="rounded-lg">
      <FieldLabel htmlFor={key}>{label}</FieldLabel>
      <Input id={key} value={values[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} aria-invalid={!!errors[key] || undefined} />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{errors[key]}</FieldError>
    </Field>
  );

  return (
    <Reveal className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <form ref={form} onSubmit={(e) => (e.preventDefault(), submit())} className="grid min-w-0 gap-5" noValidate>
        <Card data-reveal>
          <CardHeader>
            <CardTitle as="h2" className="section-title">Muatan</CardTitle>
            <CardDescription>Fokus arsitektur yang dituju kegiatan.</CardDescription>
          </CardHeader>
          <CardContent>
            <div ref={picker} data-field="muatan" className={cn("grid grid-cols-2 gap-2 rounded-lg sm:grid-cols-4", errors.muatan && "ring-2 ring-destructive/40")}>
              {muatanBook.keys.map((k) => {
                const c = muatanBook.get(k);
                const on = values.muatan === k;
                return (
                  <button
                    key={k}
                    type="button"
                    data-muatan
                    onClick={() => set("muatan", k)}
                    aria-pressed={on}
                    style={{ ["--tone" as string]: `var(${c.tone})` }}
                    className={cn(
                      "relative overflow-hidden rounded-xl border bg-card px-3 py-2.5 text-left text-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card",
                      "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-(--tone) before:opacity-60",
                      on && "border-(--tone) bg-(--tone)/10 font-semibold before:opacity-100",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            {errors.muatan && <p className="mt-2 text-sm text-destructive">{errors.muatan}</p>}
            {canManageMuatan && <Link href="/cms/peta-rencana/muatan" className="mt-3 inline-block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Tambah atau hapus muatan
            </Link>}
          </CardContent>
        </Card>

        <Card data-reveal>
          <CardHeader>
            <CardTitle as="h2" className="section-title">Rincian</CardTitle>
            <CardDescription>
              ID: <b className="tabular-nums">{record?.code ?? (values.muatan ? `GSK-PRN ${muatanBook.get(values.muatan).abbr}.xxx (otomatis)` : "otomatis")}</b>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-field="sasaran" data-invalid={!!errors.sasaran || undefined}>
                <FieldLabel htmlFor="sasaran">Sasaran strategis</FieldLabel>
                <Select value={values.sasaran || undefined} onValueChange={pickSasaran}>
                  <SelectTrigger id="sasaran" className="w-full" aria-invalid={!!errors.sasaran || undefined}>
                    <SelectValue placeholder="Pilih sasaran" />
                  </SelectTrigger>
                  <SelectContent className="max-w-[min(42rem,90vw)]">
                    {[...sasaranStrategis, ...(values.sasaran && sasaranIndex < 0 ? [values.sasaran] : [])].map((s) => (
                      <SelectItem key={s} value={s} className="whitespace-normal">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {sasaranIndex >= 0 && <FieldDescription>IKU: {ikuBySasaran[sasaranIndex]}</FieldDescription>}
                <FieldError>{errors.sasaran}</FieldError>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                {text("inisiatif", "Inisiatif strategis", "mis. Sistem Layanan Pendidikan Terpadu")}
                {text("program", "Program", "mis. Integrasi Aplikasi pada Portal Layanan")}
              </div>
              {text("name", "Kegiatan", "mis. Integrasi Aplikasi SPMB SD dan SMP")}
              <div className="grid gap-4 sm:grid-cols-3">
                <Field data-field="opd" data-invalid={!!errors.opd || undefined} className="sm:col-span-3">
                  <FieldLabel htmlFor="opd">Perangkat daerah pelaksana</FieldLabel>
                  <Select disabled={!!lockedOpd} value={values.opd || undefined} onValueChange={(v) => set("opd", v)}>
                    <SelectTrigger id="opd" className="w-full" aria-invalid={!!errors.opd || undefined}>
                      <SelectValue placeholder="Pilih Perangkat Daerah" />
                    </SelectTrigger>
                    <SelectContent>
                      {opd.list(values.period, values.opd).map((pd) => (
                        <SelectItem key={pd.code} value={pd.code}>{pd.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError>{errors.opd}</FieldError>
                </Field>
                <Field>
                  <FieldLabel htmlFor="period">Periode</FieldLabel>
                  <Select value={values.period} onValueChange={(v) => setValues((s) => ({ ...s, period: v, year: yearsOf(v).includes(s.year) ? s.year : "" }))}>
                    <SelectTrigger id="period" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {periods.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                          {p === active && <span className="text-xs text-muted-foreground">(aktif)</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field data-field="year" data-invalid={!!errors.year || undefined}>
                  <FieldLabel htmlFor="year">Tahun</FieldLabel>
                  <Select value={values.year || undefined} onValueChange={(v) => set("year", v)}>
                    <SelectTrigger id="year" className="w-full" aria-invalid={!!errors.year || undefined}>
                      <SelectValue placeholder="Pilih tahun" />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map((y) => (
                        <SelectItem key={y} value={y}>{y}{!periodYears.includes(y) ? " · periode asal" : ""}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError>{errors.year}</FieldError>
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field data-field="jumlah" data-invalid={!!errors.jumlah || undefined}>
                    <FieldLabel htmlFor="jumlah">Jumlah</FieldLabel>
                    <Input id="jumlah" type="text" inputMode="decimal" value={values.jumlah} onChange={(e) => set("jumlah", e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="satuan">Satuan</FieldLabel>
                    <Input id="satuan" value={values.satuan} onChange={(e) => set("satuan", e.target.value)} />
                  </Field>
                </div>
              </div>
              {text("target", "Target", "mis. Aplikasi terintegrasi portal layanan")}
              {values.source !== "manual" && (
                <Field>
                  <FieldLabel htmlFor="sourceRef">Asal usulan</FieldLabel>
                  <Input id="sourceRef" value={values.sourceRef} readOnly aria-readonly="true" />
                  <FieldDescription>{sourceLabel[values.source]}. Referensi sumber dikunci agar histori asal usulan tetap utuh.</FieldDescription>
                </Field>
              )}
            </FieldGroup>
          </CardContent>
        </Card>

        <Card data-reveal>
          <CardHeader>
            <CardTitle as="h2" className="section-title">Arsitektur terkait</CardTitle>
            <CardDescription>Entri tervalidasi periode {values.period} yang ditangani kegiatan ini.</CardDescription>
          </CardHeader>
          <CardContent>
            <ArchitectureLinks period={values.period} opd={values.opd} value={values.tautan} onChange={(v) => set("tautan", v)} />
          </CardContent>
        </Card>

        <Card data-reveal>
          <CardHeader>
            <CardTitle as="h2" className="section-title">Evaluasi & realisasi</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Segmented label="Status pelaksanaan" value={values.status} onChange={(v) => set("status", v)} options={statusKeys.map((k) => ({ value: k, label: statusConfig[k].label }))} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-field="realisasi" data-invalid={!!errors.realisasi || undefined} className="rounded-lg">
                  <FieldLabel htmlFor="realisasi">Realisasi</FieldLabel>
                  <Textarea id="realisasi" rows={3} value={values.realisasi} onChange={(e) => set("realisasi", e.target.value)} placeholder="Capaian nyata terhadap target" aria-invalid={!!errors.realisasi || undefined} />
                  <FieldError>{errors.realisasi}</FieldError>
                </Field>
                <Field className="rounded-lg">
                  <FieldLabel htmlFor="evaluasi">Catatan evaluasi</FieldLabel>
                  <Textarea id="evaluasi" rows={3} value={values.evaluasi} onChange={(e) => set("evaluasi", e.target.value)} placeholder="Kendala, penyesuaian, atau tindak lanjut" />
                </Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-end gap-2 rounded-2xl bg-card/90 p-3 shadow-raised backdrop-blur-md" data-reveal>
          <Button asChild variant="ghost" className="mr-auto">
            <Link href="/cms/peta-rencana">Batal</Link>
          </Button>
          <Button type="submit" loading={saving}>
            {!saving && <Icon icon={FloppyDiskIcon} size={16} />}
            Simpan
          </Button>
        </div>
      </form>

      <Card data-reveal className="hidden gap-3 lg:sticky lg:top-20 lg:flex">
        <CardContent className="grid gap-3">
          {showRoadmapIllustration && <div className="relative">
            <Illustration name="roadmap" loop className="mx-auto w-52" />
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Tutup animasi peta rencana" onClick={() => setShowRoadmapIllustration(false)} className="absolute top-1 right-1">
              <Icon icon={Cancel01Icon} size={14} />
            </Button>
          </div>}
          <p className="text-sm text-muted-foreground">Kegiatan langsung tampil di portal setelah disimpan. Usulan yang belum ter-cover bisa dialihkan ke tahun berikutnya dari pop-up detail.</p>
        </CardContent>
      </Card>

      {!!history.length && <Card data-reveal className="xl:col-span-2">
        <CardHeader><CardTitle as="h2" className="section-title">Histori perubahan kegiatan</CardTitle></CardHeader>
        <CardContent className="grid gap-3">
          {history.map((item) => <div key={item.id} className="grid gap-1 border-b pb-3 last:border-0 last:pb-0 sm:grid-cols-[10rem_1fr_auto] sm:items-start">
            <span className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</span>
            <span className="text-sm">{rencanaHistoryLabel(item.event)} · {rencanaHistorySummary(item.note)}</span>
            <span className="text-xs text-muted-foreground">{item.actor}</span>
          </div>)}
        </CardContent>
      </Card>}

      <UnsavedGuard values={values} saved={done} />

      <Dialog open={done} onOpenChange={(open) => !open && router.push("/cms/peta-rencana")}>
        <DialogContent className="text-center sm:max-w-sm">
          <Illustration name="success" loop={false} className="mx-auto w-32" />
          <DialogTitle>Kegiatan tersimpan</DialogTitle>
          <DialogDescription>{values.name} · {values.year}</DialogDescription>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => (record ? setDone(false) : (setDone(false), setValues((v) => ({ ...fromRecord(null, active), period: v.period, sasaran: v.sasaran, inisiatif: v.inisiatif, muatan: v.muatan, program: v.program, opd: v.opd }))))}>
              {record || gap ? "Tetap di sini" : "Tambah lagi"}
            </Button>
            <Button onClick={() => router.push("/cms/peta-rencana")}>
              <Icon icon={CheckmarkCircle02Icon} size={16} />
              Lihat daftar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Reveal>
  );
}

function rencanaHistoryLabel(event: string) {
  const labels: Record<string, string> = { created: "Kegiatan dibuat", updated: "Kegiatan diperbarui", deleted: "Kegiatan dihapus", deferred: "Kegiatan dijadwalkan ulang", proposal_rejected: "Usulan ditolak" };
  return labels[event] ?? event;
}

function rencanaHistorySummary(note: string) {
  const json = note.replace(/^\[rencana_id:[^\]]+\]\[rencana_period:[^\]]+\] /, "");
  try {
    const data = JSON.parse(json) as { before?: Record<string, unknown>; after?: Record<string, unknown> } & Record<string, unknown>;
    const labels: Record<string, string> = { name: "kegiatan", year: "tahun", plannedYear: "tahun usulan", plannedPeriod: "periode usulan", sasaran: "sasaran", muatan: "muatan", status: "status", opd: "OPD", period: "periode", opdId: "OPD", periodId: "periode", source: "asal", sourceRef: "referensi gap", priorityBasis: "dasar prioritas", alasan: "alasan" };
    if (data.before && data.after) {
      return Object.keys(labels).filter((key) => JSON.stringify(data.before?.[key]) !== JSON.stringify(data.after?.[key]))
        .map((key) => `${labels[key]}: ${String(data.before?.[key] ?? "—")} → ${String(data.after?.[key] ?? "—")}`).join("; ") || "Tidak ada perubahan isian utama.";
    }
    return Object.keys(labels).filter((key) => data[key] !== undefined).map((key) => `${labels[key]}: ${String(data[key])}`).join("; ") || "Kegiatan dicatat.";
  } catch {
    return json;
  }
}
