# 03 — GAP ANALYSIS PER OPD

**Status:** 📋 REQUIREMENT OUTLINE  
**Date:** 3 Desember 2026  
**Agent:** Kiro (Claude Haiku 4.5)  
**Scope:** Scope 3 / Implementation Phase 3

---

## Quick Summary

**What:** Display and filter 2,541 gap analysis records per OPD with dashboard metrics

**Current State:**
- ✅ 2,541 gap_analyses records in database
- ✅ Each gap has: domain, priority, status, created_by user (→ opd)
- ❌ UI missing: OPD filter, dashboard charts, gap detail page

**Goal:**
- Filter gaps by user's OPD
- Show dashboard with metrics (by domain, priority, status)
- Display gap detail with recommendations
- Link to Peta Rencana (Scope 4)

**Effort:** 20–30 hours (Blocked on Scope 2 Completion)

---

## Database Foundation

### gap_analyses Table

```sql
CREATE TABLE gap_analyses (
  id UUID PRIMARY KEY,
  code TEXT,
  period_id UUID REFERENCES architecture_periods(id),
  domain TEXT,  -- probis, layanan, data, aplikasi, infrastruktur, keamanan
  priority TEXT,  -- tinggi, sedang, rendah
  status TEXT,  -- terbuka, diusulkan, ditindaklanjuti, diabaikan
  subject_code TEXT,  -- Optional: code of related entity
  as_is TEXT,  -- Situasi current state
  target TEXT,  -- Situasi target
  rekomendasi TEXT,  -- Recommendation
  created_by UUID REFERENCES users(id),  -- Link to OPD via users.opd_id
  roadmap_item_id UUID REFERENCES roadmap_items(id),  -- Link to Scope 4
  created_at TIMESTAMP,
  ...
);

-- 2,541 records existing
```

### Key Query Pattern

```sql
SELECT g.*, u.opd_id FROM gap_analyses g
JOIN users u ON u.id = g.created_by
WHERE u.opd_id = $1  -- Filter by OPD
  AND g.period_id = $2  -- Filter by period
ORDER BY g.priority DESC, g.created_at DESC
```

---

## Implementation Outline

### Phase 1: OPD-Filtered Gap List (5 days)

**Components:**
- `/cms/gap-analysis/page.tsx` → List with OPD filter
- `components/cms/gap-list.tsx` → Table with sort/filter
- `app/cms/gap-analysis/actions.ts` → Fetch gaps, update status

**Features:**
- OPD dropdown (auto-filter to user's OPD if not readAll)
- Period selector
- Domain filter (probis, layanan, data, aplikasi, infrastruktur, keamanan)
- Priority filter (tinggi, sedang, rendah)
- Status filter (terbuka, diusulkan, ditindaklanjuti, diabaikan)
- Search (by subject_code, rekomendasi)
- Sort (by priority, domain, status, date)
- Pagination

### Phase 2: Gap Dashboard (3 days)

**New Component:** `components/cms/gap-dashboard.tsx`

**Metrics:**
- Total gaps (by domain pie chart)
- Gaps by priority (bar chart)
- Gaps by status (donut chart)
- Trend: gaps over time (if data supports)

**Libraries:** Chart.js (already in project)

### Phase 3: Gap Detail Page (3 days)

**Route:** `/cms/gap-analysis/[id]/page.tsx`

**Display:**
- Gap details (domain, priority, status, as-is, target, recommendation)
- Subject entity (probis/layanan/data code, name, link to detail)
- Created by (OPD, user, date)
- Related roadmap item (if linked)
- Action buttons:
  - Change status (if permission)
  - Link to roadmap (if permission)
  - Dismiss/Ignore

### Phase 4: Gap Status Management (3 days)

**Server Actions:**
- `updateGapStatus(gapId, newStatus)` → Update status
- `linkGapToRoadmap(gapId, roadmapItemId)` → Link to Scope 4
- `dismissGap(gapId)` → Ignore gap

**Permissions:**
- `can.manageGaps()` → Edit gap status

### Phase 5: Testing & Integration (3 days)

**Tests:**
- Filter by OPD (user sees only own gaps)
- Filter by domain/priority/status
- Dashboard metrics accurate
- Link to roadmap works (after Scope 4)
- Status update persists

---

## Implementation Checklist

- [ ] Query function: `getGapsForOPD(actor, filters)`
- [ ] Repository: `lib/gap/repo.ts` extensions
- [ ] Component: `components/cms/gap-list.tsx`
- [ ] Component: `components/cms/gap-dashboard.tsx`
- [ ] Component: `components/cms/gap-detail.tsx`
- [ ] Server Action: `updateGapStatus()`
- [ ] Server Action: `linkGapToRoadmap()`
- [ ] Page: `/cms/gap-analysis/page.tsx`
- [ ] Page: `/cms/gap-analysis/[id]/page.tsx`
- [ ] Manual testing (all filters, all statuses)
- [ ] Regression testing (other modules)

---

## Related Documentation

- Scope 2: Domain Integration (prerequisite)
- Scope 4: Gap ↔ Roadmap linking
- Database Audit: Section on gap_analyses table

---

**Status:** OUTLINE ONLY  
**Next:** Implementation after Scope 2 complete (3–4 weeks)

---
