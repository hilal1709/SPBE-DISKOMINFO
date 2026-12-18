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
import { StatusBadge, ToneBadge } from "@/components/blocks/status-badge";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ManualGapDialog } from "./manual-gap-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatNumber, percent } from "@/lib/format";
import type { ChainDetail, ChainRow } from "@/lib/gap/chain";
import { filterCoverage, filterFindings, findingProbisStatus, importBlocker } from "@/lib/gap/filters";
import { chainLabel, chainStages, type ChainStage } from "@/lib/gap/rules";
import { unpack, type Packed } from "@/lib/pack";
import { sasaranStrategis, statusLabel, statusOptions, type PeriodOptions } from "@/lib/probis/reference";
import type { GapRecord } from "@/lib/types";
import { gapStatusConfig, highPriorityThreshold, priorityBasis, priorityConfig, priorityKeys, type GapPriority, type GapRule } from "@/lib/gap/rules";
import { muatanConfig } from "@/lib/peta-rencana/muatan";
import { cn } from "@/lib/utils";

type Show = "kurang" | "lengkap" | "semua";
type Loaded = { period: string; rows: ChainRow[]; gaps: GapRecord[]; error?: string };

/** Jumlah domain yang sudah dimiliki probis. */
const filled = (r: ChainRow) => chainStages.filter((s) => r[s]).length;

const priorityOptions = priorityKeys.map((value) => ({ value, label: priorityConfig[value].label }));

/**
 * Gap Analysis: tiap proses bisnis tervalidasi diperiksa apakah sudah punya layanan, data, aplikasi, infrastruktur,
 * dan keamanan tervalidasi (langsung atau lewat rantai). Domain yang belum ada adalah kesenjangannya.
 */
export function GapDashboard({ initial, periods, canExport, canManage, canPropose, lockedOpd }: { initial: { period: string; data: Packed<ChainRow>; gaps: GapRecord[] }; periods: PeriodOptions; canExport: boolean; canManage: boolean; canPropose: boolean; lockedOpd: string | null }) {
  const opd = useOpd();
  const router = useRouter();
  const [period, setPeriod] = useState(initial.period);
  const { changePeriod } = usePeriodChange(setPeriod);
  const [pd, setPd] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [focus, setFocus] = useState<ChainStage | null>(null);
  const [show, setShow] = useState<Show>("kurang");
  const [selected, setSelected] = useState<ChainRow | null>(null);
  const [loaded, setLoaded] = useState<Loaded>(() => ({ period: initial.period, rows: unpack(initial.data), gaps: initial.gaps }));
  const [scanning, setScanning] = useState(false);
  const [selectedGap, setSelectedGap] = useState<GapRecord | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [preview, setPreview] = useState<{ mode: "all" | "selected"; items: GapRecord[] } | null>(null);
  const [sasaran, setSasaran] = useState("");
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
  const rows = useMemo(() => filterCoverage(ready?.rows ?? [], pd, statuses, priorities), [ready, pd, statuses, priorities]);
  const statusByCode = useMemo(() => new Map(ready?.rows.map((r) => [r.code, r.probisStatus])), [ready]);
  const selectedStatus = selectedGap && findingProbisStatus(selectedGap, statusByCode);
  const exportParams = new URLSearchParams({ period });
  for (const code of pd) exportParams.append("opd", code);
  for (const status of statuses) exportParams.append("probisStatus", status);
  for (const priority of priorities) exportParams.append("priority", priority);
  const lacking = useMemo(() => new Map(chainStages.map((s) => [s, rows.filter((r) => !r[s]).length])), [rows]);
  const complete = rows.filter((r) => filled(r) === chainStages.length).length;
  const visible = rows.filter((r) => (focus ? !r[focus] : show === "semua" || (show === "lengkap") === (filled(r) === chainStages.length)));
  const findings = useMemo(() => filterFindings(ready?.gaps ?? [], pd, statuses, priorities, statusByCode), [ready, pd, statuses, priorities, statusByCode]);
  const activeOpds = useMemo(() => new Set(opd.list(period).map((o) => o.code)), [opd, period]);
  const checkedIds = useMemo(() => new Set(bulkSelected), [bulkSelected]);
  const sampleCount = preview?.items.filter((g) => g.isSample).length ?? 0;
  const missingGoals = preview?.items.filter((g) => !g.sasaran?.trim()).length ?? 0;
  const openBulkPreview = (mode: "all" | "selected", items: GapRecord[]) => {
    setSasaran("");
    setPreview({ mode, items });
  };
  const reloadGaps = async () => {
    const fresh = await gapRecordsAction(period);
    if (!fresh.ok) {
      toast.error("Daftar belum diperbarui. Muat ulang halaman.");
      return;
    }
    setLoaded((current) => current.period === period ? { ...current, gaps: fresh.data } : current);
    return fresh.data;
  };
  const runBulkImport = async () => {
    if (!preview || bulkPending || (missingGoals && !sasaran)) return;
    setBulkPending(true);
    try {
      const result = await bulkImportGapsAction({ period, mode: preview.mode, ids: preview.items.map((g) => g.id), sasaran: sasaran || undefined });
      if (!result.ok) return void toast.error(result.error);
      setPreview(null);
      setBulkSelected([]);
      await reloadGaps();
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
          { label: "Periode", required: true, options: periods.periods, value: period, onChange: (v) => (changePeriod(v), setFocus(null), setBulkSelected([])) },
          { label: "Perangkat Daerah", wide: true, multiple: true, searchable: true, options: opd.all(period).map((p) => ({ value: p.code, label: p.name })), values: pd, onValuesChange: setPd },
          { label: "Status probis", multiple: true, options: statusOptions, values: statuses, onValuesChange: (v) => { setStatuses(v); setFocus(null); } },
          { label: "Prioritas", multiple: true, options: priorityOptions, values: priorities, onValuesChange: (v) => { setPriorities(v); setFocus(null); setShow("kurang"); } },
        ]}
        actions={
            <div className="flex flex-wrap gap-2">
            {canManage && <Button variant="outline" disabled={!ready || !!ready.error || scanning} onClick={() => setManualOpen(true)}>Tambah temuan manual</Button>}
            {canManage && <Button variant="teal" loading={scanning || undefined} onClick={scan}>Pindai gap</Button>}
            {canExport && (
            <Button asChild variant="outline">
              <a href={`/api/export/gap?${exportParams}`}>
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
          {ready.rows.length ? (
            <EmptyState illustration="gap-bridge" title="Tidak ada proses bisnis yang cocok" description="Ubah filter OPD, status probis, atau prioritas." />
          ) : (
            <EmptyState illustration="gap-bridge" title="Belum ada proses bisnis tervalidasi" description="Kelengkapan dihitung dari proses bisnis yang sudah tervalidasi pada periode ini." />
          )}
        </Card>
      ) : (
        <>
          <Card data-reveal className="gap-4">
            <CardHeader>
              <CardTitle as="h2" className="section-title">Kelengkapan proses bisnis</CardTitle>
              <CardDescription>Pilih petak untuk menyaring proses bisnis. Jika {highPriorityThreshold} domain atau lebih belum terpenuhi, semua temuan probis tersebut berprioritas tinggi.</CardDescription>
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
            searchText={(r) => `${r.code} ${r.name} ${r.opdName} ${statusLabel[r.probisStatus]}`}
            searchPlaceholder="Cari proses bisnis, PD, atau status"
            resetPageKey={`${period}:${focus}:${show}:${pd.join()}:${statuses.join()}:${priorities.join()}`}
            onRowClick={setSelected}
            pageSize={20}
            minWidth={1110}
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
              { header: "Status probis", sortValue: (r) => statusLabel[r.probisStatus], cell: (r) => <StatusBadge status={statusLabel[r.probisStatus]} /> },
              { header: "Prioritas", sortValue: (r) => r.priority ? priorityKeys.indexOf(r.priority) : priorityKeys.length, cell: (r) => r.priority ? <PriorityBadge priority={r.priority} /> : "—" },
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
        </>
      )}
      {ready && !ready.error && (
          <DataTable
            title={`Temuan gap · ${formatNumber(findings.length)}`}
            description={statuses.length ? "Daftar ini hanya menampilkan temuan probis sesuai filter. Pemindaian tetap mencakup semua status pada periode ini." : "Pemindaian memeriksa lima domain untuk setiap probis tervalidasi, termasuk AS-IS, Upgrade, dan Baru."}
            rows={findings}
            rowId={(g) => g.id}
            searchText={(g) => `${g.code} ${g.subjectName} ${g.opdName ?? ""} ${g.rekomendasi} ${g.rule ? "" : "Manual"} ${g.isSample ? "Data contoh" : ""}`}
            searchPlaceholder="Cari temuan atau rekomendasi"
            resetPageKey={`${period}:${pd.join()}:${statuses.join()}:${priorities.join()}`}
            pageSize={10}
            minWidth={850}
            onRowClick={setSelectedGap}
            actions={canPropose ? (matched) => {
              const eligible = matched.filter((g) => !importBlocker(g, activeOpds));
              const picked = eligible.filter((g) => checkedIds.has(g.id));
              return <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" disabled={!picked.length || scanning} onClick={() => openBulkPreview("selected", picked)}>Impor pilihan ({formatNumber(picked.length)})</Button>
                <Button variant="teal" disabled={!eligible.length || scanning} onClick={() => openBulkPreview("all", eligible)}>Impor semua ({formatNumber(eligible.length)})</Button>
              </div>;
            } : <span className="text-xs text-muted-foreground">Hanya baca untuk akun dan periode ini.</span>}
            columns={[
              ...(canPropose ? [{ header: "Pilih", className: "w-12", cell: (g: GapRecord) => {
                const blocker = importBlocker(g, activeOpds);
                return <span className="inline-flex p-1" onClick={(e) => e.stopPropagation()} title={blocker ?? undefined}>
                  <Checkbox aria-label={`Pilih ${g.code} untuk impor${blocker ? ", " + blocker : ""}`} disabled={!!blocker}
                    checked={!blocker && checkedIds.has(g.id)}
                    onCheckedChange={(checked) => setBulkSelected((current) => checked === true ? [...current, g.id] : current.filter((id) => id !== g.id))} />
                </span>;
              } }] : []),
              { header: "Temuan", sortValue: (g) => g.subjectName, cell: (g) => {
                const status = findingProbisStatus(g, statusByCode);
                const blocker = canPropose && g.status === "terbuka" && importBlocker(g, activeOpds);
                return <span className="grid gap-1">
                  <span><b>{g.subjectName}</b>{!g.rule && <Badge variant="info" className="ml-2">Manual</Badge>}{g.isSample && <Badge variant="muted" className="ml-2">Data contoh</Badge>}</span>
                  <span className="text-xs text-muted-foreground">{g.code} · {g.opdName ?? "Lintas OPD"}{status && ` · Probis ${statusLabel[status]}`}</span>
                  {blocker && <span className="text-xs text-muted-foreground">{blocker}. Buka detail untuk usulan satuan.</span>}
                </span>;
              } },
              { header: "Domain", sortValue: (g) => g.domain, cell: (g) => muatanConfig[g.domain]?.label ?? g.domain },
              { header: "Prioritas", sortValue: (g) => priorityKeys.indexOf(g.priority), cell: (g) => <PriorityBadge priority={g.priority} /> },
              { header: "Status gap", sortValue: (g) => g.status, cell: (g) => <Badge variant={g.status === "ditindaklanjuti" ? "success" : "muted"}>{gapStatusConfig[g.status].label}</Badge> },
              { header: "Peta Rencana", cell: (g) => g.roadmapCode ?? "Belum diusulkan" },
            ]}
          />
      )}

      {manualOpen && <ManualGapDialog
        period={period} lockedOpd={lockedOpd}
        initialOpd={pd.length === 1 && activeOpds.has(pd[0]) ? pd[0] : undefined}
        initialPriority={priorityOptions.find((o) => priorities.length === 1 && priorities[0] === o.value)?.value}
        onClose={() => setManualOpen(false)}
        onSaved={async (id) => {
          setManualOpen(false);
          toast.success("Temuan manual tersimpan");
          const saved = (await reloadGaps())?.find((g) => g.id === id);
          if (saved) {
            setStatuses([]);
            if (pd.length && (!saved.opdCode || !pd.includes(saved.opdCode))) setPd([]);
            if (priorities.length && !priorities.includes(saved.priority)) setPriorities([]);
            setSelectedGap(saved);
          }
        }}
      />}
      {selected && <ChainDetailDialog period={period} row={selected} onClose={() => setSelected(null)} />}
      {selectedGap && <DetailDialog open title={selectedGap.subjectName} eyebrow={selectedGap.code} onOpenChange={(open) => !open && setSelectedGap(null)} meta={<PriorityBadge priority={selectedGap.priority} />}>
        {selectedGap.isSample && <p className="text-sm">Temuan ini tetap berstatus data contoh di Peta Rencana.</p>}
        {selectedStatus && <DetailSection title="Status probis"><StatusBadge status={statusLabel[selectedStatus]} /></DetailSection>}
        <DetailSection title="Kondisi saat ini">{selectedGap.asIs}</DetailSection>
        <DetailSection title="Target">{selectedGap.target}</DetailSection>
        <DetailSection title="Rekomendasi">{selectedGap.rekomendasi}</DetailSection>
        {selectedGap.rule && <DetailSection title="Dasar prioritas">{priorityBasis[selectedGap.rule as GapRule](selectedGap.priority)}</DetailSection>}
        <DetailSection title="Status gap">{gapStatusConfig[selectedGap.status].label}{selectedGap.note ? ` · ${selectedGap.note}` : ""}</DetailSection>
        {selectedGap.roadmapCode && <DetailSection title="Peta Rencana">{selectedGap.roadmapCode} · {selectedGap.roadmapStatus}</DetailSection>}
        {canPropose && selectedGap.status === "terbuka" && <Button asChild><Link href={`/cms/peta-rencana/baru?gap=${encodeURIComponent(selectedGap.id)}`}>Jadikan usulan Peta Rencana</Link></Button>}
        {canPropose && selectedGap.status === "diusulkan" && selectedGap.roadmapId && <div className="flex flex-wrap gap-2">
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
      {preview && <Dialog open onOpenChange={(open) => { if (!open && !bulkPending) setPreview(null); }}>
        <DialogContent className="sm:max-w-2xl" showCloseButton={!bulkPending}>
          <DialogHeader>
            <DialogTitle>{preview.mode === "all" ? "Impor semua hasil ke Peta Rencana" : "Impor pilihan ke Peta Rencana"}</DialogTitle>
            <DialogDescription>
              {formatNumber(preview.items.length)} temuan periode {period} akan menjadi kegiatan berstatus Direncanakan.
              {preview.mode === "all" && " Impor mencakup semua halaman yang sesuai filter dan pencarian."}
            </DialogDescription>
          </DialogHeader>
          {sampleCount > 0 && <p className="text-sm"><b>{formatNumber(sampleCount)} data contoh</b> tetap ditandai sebagai contoh dan dapat tampil di Peta Rencana publik.</p>}
          {missingGoals > 0 && <Field>
            <FieldLabel htmlFor="import-sasaran">Sasaran strategis untuk {formatNumber(missingGoals)} temuan tanpa sasaran</FieldLabel>
            <Select value={sasaran} onValueChange={setSasaran} disabled={bulkPending}>
              <SelectTrigger id="import-sasaran" className="w-full"><SelectValue placeholder="Pilih sasaran sebelum mengimpor" /></SelectTrigger>
              <SelectContent>{sasaranStrategis.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </Field>}
          <div className="grid gap-2">
            {preview.items.slice(0, 8).map((g) => <div key={g.id} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{g.rekomendasi}</span><PriorityBadge priority={g.priority} /></div>
              <p className="mt-1 text-xs text-muted-foreground">{g.code} · {g.opdName} · {muatanConfig[g.domain]?.label ?? g.domain}{g.isSample && " · Data contoh"}</p>
              <p className="mt-1 text-xs">{g.rule ? priorityBasis[g.rule as GapRule](g.priority) : "Prioritas yang dicatat pada temuan manual."}</p>
            </div>)}
            {preview.items.length > 8 && <p className="text-sm text-muted-foreground">{formatNumber(preview.items.length - 8)} rekomendasi lain ikut diimpor.</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={bulkPending} onClick={() => setPreview(null)}>Batal</Button>
            <Button variant="teal" loading={bulkPending} disabled={missingGoals > 0 && !sasaran} onClick={runBulkImport}>Konfirmasi impor</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </Reveal>
  );
}

function PriorityBadge({ priority }: { priority: GapPriority }) {
  const { tone, label } = priorityConfig[priority];
  return <ToneBadge tone={tone}>{label}</ToneBadge>;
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
    <DetailDialog open onOpenChange={(open) => !open && onClose()} eyebrow={row.opdName} title={row.name} meta={<><StatusBadge status={statusLabel[row.probisStatus]} />{row.priority && <PriorityBadge priority={row.priority} />}<Completeness value={filled(row)} /></>}>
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
