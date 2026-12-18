"use client";

import { useOpd } from "@/components/opd/opd-context";
import { Field, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = {
  label: string;
  value: string;
  period: string;
  locked: boolean;
  onChange: (value: string) => void;
  error?: string;
};

export function RecordOpdField({ label, value, period, locked, onChange, error }: Props) {
  const opd = useOpd();
  return (
    <Field data-field="opd" data-invalid={!!error || undefined}>
      {locked ? (
        <>
          <FieldTitle>{label}</FieldTitle>
          <p className="text-sm wrap-anywhere">{opd.name(value, period)}</p>
        </>
      ) : (
        <>
          <FieldLabel htmlFor="opd">{label}</FieldLabel>
          <Select value={value || undefined} onValueChange={onChange}>
            <SelectTrigger id="opd" className="w-full" aria-invalid={!!error || undefined}>
              <SelectValue placeholder="Pilih Perangkat Daerah" />
            </SelectTrigger>
            <SelectContent>
              {opd.list(period, value).map((pd) => (
                <SelectItem key={pd.code} value={pd.code}>{pd.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
      <FieldError>{error}</FieldError>
    </Field>
  );
}
