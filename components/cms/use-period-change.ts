"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { chooseCmsPeriod } from "@/app/cms/period-action";
import { ALL_CMS_PERIODS } from "@/lib/cms/list-navigation";

/** "Semua" hanya untuk daftar ini. Form dan halaman lain tetap memakai satu periode. */
export function usePeriodChange(onChange?: (period: string) => void) {
  const [pending, start] = useTransition();
  const changePeriod = (period: string) => {
    if (!period || pending) return;
    if (period === ALL_CMS_PERIODS) return onChange?.(period);
    start(async () => {
      const result = await chooseCmsPeriod(period);
      if (!result.ok) return void toast.error(result.error);
      onChange?.(period);
    });
  };
  return { changePeriod, pending };
}
