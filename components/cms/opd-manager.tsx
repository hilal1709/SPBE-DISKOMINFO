"use client";
import { usePeriodChange } from "@/components/cms/use-period-change";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { createOpd, mergeOpdPeriod, removeOpdPeriod, saveOpdPeriod } from "@/app/cms/actions";
import { DataTable } from "@/components/blocks/data-table";
import { Icon } from "@/components/icon";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format";
import type { OpdHistoryRow, OpdPeriodRow } from "@/lib/opd/repo";

type PeriodRef = { id: string; name: string; active: boolean };
type Editing = { id: string | null; code: string; name: string; active: boolean; records: number };

/** Nama dan keberlakuan Perangkat Daerah per periode arsitektur (SOTK berubah antarperiode). */
export function OpdManager({ periods, period, rows, history }: { periods: PeriodRef[]; period: PeriodRef; rows: OpdPeriodRow[]; history: OpdHistoryRow[] }) {
  const router = useRouter();
  const { changePeriod } = usePeriodChange((name) => router.replace(`/cms/pengaturan/opd?periode=${encodeURIComponent(name)}`));
  const [editing, setEditing] = useState<Editing | null>(null);
  const [mergeTarget, setMergeTarget] = useState("");
  const [confirmMerge, setConfirmMerge] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pending, start] = useTransition();
  const isNew = editing?.id === null;

  const save = () => {
    if (!editing) return;
    start(async () => {
      const result = editing.id ? await saveOpdPeriod(period.id, editing.id, editing.name, editing.active) : await createOpd(period.id, editing.code, editing.name);
      if (!result.ok) return void toast.error(result.error);
      toast.success(isNew ? `${editing.name} ditambahkan` : `${editing.name} disimpan`, { description: `Periode ${period.name}` });
      setEditing(null);
      router.refresh();
    });
  };

  const merge = () => {
    if (!editing?.id || !mergeTarget) return;
    start(async () => {
      const result = await mergeOpdPeriod(period.id, editing.id!, mergeTarget);
      if (!result.ok) return void toast.error(result.error);
      const count = Object.values(result.data.moved).reduce((sum, n) => sum + n, 0);
      toast.success(`${result.data.source} digabung ke ${result.data.target}`, { description: `${formatNumber(count)} record tetap tersimpan; periode historis lain tidak berubah.` });
      setConfirmMerge(false);
      setEditing(null);
      setMergeTarget("");
      router.refresh();
    });
  };

  const remove = () => {
    if (!editing?.id) return;
    start(async () => {
      const result = await removeOpdPeriod(period.id, editing.id!);
      if (!result.ok) return void toast.error(result.error);
      setConfirmRemove(false);
      setEditing(null);
      router.refresh();
      toast.success("OPD dihapus dari periode", { description: `${formatNumber(result.data.records)} isian historis tetap dipertahankan.` });
    });
  };

  return (
    <Reveal className="grid gap-4">
      <DataTable
        title={`${formatNumber(rows.filter((r) => r.active).length)} berlaku`}
        rows={rows}
        rowId={(r) => r.id}
        searchText={(r) => `${r.code} ${r.name}`}
        searchPlaceholder="Cari nama atau kode"
        onRowClick={(r) => setEditing({ ...r })}
        pageSize={40}
        minWidth={640}
        actions={
          <>
            <Select disabled={periods.length === 1} value={period.id} onValueChange={(id) => changePeriod(periods.find((p) => p.id === id)!.name)}>
              <SelectTrigger className="w-40" aria-label="Periode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}{p.active ? " · aktif" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="teal" onClick={() => setEditing({ id: null, code: "", name: "", active: true, records: 0 })}>
              <Icon icon={Add01Icon} size={16} />
              Tambah
            </Button>
          </>
        }
        columns={[
          { header: "Kode", className: "whitespace-nowrap", sortValue: (r) => r.code, cell: (r) => <span className="text-muted-foreground tabular-nums">{r.code}</span> },
          { header: "Nama pada periode ini", sortValue: (r) => r.name, cell: (r) => <span className="font-semibold">{r.name}</span> },
          { header: "Status", sortValue: (r) => Number(r.active), cell: (r) => <Badge variant={r.active ? "success" : "muted"}>{r.active ? "Berlaku" : "Tidak berlaku"}</Badge> },
          { header: "Isian", className: "text-right", sortValue: (r) => r.records, cell: (r) => <span className="tabular-nums">{formatNumber(r.records)}</span> },
        ]}
      />

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isNew ? "Tambah Perangkat Daerah" : editing?.code}</DialogTitle>
            <DialogDescription>Periode {period.name}. Periode lain tidak berubah.</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-4">
              {isNew && (
                <Field>
                  <FieldLabel htmlFor="opd-code">Kode</FieldLabel>
                  <Input id="opd-code" value={editing.code} maxLength={20} autoCapitalize="characters" onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
                  <FieldDescription>Huruf kapital dan angka, tidak dapat diubah setelah disimpan.</FieldDescription>
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="opd-name">Nama</FieldLabel>
                <Textarea
                  id="opd-name"
                  rows={2}
                  className="min-h-9"
                  value={editing.name}
                  maxLength={160}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value.replace(/\n/g, " ") })}
                />
              </Field>
              {!isNew && (
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox className="mt-0.5" checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v === true })} />
                  <span>
                    Berlaku pada periode ini
                    {!editing.active && editing.records > 0 && (
                      <span className="block text-xs text-muted-foreground">{formatNumber(editing.records)} isian tetap tersimpan; OPD ini hanya tidak bisa dipilih untuk isian baru.</span>
                    )}
                  </span>
                </label>
              )}
              {!isNew && rows.some((r) => r.id !== editing.id && r.active) && (
                <div className="grid gap-2 border-t pt-4">
                  <Field>
                    <FieldLabel htmlFor="opd-merge-target">Gabungkan ke OPD</FieldLabel>
                    <Select value={mergeTarget} onValueChange={setMergeTarget}>
                      <SelectTrigger id="opd-merge-target"><SelectValue placeholder="Pilih OPD tujuan" /></SelectTrigger>
                      <SelectContent>{rows.filter((r) => r.id !== editing.id && r.active).map((r) => <SelectItem key={r.id} value={r.id}>{r.code} · {r.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <FieldDescription>Record periode ini dialihkan; record dan riwayat tetap ada. Periode sebelumnya tidak berubah.</FieldDescription>
                  </Field>
                  <Button type="button" variant="outline" className="justify-self-start" disabled={!mergeTarget || pending} onClick={() => setConfirmMerge(true)}>Gabungkan OPD</Button>
                </div>
              )}
              {!isNew && editing.active && <Button type="button" variant="destructive" className="justify-self-start" disabled={pending} onClick={() => setConfirmRemove(true)}>Hapus dari periode ini</Button>}
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
            <Button loading={pending} disabled={!editing?.name.trim() || (isNew && editing.code.length < 2)} onClick={save}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmMerge} onOpenChange={setConfirmMerge}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gabungkan OPD pada periode {period.name}?</AlertDialogTitle>
            <AlertDialogDescription>Semua isian OPD ini pada periode tersebut akan berpindah ke OPD tujuan. ID record dan histori verifikasi dipertahankan, dan OPD sumber ditandai tidak berlaku.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={merge}>Gabungkan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {editing?.name} dari periode {period.name}?</AlertDialogTitle>
            <AlertDialogDescription>OPD akan dinonaktifkan untuk periode ini. {formatNumber(editing?.records ?? 0)} isian, relasi, dan histori tetap ada; periode lain tidak berubah.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={remove}>Hapus dari periode</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DataTable
        title="Histori perubahan"
        rows={history}
        rowId={(row) => row.id}
        searchText={(row) => `${row.code} ${row.name} ${row.actor} ${row.event} ${row.note}`}
        searchPlaceholder="Cari histori"
        pageSize={10}
        minWidth={760}
        columns={[
          { header: "Waktu", sortValue: (row) => row.createdAt, cell: (row) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.createdAt)) },
          { header: "Aksi", sortValue: (row) => row.event, cell: (row) => row.event.replaceAll("opd_", "").replaceAll("_", " ") },
          { header: "OPD", sortValue: (row) => row.code, cell: (row) => <span><b>{row.code}</b><span className="block text-xs text-muted-foreground">{row.name}</span></span> },
          { header: "Perubahan", cell: (row) => row.note.replace(/^\[opd_period:[^\]]+\] /, "") },
          { header: "Pelaksana", cell: (row) => row.actor },
        ]}
      />
    </Reveal>
  );
}
