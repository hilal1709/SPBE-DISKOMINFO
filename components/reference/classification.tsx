"use client";

import { useState } from "react";
import { RabPicker } from "@/components/blocks/rab-picker";
import { RefPicker, type RefLabels } from "@/components/blocks/ref-picker";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RefContext } from "./ref-context";
import type { ReferenceFields } from "@/lib/reference/selection";

const NONE = "__none";

/** Satu jalur perubahan untuk pencarian, pilihan turunan, saran AI, dan periode. */
export function useReferenceForm<K extends string, V extends Record<K, string> & { period: string }>(
  keys: ReferenceFields<K>,
  { forPeriod }: RefContext,
  initial: () => V,
  labels?: RefLabels,
) {
  const { base, l4, l5, leafL2 } = keys;
  const ref = labels?.ref ?? "RAB";
  const [original] = useState(initial);
  const [restored] = useState(() => keys.restore(forPeriod(original.period), original));
  const [values, setValues] = useState<V>(() => ({ ...original, ...restored }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<{ run: () => void; submit: boolean } | null>(null);
  const index = forPeriod(values.period);
  const removed = [l4, l5].filter((key) => original[key] && !restored[key]);

  const change = (choice: Record<K, string>, period = values.period) => {
    setValues((v) => ({ ...v, ...choice, period }));
    setErrors((e) => ({ ...e, [base]: "", [l4]: "", [l5]: "", period: period === values.period ? e.period : "" }));
  };
  const select = (code: string | null) => change(keys.select(index, code));
  const changePeriod = (period: string) => {
    const next = forPeriod(period);
    const valid = keys.restore(next, values);
    const code = valid[l5] || valid[l4] || valid[base];
    change(next === index ? valid : keys.select(next, code), period);
  };
  const confirmRemoval = (submit: boolean, run: () => void) => {
    if (removed.length) setPending({ run, submit });
    else run();
  };

  const picker = { id: base, value: values[l5] || values[l4] || values[base] || null, onChange: select, invalid: !!errors[base] };
  const fields = (
    <FieldGroup>
      <Field data-field={base} data-invalid={!!errors[base] || undefined} className="rounded-lg">
        <FieldLabel htmlFor={base}>{ref}</FieldLabel>
        {labels ? (
          <RefPicker key={values.period} index={index} labels={labels} leafL2={leafL2} {...picker} />
        ) : (
          <RabPicker key={values.period} period={values.period} {...picker} />
        )}
        <FieldError>{errors[base]}</FieldError>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        {[l4, l5].map((key) => {
          const level = key === l4 ? 4 : 5;
          const options = index.children(values[key === l4 ? base : l4], true).filter((n) => n.level === level);
          return (
            <Field key={key} data-field={key} data-invalid={!!errors[key] || undefined} className="rounded-lg">
              <FieldLabel htmlFor={key}>
                {ref} Level {level} <span className="font-normal text-muted-foreground">(opsional)</span>
              </FieldLabel>
              <Select disabled={!options.length} value={values[key] || NONE} onValueChange={(code) => {
                // Radix mengirim nilai kosong sesaat ketika daftar opsi berganti.
                if (!code) return;
                if (code === NONE) change(keys.write(values[base], key === l5 ? values[l4] : ""));
                else select(code);
              }}>
                <SelectTrigger id={key} className="h-auto min-h-9 w-full text-left whitespace-normal disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100" aria-invalid={!!errors[key] || undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{options.length ? "Tidak diisi" : "Referensi belum tersedia"}</SelectItem>
                  {options.map((n) => (
                    <SelectItem key={n.code} value={n.code} className="whitespace-normal">
                      <span className="text-xs text-muted-foreground tabular-nums">{n.code}</span> {n.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{errors[key]}</FieldError>
            </Field>
          );
        })}
      </div>
    </FieldGroup>
  );
  const confirmation = (
    <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus isian {ref} lama?</AlertDialogTitle>
          <AlertDialogDescription>
            Isian berikut tidak sesuai dengan referensi yang berlaku dan akan dihapus saat perubahan berhasil disimpan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="max-h-40 overflow-y-auto text-sm wrap-anywhere">
          {removed.map((key) => <li key={key}><strong>Level {key === l4 ? 4 : 5}</strong> — {original[key]}</li>)}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => pending?.run()}>
            {pending?.submit ? "Hapus dan ajukan" : "Hapus dan simpan"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { values, setValues, errors, setErrors, index, select, changePeriod, fields, confirmation, confirmRemoval };
}
