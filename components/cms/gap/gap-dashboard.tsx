"use client";
import { usePeriodChange } from "@/components/cms/use-period-change";
import { useEffect, useMemo, useState } from "react";
import { Download04Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { chainAction, chainDetailAction } from "@/app/cms/gap-analysis/actions";
import { bulkImportGapsAction, gapRecordsAction, rejectGapProposalAction, scanGapAction } from "@/app/cms/gap-analysis/actions";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/blocks/data-table";
import { DetailDialog, DetailSection } from "@/components/blocks/detail-dialog";
import { EmptyState } from "@/components/blocks/empty-state";
import { FilterBar } from "@/components/blocks/filter-bar";
import { HeatTile } from "@/components/blocks/heat-tile";
import { Segmented } from "@/components/blocks/segmented";
import { Icon } from "@/components/icon";
import { Reveal } from "@/components/motion/reveal";
import { useOpd } from "@/components/opd/opd-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatNumber, percent } from "@/lib/format";
import type { ChainDetail, ChainRow } from "@/lib/gap/chain";
import { chainLabel, chainStages, type ChainStage } from "@/lib/gap/rules";
import { unpack, type Packed } from "@/lib/pack";
import { type PeriodOptions } from "@/lib/probis/reference";
import type { GapRecord } from "@/lib/types";
import { gapStatusConfig, priorityBasis, priorityConfig, type GapRule } from "@/lib/gap/rules";
import { muatanConfig } from "@/lib/peta-rencana/muatan";
import { cn } from "@/lib/utils";

type Show = "kurang" | "lengkap" | "semua";
type Loaded = { period: string; rows: ChainRow[]; gaps: GapRecord[]; error?: string };

/** Jumlah domain yang sudah dimiliki probis. */
const filled = (r: ChainRow) => chainStages.filter((s) => r[s]).length;

/** Alasan temuan terbuka tidak bisa diimpor massal (syarat yang sama dengan server), atau null bila memenuhi. */
const importBlocker = (g: GapRecord) =>
  g.isSample ? "data contoh"
  : !g.opdCode ? "OPD belum diisi"
  : !g.sasaran?.trim() ? "sasaran belum diisi"
  : g.rekomendasi.length > 250 ? "rekomendasi lebih dari 250 karakter"
  : g.target.length > 500 ? "target lebih dari 500 karakter"
  : !muatanConfig[g.domain] ? "domain tidak dikenal"
  : null;

/**
 * Gap Analysis: tiap proses bisnis tervalidasi diperiksa apakah sudah punya layanan, data, aplikasi, infrastruktur,
 * dan keamanan tervalidasi (langsung atau lewat rantai). Domain yang belum ada adalah kesenjangannya.
 */
export function GapDashboard({ initial, periods, canExport, canManage }: { initial: { period: string; data: Packed<ChainRow>; gaps: GapRecord[] }; periods: PeriodOptions; canExport: boolean; canManage: boolean }) {
  const opd = useOpd();
  const router = useRouter();
  const [period, setPeriod] = useState(initial.period);
  const { changePeriod } = usePeriodChange(setPeriod);
  const [pd, setPd] = useState<string[]>([]);
  const [focus, setFocus] = useState<ChainStage | null>(null);
  const [show, setShow] = useState<Show>("kurang");
  const [selected, setSelected] = useState<ChainRow | null>(null);
  const [loaded, setLoaded] = useState<Loaded>(() => ({ period: initial.period, rows: unpack(initial.data), gaps: initial.gaps }));
  const [scanning, setScanning] = useState(false);
  const [selectedGap, setSelectedGap] = useState<GapRecord | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<"all" | "selected">("all");
  const [bulkSelected, setBulkSelected] = useState<string[]>([]);
  const [bulkPending, setBulkPending] = useState(false);

  useEffect(() => {
    if (loaded.period === period) return;
    let active = true;
    Promise.all([chainAction(period), gapRecordsAction(period)]).then(([coverage, gaps]) => {
      if (!active) return;
      setLoaded(coverage.ok && gaps.ok
        ? { period, rows: unpack(coverage.data), gaps: gaps.data }
        : { period, rows: [], gaps: [], error: !coverage.ok ? coverage.error : !gaps.ok ? gaps.error : "Gagal memuat analisis." });
    });
    return () => {
      active = false;
    };
  }, [period, loaded.period]);

  const ready = loaded.period === period ? loaded : null;
  const rows = useMemo(() => (ready?.rows ?? []).filter((r) => !pd.length || pd.includes(r.opd)), [ready, pd]);
  const lacking = useMemo(() => new Map(chainStages.map((s) => [s, rows.filter((r) => !r[s]).length])), [rows]);
  const complete = rows.filter((r) => filled(r) === chainStages.length).length;
  const visible = rows.filter((r) => (focus ? !r[focus] : show === "semua" || (show === "lengkap") === (filled(r) === chainStages.length)));
  const findings = (ready?.gaps ?? []).filter((g) => !pd.length || (g.opdCode && pd.includes(g.opdCode)));
  const isImportable = (g: GapRecord) => g.status === "terbuka" && !g.roadmapId && !importBlocker(g);
  const importable = (ready?.gaps ?? []).filter(isImportable);
  const visibleImportable = findings.filter(isImportable);
  const selectedImportable = visibleImportable.filter((g) => bulkSelected.includes(g.id));
  const openBulkPreview = (mode: "all" | "selected") => {
    setBulkMode(mode);
    setBulkOpen(true);
  };
  const runBulkImport = async () => {
    setBulkPending(true);
    try {
      const result = await bulkImportGapsAction({ period, mode: bulkMode, ...(bulkMode === "selected" ? { ids: selectedImportable.map((g) => g.id) } : {}) });
      if (!result.ok) return void toast.error(result.error);
      const fresh = await gapRecordsAction(period);
      if (fresh.ok) setLoaded((current) => current.period === period ? { ...current, gaps: fresh.data } : current);
      setBulkOpen(false);
      setBulkSelected([]);
      router.refresh();
      toast.success(`${formatNumber(result.data.imported)} kegiatan dimasukkan ke Peta Rencana`, { description: `${formatNumber(result.data.duplicates)} sudah terhubung; ${formatNumber(result.data.skipped)} dilewati.` });
    } finally {
      setBulkPending(false);
    }
  };
  const scan = async () => {
    setScanning(true);
    try {
      const result = await scanGapAction(period);
      if (!result.ok) return void toast.error(result.error);
      const [coverage, gaps] = await Promise.all([chainAction(period), gapRecordsAction(period)]);
      if (coverage.ok && gaps.ok) setLoaded({ period, rows: unpack(coverage.data), gaps: gaps.data });
      toast.success("Analisis selesai", { description: `${result.data.created} temuan baru, ${result.data.updated} diperbarui, ${result.data.closed} terpenuhi.` });
    } finally {
      setScanning(false);
    }
  };

  return (
    <Reveal className="grid gap-5">
      <FilterBar
        filters={[
          { label: "Periode", required: true, options: periods.periods, value: period, onChange: (v) => (changePeriod(v), setFocus(null)) },
          { label: "Perangkat Daerah", wide: true, multiple: true, searchable: true, options: opd.all(period).map((p) => ({ value: p.code, label: p.name })), values: pd, onValuesChange: setPd },
        ]}
        actions={
            <div className="flex flex-wrap gap-2">
            {canManage && <Button variant="teal" loading={scanning || undefined} onClick={scan}>Pindai gap</Button>}
            {canExport && (
            <Button asChild variant="outline">
              <a href={`/api/export/gap?period=${encodeURIComponent(period)}`}>
                <Icon icon={Download04Icon} size={16} />
                Ekspor
              </a>
            </Button>
            )}
            </div>
        }
      />

      {!ready ? (
        <div className="grid gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-96" />
        </div>
      ) : ready.error ? (
        <Card>
          <EmptyState illustration="error" title="Data belum bisa dimuat" description={ready.error} />
        </Card>
      ) : !rows.length ? (
        <Card>
          <EmptyState illustration="gap-bridge" title="Belum ada proses bisnis tervalidasi" description="Kelengkapan dihitung dari proses bisnis yang sudah tervalidasi pada periode ini." />
        </Card>
      ) : (
        <>
          <Card data-reveal className="gap-4">
            <CardHeader>
              <CardTitle as="h2" className="section-title">Kelengkapan proses bisnis</CardTitle>
              <CardDescription>Jumlah proses bisnis yang belum memiliki tiap domain. Pilih petak untuk menyaring.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {chainStages.map((s) => {
                const n = lacking.get(s) ?? 0;
                return (
                  <HeatTile
                    key={s}
                    eyebrow="Belum ada"
                    label={chainLabel[s]}
                    value={`${formatNumber(n)} · ${percent(n, rows.length)}%`}
                    intensity={n / rows.length}
                    onClick={n ? () => setFocus(focus === s ? null : s) : undefined}
                    active={focus === s}
                    dimmed={!!focus && focus !== s}
                    className={cn(!n && "opacity-40")}
                  />
                );
              })}
              <div className="flex min-h-20 flex-col justify-between rounded-xl bg-brand-teal p-3 text-on-brand">
                <span className="text-[11px] leading-snug font-semibold">Lengkap 5 domain</span>
                <span className="text-lg font-bold tabular-nums">
                  {formatNumber(complete)} <span className="text-xs font-medium opacity-80">{percent(complete, rows.length)}%</span>
                </span>
              </div>
            </CardContent>
          </Card>

          <DataTable
            title={focus ? `Belum ada ${chainLabel[focus].toLowerCase()}` : show === "kurang" ? "Belum lengkap" : show === "lengkap" ? "Sudah lengkap" : "Semua proses bisnis"}
            rows={visible}
            rowId={(r) => r.code}
            searchText={(r) => `${r.code} ${r.name} ${r.opdName}`}
            searchPlaceholder="Cari proses bisnis atau PD"
            resetPageKey={`${period}:${focus}:${show}:${pd.join()}`}
            onRowClick={setSelected}
            pageSize={20}
            minWidth={900}
            actions={
              focus ? (
                <Button variant="outline" onClick={() => setFocus(null)}>
                  Tampilkan semua
                </Button>
              ) : (
                <Segmented
                  label="Tampilkan"
                  value={show}
                  onChange={setShow}
                  options={[
                    { value: "kurang", label: "Belum lengkap" },
                    { value: "lengkap", label: "Lengkap" },
                    { value: "semua", label: "Semua" },
                  ]}
                />
              )
            }
            columns={[
              {
                header: "Proses bisnis",
                sortValue: (r) => r.name,
                cell: (r) => (
                  <span className="grid gap-0.5">
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-xs text-muted-foreground">{r.opdName}</span>
                  </span>
                ),
              },
              ...chainStages.map((s) => ({
                header: chainLabel[s],
                className: "text-center",
                sortValue: (r: ChainRow) => (r[s] ? 1 : 0),
                cell: (r: ChainRow) => <Presence ok={!!r[s]} />,
              })),
              {
                header: "Kelengkapan",
                sortValue: (r) => filled(r),
                cell: (r) => <Completeness value={filled(r)} />,
              },
              { header: "ID", hideable: true, defaultHidden: true, className: "whitespace-nowrap", sortValue: (r) => r.code, cell: (r) => <span className="text-muted-foreground tabular-nums">{r.code}</span> },
            ]}
          />
          <DataTable
            title={`Temuan gap · ${formatNumber(findings.length)}`}
            description="Rekomendasi dihitung dari isian tervalidasi periode ini; baris manual tetap dapat ditambahkan dari Peta Rencana."
            rows={findings}
            rowId={(g) => g.id}
            searchText={(g) => `${g.code} ${g.subjectName} ${g.opdName ?? ""} ${g.rekomendasi}`}
            searchPlaceholder="Cari temuan atau rekomendasi"
            resetPageKey={`${period}:${pd.join()}`}
            pageSize={10}
            minWidth={850}
            onRowClick={setSelectedGap}
            actions={canManage && <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{formatNumber(importable.length)} memenuhi syarat</span>
              <Button variant="outline" disabled={!selectedImportable.length} onClick={() => openBulkPreview("selected")}>Import pilihan ({formatNumber(selectedImportable.length)})</Button>
              <Button variant="teal" disabled={!importable.length} onClick={() => openBulkPreview("all")}>Import semua</Button>
            </div>}
            columns={[
              ...(canManage ? [{ header: "Pilih", className: "w-12", cell: (g: GapRecord) => <span onClick={(e) => e.stopPropagation()}><Checkbox aria-label={`Pilih ${g.code} untuk import`} disabled={!visibleImportable.some((item) => item.id === g.id)} checked={bulkSelected.includes(g.id)} onCheckedChange={(checked) => setBulkSelected((current) => checked ? [...new Set([...current, g.id])] : current.filter((id) => id !== g.id))} /></span> }] : []),
              { header: "Temuan", sortValue: (g) => g.subjectName, cell: (g) => <span><b>{g.subjectName}</b><span className="block text-xs text-muted-foreground">{g.code} · {g.opdName ?? "Lintas OPD"}</span></span> },
              { header: "Domain", sortValue: (g) => g.domain, cell: (g) => muatanConfig[g.domain]?.label ?? g.domain },
              { header: "Prioritas", sortValue: (g) => g.priority, cell: (g) => <Badge variant={g.priority === "tinggi" ? "warning" : "secondary"}>{priorityConfig[g.priority].label}</Badge> },
              { header: "Status", sortValue: (g) => g.status, cell: (g) => <Badge variant={g.status === "ditindaklanjuti" ? "success" : "muted"}>{gapStatusConfig[g.status].label}</Badge> },
              { header: "Peta Rencana", cell: (g) => {
                if (g.roadmapCode) return g.roadmapCode;
                const blocker = canManage && g.status === "terbuka" ? importBlocker(g) : null;
                return <span>Belum diusulkan{blocker && <span className="block text-xs text-muted-foreground">Tidak bisa dicentang: {blocker}</span>}</span>;
              } },
            ]}
          />
        </>
      )}

      {selected && <ChainDetailDialog period={period} row={selected} onClose={() => setSelected(null)} />}
      {selectedGap && <DetailDialog open title={selectedGap.subjectName} eyebrow={selectedGap.code} onOpenChange={(open) => !open && setSelectedGap(null)} meta={<Badge variant={selectedGap.priority === "tinggi" ? "warning" : "secondary"}>{priorityConfig[selectedGap.priority].label}</Badge>}>
        <DetailSection title="Kondisi saat ini">{selectedGap.asIs}</DetailSection>
        <DetailSection title="Target">{selectedGap.target}</DetailSection>
        <DetailSection title="Rekomendasi">{selectedGap.rekomendasi}</DetailSection>
        {selectedGap.rule && <DetailSection title="Dasar prioritas">{priorityBasis[selectedGap.rule as GapRule](selectedGap.priority)}</DetailSection>}
        <DetailSection title="Status">{gapStatusConfig[selectedGap.status].label}{selectedGap.note ? ` · ${selectedGap.note}` : ""}</DetailSection>
        {selectedGap.roadmapCode && <DetailSection title="Peta Rencana">{selectedGap.roadmapCode} · {selectedGap.roadmapStatus}</DetailSection>}
        {canManage && selectedGap.status === "terbuka" && <Button asChild><Link href={`/cms/peta-rencana/baru?gap=${encodeURIComponent(selectedGap.id)}`}>Jadikan usulan Peta Rencana</Link></Button>}
        {canManage && selectedGap.status === "diusulkan" && selectedGap.roadmapId && <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href={`/cms/peta-rencana/${selectedGap.roadmapId}`}>Ubah atau jadwalkan ulang</Link></Button>
          <Button variant="destructive" onClick={() => { setRejectNote(""); setRejectOpen(true); }}>Tolak usulan</Button>
        </div>}
      </DetailDialog>}
      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tolak usulan Peta Rencana?</AlertDialogTitle>
            <AlertDialogDescription>Kegiatan dan tautan histori tetap tersimpan. Temuan akan ditandai diabaikan beserta alasan keputusan.</AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea aria-label="Alasan penolakan" value={rejectNote} onChange={(event) => setRejectNote(event.target.value)} placeholder="Tuliskan alasan penolakan" maxLength={1000} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={rejecting}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={rejecting || rejectNote.trim().length < 3} onClick={async () => {
              if (!selectedGap) return;
              setRejecting(true);
              const result = await rejectGapProposalAction(selectedGap.id, rejectNote);
              setRejecting(false);
              if (!result.ok) return void toast.error(result.error);
              setRejectOpen(false);
              setSelectedGap(null);
              router.refresh();
              toast.success("Usulan ditolak", { description: "Alasan dan tautan histori disimpan." });
            }}>Tolak usulan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={bulkOpen} onOpenChange={(open) => !bulkPending && setBulkOpen(open)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{bulkMode === "all" ? "Preview import semua rekomendasi" : "Preview rekomendasi terpilih"}</DialogTitle>
            <DialogDescription>{formatNumber(bulkMode === "all" ? importable.length : selectedImportable.length)} rekomendasi untuk periode {period}. Import semua mencakup seluruh OPD pada periode ini; seleksi manual mengikuti filter OPD. Import membuat kegiatan berstatus Direncanakan dan menautkan kode sumber Gap Analysis.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {(bulkMode === "all" ? importable : selectedImportable).slice(0, 8).map((g) => <div key={g.id} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{g.rekomendasi}</span><Badge variant={g.priority === "tinggi" ? "warning" : "secondary"}>{priorityConfig[g.priority].label}</Badge></div>
              <p className="mt-1 text-xs text-muted-foreground">{g.code} · {g.opdName} · {muatanConfig[g.domain]?.label ?? g.domain} · {g.period}</p>
              <p className="mt-1 text-xs">Dasar: {g.rule ? priorityBasis[g.rule as GapRule](g.priority) : "Prioritas yang dicatat pada temuan manual."}</p>
            </div>)}
            {(bulkMode === "all" ? importable : selectedImportable).length > 8 && <p className="text-sm text-muted-foreground">{formatNumber((bulkMode === "all" ? importable : selectedImportable).length - 8)} rekomendasi lain ikut dalam import.</p>}
            {!(bulkMode === "all" ? importable : selectedImportable).length && <p className="text-sm text-muted-foreground">Tidak ada rekomendasi yang memenuhi syarat.</p>}
          </div>
          <p className="text-xs text-muted-foreground">Syarat: status terbuka, bukan data contoh, OPD dan sasaran terisi, periode OPD berlaku, serta belum memiliki kegiatan terkait. Prioritas disimpan pada catatan awal kegiatan agar tetap menjadi dasar evaluasi.</p>
          <DialogFooter>
            <Button variant="outline" disabled={bulkPending} onClick={() => setBulkOpen(false)}>Batal</Button>
            <Button variant="teal" loading={bulkPending} disabled={bulkMode === "all" ? !importable.length : !selectedImportable.length} onClick={runBulkImport}>Konfirmasi import</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Reveal>
  );
}

function Presence({ ok }: { ok: boolean }) {
  return <Badge variant={ok ? "success" : "alert"}>{ok ? "Ada" : "Belum"}</Badge>;
}

function Completeness({ value }: { value: number }) {
  const total = chainStages.length;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className={cn("block h-full rounded-full", value === total ? "bg-brand-teal" : value >= 3 ? "bg-brand-yellow" : "bg-brand-orange")} style={{ width: `${(value / total) * 100}%` }} />
      </span>
      <span className="text-xs tabular-nums text-muted-foreground">
        {value}/{total}
      </span>
    </span>
  );
}

function ChainDetailDialog({ period, row, onClose }: { period: string; row: ChainRow; onClose: () => void }) {
  const [detail, setDetail] = useState<{ data?: ChainDetail; error?: string } | null>(null);

  useEffect(() => {
    let active = true;
    chainDetailAction(period, row.code).then((r) => active && setDetail(r.ok ? { data: r.data } : { error: r.error }));
    return () => {
      active = false;
    };
  }, [period, row.code]);

  return (
    <DetailDialog open onOpenChange={(open) => !open && onClose()} eyebrow={row.opdName} title={row.name} meta={<Completeness value={filled(row)} />}>
      {!detail ? (
        <div className="grid gap-3">
          {chainStages.map((s) => (
            <Skeleton key={s} className="h-16" />
          ))}
        </div>
      ) : detail.error ? (
        <EmptyState size="sm" illustration="error" title="Detail belum bisa dimuat" description={detail.error} />
      ) : (
        chainStages.map((s) => {
          const items = detail.data?.[s] ?? [];
          return (
            <DetailSection key={s} title={`${chainLabel[s]} · ${items.length ? formatNumber(items.length) : "belum ada"}`}>
              {items.length ? (
                <ul className="grid gap-1 text-sm">
                  {items.map((it) => (
                    <li key={it.code} className="flex gap-2">
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{it.code}</span>
                      <span>{it.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Presence ok={false} />
              )}
            </DetailSection>
          );
        })
      )}
    </DetailDialog>
  );
}
