"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveGapAction } from "@/app/cms/gap-analysis/actions";
import { useOpd } from "@/components/opd/opd-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { priorityConfig, priorityKeys, type GapPriority } from "@/lib/gap/rules";
import { defaultMuatan, type DefaultMuatan } from "@/lib/peta-rencana/muatan";
import { sasaranStrategis } from "@/lib/probis/reference";

type Props = {
  period: string;
  lockedOpd: string | null;
  initialOpd?: string;
  initialPriority?: GapPriority;
  onClose: () => void;
  onSaved: (id: string) => Promise<void>;
};

export function ManualGapDialog({ period, lockedOpd, initialOpd, initialPriority, onClose, onSaved }: Props) {
  const book = useOpd();
  const [opd, setOpd] = useState(lockedOpd ?? initialOpd ?? "");
  const [domain, setDomain] = useState<DefaultMuatan | "">("");
  const [priority, setPriority] = useState<GapPriority>(initialPriority ?? "sedang");
  const [sasaran, setSasaran] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startSaving] = useTransition();
  const submit = (form: FormData) => {
    if (!domain) return setErrors({ domain: "Pilih domain temuan." });
    if (!opd) return setErrors({ opd: "Pilih satu OPD atau Lintas OPD." });
    const value = (key: string) => String(form.get(key) ?? "").trim();
    startSaving(async () => {
      const result = await saveGapAction({
        period, domain, priority, opd: opd === "__all" ? "" : opd, sasaran,
        subjectName: value("subjectName"), asIs: value("asIs"), target: value("target"), rekomendasi: value("rekomendasi"),
      }, {});
      if (!result.ok) {
        setErrors(result.fields ?? {});
        toast.error(result.error);
        return;
      }
      await onSaved(result.data.id);
    });
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent className="sm:max-w-2xl" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Tambah temuan manual</DialogTitle>
          <DialogDescription>Periode {period}. Pilih satu OPD agar temuan dapat diimpor massal ke Peta Rencana.</DialogDescription>
        </DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
          <Field>
            <FieldLabel htmlFor="gap-name">Objek temuan</FieldLabel>
            <Input id="gap-name" name="subjectName" placeholder="Misalnya, kompetensi pengelola SPBE" required minLength={3} maxLength={250} />
            <FieldError>{errors.subjectName}</FieldError>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="gap-domain">Domain</FieldLabel>
              <Select value={domain} onValueChange={(v) => setDomain(v as DefaultMuatan)} required>
                <SelectTrigger id="gap-domain" className="w-full"><SelectValue placeholder="Pilih domain" /></SelectTrigger>
                <SelectContent>{defaultMuatan.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}</SelectContent>
              </Select>
              <FieldError>{errors.domain}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="gap-priority">Prioritas</FieldLabel>
              <Select value={priority} onValueChange={(v) => setPriority(v as GapPriority)}>
                <SelectTrigger id="gap-priority" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{priorityKeys.map((p) => <SelectItem key={p} value={p}>{priorityConfig[p].label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="gap-opd">Perangkat Daerah</FieldLabel>
            <Select value={opd} onValueChange={setOpd} disabled={!!lockedOpd} required>
              <SelectTrigger id="gap-opd" className="w-full"><SelectValue placeholder="Pilih OPD" /></SelectTrigger>
              <SelectContent>
                {!lockedOpd && <SelectItem value="__all">Lintas OPD</SelectItem>}
                {book.list(period).map((o) => <SelectItem key={o.code} value={o.code}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <FieldError>{errors.opd}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="gap-sasaran">Sasaran strategis (opsional)</FieldLabel>
            <Select value={sasaran} onValueChange={setSasaran}>
              <SelectTrigger id="gap-sasaran" className="w-full"><SelectValue placeholder="Bisa dilengkapi saat impor" /></SelectTrigger>
              <SelectContent>{sasaranStrategis.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <FieldError>{errors.sasaran}</FieldError>
          </Field>
          {([["asIs", "Kondisi saat ini", 1000], ["target", "Kondisi target", 500], ["rekomendasi", "Rekomendasi kegiatan", 250]] as const).map(([key, label, max]) => (
            <Field key={key}>
              <FieldLabel htmlFor={`gap-${key}`}>{label}</FieldLabel>
              <Textarea id={`gap-${key}`} name={key} rows={2} required minLength={3} maxLength={max} />
              <FieldError>{errors[key]}</FieldError>
            </Field>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Batal</Button>
            <Button type="submit" loading={pending}>Simpan temuan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
