"use client";
import { usePeriodChange } from "@/components/cms/use-period-change";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { periodScope, type Actor } from "@/lib/permissions";
import { cmsListFilters, type CmsListTab } from "@/lib/cms/list-navigation";

/** URL menjadi sumber filter agar navigasi dari form dan tombol kembali tetap sesuai. */
export function useListFilters(actor: Actor) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = cmsListFilters(params, periodScope(actor), actor.selectedPeriod);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  const { changePeriod } = usePeriodChange((value) => update("periode", value));
  return {
    ...filters,
    setTab: (tab: CmsListTab) => update("tab", tab),
    setPeriod: changePeriod,
  };
}
