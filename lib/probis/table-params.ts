import type { ProbisTab } from "@/lib/probis/repo";
import { ALL_CMS_PERIODS } from "@/lib/cms/list-navigation";

/** Tampilan tabel probis CMS yang disimpan di URL (bisa dibagikan, dan dibaca server untuk paginasi). */
export type ProbisView = {
  tab: ProbisTab;
  pd: string[];
  rab1: string[];
  /** Saring menurut ada tidaknya diagram BPMN; "" = semua. */
  diagram: "" | "ada" | "belum";
  /** Nama periode, atau "__all". */
  period: string;
  q: string;
  /** Halaman, mulai 0. */
  page: number;
  sort: { key: string; dir: 1 | -1 } | null;
};

export const PAGE_SIZE = 20;

const TABS: ProbisTab[] = ["all", "review", "draft", "submitted", "verified", "approved", "rejected"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const list = (v: string | string[] | undefined) => one(v).split(",").filter(Boolean);

export function parseProbisParams(params: Record<string, string | string[] | undefined>, lockedPeriod: string | null = null, defaultPeriod = ALL_CMS_PERIODS): ProbisView {
  const tab = one(params.tab) as ProbisTab;
  const page = Number.parseInt(one(params.hal), 10);
  const key = one(params.urut);
  const diagram = one(params.diagram);
  return {
    tab: TABS.includes(tab) ? tab : "all",
    pd: list(params.pd),
    rab1: list(params.rab1),
    diagram: diagram === "ada" || diagram === "belum" ? diagram : "",
    period: lockedPeriod ?? (one(params.periode) || defaultPeriod),
    q: one(params.q).slice(0, 100),
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 10_000) - 1 : 0,
    sort: key ? { key, dir: one(params.arah) === "desc" ? -1 : 1 } : null,
  };
}

/** Kebalikan `parseProbisParams`; nilai bawaan tidak ditulis agar URL tetap pendek. */
export function probisParams(view: ProbisView) {
  const out = new URLSearchParams();
  if (view.tab !== "all") out.set("tab", view.tab);
  if (view.pd.length) out.set("pd", view.pd.join(","));
  if (view.rab1.length) out.set("rab1", view.rab1.join(","));
  if (view.diagram) out.set("diagram", view.diagram);
  out.set("periode", view.period);
  if (view.q.trim()) out.set("q", view.q.trim());
  if (view.page > 0) out.set("hal", String(view.page + 1));
  if (view.sort) {
    out.set("urut", view.sort.key);
    if (view.sort.dir === -1) out.set("arah", "desc");
  }
  return out;
}
