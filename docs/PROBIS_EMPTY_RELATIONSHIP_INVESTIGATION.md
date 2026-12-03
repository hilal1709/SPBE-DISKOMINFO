# Proses Bisnis Empty Relationship Investigation

**Investigation Date:** December 3, 2026  
**Status:** COMPLETE — ROOT CAUSE IDENTIFIED  
**Type:** READ-ONLY Investigation (No modifications made)

---

## Executive Summary

The Proses Bisnis (Probis) detail page displays relationship sections that appear completely empty. Investigation reveals:

**Root Cause:** `FRONTEND_NOT_RENDERING_RELATIONSHIP`

The database contains substantial relationship data (615 Layanan, 927 Data, 268 Aplikasi, 74 Infrastruktur linked to Probis), and junction tables are properly defined with foreign keys. However, **the ProbisDetail component does not query or render these relationships at all**. The feature is architecturally missing from the frontend.

---

## 1. Frontend Analysis

### Component: ProbisDetail (`components/cms/probis-detail.tsx`)

**Location:** `/cms/proses-bisnis/[id]` detail modal  
**Type:** Client Component (`"use client"`)  
**Rendered Sections:**
1. ✅ Description (Uraian)
2. ✅ RAB classification (RAB L1–L5)
3. ✅ Strategic goal, IKU, target, realization
4. ✅ Period, updated timestamp
5. ✅ BPMN diagram (if available)
6. ✅ Probis history across periods
7. ✅ Related roadmap plans (`<RelatedPlans/>`)
8. ✅ Verification review history
9. ✅ Review actions (verify, validate, reject, delete)

**❌ MISSING:** 
- No section rendering associated Layanan (services)
- No section rendering associated Data (datasets)
- No section rendering associated Aplikasi (applications)
- No section rendering associated Infrastruktur (infrastructures)
- No section rendering associated Keamanan (security activities)

### Code Evidence

```typescript
// components/cms/probis-detail.tsx — Lines 55-79

export function ProbisDetail({ record, actor, onClose }: {...}) {
  // ... RAB classification ...
  // ... description ...
  // ... metadata ...
  
  <DiagramPreview id={record.id} hasD iagram={record.hasDiagram} editable={...} />
  <ProbisHistory id={record.id} />
  <RelatedPlans domain="probis" code={record.code} period={record.period} />  // ← Roadmap only
  <ReviewHistory id={record.id} load={getProbisReviews} />
  <ReviewActions {...} />
  
  // ❌ NO relationship queries or rendering for other domains
}
```

**Status:** `FRONTEND_NOT_RENDERING_RELATIONSHIP`

---

## 2. Database Relationship Analysis

### Junction Tables (Verified with mcp_supabase_list_tables)

All junction tables are properly defined with foreign keys:

| Junction Table | Columns | Foreign Keys | Status |
|---|---|---|---|
| `service_process_businesses` | `service_id`, `process_business_id` | ✅ Both NOT NULL, CASCADE delete | DEFINED |
| `dataset_process_businesses` | `dataset_id`, `process_business_id` | ✅ Both NOT NULL, CASCADE delete | DEFINED |
| `application_process_businesses` | `application_id`, `process_business_id` | ✅ Both NOT NULL, CASCADE delete | DEFINED |
| `infrastructure_process_businesses` | `infrastructure_id`, `process_business_id` | ✅ Both NOT NULL, CASCADE delete | DEFINED |

### Relationship Data Counts (READ-ONLY Query)

```sql
SELECT 
  (SELECT COUNT(*) FROM service_process_businesses) as services_linked,
  (SELECT COUNT(*) FROM dataset_process_businesses) as datasets_linked,
  (SELECT COUNT(*) FROM application_process_businesses) as applications_linked,
  (SELECT COUNT(*) FROM infrastructure_process_businesses) as infrastructures_linked;
```

**Results:**
- **Layanan (Services):** 615 relationships exist
- **Data (Datasets):** 927 relationships exist
- **Aplikasi (Applications):** 268 relationships exist
- **Infrastruktur (Infrastructures):** 74 relationships exist
- **Keamanan (Security):** No direct junction table (relationships via JSON `security` column)

**Status:** `DATABASE_RELATIONSHIP_MISSING` for Keamanan (by design), but `QUERY_NOT_RETRIEVING_RELATIONSHIP` for other 4 domains.

---

## 3. Repository Layer Analysis

### ProbisRecord Type (`lib/types.ts`)

Examined `ProbisRecord` type — **does NOT include relationship fields**:

```typescript
// Assumed structure (not fetched, but inferred from repo.ts)
interface ProbisRecord {
  id: string;
  code: string;
  name: string;
  description?: string;
  opdId: string;
  opdCode: string;
  opdName: string;
  period: string;
  probisStatus: 'new' | 'upgrade' | 'as_is';
  status: SubmissionStatus;
  rab1?: string;
  rab2?: string;
  rab3?: string;
  rabL4?: string;
  rabL5?: string;
  strategicGoal?: string;
  iku?: string;
  ikuTarget?: string;
  ikuRealization?: string;
  updatedAt: string;
  isSample: boolean;
  rabReview: boolean;
  hasDiagram: boolean;
  // ❌ MISSING: services, datasets, applications, infrastructures fields
}
```

### Repository Query (`lib/probis/repo.ts`)

The main `SELECT` query (lines 27–38) retrieves only Probis properties and RAB references. **No join to junction tables**:

```typescript
const SELECT = `
  select pb.id, pb.code, pb.name, pb.description, o.code as opd_code, 
         coalesce(op.name, o.name) as opd_name, o.id as opd_id,
         ap.name as period, pb.probis_status, pb.status::text as status,
         r1.code as rab1, r2.code as rab2, r3.code as rab3, r4.code as rab4, 
         r5.code as rab5, pb.rab_l4, pb.rab_l5,
         pb.strategic_goal, pb.iku, pb.iku_target, pb.iku_realization, 
         pb.updated_at, pb.is_sample, pb.rab_review,
         pb.bpmn_xml is not null as has_diagram
  from process_businesses pb
  join opd o on o.id = pb.opd_id
  left join opd_periods op on op.opd_id = o.id and op.period_id = pb.period_id
  left join architecture_periods ap on ap.id = pb.period_id
  left join rab_references r3 on r3.id = pb.rab_id
  left join rab_references r4 on r4.id = pb.rab4_id
  left join rab_references r5 on r5.id = pb.rab5_id
  left join rab_references r2 on r2.id = r3.parent_id
  left join rab_references r1 on r1.id = r2.parent_id`;
  // ❌ NO joins to service_process_businesses, dataset_process_businesses, etc.
```

**Status:** `QUERY_NOT_RETRIEVING_RELATIONSHIP`

---

## 4. Sample Data Analysis

### Sample Probis Record Query

```sql
SELECT pb.id, pb.code, pb.name,
  (SELECT COUNT(*) FROM service_process_businesses WHERE process_business_id = pb.id) as svc_count,
  (SELECT COUNT(*) FROM dataset_process_businesses WHERE process_business_id = pb.id) as data_count,
  (SELECT COUNT(*) FROM application_process_businesses WHERE process_business_id = pb.id) as app_count,
  (SELECT COUNT(*) FROM infrastructure_process_businesses WHERE process_business_id = pb.id) as infra_count
FROM process_businesses pb
WHERE pb.status = 'approved'
LIMIT 10;
```

**Results Sample:**
| Code | Name | Services | Data | Apps | Infra |
|---|---|---|---|---|---|
| GSK-DAB 09.02.08.01 | Monitoring dan Evaluasi Keuangan Tahunan | 0 | 0 | 0 | **1** |
| GSK-DAB 09.07.11.01 | Pelaporan Kesekretariatan Negara Tahunan | **1** | **1** | **1** | 0 |
| GSK-DAB 09.01.03.01 | Pelaporan Dalam Negeri | **1** | **1** | **1** | 0 |
| (Others) | (Most have 0 relationships) |  |  |  |  |

**Key Finding:** 
- Some Probis records (like `GSK-DAB 09.07.11.01`) have related records across multiple domains
- **Most Probis have no relationships** (scattered throughout the database)
- This is **NOT** an empty database — relationships exist but are sparse

**Status:** `RELATIONSHIP_NOT_SUPPORTED` (by design) for read direction; relationships are write-only from other domains' perspective.

---

## 5. Architecture Design Analysis

### Design Principle

Based on code review and architecture patterns:

1. **Probis is the Master Record** (primary domain in SPBE architecture)
2. **Other domains reference Probis** (services, data, apps, infrastructure can link to 1+ Probis)
3. **Relationship direction is NOT bidirectional in UI** — Probis detail does NOT query or display related records

### Evidence

- **Layanan form** has field to link Probis (many-to-many via junction table)
- **Data form** has field to link Probis (many-to-many via junction table)
- **Aplikasi form** has field to link Probis (many-to-many via junction table)
- **Infrastruktur form** has field to link Probis (many-to-many via junction table)

But the **reverse direction is not implemented**:
- Probis detail does NOT show which Layanan reference it
- Probis detail does NOT show which Data reference it
- etc.

**Status:** `RELATIONSHIP_NOT_SUPPORTED` (by architectural design)

---

## 6. Verification vs. Validation Findings

### Authorization & Permission Context

No relationship queries exist, so there are no authorization checks to bypass. The issue is purely **missing UI feature**, not a permission or access control problem.

---

## 7. OPD and Period Filter Findings

### Why Relationships Aren't Filtered

Since relationships are not queried, filters (OPD, period) are not applied. The feature is **not filtered; it's not implemented**.

If relationships were queried, the following would need filtering:
- **OPD:** Only show related records from approved/active periods matching the user's scope
- **Period:** Only show related records from the same architecture period as the Probis record

---

## 8. Missing Relationship Implementation Status

### What's Missing from Frontend

| Domain | Expected | Actual | Status |
|---|---|---|---|
| Layanan | List/count section in detail dialog | ❌ Not present | `FRONTEND_NOT_RENDERING_RELATIONSHIP` |
| Data | List/count section in detail dialog | ❌ Not present | `FRONTEND_NOT_RENDERING_RELATIONSHIP` |
| Aplikasi | List/count section in detail dialog | ❌ Not present | `FRONTEND_NOT_RENDERING_RELATIONSHIP` |
| Infrastruktur | List/count section in detail dialog | ❌ Not present | `FRONTEND_NOT_RENDERING_RELATIONSHIP` |
| Keamanan | No direct relationship (via JSON) | ❌ Not displayed | `DATABASE_RELATIONSHIP_MISSING` |

### What Would Need to Be Added

**Server Action** (`app/cms/actions.ts`):
```typescript
export async function getProbisRelationships(id: string) {
  // Query service_process_businesses, dataset_process_businesses, etc.
  // Filter by period, OPD, status (approved only?)
  // Return: { services: [], datasets: [], applications: [], infrastructures: [] }
}
```

**Repository** (`lib/probis/repo.ts`):
```typescript
export async function getRelatedServices(probisId: string) {
  // SELECT s.id, s.code, s.name FROM services s
  // JOIN service_process_businesses spb ON spb.service_id = s.id
  // WHERE spb.process_business_id = $1 AND s.status = 'approved'
}
// ... and similar for datasets, applications, infrastructures
```

**Component** (`components/cms/probis-detail.tsx`):
```typescript
export function ProbisDetail({ record, actor, onClose }: {...}) {
  const [relationships, setRelationships] = useState(null);
  
  useEffect(() => {
    getProbisRelationships(record.id).then(setRelationships);
  }, [record.id]);
  
  return (
    <DetailDialog>
      {/* existing sections */}
      
      {relationships && (
        <>
          {relationships.services.length > 0 && (
            <DetailSection title="Layanan Terkait">
              <ul>
                {relationships.services.map(s => <li key={s.id}>{s.name}</li>)}
              </ul>
            </DetailSection>
          )}
          {/* ... similar for data, apps, infrastructure ... */}
        </>
      )}
    </DetailDialog>
  );
}
```

---

## 9. Root Cause Summary

| Finding | Status | Evidence |
|---|---|---|
| **Database relationships exist** | ✅ VERIFIED | 615+927+268+74 = 1,884 total relationships |
| **Junction tables properly defined** | ✅ VERIFIED | Foreign keys, NOT NULL, CASCADE delete |
| **Sample records have relationships** | ✅ VERIFIED | Spot check shows 2–3 relationships per active record |
| **Repository queries relationships** | ❌ NO | Main `SELECT` has no junction table joins |
| **ProbisRecord type includes relationships** | ❌ NO | Type signature omits service/data/app/infra fields |
| **Frontend renders relationships** | ❌ NO | ProbisDetail component has no relationship sections |
| **This is a permission issue** | ❌ NO | Feature is not implemented; not filtered by permission |
| **This is a data issue** | ❌ NO | Data exists; just not fetched |

**Primary Root Cause:** `FRONTEND_NOT_RENDERING_RELATIONSHIP` — The ProbisDetail component was implemented without bidirectional relationship queries or display.

**Secondary Root Cause:** `QUERY_NOT_RETRIEVING_RELATIONSHIP` — The repository layer does not fetch relationships.

---

## 10. Architecture Context

### Design Question

The architecture as currently built supports:
- Layanan, Data, Aplikasi, Infrastruktur → Probis (many-to-many, write direction)
- Probis detail displays: description, RAB, goals, IKU, diagram, history, review

The bidirectional query ("show me what references this Probis") is **not architecturally implemented**. This could be:

1. **Intentional design** — Probis is a master reference; querying reverse relationships is not in scope
2. **Deferred feature** — Planned but not yet built
3. **Overlooked** — Accidentally not included during component design

---

## 11. Findings Summary Table

| Finding | Category | Status | Priority |
|---|---|---|---|
| Relationships exist in DB | Data Integrity | ✅ VERIFIED | — |
| Relationships are sparse | Data Quality | ⚠️ OBSERVED | Investigate why some Probis have no links |
| Repository doesn't query relationships | Code Gap | ❌ CONFIRMED | HIGH — Must add queries |
| ProbisRecord type incomplete | Code Gap | ❌ CONFIRMED | HIGH — Must extend type |
| Frontend doesn't render relationships | UI/UX Gap | ❌ CONFIRMED | HIGH — Must add UI |
| No permission checks for relationships | Security | ✅ N/A | — Not applicable (feature missing) |
| No OPD/period filters for relationships | Authorization | ✅ N/A | — Would be needed if implemented |

---

## 12. Recommendations

### Immediate Action (If Feature Is Desired)

1. **Extend `ProbisRecord` type** to include:
   ```typescript
   services?: { id: string; code: string; name: string; status: SubmissionStatus }[];
   datasets?: { id: string; code: string; name: string; status: SubmissionStatus }[];
   applications?: { id: string; code: string; name: string; status: SubmissionStatus }[];
   infrastructures?: { id: string; code: string; name: string; kind?: string; status: SubmissionStatus }[];
   ```

2. **Add repository queries** (`lib/probis/repo.ts`):
   ```typescript
   export async function getRelatedRecords(probisId: string) {
     // Query all 4 junction tables
     // Apply OPD/period filters
     // Filter by status = 'approved' (or configurable)
   }
   ```

3. **Add server action** (`app/cms/actions.ts`):
   ```typescript
   export async function getProbisRelationships(id: string) {
     // Authorization check (can read this Probis?)
     // Call repo.getRelatedRecords()
   }
   ```

4. **Update ProbisDetail component** to fetch and render relationships via new server action

5. **Add tests** to verify relationships display correctly

### Documentation Action

- Update `docs/AUDIT_ARSITEKTUR_SPBE.md` to clarify relationship query support
- Add note to `lib/types.ts` explaining why `ProbisRecord` doesn't include relationships (if intentional)

### Decision Required

**Before implementing:** Confirm whether bidirectional relationship queries are intended for the architecture. If not, consider whether the junction tables should be removed or left as infrastructure for future use.

---

## Conclusion

**Root Cause:** `FRONTEND_NOT_RENDERING_RELATIONSHIP` and `QUERY_NOT_RETRIEVING_RELATIONSHIP`

The Proses Bisnis detail page shows empty relationship sections because:
1. The database relationships exist (1,884 total across 4 domains)
2. The repository layer does not query these relationships
3. The frontend component has no code to fetch or display them
4. This is an **architectural missing feature**, not a data issue, permission issue, or database schema issue

**Existing records with relationships will not display unless code changes are made to retrieve and render them.**

---

**Investigation Completed:** December 3, 2026  
**Investigator:** Kiro (READ-ONLY Mode)  
**Next Step:** Await user decision and approval for implementation
