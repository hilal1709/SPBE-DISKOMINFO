"use client";
import { BarChart } from "@/components/charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { countBy } from "@/lib/layanan/query";
import { metodeOptions, targetOptions, type Metode } from "@/lib/layanan/reference";
import type { Layanan } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Warna seri sama dengan rincian metode di kartu digitalisasi. */
const metodeColor: Record<Metode, string> = { elektronik: "--brand-teal", hybrid: "--brand-yellow", tatap_muka: "--brand-orange" };

/** Batang bertumpuk Target × Metode layanan. Klik segmen untuk memfilter pasangan target dan metode. */
export function TargetMetodeCard({
  rows,
  target,
  metode,
  onSelect,
  className,
}: {
  rows: Layanan[];
  /** Target & metode yang sedang difilter. */
  target: string[];
  metode: string[];
  onSelect: (target: string, metode: string) => void;
  className?: string;
}) {
  const selected = targetOptions.flatMap((t, label) => metodeOptions.flatMap((m, series) => (target.includes(t.value) && metode.includes(m.value) ? [{ label, series }] : [])));

  return (
    <Card data-reveal className={cn("gap-3", className)}>
      <CardHeader>
        <CardTitle as="h2" className="section-title">Target × metode layanan</CardTitle>
        <CardDescription>Satu layanan dihitung di setiap target yang dipilih.</CardDescription>
      </CardHeader>
      <CardContent className="min-h-72 flex-1">
        <BarChart
          horizontal
          stacked
          labels={targetOptions.map((t) => t.label)}
          series={metodeOptions.map((m) => {
            const counts = countBy(rows.filter((l) => l.metode === m.value), "target");
            return { label: m.label, data: targetOptions.map((t) => counts.get(t.value) ?? 0), color: metodeColor[m.value] };
          })}
          selected={selected}
          onSelect={(label, series) => onSelect(targetOptions[label]!.value, metodeOptions[series]!.value)}
        />
      </CardContent>
    </Card>
  );
}
