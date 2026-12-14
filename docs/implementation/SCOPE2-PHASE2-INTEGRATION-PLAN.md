# SCOPE 2 PHASE 2 — INTEGRATION PLAN

**Status:** 📋 PLANNED  
**Start Date:** After Phase 1 build passes  
**Estimated Duration:** 3–5 days  
**Agent:** Kiro (Claude Haiku 4.5)

---

## Ringkasan

**Phase 2** adalah fase integrasi komponen foundation ke dalam detail pages setiap domain. Focus: Membuat relationships visible dan editable di UI.

**Deliverables:**
- Integrate RelationshipSection ke Probis detail page
- Integrate RelationshipSection ke Layanan detail page
- Integrate RelationshipSection ke Data detail page
- Integrate RelationshipSection ke Aplikasi detail page
- Integrate RelationshipSection ke Infrastruktur detail page
- Implement per-domain queries untuk fetching linkable items
- Implement per-domain M2M update logic
- Complete API endpoint implementation
- Manual testing on localhost

---

## Task Breakdown

### Task 2.1: Extend Repository Queries

**Files to Modify:**
- `lib/probis/repo.ts`
- `lib/layanan/cms-repo.ts`
- `lib/data/cms-repo.ts`
- `lib/aplikasi/cms-repo.ts`
- `lib/infrastruktur/cms-repo.ts`

**Changes per Domain:**

#### Probis
```typescript
// Add to lib/probis/repo.ts

/** Get all approved Probis untuk suatu period (untuk linking) */
export async function getApprovedProbis(actor: Actor, periodId: string): Promise<RelationshipItem[]> {
  // SELECT id, code, name, status, opd.name as opd
  // FROM process_businesses pb
  // JOIN opd o ON o.id = pb.opd_id
  // WHERE pb.period_id = $1 AND pb.status = 'approved'
  // ORDER BY pb.code
}

/** Get Probis dengan semua M2M relationships */
export async function getProbisWithRelationships(actor: Actor, id: string) {
  // SELECT pb.*, 
  //   COALESCE(json_agg(...) FILTER WHERE ...) as layanan,
  //   COALESCE(json_agg(...) FILTER WHERE ...) as data,
  //   ...
  // FROM process_businesses pb
  // LEFT JOIN service_process_businesses spm ON ...
  // WHERE pb.id = $1
}

/** Update Probis → Layanan linking */
export async function updateProbisLayanan(
  actor: Actor, 
  probisId: string, 
  layananIds: string[]
): Promise<{ linked: number; unlinked: number }> {
  // DELETE FROM service_process_businesses WHERE process_business_id = $1
  // INSERT INTO service_process_businesses VALUES (...)
}

/** Similar for data, aplikasi, infrastruktur */
export async function updateProbisData(actor: Actor, probisId: string, dataIds: string[]) { }
export async function updateProbisAplikasi(actor: Actor, probisId: string, appIds: string[]) { }
export async function updateProbisInfrastruktur(actor: Actor, probisId: string, infraIds: string[]) { }
```

#### Layanan, Data, Aplikasi, Infrastruktur
Similar functions untuk each domain:
- `getApprovedLayanan()`, `getApprovedData()`, `getApprovedAplikasi()`, `getApprovedInfrastruktur()`
- `get[Domain]WithRelationships()`
- `update[Domain]Relationships()`

---

### Task 2.2: Implement API Endpoint

**File to Modify:**
- `app/api/cms/linkable-items/route.ts`

**Changes:**
```typescript
export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain");
  const periodId = request.nextUrl.searchParams.get("periodId");
  const excludeIds = ...;

  let items: RelationshipItem[] = [];

  switch (domain) {
    case "probis":
      items = await repo.getApprovedProbis(actor, periodId);
      break;
    case "layanan":
      items = await layananRepo.getApprovedLayanan(actor, periodId);
      break;
    case "data":
      items = await dataRepo.getApprovedData(actor, periodId);
      break;
    case "aplikasi":
      items = await aplikasiRepo.getApprovedAplikasi(actor, periodId);
      break;
    case "infrastruktur":
      items = await infraRepo.getApprovedInfrastruktur(actor, periodId);
      break;
  }

  // Filter exclude + return
  return NextResponse.json(items.filter(i => !excludeIds.has(i.id)));
}
```

**Estimated Time:** 1 day

---

### Task 2.3: Implement Server Actions

**File to Modify:**
- `app/cms/actions.ts`

**Changes:**

#### updateDomainRelationship()
```typescript
export async function updateDomainRelationship(input: {
  recordId: string;
  recordDomain: "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur";
  relationshipKey: string;
  relatedIds: string[];
}): Promise<ActionResult<{ linked: number; unlinked: number }>> {
  const actor = await currentActor();
  if (!can.edit(actor)) throw new Error("Unauthorized");

  let result: { linked: number; unlinked: number };

  switch (input.recordDomain) {
    case "probis":
      switch (input.relationshipKey) {
        case "layanan":
          result = await repo.updateProbisLayanan(actor, input.recordId, input.relatedIds);
          break;
        case "data":
          result = await repo.updateProbisData(actor, input.recordId, input.relatedIds);
          break;
        // ... etc
      }
      break;
    case "layanan":
      // ... similar logic
      break;
    // ... etc
  }

  refresh();
  return { ok: true, data: result };
}
```

**Estimated Time:** 1 day

---

### Task 2.4: Integrate into Probis Detail Page

**File to Modify:**
- `app/cms/proses-bisnis/[id]/page.tsx`

**Changes:**

1. Import RelationshipSection
2. Modify page component to fetch relationships:

```typescript
import { RelationshipSection, type RelationshipConfig } from "@/components/cms/relationship-section";
import { updateDomainRelationship } from "@/app/cms/actions";

export default async function ProbisDetailPage({ params }: { params: { id: string } }) {
  const actor = await currentActor();
  const probis = await repo.getProbisWithRelationships(actor, params.id);

  if (!probis) return <div>Probis tidak ditemukan</div>;

  const relationships: RelationshipConfig[] = [
    {
      key: "layanan",
      title: "Layanan yang Didukung",
      items: (probis.layanan || []).map(l => ({
        id: l.id,
        code: l.code,
        name: l.name,
        status: l.status,
        opd: l.opdName,
      })),
      basePath: "/cms/layanan",
      domain: "layanan",
      editable: ["draft", "rejected"].includes(probis.status),
      validation: { required: true, minItems: 1 },
    },
    {
      key: "data",
      title: "Data Terkait",
      items: (probis.data || []).map(d => ({
        id: d.id,
        code: d.code,
        name: d.name,
        status: d.status,
        opd: d.opdName,
      })),
      basePath: "/cms/data",
      domain: "data",
      editable: ["draft", "rejected"].includes(probis.status),
    },
    {
      key: "aplikasi",
      title: "Aplikasi Pendukung",
      items: (probis.aplikasi || []).map(a => ({
        id: a.id,
        code: a.code,
        name: a.name,
        status: a.status,
        opd: a.opdName,
      })),
      basePath: "/cms/aplikasi",
      domain: "aplikasi",
      editable: ["draft", "rejected"].includes(probis.status),
    },
    {
      key: "infrastruktur",
      title: "Infrastruktur Pendukung",
      items: (probis.infrastruktur || []).map(i => ({
        id: i.id,
        code: i.code,
        name: i.name,
        status: i.status,
        opd: i.opdName,
      })),
      basePath: "/cms/infrastruktur",
      domain: "infrastruktur",
      editable: ["draft", "rejected"].includes(probis.status),
    },
  ];

  const handleUpdateRelationships = async (key: string, ids: string[]) => {
    "use server";
    return updateDomainRelationship({
      recordId: probis.id,
      recordDomain: "probis",
      relationshipKey: key,
      relatedIds: ids,
    });
  };

  return (
    <div className="space-y-6">
      {/* Existing form fields */}
      <div className="space-y-4">
        {/* ... existing fields ... */}
      </div>

      {/* New: Relationship Section */}
      <RelationshipSection
        record={probis}
        relationships={relationships}
        isEditable={["draft", "rejected"].includes(probis.status)}
        onUpdate={handleUpdateRelationships}
      />
    </div>
  );
}
```

**Estimated Time:** 1 day

---

### Task 2.5: Integrate into Other Detail Pages

**Files to Modify:**
- `app/cms/layanan/[id]/page.tsx`
- `app/cms/data/[id]/page.tsx`
- `app/cms/aplikasi/[id]/page.tsx`
- `app/cms/infrastruktur/[id]/page.tsx`

**Changes:** Similar to Probis, adjust relationships per domain:

#### Layanan relationships:
- Proses Bisnis (backward link to probis)
- Data Terkait
- Aplikasi Pendukung

#### Data relationships:
- Proses Bisnis (backward)
- Layanan (backward)
- Aplikasi Pengguna

#### Aplikasi relationships:
- Proses Bisnis (required: ≥1 approved)
- Layanan Didukung
- Data Terkait (input/output)
- Infrastruktur Pendukung

#### Infrastruktur relationships:
- Proses Bisnis
- Layanan
- Data
- Aplikasi
- Infrastruktur Terkait (self-link)

**Estimated Time:** 1–2 days (1 day per domain)

---

### Task 2.6: Manual Testing on Localhost

**Checklist:**

#### Build & Startup
- [ ] `npm run build` passes without errors
- [ ] `npm run dev` starts successfully
- [ ] No console errors/warnings

#### Probis Detail Page
- [ ] Page loads without errors
- [ ] Relationships section renders
- [ ] Relationships display correctly
- [ ] Edit button appears (draft status)
- [ ] Edit button doesn't appear (approved status)

#### RelationshipManager Modal
- [ ] Modal opens when clicking Edit
- [ ] Available items fetch correctly
- [ ] Search/filter works
- [ ] Multi-select works (check/uncheck)
- [ ] Select All works
- [ ] Deselect All works

#### Relationship Linking
- [ ] Select items + click Simpan
- [ ] No errors during save
- [ ] Modal closes after save
- [ ] Relationships list updates
- [ ] Database records updated correctly

#### Validation
- [ ] Can't save with 0 items (if required)
- [ ] Min/max validation works
- [ ] Error messages display

#### Cross-Domain Navigation
- [ ] Click on linked item → navigates to detail page
- [ ] Can navigate between related entities

#### All Domains
- [ ] Test same flow for Layanan, Data, Aplikasi, Infrastruktur

**Estimated Time:** 1 day

---

### Task 2.7: Bug Fixes & Polish

**Potential Issues:**
- Performance: Loading 1,884+ relationships might be slow
  → Solution: Implement lazy loading / pagination in RelationshipManager
- Large queries: Multiple JOINs might timeout
  → Solution: Use separate queries + combine results
- Search/filter performance
  → Solution: Implement client-side filtering (already in component)
- Mobile responsiveness
  → Solution: Test on mobile, adjust modal width

**Estimated Time:** 0.5–1 day

---

## Implementation Order

**Recommended sequence:**

1. **Day 1:** Extend repo queries (all domains) + API endpoint + server actions
   - `lib/probis/repo.ts` — queries + M2M updates
   - `lib/layanan/cms-repo.ts` — queries + M2M updates
   - `lib/data/cms-repo.ts` — queries + M2M updates
   - `lib/aplikasi/cms-repo.ts` — queries + M2M updates
   - `lib/infrastruktur/cms-repo.ts` — queries + M2M updates
   - `app/api/cms/linkable-items/route.ts` — implement endpoint
   - `app/cms/actions.ts` — implement server actions

2. **Day 2–3:** Integrate detail pages
   - Probis detail (1/2 day)
   - Layanan detail (1/2 day)
   - Data detail (1/2 day)
   - Aplikasi detail (1/2 day)
   - Infrastruktur detail (1/2 day)

3. **Day 4:** Manual testing + bug fixes
   - Test all pages
   - Fix issues
   - Polish UI/UX

4. **Day 5:** Final validation + documentation
   - Verify all functionality
   - Update documentation
   - Prepare for Phase 3

---

## Git Commit Strategy

**Commits per task:**

1. `feat: Add relationship-list component` — Phase 1 components
2. `feat: Add relationship-manager modal` — Phase 1 components
3. `feat: Add relationship-section integration` — Phase 1 components
4. `feat: Extend repo queries for relationships` — Phase 2 task 2.1
5. `feat: Implement /api/cms/linkable-items endpoint` — Phase 2 task 2.2
6. `feat: Add server actions for relationship management` — Phase 2 task 2.3
7. `feat: Integrate relationships into Probis detail` — Phase 2 task 2.4
8. `feat: Integrate relationships into other domains` — Phase 2 tasks 2.5
9. `test: Manual testing & bug fixes` — Phase 2 task 2.6
10. `docs: Update implementation documentation` — Phase 2 task 2.7

---

## Success Criteria

✅ All relationships display correctly on detail pages  
✅ Users can link/unlink relationships in edit mode  
✅ Validation rules enforced (required, min/max items)  
✅ No TypeScript errors  
✅ No build errors  
✅ Manual testing passed on localhost  
✅ Performance acceptable (<1s for large relationship sets)  
✅ Zero data loss / regressions  
✅ Documentation updated  

---

## Blockers & Mitigations

| Blocker | Likelihood | Mitigation |
|---------|-----------|-----------|
| Repo functions not found | Low | Use IDE autocomplete, check repo exports |
| API endpoint errors | Low | Test with curl/Postman before integration |
| Performance issues | Medium | Implement pagination, optimize queries |
| Component layout issues | Low | Use existing shadcn components, test responsive |
| Permission checks fail | Low | Review RBAC, test as different users |

---

**Timeline:** 3–5 days (1 FTE)  
**Estimated LOC:** 500–800 LOC added/modified  
**Next Phase:** Phase 3 onwards (after Phase 2 passes testing)

---

**Last Updated:** 3 Desember 2026  
**Status:** 📋 PLANNED — READY TO START AFTER PHASE 1 BUILD PASSES
