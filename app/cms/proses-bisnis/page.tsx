import { ProbisTable } from "@/components/cms/probis-table";
import { can, currentActor, opdScope, periodScope } from "@/lib/access";
import { cmsPeriodOptions } from "@/lib/probis/periods";
import { hasProbis, probisPage } from "@/lib/probis/repo";
import { PAGE_SIZE, parseProbisParams } from "@/lib/probis/table-params";

/** Daftar probis: filter, pencarian, urutan, dan halaman dibaca dari URL lalu dihitung di database. */
export default async function ProbisListPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await currentActor();
  const period = periodScope(actor);
  const [periods, params] = await Promise.all([cmsPeriodOptions(actor), searchParams]);
  const opdId = opdScope(actor);
  const view = parseProbisParams(params, period, periods.active);
  const load = (page: number) =>
    probisPage({ opdId, tab: view.tab, pd: can.readAll(actor) ? view.pd : [], rab1: view.rab1, diagram: view.diagram, period: view.period, q: view.q, page, pageSize: PAGE_SIZE, sort: view.sort });
  const [first, any] = await Promise.all([load(view.page), hasProbis(opdId, period)]);
  let page = first;
  // Halaman di luar jangkauan (mis. tautan lama setelah data berkurang): tampilkan halaman terakhir.
  if (!page.rows.length && page.total) {
    view.page = Math.ceil(page.total / PAGE_SIZE) - 1;
    page = await load(view.page);
  }
  return <ProbisTable page={page} view={view} empty={!any} actor={actor} periods={periods} />;
}
