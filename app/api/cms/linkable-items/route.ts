import { type NextRequest, NextResponse } from "next/server";
import { currentActor, assertPeriodIdReadable } from "@/lib/access";
import * as repo from "@/lib/probis/repo";
import * as layananRepo from "@/lib/layanan/cms-repo";
import * as dataRepo from "@/lib/data/cms-repo";
import * as aplikasiRepo from "@/lib/aplikasi/cms-repo";
import * as infraRepo from "@/lib/infrastruktur/cms-repo";
import * as keamananRepo from "@/lib/keamanan/cms-repo";

type Domain = "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan";

/**
 * GET /api/cms/linkable-items?domain=probis&periodId=...&excludeIds=id1,id2
 *
 * Fetch approved items dari suatu domain yang dapat dihubungkan.
 * Hanya items dengan status 'approved' yang ditampilkan.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await currentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse query params
    const domain = request.nextUrl.searchParams.get("domain") as Domain | null;
    const periodId = request.nextUrl.searchParams.get("periodId") as string | null;
    const excludeIdsParam = request.nextUrl.searchParams.get("excludeIds") as string | null;

    // Validate inputs
    if (!domain || !["probis", "layanan", "data", "aplikasi", "infrastruktur", "keamanan"].includes(domain)) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
    }

    if (!periodId) {
      return NextResponse.json({ error: "Missing periodId" }, { status: 400 });
    }

    // Parse exclude IDs
    const excludeIds = excludeIdsParam ? excludeIdsParam.split(",").filter(Boolean) : [];

    // Verify actor can access this period
    assertPeriodIdReadable(actor, periodId);

    let items: Array<{ id: string; code: string; name: string; status: string; opd?: string }> = [];

    // Fetch items per domain with status filter
    // For now, returning empty arrays - will be populated with actual repo calls
    switch (domain) {
      case "probis": {
        // TODO: Get approved probis from repo
        // const allProbis = await repo.getProbisRecords(actor);
        // items = allProbis
        //   .filter(p => p.status === 'approved')
        //   .map(p => ({
        //     id: p.id,
        //     code: p.code,
        //     name: p.name,
        //     status: p.status,
        //     opd: p.opdName
        //   }));
        break;
      }

      case "layanan": {
        // TODO: Get approved layanan from repo
        // items = await layananRepo.getApprovedLayanan(actor, periodId);
        break;
      }

      case "data": {
        // TODO: Get approved data from repo
        // items = await dataRepo.getApprovedDatasets(actor, periodId);
        break;
      }

      case "aplikasi": {
        // TODO: Get approved aplikasi from repo
        // items = await aplikasiRepo.getApprovedAplikasi(actor, periodId);
        break;
      }

      case "infrastruktur": {
        // TODO: Get approved infrastruktur from repo
        // items = await infraRepo.getApprovedInfrastruktur(actor, periodId);
        break;
      }

      case "keamanan": {
        // TODO: Get approved keamanan from repo
        // items = await keamananRepo.getApprovedKeamanan(actor, periodId);
        break;
      }
    }

    // Filter out excluded items
    const filtered = items.filter((item) => !excludeIds.includes(item.id));

    return NextResponse.json(filtered);
  } catch (error) {
    console.error("[/api/cms/linkable-items]", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
