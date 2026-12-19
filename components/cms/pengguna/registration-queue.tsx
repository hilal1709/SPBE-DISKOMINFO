"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { reviewRegistration } from "@/app/cms/pengaturan/actions";
import { DataTable } from "@/components/blocks/data-table";
import { DetailDialog, DetailField } from "@/components/blocks/detail-dialog";
import { EmptyState } from "@/components/blocks/empty-state";
import { StatusTabs } from "@/components/cms/status-tabs";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AccountRequest } from "@/lib/pengguna/registration-repo";
import type { RoleInfo } from "@/lib/roles";

const tabs = [
  { value: "submitted", label: "Menunggu" },
  { value: "approved", label: "Disetujui" },
  { value: "rejected", label: "Ditolak" },
];
const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export function RegistrationQueue({ requests, roles, assignable }: { requests: AccountRequest[]; roles: RoleInfo[]; assignable: RoleInfo[] }) {
  const [status, setStatus] = useState("submitted");
  const [selected, setSelected] = useState<string>();
  const rows = requests.filter((r) => r.status === status);
  const current = rows.find((r) => r.id === selected);
  return (
    <Reveal className="grid gap-4">
      <StatusTabs tabs={tabs} counts={new Map(tabs.map((t) => [t.value, requests.filter((r) => r.status === t.value).length]))}
        value={status} onChange={setStatus} />
      {!rows.length ? (
        <Card><EmptyState title={status === "submitted" ? "Tidak ada pengajuan yang menunggu" : "Belum ada pengajuan di sini"}
          description={status === "submitted" ? "Pengajuan muncul setelah pendaftar memverifikasi email." : undefined} /></Card>
      ) : (
        <DataTable title="Pendaftar" rows={rows} rowId={(r) => r.id} pageSize={20} minWidth={740}
          searchPlaceholder="Cari nama, email, atau OPD" searchText={(r) => [r.name, r.email, r.opd, r.jobTitle].join(" ")}
          onRowClick={(r) => setSelected(r.id)}
          columns={[
            { header: "Nama", sortValue: (r) => r.name, cell: (r) => <div className="grid gap-1"><strong>{r.name}</strong><span className="text-xs text-muted-foreground">{r.email}</span></div> },
            { header: "Perangkat Daerah", sortValue: (r) => r.opd, cell: (r) => r.opd },
            { header: "Jabatan", cell: (r) => r.jobTitle },
            { header: "Diajukan (WIB)", sortValue: (r) => r.verifiedAt, cell: (r) => date.format(new Date(r.verifiedAt)) },
            { header: "Aksi", cell: (r) => (
              <Button variant="outline" size="sm" onClick={() => setSelected(r.id)}>{status === "submitted" ? "Tinjau" : "Detail"}</Button>
            ) },
          ]} />
      )}
      {current && <Review key={current.id} row={current} roles={roles} assignable={assignable} close={() => setSelected(undefined)} />}
    </Reveal>
  );
}

function Review({ row, roles, assignable, close }: { row: AccountRequest; roles: RoleInfo[]; assignable: RoleInfo[]; close: () => void }) {
  const [role, setRole] = useState(assignable.find((r) => r.key === "operator_opd")?.key ?? assignable[0]?.key ?? "");
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const reviewing = row.status === "submitted";
  const decide = () => start(async () => {
    const result = await reviewRegistration(reject
      ? { id: row.id, decision: "reject", reason }
      : { id: row.id, decision: "approve", role });
    if (!result.ok) return void toast.error(result.error);
    close();
    const message = reject ? "Pengajuan ditolak" : "Akun berhasil diaktifkan";
    if (result.data.notified) toast.success(message, { description: "Pemberitahuan sudah dikirim lewat email." });
    else toast.warning(message, { description: "Email gagal dikirim. Beri tahu pendaftar secara langsung." });
  });

  return (
    <DetailDialog open onOpenChange={(open) => { if (!open && !pending) close(); }}
      title={row.name} description={row.email}
      footer={reviewing ? <>
        <Button variant="outline" disabled={pending} onClick={() => setReject(!reject)}>{reject ? "Kembali" : "Tolak pengajuan"}</Button>
        <Button variant={reject ? "destructive" : "default"} loading={pending} disabled={reject ? !reason.trim() : !role} onClick={decide}>
          {reject ? "Konfirmasi penolakan" : "Setujui dan aktifkan"}
        </Button>
      </> : undefined}>
      <DetailField label="Perangkat Daerah" value={row.opd} />
      <DetailField label="Jabatan" value={row.jobTitle} />
      <div className="grid gap-3 sm:grid-cols-2">
        <DetailField label="NIP" value={row.nip ?? "Tidak diisi"} />
        <DetailField label="WhatsApp" value={row.phone} />
      </div>
      {reviewing ? reject ? (
        <Field>
          <FieldLabel htmlFor="reason">Alasan penolakan untuk pendaftar</FieldLabel>
          <Textarea id="reason" maxLength={500} value={reason} disabled={pending} onChange={(e) => setReason(e.target.value)} />
        </Field>
      ) : (
        <Field>
          <FieldLabel htmlFor="role">Peran setelah disetujui</FieldLabel>
          <Select value={role} onValueChange={setRole} disabled={pending || !assignable.length}>
            <SelectTrigger id="role" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{assignable.map((r) => <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>)}</SelectContent>
          </Select>
          {!assignable.length && <p className="text-sm text-muted-foreground">Tidak ada peran yang dapat Anda berikan. Hubungi Superadmin untuk menyetujui pengajuan.</p>}
        </Field>
      ) : <>
        <DetailField label="Ditinjau oleh" value={row.reviewer} />
        {row.reason ? <DetailField label="Alasan penolakan" value={row.reason} /> :
          <DetailField label="Peran" value={roles.find((r) => r.key === row.role)?.label ?? row.role} />}
      </>}
    </DetailDialog>
  );
}
