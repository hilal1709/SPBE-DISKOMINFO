import { type NextRequest, NextResponse } from "next/server";
import { currentActor } from "@/lib/access";
import { assertPeriodWritable, can } from "@/lib/access";
import { listPeriods } from "@/lib/probis/periods";
import * as repo from "@/lib/probis/repo";
import * as layananRepo from "@/lib/layanan/relationship-repo";
import * as dataRepo from "@/lib/data/relationship-repo";
import * as aplikasiRepo from "@/lib/aplikasi/relationship-repo";
import * as infraRepo from "@/lib/infrastruktur/relationship-repo";
import * as keamananRepo from "@/lib/keamanan/relationship-repo";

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
    if (!can.readAll(actor) && !actor.opdId) return NextResponse.json({ error: "Akun belum memiliki cakupan OPD." }, { status: 403 });
    if (!can.edit(actor, { status: "draft", opdId: actor.opdId, period: actor.activePeriod })) {
      return NextResponse.json({ error: "Anda tidak dapat mengelola hubungan domain." }, { status: 403 });
    }

    // Parse query params
    const domain = request.nextUrl.searchParams.get("domain") as Domain | null;
    const periodId = request.nextUrl.searchParams.get("periodId");
    const excludeIdsParam = request.nextUrl.searchParams.get("excludeIds") as string | null;

    // Validate inputs
    if (!domain || !["probis", "layanan", "data", "aplikasi", "infrastruktur", "keamanan"].includes(domain)) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
    }

    if (!periodId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(periodId)) {
      return NextResponse.json({ error: "Missing periodId" }, { status: 400 });
    }
    const period = (await listPeriods()).find((p) => p.id === periodId);
    if (!period) return NextResponse.json({ error: "Periode tidak ditemukan." }, { status: 404 });
    assertPeriodWritable(actor, period.name);

    // Parse exclude IDs
    const excludeIds = excludeIdsParam ? excludeIdsParam.split(",").filter(Boolean) : [];

    let items: Array<{ id: string; code: string; name: string; status: string; opd?: string }> = [];

    // Fetch items per domain
    switch (domain) {
      case "probis": {
        items = await repo.getApprovedProbisForLinking(actor, periodId);
        break;
      }

      case "layanan": {
        items = await layananRepo.getApprovedLayananForLinking(actor, periodId);
        break;
      }

      case "data": {
        items = await dataRepo.getApprovedDataForLinking(actor, periodId);
        break;
      }

      case "aplikasi": {
        items = await aplikasiRepo.getApprovedAplikasiForLinking(actor, periodId);
        break;
      }

      case "infrastruktur": {
        items = await infraRepo.getApprovedInfrastrukturForLinking(actor, periodId);
        break;
      }

      case "keamanan": {
        items = await keamananRepo.getApprovedKeamananForLinking(actor, periodId);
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
