# 04 — INTEGRASI GAP ANALYSIS DAN PETA RENCANA

**Status:** 📋 REQUIREMENT OUTLINE  
**Date:** 3 Desember 2026  
**Agent:** Kiro (Claude Haiku 4.5)  
**Scope:** Scope 4 / Implementation Phase 4

---

## Quick Summary

**What:** Link gap analysis recommendations to roadmap items (Peta Rencana)

**Current State:**
- ✅ 2,541 gap_analyses records (from Scope 3)
- ✅ 249 roadmap_items records
- ⚠️ Only 50 gaps linked to roadmap (FK: gap_analyses.roadmap_item_id)
- ✅ Schema supports linking (FK constraint exists)

**Goal:**
- Gaps can be linked to roadmap items
- Roadmap shows which gaps are addressed
- UI to manage linking
- Avoid duplicate links

**Effort:** 15–25 hours (Depends on Scope 2 & 3)

---

## Database Foundation

### Linking Schema

```sql
CREATE TABLE gap_analyses (
  ...
  roadmap_item_id UUID REFERENCES roadmap_items(id),  -- FK to roadmap
  ...
);

CREATE TABLE roadmap_items (
  ...
  created_at TIMESTAMP,
  ...
);

-- Current state:
-- gap_analyses: 2,541 records (only ~50 have roadmap_item_id != NULL)
-- roadmap_items: 249 records
```

### Linking Implications

**Gap → Roadmap:**
- Many gaps can link to one roadmap item (N:1 relationship)
- One gap should link to at most one roadmap item (1:1 or NULL)

**Roadmap → Gaps:**
- One roadmap item can have many gaps linked to it (1:N)
- Useful for showing "What gaps does this roadmap item address?"

---

## Implementation Outline

### Phase 1: Gap-Roadmap Linking UI (5 days)

**Components:**
- `components/cms/gap-roadmap-selector.tsx` → Dialog/Selector
- `components/cms/roadmap-gap-list.tsx` → Show linked gaps in roadmap detail

**Features:**
- Gap detail page: Selector to link/unlink roadmap item
- Roadmap detail page: Show all linked gaps
- Validation: Prevent duplicate links
- Display: Show "Linked to Roadmap" status in gap list

### Phase 2: Backfill Linking (3 days)

**Goal:** Link unlinked gaps to matching roadmap items (auto-match by domain/priority/year)

**Strategy:**
- Match gap.domain with roadmap_item.domain
- Match gap.priority with roadmap_item.priority (soft)
- Match gap.created_at year with roadmap_item.year
- Create linkage if exactly one match found
- Leave unmatched gaps for manual linking

**Script:** `scripts/backfill-gap-roadmap-links.mts`

### Phase 3: Roadmap Integration Dashboard (3 days)

**New Component:** `components/cms/roadmap-gap-integration-dashboard.tsx`

**Metrics:**
- Gaps vs Roadmap coverage (% gaps linked to roadmap items)
- Roadmap items by number of linked gaps
- Gaps by linking status (linked, unlinked, pending)

**Charts:**
- Stacked bar: linked vs unlinked gaps per domain
- Pie: roadmap items with/without gaps
- Timeline: gaps → roadmap → implementation progress

### Phase 4: Status Synchronization (3 days)

**Workflow:**
1. Gap created → Status: "terbuka" (open)
2. Gap linked to roadmap → Status: "diusulkan" (proposed)
3. Roadmap item status changes → Update gap?
4. Roadmap item status: "terlaksana" (completed) → Gap status: "ditindaklanjuti" (addressed)

**Server Actions:**
- `linkGapToRoadmap(gapId, roadmapItemId)`
- `unlinkGapFromRoadmap(gapId)`
- `syncGapStatus(roadmapItemId)` → Bulk update gaps when roadmap status changes

### Phase 5: Testing & Validation (3 days)

**Tests:**
- Link gap to roadmap → verify FK saved
- Unlink → verify FK cleared
- Roadmap detail shows linked gaps
- Gap detail shows linked roadmap
- Circular reference prevention (gap → roadmap → gap)
- Backfill script runs without errors
- Duplicate link prevention

---

## Implementation Checklist

- [ ] Query function: `getGapsForRoadmapItem(roadmapItemId)`
- [ ] Query function: `getRoadmapItemForGap(gapId)`
- [ ] Repository: `lib/gap/repo.ts` extensions
- [ ] Component: `components/cms/gap-roadmap-selector.tsx`
- [ ] Component: `components/cms/roadmap-gap-list.tsx`
- [ ] Component: `components/cms/roadmap-gap-integration-dashboard.tsx`
- [ ] Server Action: `linkGapToRoadmap()`
- [ ] Server Action: `unlinkGapFromRoadmap()`
- [ ] Server Action: `syncGapStatus()`
- [ ] Script: `scripts/backfill-gap-roadmap-links.mts`
- [ ] Update Gap Detail Page: Add roadmap link section
- [ ] Update Roadmap Detail Page: Add gap link section
- [ ] Manual testing
- [ ] Backfill execution & validation
- [ ] Regression testing

---

## Implementation Notes

### Many-to-Many vs One-to-Many?

Currently: One gap → One roadmap item (or NULL)

**Alternative:** Multiple gaps → One roadmap item (more flexible)

**Chosen:** One-to-Many (simpler, matches current FK design)

### Circular Prevention

**Risk:** Gap A → Roadmap Item X → Gap B → Roadmap Item Y → Gap A

**Prevention:** Roadmap items don't have FK to gaps (gaps link to roadmap, not vice versa)

### Status Mapping

```
Gap Status → Roadmap Item Status:
  terbuka → (no roadmap) OR (roadmap: direncanakan)
  diusulkan → roadmap: direncanakan
  ditindaklanjuti → roadmap: berjalan or terlaksana
  diabaikan → (not linked)
```

---

## Dependencies

- **Requires:** Scope 2 (Domain Integration) + Scope 3 (Gap Analysis)
- **Enables:** None (independent feature)
- **Impacts:** Peta Rencana dashboard, Gap Analysis dashboard

---

## Related Documentation

- Scope 2: Domain Integration
- Scope 3: Gap Analysis per OPD
- Scope 5: Visualisasi Peta Topologi (can reference gap-roadmap metrics)
- Database Audit: Section on roadmap_items & gap_analyses tables

---

**Status:** OUTLINE ONLY  
**Next:** Implementation after Scope 3 complete (4–5 weeks)

---
