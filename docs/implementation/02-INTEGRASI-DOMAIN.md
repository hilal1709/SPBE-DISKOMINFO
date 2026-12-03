# 02 — INTEGRASI DOMAIN

**Status:** 📋 REQUIREMENT ANALYSIS  
**Date:** 3 Desember 2026  
**Agent:** Kiro (Claude Haiku 4.5)  
**Scope:** Scope 2 / Implementation Phase 2

---

## Executive Summary

**Scope 2: Domain Integration** adalah tentang menampilkan dan mengelola hubungan antar-domain SPBE melalui UI.

**Current Situation:** 
- ✅ 1,884+ M2M relationship records already in database
- ✅ Queries already JOIN to M2M tables
- ✅ Relationships already fetched as JSON arrays in repo queries
- ❌ UI NOT displaying relationships in detail pages
- ❌ UI NOT allowing users to link/unlink relationships

**Gap:** UI rendering dan interaksi relationship sudah hilang

**Implementation Goal:**
- Display relationships in detail pages (read-only view)
- Allow linking/unlinking relationships (edit/submit modes)
- Show related entities with count badges
- Navigate between related entities
- Handle orphaned references gracefully

---

## Ruang Lingkup Scope 2

### 1,884+ Relationships to Display

```
✅ Probis ↔ Layanan (615 M2M)
  Detail Probis: Lihat "Layanan yang Didukung" (layanan yang terkait)
  Detail Layanan: Lihat "Proses Bisnis" (probis yang dilayani)

✅ Probis ↔ Data (927 M2M)
  Detail Probis: Lihat "Data Terkait"
  Detail Data: Lihat "Proses Bisnis" (probis penghasil)

✅ Probis ↔ Aplikasi (268 M2M)
  Detail Probis: Lihat "Aplikasi Pendukung"
  Detail Aplikasi: Lihat "Proses Bisnis" (probis yang didukung) **[READ-ONLY]**
  
✅ Layanan ↔ Data (643 M2M)
  Detail Layanan: Lihat "Data Terkait"
  Detail Data: Lihat "Layanan" (layanan pengguna data)

✅ Layanan ↔ Aplikasi (166 M2M)
  Detail Layanan: Lihat "Aplikasi Pendukung"
  Detail Aplikasi: Lihat "Layanan" (layanan yang didukung)

✅ Data ↔ Aplikasi (275 M2M)
  Detail Data: Lihat "Aplikasi"
  Detail Aplikasi: Lihat "Data" (input/output data)

✅ Infrastruktur ↔ Aplikasi (331 M2M)
  Detail Infrastruktur: Lihat "Aplikasi"
  Detail Aplikasi: Lihat "Infrastruktur" (infrastruktur yang menjalankan)

✅ Infrastruktur ↔ Data (46 M2M)
  Detail Infrastruktur: Lihat "Data"
  Detail Data: Lihat "Infrastruktur" (infrastruktur penyimpan)

✅ Infrastruktur ↔ Probis (74 M2M)
  Detail Infrastruktur: Lihat "Proses Bisnis" (probis yang didukung)
  Detail Probis: Lihat "Infrastruktur" (infrastruktur pendukung)

✅ Infrastructure Self-Links (215 M2M)
  Detail Infrastruktur: Lihat "Infrastruktur Terkait" (upstream/downstream)
```

### Key Requirements

#### 1. Read-Only Relationship Display (All Domains)

**Location:** Existing detail pages (`/cms/[domain]/[id]/page.tsx`)

**What to Show:**
- Count badge for each related entity type
- List of related entities (code, name, status, opd)
- Link to navigate to related entity detail
- Empty state if no relationships

**Example - Probis Detail Current:**
```
[View only form fields: opd, name, description, rab, etc]
[NO relationship section]
```

**Example - Probis Detail Target:**
```
[View only form fields: opd, name, description, rab, etc]
[NEW] Relationship Section:
  ├─ Layanan yang Didukung (3 items)
  │  ├─ [ GSK-LYN.xxx ] Layanan Pengaduan Online
  │  ├─ [ GSK-LYN.xxx ] Layanan Verifikasi
  │  └─ [ GSK-LYN.xxx ] Layanan Arsip
  ├─ Data Terkait (5 items)
  │  ├─ [ GSK-DAT.xxx ] Data Pengaduan Masyarakat
  │  └─ ...
  ├─ Aplikasi Pendukung (2 items)
  └─ Infrastruktur Pendukung (1 item)
```

#### 2. Relationship Linking UI (Draft/Returned Records)

**Location:** Detail pages for editable records (status = draft or rejected)

**Editable Mode (Draft/Returned):**
- Modal/Dialog to select related entities
- Multi-select with search/filter
- Save → Update M2M table
- Validation: Some relationships are mandatory (e.g., Aplikasi must link to approved Probis)

**Example - Aplikasi Form in Edit Mode:**
```
[Existing form fields]
[NEW] Proses Bisnis yang Didukung
  ├─ Selection UI (multi-select dialog)
  ├─ Current selection: [ GSK-DAB.xxx ], [ GSK-DAB.yyy ]
  ├─ Validation: At least 1 approved Probis required
  └─ Help text: "Aplikasi wajib mendukung minimal satu proses bisnis yang sudah divalidasi"
```

#### 3. Linking Validation Rules

**Hard Requirements:**
- ✅ Aplikasi: Must link to ≥1 approved Probisat time of submit
- ✅ Data: Must link to ≥1 approved Probis
- ✅ Infrastructure: Can link to any approved domain

**Soft Requirements:**
- ⚠️ Layanan: Recommended to link to ≥1 approved Probis
- ⚠️ Aplikasi: Recommended to link to ≥1 approved Layanan

**On Submit/Verification:**
- Check hard requirements → reject if not met
- Warn on soft requirements → allow proceed

#### 4. Cross-Domain Navigation

**Use Cases:**
1. User viewing Probis detail
2. Sees "Layanan yang Didukung" section
3. Clicks on a Layanan link
4. Navigates to `/cms/layanan/[id]` and sees that Layanan's relationships

**Implementation:**
- Use `<Link>` components
- Preserve period context
- Track breadcrumb or referrer (optional)

#### 5. Empty State Handling

**Scenarios:**
1. Record has NO relationships
2. Record has relationships but all are status != 'approved'
3. User doesn't have permission to view related records

**Display:**
```
Layanan yang Didukung
├─ No data (empty state)
│  ├─ Icon: empty illustration
│  ├─ Text: "Proses bisnis ini belum tertaut ke layanan apapun"
│  └─ Action (if editable): "Tambah Layanan" button
```

---

## Database Foundation

### Existing M2M Tables

All 10 M2M junction tables already populated:

```sql
-- Example: service_process_businesses
CREATE TABLE service_process_businesses (
  service_id UUID NOT NULL REFERENCES services(id),
  process_business_id UUID NOT NULL REFERENCES process_businesses(id),
  PRIMARY KEY (service_id, process_business_id),
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE,
  FOREIGN KEY (process_business_id) REFERENCES process_businesses(id) ON DELETE CASCADE
);

-- Similar for:
-- - dataset_process_businesses
-- - dataset_services
-- - application_process_businesses
-- - application_services
-- - application_datasets
-- - infrastructure_links (self-referencing)
-- - infrastructure_applications
-- - infrastructure_datasets
-- - infrastructure_process_businesses
```

### Existing Repository Queries

All queries already JOIN to M2M and fetch relationships as JSON:

```typescript
// lib/data/cms-repo.ts
coalesce((select json_agg(json_build_object('id', pb.code, 'name', pb.name, ...))
          from dataset_process_businesses dp 
          join process_businesses pb on pb.id = dp.process_business_id
          where dp.dataset_id = d.id), '[]') as probis
```

**Key Insight:** Relationships are already in types (ProbisRecord.layanan, DataRecord.probis, etc). Just not displayed in UI.

---

## Implementation Architecture

### 1. Type Extensions (Already Done)

**File:** `lib/types.ts`

Already includes relationship fields:

```typescript
type ProbisRecord = {
  // ... existing fields ...
  layanan?: { id: string; name: string; code: string }[];
  data?: { id: string; name: string; code: string }[];
  aplikasi?: { id: string; name: string; code: string }[];
  infrastruktur?: { id: string; name: string; code: string }[];
};

type LayananRecord = {
  // ... existing fields ...
  probis?: { id: string; name: string; code: string }[];
  data?: { id: string; name: string; code: string }[];
  aplikasi?: { id: string; name: string; code: string }[];
};

// Similar for Data, Aplikasi, Infrastruktur
```

**Status:** ✅ Already defined in codebase

### 2. Repository Queries (Already Done)

**Files:** `lib/*/cms-repo.ts` (probis, layanan, data, aplikasi, infrastruktur, keamanan)

Queries already JOIN to M2M and return relationships as JSON arrays.

**Status:** ✅ Already implemented

### 3. Component Architecture (New)

#### 3A. Generic Relationship Display Component

**New Component:** `components/blocks/relationship-list.tsx`

```typescript
export function RelationshipList({
  title,
  items,
  domain,
  empty Message,
  onItemClick,
  editable,
}: {
  title: string;  // "Layanan yang Didukung"
  items: RelationshipItem[];  // { id, code, name, status?, opd? }
  domain: DomainKey;  // "layanan", "data", etc
  emptyMessage?: string;  // "Belum ada layanan tertaut"
  onItemClick?: (id: string) => void;
  editable?: boolean;  // Show "Manage" button if true
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage || "Tidak ada data"}</p>
        {editable && <Button variant="outline" size="sm">Kelola</Button>}
      </div>
    );
  }
  
  return (
    <div className="space-y-2">
      {items.map(item => (
        <div key={item.id} className="flex items-center justify-between p-3 rounded border hover:bg-muted/50">
          <div>
            <p className="font-medium">{item.code}</p>
            <p className="text-sm text-muted-foreground">{item.name}</p>
          </div>
          <Button variant="ghost" asChild>
            <Link href={`/cms/${domain}/${item.id}`}>Detail</Link>
          </Button>
        </div>
      ))}
    </div>
  );
}
```

#### 3B. Relationship Section in Detail Pages

**Location:** Add to existing detail view (not edit form)

**Component:** `components/cms/relationship-section.tsx`

```typescript
export function RelationshipSection({
  record,  // ProbisRecord, DataRecord, etc
  domain,  // "probis", "layanan", etc
  editable,
  onManage,
}: {
  record: ProbisRecord | LayananRecord | ...;
  domain: DomainKey;
  editable: boolean;
  onManage?: (relationshipKey: string) => void;
}) {
  const relationships: Record<string, RelationshipItem[]> = {
    layanan: record.layanan ?? [],
    data: record.data ?? [],
    aplikasi: record.aplikasi ?? [],
    infrastruktur: record.infrastruktur ?? [],
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hubungan Antar Domain</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {Object.entries(relationships).map(([key, items]) => (
          <div key={key}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">{domainLabel(key)}</h3>
              <Badge variant="secondary">{items.length}</Badge>
              {editable && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => onManage?.(key)}
                >
                  Kelola
                </Button>
              )}
            </div>
            <RelationshipList
              title={domainLabel(key)}
              items={items}
              domain={key as DomainKey}
              emptyMessage={`Belum ada ${domainLabel(key).toLowerCase()}`}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
```

#### 3C. Relationship Manager Dialog

**Component:** `components/cms/relationship-manager.tsx`

```typescript
export function RelationshipManager({
  open,
  onOpenChange,
  currentRecord,
  relationshipKey,  // "layanan", "data", etc
  currentItems,  // Current selection
  availableItems,  // All available items to link
  onSave,
  loading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentRecord: ProbisRecord | ...;
  relationshipKey: DomainKey;
  currentItems: RelationshipItem[];
  availableItems: RelationshipItem[];
  onSave: (selected: string[]) => Promise<void>;
  loading: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(currentItems.map(i => i.id));
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Kelola {domainLabel(relationshipKey)}</DialogTitle>
          <DialogDescription>
            Pilih {domainLabel(relationshipKey).toLowerCase()} yang tertaut
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <Input 
            placeholder="Cari..." 
            onChange={e => filterAvailable(e.target.value)}
          />
          
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {availableItems.map(item => (
              <label key={item.id} className="flex items-center gap-3 p-3 border rounded">
                <Checkbox 
                  checked={selected.includes(item.id)}
                  onCheckedChange={checked => {
                    if (checked) {
                      setSelected(s => [...s, item.id]);
                    } else {
                      setSelected(s => s.filter(id => id !== item.id));
                    }
                  }}
                />
                <div>
                  <p className="font-medium">{item.code}</p>
                  <p className="text-sm text-muted-foreground">{item.name}</p>
                </div>
              </label>
            ))}
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button 
            loading={loading}
            onClick={() => onSave(selected)}
          >
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### 4. Server Actions (New)

**File:** `app/cms/[domain]/actions.ts` (or existing actions)

```typescript
// Generic linking action
export async function linkDomainRelationship(
  domain: DomainKey,  // "probis", "layanan", etc
  recordId: string,
  relationshipKey: DomainKey,  // "layanan", "data", etc
  selectedIds: string[]
): Promise<ActionResult> {
  try {
    arg(idSchema, recordId);
    const actor = await currentActor();
    
    // Load record to verify ownership + status
    const record = await repo.getRecord(actor, recordId);
    if (!record) throw new Error("Record tidak ditemukan");
    if (!can.edit(actor, record)) throw new Error("Tidak dapat mengedit record ini");
    
    // Validate hard requirements (e.g., Aplikasi must have ≥1 Probis)
    if (relationshipKey === "probis" && domain === "aplikasi" && selectedIds.length === 0) {
      throw new Error("Aplikasi wajib tertaut ke minimal satu proses bisnis");
    }
    
    // Update M2M table
    await repo.updateRelationship(actor, recordId, relationshipKey, selectedIds);
    
    // Revalidate paths
    revalidatePath(`/cms/${domain}/${recordId}`);
    revalidatePath(`/cms/${domain}`);
    
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// Fetch available items for linking
export async function fetchLinkageOptions(
  recordId: string,
  relationshipKey: DomainKey,
  period: string
): Promise<ActionResult<RelationshipItem[]>> {
  try {
    const actor = await currentActor();
    const items = await repo.getAvailableForLinkage(actor, relationshipKey, period);
    return { ok: true, data: items };
  } catch (error) {
    return fail(error);
  }
}
```

---

## Implementation Roadmap

### Phase 1: Foundation (3 days)

**Goal:** Build generic components & base server actions

**Tasks:**
1. Create `components/blocks/relationship-list.tsx` (read-only display)
2. Create `components/cms/relationship-section.tsx` (integrate into detail)
3. Create `components/cms/relationship-manager.tsx` (edit dialog)
4. Create server action for linking
5. Create server action for fetching available items
6. Test with one domain (Probis → Layanan)

**Files Modified:**
- components/blocks/relationship-list.tsx (create)
- components/cms/relationship-section.tsx (create)
- components/cms/relationship-manager.tsx (create)
- app/cms/actions.ts (extend with new actions)
- lib/types.ts (verify relationship types exist)

### Phase 2: Integration - Probis (3 days)

**Goal:** Integrate relationship display & linking in Probis CMS

**Tasks:**
1. Update `app/cms/proses-bisnis/[id]/page.tsx` to pass relationships to view
2. Add relationship section to Probis detail view
3. Add relationship manager to Probis edit form (draft/returned)
4. Add validation for Probis linking rules
5. Test all scenarios (view, edit, submit, verify, validate)
6. Manual browser testing

**Files Modified:**
- app/cms/proses-bisnis/[id]/page.tsx (extend context)
- components/cms/probis-detail.tsx (create or update with relationship section)
- app/cms/actions.ts (extend Probis linking action)

### Phase 3: Integration - Layanan (2 days)

**Goal:** Integrate relationship display & linking in Layanan CMS

**Tasks:**
1. Update Layanan detail to show relationships
2. Add relationship manager to Layanan edit
3. Test linking Layanan → Probis, Layanan → Data, Layanan → Aplikasi
4. Manual testing

**Files Modified:**
- app/cms/layanan/[id]/page.tsx
- components/cms/layanan-detail.tsx (create or update)
- app/cms/layanan/actions.ts

### Phase 4: Integration - Data (2 days)

**Similar to Layanan**

**Files Modified:**
- app/cms/data/[id]/page.tsx
- components/cms/data-detail.tsx
- app/cms/data/actions.ts

### Phase 5: Integration - Aplikasi (2 days)

**Similar but with hard validation (must link to ≥1 Probis)**

**Files Modified:**
- app/cms/aplikasi/[id]/page.tsx
- components/cms/aplikasi-detail.tsx
- app/cms/aplikasi/actions.ts

### Phase 6: Integration - Infrastruktur (2 days)

**Similar**

**Files Modified:**
- app/cms/infrastruktur/[id]/page.tsx
- components/cms/infrastruktur-detail.tsx
- app/cms/infrastruktur/actions.ts

### Phase 7: Integration - Keamanan (1 day)

**Keamanan linking is implicit (via JSONB array in other domains)**

**May skip or just show references**

### Phase 8: Cross-Domain Navigation & Testing (3 days)

**Goal:** Verify all navigation links work, all relationships display correctly

**Tasks:**
1. Click relationship link → navigate to related detail
2. Verify breadcrumb/context preserved
3. Performance test (large relationship sets)
4. Edge cases: orphaned references, deleted records, permission mismatches
5. Regression test: existing features still work

### Phase 9: Documentation & Cleanup (1 day)

**Tasks:**
1. Document new components & server actions
2. Update API docs
3. Clean up temporary console logs/debugging code
4. Final code review

---

## Detailed Implementation Plan - Phase 1

### Step 1A: Create RelationshipList Component

**File:** `components/blocks/relationship-list.tsx`

```typescript
"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/blocks/empty-state";
import { Icon } from "@/components/icon";
import { ExternalLinkIcon } from "@hugeicons/react";
import type { DomainKey } from "@/lib/types";

export type RelationshipItem = {
  id: string;
  code: string;
  name: string;
  status?: string;
  opd?: string;
};

export function RelationshipList({
  title,
  items = [],
  domain,
  emptyMessage,
  editable,
  onManageClick,
}: {
  title: string;
  items?: RelationshipItem[];
  domain: DomainKey;
  emptyMessage?: string;
  editable?: boolean;
  onManageClick?: () => void;
}) {
  const domainPath = domain === "probis" ? "proses-bisnis" : domain;
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">{title}</h3>
        <Badge variant="secondary">{items.length}</Badge>
      </div>
      
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          <p>{emptyMessage || "Tidak ada data"}</p>
          {editable && (
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-2"
              onClick={onManageClick}
            >
              Tambah
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map(item => (
            <div 
              key={item.id}
              className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
            >
              <div className="min-w-0">
                <p className="font-medium text-sm text-muted-foreground tabular-nums">
                  {item.code}
                </p>
                <p className="font-medium truncate">{item.name}</p>
                {item.opd && (
                  <p className="text-xs text-muted-foreground">{item.opd}</p>
                )}
              </div>
              <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                {item.status && (
                  <Badge 
                    variant={item.status === "approved" ? "success" : "muted"}
                    className="text-xs"
                  >
                    {item.status}
                  </Badge>
                )}
                <Button 
                  variant="ghost" 
                  size="sm"
                  asChild
                  className="h-8 w-8 p-0"
                >
                  <Link href={`/cms/${domainPath}/${item.id}`} title="Lihat detail">
                    <Icon icon={ExternalLinkIcon} size={16} />
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

### Step 1B: Create RelationshipSection Component

**File:** `components/cms/relationship-section.tsx`

```typescript
"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RelationshipList, type RelationshipItem } from "@/components/blocks/relationship-list";
import type { DomainKey, ProbisRecord, LayananRecord, DataRecord, AplikasiRecord, InfrastrukturRecord } from "@/lib/types";

type AnyRecord = ProbisRecord | LayananRecord | DataRecord | AplikasiRecord | InfrastrukturRecord;

const domainLabels: Record<DomainKey, string> = {
  probis: "Proses Bisnis",
  layanan: "Layanan",
  data: "Data & Informasi",
  aplikasi: "Aplikasi",
  infrastruktur: "Infrastruktur",
  keamanan: "Keamanan",
};

export function RelationshipSection({
  record,
  domain,
  editable,
  onManageClick,
}: {
  record: AnyRecord;
  domain: DomainKey;
  editable?: boolean;
  onManageClick?: (relationshipKey: DomainKey) => void;
}) {
  // Determine which relationships to show based on domain
  const relationships: Record<string, { key: DomainKey; label: string }> = {
    probis: { key: "probis", label: "Proses Bisnis Terkait" },
    layanan: { key: "layanan", label: "Layanan Terkait" },
    data: { key: "data", label: "Data Terkait" },
    aplikasi: { key: "aplikasi", label: "Aplikasi Terkait" },
    infrastruktur: { key: "infrastruktur", label: "Infrastruktur Terkait" },
  };

  const hasAnyRelationship = Object.values(relationships).some(
    rel => rel.key in record && Array.isArray((record as any)[rel.key]) && (record as any)[rel.key].length > 0
  );

  if (!hasAnyRelationship && !editable) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hubungan Antar Domain</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {Object.entries(relationships).map(([key, { key: relKey, label }]) => {
          const items = ((record as any)[key] ?? []) as RelationshipItem[];
          
          return (
            <RelationshipList
              key={relKey}
              title={label}
              items={items}
              domain={relKey}
              emptyMessage={`Belum ada ${domainLabels[relKey].toLowerCase()}`}
              editable={editable}
              onManageClick={() => onManageClick?.(relKey)}
            />
          );
        })}
      </CardContent>
    </Card>
  );
}
```

### Step 1C: Create Relationship Manager Dialog

**File:** `components/cms/relationship-manager.tsx`

[Complex component for managing M2M selections - 100+ lines]

### Step 1D: Create Server Action

**File:** `app/cms/actions.ts` (append)

```typescript
export async function linkRelationship(
  domain: DomainKey,
  recordId: string,
  relationshipKey: DomainKey,
  selectedIds: string[]
): Promise<ActionResult> {
  try {
    arg(idSchema, recordId);
    if (!["probis", "layanan", "data", "aplikasi", "infrastruktur"].includes(relationshipKey)) {
      throw new Error("Jenis hubungan tidak dikenal.");
    }

    const actor = await currentActor();
    // Load record to verify ownership
    const record = await repo.getRecord(actor, recordId, domain);
    if (!record) throw new Error("Record tidak ditemukan.");
    if (!can.edit(actor, record)) throw new Error("Tidak dapat mengedit record ini.");

    // Validation: Hard requirements
    if (relationshipKey === "probis" && domain === "aplikasi" && selectedIds.length === 0) {
      throw new Error("Aplikasi wajib tertaut ke minimal satu proses bisnis yang tervalidasi.");
    }
    if (relationshipKey === "probis" && domain === "data" && selectedIds.length === 0) {
      throw new Error("Data wajib tertaut ke minimal satu proses bisnis.");
    }

    // Update M2M (domain-specific)
    await repo.updateRelationship(actor, recordId, relationshipKey, selectedIds, domain);

    // Revalidate
    const pathMap: Record<DomainKey, string> = {
      probis: "/cms/proses-bisnis",
      layanan: "/cms/layanan",
      data: "/cms/data",
      aplikasi: "/cms/aplikasi",
      infrastruktur: "/cms/infrastruktur",
      keamanan: "/cms/keamanan",
    };
    revalidatePath(`${pathMap[domain]}/${recordId}`);
    revalidatePath(pathMap[domain]);

    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
```

---

## Validation & Error Handling

### Hard Constraints

```
Aplikasi → Probis:
  ❌ At submit time: Must have ≥1 approved Probis
  Error: "Aplikasi wajib tertaut ke probis yang sudah tervalidasi"

Data → Probis:
  ❌ At submit time: Must have ≥1 approved Probis
  Error: "Data wajib tertaut ke probis penghasil"

Infrastruktur → Aplikasi/Data/Probis:
  ✅ Soft recommendation (no hard error)
```

### Verification & Validation Workflow

**When user tries to submit (status: draft → submitted):**

1. Check hard constraints → reject if not met
2. Warn on soft constraints → allow proceed with warning
3. Save state: submitted
4. Send to verifikator queue

**When verifikator tries to verify → approve:**

1. Check hard constraints → reject if not met
2. Record verified, waiting for validasi

**When validator tries to validate → approve:**

1. All checks done
2. Record approved → show on portal

---

## Testing Strategy

### Manual Test Cases

#### Test 1: Create new Probis, add Layanan relationship
```
1. /cms/proses-bisnis/baru
2. Fill form (opd, name, rab3, etc)
3. Save as draft
4. Detail page shows "Layanan yang Didukung" section (empty)
5. Click "Kelola" button
6. Dialog opens showing available layanan
7. Multi-select 2–3 layanan
8. Click "Simpan"
9. Toast: "Hubungan berhasil disimpan"
10. Detail refreshes, shows selected layanan in section
```

#### Test 2: Try submit Aplikasi without Probis linking
```
1. /cms/aplikasi/baru
2. Fill form (opd, name, raa3, etc)
3. Try to save as "submit"
4. Error toast: "Aplikasi wajib tertaut ke minimal satu proses bisnis"
5. Click "Kelola Probis"
6. Select 1+ probis
7. Save
8. Try to submit again → succeeds
```

#### Test 3: Navigate between related records
```
1. /cms/proses-bisnis/[id] (view)
2. See "Layanan yang Didukung: 3"
3. Click layanan link → navigate to /cms/layanan/[id]
4. Verify layanan detail shows this probis in its "Proses Bisnis" section
5. Click back to probis → still on probis detail
```

#### Test 4: Performance - large relationship set
```
1. Record with 50+ relationships
2. Detail page loads in <1s
3. Relationship manager dialog opens in <500ms
4. No lag when multi-selecting
```

### Regression Testing

```
✅ Existing Probis form still works (no relationships)
✅ Existing Layanan form still works
✅ Existing Data form still works
✅ Existing Aplikasi form still works
✅ Existing Infrastruktur form still works
✅ List pages still work
✅ Verification/Validation workflow still works
✅ Portal read-only display still works
✅ Export still works (includes relationships)
✅ Import still works (can import relationships)
```

---

## Deployment Considerations

### Database

```
✅ No schema changes (M2M tables already exist)
✅ No migrations needed
✅ Data integrity: no data loss
```

### Performance Impact

```
Queries:
  ✅ Already optimized (indexes on FK columns)
  ✅ Relationships fetched as JSON arrays (single query)

Build:
  ✅ No new dependencies
  ✅ No build time increase

Bundle:
  ✅ Minimal increase (~2–3KB new components)
```

### Rollback Plan

```
If issues detected:
  1. Revert feature branch to baseline
  2. Clear Next.js cache (pnpm build)
  3. Redeploy
  4. All data intact (no schema changes)
```

---

## Success Criteria

### Scope 2 Completion Criteria

```
✅ All 10 M2M relationships display in detail pages
✅ Users can link/unlink relationships in edit mode
✅ Hard constraints validated (Aplikasi→Probis, Data→Probis)
✅ Cross-domain navigation works
✅ Performance acceptable (<1s page load)
✅ No regressions in existing features
✅ Manual testing passed (all 4 test cases)
✅ Code reviewed & approved
✅ Documentation complete
```

---

## References

### Database

```
M2M Tables: 10 junction tables with 1,884+ records
Indexes: Already optimized on FK columns
Queries: Already optimized with JSON aggregation
```

### Code Examples

```
lib/data/cms-repo.ts (lines 44–48): Data relationships query
lib/aplikasi/cms-repo.ts (lines 41–43): Aplikasi relationships query
lib/probis/copy-period.ts (lines 6–12): M2M table linking
```

### Design System

```
Components: Button, Badge, Dialog, Card (all from shadcn/ui)
Icons: Hugeicons (ExternalLinkIcon, etc)
Layout: Grid, Flex, responsive Tailwind utilities
Animations: GSAP, AOS (optional)
```

---

## Conclusion

**Scope 2 is a pure UI implementation** with existing database & queries as foundation.

**Effort Estimate:** 15–25 hours total (3–4 weeks, 1 FTE)

**Timeline:** Dependent on Scope 1 completion (2–3 days) → Start Scope 2 immediately after

**Next Phase:** After Scope 2, proceed to Scope 3 (Gap Analysis per OPD)

---

**Author:** Kiro (Claude Haiku 4.5)  
**Date:** 3 Desember 2026, 00:15 UTC  
**Status:** REQUIREMENT ANALYSIS COMPLETE

Ready for implementation when approved.
