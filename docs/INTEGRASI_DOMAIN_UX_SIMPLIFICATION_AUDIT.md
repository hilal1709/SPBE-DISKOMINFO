# Integrasi Domain UX/UI Audit & Simplification — SPBE Diskominfo

**Audit Date:** December 3, 2026  
**Type:** READ-ONLY UX/UI Audit  
**Status:** COMPLETE — Findings & Recommendations Ready

---

## Executive Summary

The **Integrasi Domain** feature provides comprehensive domain relationship mapping across 6 SPBE domains (Probis, Layanan, Data, Aplikasi, Infrastruktur, Keamanan). The current UI is **information-rich but visually dense**, with significant redundancy in how relationships are displayed.

**Key Findings:**
- ✅ Core functionality is well-designed (application-centric, impact analysis)
- ⚠️ **Information is repeated across multiple visualizations** (statistics, charts, tables, maps)
- ⚠️ **Impact analysis chart and direct relationship table are redundant**
- ⚠️ **Domain map and record map overlap in function** (both show relationships)
- ⚠️ **Flow lanes component lacks context** when hidden from public view
- ⚠️ **Storage type column** in relationship table is technical jargon (junction/JSONB/text)
- ⚠️ **Empty relationship messages are inconsistent** in flow lanes

**Recommendation:** Consolidate redundant sections, simplify technical terminology, clarify information hierarchy.

---

## 1. Current UI Structure Inventory

### 1.1 Main Integration Dashboard Components

| Component | Location | Purpose | Type | Display |
|---|---|---|---|---|
| **ExploreHint** | Top banner | Contextual guidance | Info Panel | "Panduan Integrasi Domain" + tips |
| **FilterBar** | Below banner | Filter by domain, OPD, period | Filter UI | Dropdowns + multiselect |
| **FilterChips** | Below FilterBar | Active filter tags | Tag Display | Removable pills |
| **StatRow** | Cards section | Key metrics (4 stat cards) | Statistics | Cards with values |
| **DomainMap** | Card 1 | Visual domain relationship network | Visualization | Interactive SVG + mobile grid |
| **DataTable** (search) | Card 2 | Record selection (searchable) | Table | Paginated, 10 rows/page |
| **Segmented** | Card 3 header | Switch simulation mode | Toggle | "Perubahan data" vs "Penghapusan data" |
| **Impact Analysis** | Card 3 body | Affected records + impact chart | Analysis | Bar chart + badges + table |
| **AppFlowLanes** | Card 4 (if app selected) | Application-centric lanes | Flow Diagram | 5 horizontal scrollable lanes |
| **RecordMap** | Card 5 (if selected) | Direct neighbors graph | Visualization | SVG with legend + table below |
| **DataTable** (impacts) | Below RecordMap | All affected records | Table | Paginated, sortable |
| **DataTable** (direct edges) | Below impacts | Direct relationships | Table | Paginated |
| **DetailDialog** | Modal | Drill-down record details | Modal | 4 fields + actions |

**Total Visual Elements: 13 primary components**

### 1.2 Section Nesting & Visibility

```
╔════════════════════════════════════════════════════════════════╗
║ ExploreHint (always)                                           ║
║ Banners (data availability, security scope, performance limit) ║
║ FilterBar + FilterChips                                        ║
╠════════════════════════════════════════════════════════════════╣
║ StatRow (4 cards: validated records, relations, % linked, domains) ║
╠════════════════════════════════════════════════════════════════╣
║ [IF records exist]                                             ║
║  Card 1: DomainMap (visual + mobile grid)                      ║
║  Card 2: DataTable (search & record selection)                 ║
║  Card 3: Impact Analysis                                       ║
║    ├─ Selection info + badges (3 badges)                       ║
║    ├─ Impact simulation mode toggle (2 options)                ║
║    ├─ BarChart (impact per domain)                             ║
║    └─ Explain text                                             ║
║  Card 4: AppFlowLanes (IF application selected)                ║
║  Card 5: RecordMap (IF record selected)                        ║
║    ├─ Legend (4 connection types)                              ║
║    ├─ SVG diagram                                              ║
║    └─ Explain text                                             ║
║  DataTable (affected records)                                  ║
║  DataTable (direct edges)                                      ║
╚════════════════════════════════════════════════════════════════╝
```

---

## 2. Detailed Redundancy Analysis

### 2.1 Statistics Redundancy

| Information | Display 1 | Display 2 | Display 3 | Display 4 | Issue |
|---|---|---|---|---|---|
| **Record count per domain** | StatRow cards | DomainMap | Impact chart x-axis labels | — | ✅ Acceptable (different contexts) |
| **Domain name + count** | StatRow + hint text | DomainMap buttons | — | — | ⚠️ MINOR redundancy |
| **Total validated records** | StatCard "Record tervalidasi" | — | — | — | ✅ Singular, acceptable |
| **Total relations** | StatCard "Relasi antardomain" | DomainMap curve labels | — | — | ⚠️ MODERATE redundancy |
| **% linked records** | StatCard (single %) | — | — | — | ✅ Acceptable |
| **Domain count** | StatCard "Domain terhubung" | — | — | — | ✅ Acceptable |

**Finding:** `StatCard "Relasi antardomain"` and **DomainMap curve labels** show the same total relationship count. This is `REDUNDANT`.

### 2.2 Relationship Visualization Redundancy

| Visualization | Shows | Level | Input | Interaction |
|---|---|---|---|---|
| **DomainMap** | 6 domains + curved lines showing relation counts | High level | Filtered records | Click domain to filter |
| **RecordMap** | Selected record + direct neighbors + connection types | Medium level | Direct edges only | Click record to switch selection |
| **DataTable (direct edges)** | From → To → Relationship type → Storage form | Detailed | All 4 connection types | Sort/search |
| **AppFlowLanes** | 5 lanes (services, input, app, output, infrastructure, security) | Medium level | Application-specific | Click to open detail |

**Finding:** 
- `DomainMap` and `RecordMap` both visualize relationships but serve different purposes (global overview vs. local neighbors).
- `AppFlowLanes` is **highly specific to applications only**, making it invisible 83% of the time (5 of 6 domains won't trigger it).
- `DataTable (direct edges)` is **repetitive after RecordMap** — same data, different presentation.

**Status:** `MODERATE redundancy` — visualizations serve different levels but could be consolidated.

### 2.3 Impact Analysis Redundancy

| Component | Shows | Purpose |
|---|---|---|
| **BarChart** | Affected records per domain (pasti vs potensi) | High-level impact summary |
| **Badges** (3x) | "3 domain terkait", "X record terkait", "Y relasi langsung" | Same info as chart + detail table |
| **DataTable (impacts)** | Record, Domain, Jangkauan, Dampak, Reason | Detailed impact breakdown |

**Finding:** 
- `BarChart` and `Badges` show essentially the same information (record count per domain).
- `BarChart` and `DataTable (impacts)` are **definitely redundant** — chart aggregates what table shows in detail.
- **Choice:** Keep chart OR keep table, not both (unless drill-down is explicit).

**Status:** `HIGH redundancy` — Chart can be removed if table shows all info clearly.

### 2.4 Storage Type Information

**Location:** `DataTable (direct edges)` column "Bentuk referensi"  
**Values:** "Relasi tersimpan" (junction), "Referensi JSONB", "Referensi kode/nama"  
**Issue:**
- Technical jargon unlikely to be understood by business users
- Decision to show storage type unclear — does it affect interpretation?
- Not mentioned in impact analysis or other UI sections

**Status:** `UNNECESSARY technical information` — Should clarify purpose or remove.

### 2.5 Flow Lanes Context Issue

**Component:** `AppFlowLanes`  
**Issue:**
- Only visible when **application is selected** (5 out of 6 domains won't trigger it)
- When hidden, no explanation why
- Sudden appearance when switching to application may confuse users
- Each lane shows max 8 items, "+N lainnya" for overflow (truncated data)

**Status:** `POOR context & discoverability` — Feature exists but isn't obvious.

### 2.6 Empty State Inconsistency

| Lane | Empty State Message | Tone |
|---|---|---|
| Layanan | "Belum ada layanan yang didukung" | Descriptive |
| Data masuk | "Belum ada data masuk" | Descriptive |
| Data keluar | "Belum ada data keluar" | Descriptive |
| Infrastruktur | "Belum tercatat di infrastruktur" | Passive |
| Keamanan | "Belum ada kegiatan keamanan" | Descriptive |

**Status:** `MINOR inconsistency` — "Belum tercatat" vs "Belum ada" (3 tone variations).

---

## 3. Information Architecture Review

### 3.1 Application-Centered Integration (Working Well ✅)

**Current Design:** When user selects an application, the system shows:
1. Services supported (via `AppFlowLanes`)
2. Data input + output
3. Infrastructure backing
4. Security activities

**Assessment:** ✅ **Excellent application focus**. This is the clearest path in the current UI.

### 3.2 Process Business (Probis) Integration (Unclear ⚠️)

**Current Design:** Probis appears in:
- `DomainMap` (domain node)
- `RecordMap` (if selected)
- `DataTable (search)` (can select)
- `AppFlowLanes` ("Data masuk/keluar" may reference Probis indirectly)

**Issue:** No dedicated visual representation of **how Probis connects to other domains** without selecting it. Many-to-many relationships with Probis are hidden in table rows.

**Status:** `UNCLEAR relationship direction` — Should make Probis role more explicit.

### 3.3 Many-to-Many Relationships (Somewhat Clear ⚠️)

**Current Design:**
- `DomainMap` shows **line thickness = number of relationships**
- `DataTable (direct edges)` lists all edges with "Dari → Ke" columns
- `RecordMap` shows only **direct neighbors** (may hide indirect paths)

**Issue:** 
- **DomainMap curve thickness** implies "how many relationships" but doesn't show **one-to-one vs. one-to-many** distinction clearly
- Example: "10 relasi antara Aplikasi dan Data" could mean 1 app to 10 datasets OR 2 apps to 5 datasets each — unclear without table drill-down

**Status:** `ACCEPTABLE but could clarify` — Table provides the detail, but visual could be more explicit.

---

## 4. Visual Hierarchy & Density Issues

### 4.1 Card Stacking (Too Many Sections)

**Current flow (when record selected):**
1. Filter + chips
2. StatRow (4 cards)
3. DomainMap Card
4. DataTable (search)
5. Impact Analysis Card (with 3 sub-sections: badges, chart, table)
6. AppFlowLanes Card (IF application)
7. RecordMap Card (IF record selected)
8. 2 Additional DataTables (impacts + direct edges)

**Issue:** 
- **8–9 sections** to scroll through
- 2 DataTables at bottom are buried below fold
- Card header repetition ("Peta hubungan", "Visualisasi keterkaitan data", etc.)

**Status:** `POOR visual rhythm` — Too many sections, unclear which is most important.

### 4.2 Card Sizing & Spacing

**Desktop (observed):**
- StatRow: 4 cards in a row (120px each roughly)
- DomainMap Card: Full width (too large for small screens)
- DataTable: Full width (compact, appropriate)
- Impact Card: Full width, 3+ sub-elements inside
- AppFlowLanes: Full width, horizontal scroll (mobile-unfriendly)
- RecordMap: Full width, horizontal scroll

**Mobile (observed):**
- StatRow: Stacks (2x2 or all stacked, confirmed from code)
- DomainMap: Grid layout fallback (confirmed)
- Other cards: Full width (readable but tall)

**Status:** `ACCEPTABLE spacing`, but **card count is overwhelming**.

### 4.3 Badge Overuse

**Badges in view:**
- StatCard badges (4x per card, e.g., "Periode 2024–2028")
- Filter active chips (removable pills)
- Impact badges (3x: "3 domain terkait", "X record terkait", etc.)
- Status badges (in tables: "Pasti pada tautan", "Potensi")

**Issue:** 
- Impact badges are **redundant to chart** below them
- Design system says **don't overuse badges** (use selectively)

**Status:** `MODERATE overuse` — Badges in impact section could be removed.

---

## 5. UX & Visual Review Findings

### 5.1 Hierarch Visual ✅/⚠️

| Element | Hierarchy | Assessment |
|---|---|---|
| ExploreHint | Low (banner) | Appropriate for guidance |
| StatRow | High (prominent cards) | Good emphasis on key metrics |
| DomainMap | High (large card) | Appropriate for overview |
| RecordMap | Medium (after search) | Conditional, appropriate |
| AppFlowLanes | Medium (after record select) | Hidden from most users |
| Impact Chart | Medium | Should be higher or removed |
| DataTables | Low (buried at bottom) | Should be more accessible |

**Finding:** Hierarchy is roughly correct, but **DataTables are under-emphasized** despite containing the most detailed relationship data.

### 5.2 Consistency

| Aspect | Status | Notes |
|---|---|---|
| **Color usage** | ✅ | Palet merek applied consistently |
| **Button styles** | ✅ | Shadcn/ui standard |
| **Empty states** | ⚠️ | Minor tone inconsistency in flow lanes |
| **Terminology** | ⚠️ | "Relasi" vs "Hubungan" (mixed usage) |
| **Storage type labels** | ⚠️ | Technical jargon not user-friendly |

### 5.3 Responsiveness

| Breakpoint | Assessment |
|---|---|
| **Desktop (≥1024px)** | ✅ Good — Multi-column, horizontal scrolls readable |
| **Tablet (768–1023px)** | ⚠️ Okay — Single column, horizontal scrolls present |
| **Mobile (<768px)** | ⚠️ Limited — DomainMap mobile fallback, RecordMap hard to read, AppFlowLanes needs horizontal scroll |

**Issue:** Horizontal scroll on `RecordMap` and `AppFlowLanes` is awkward on mobile. No collapse/expand options for large sections.

### 5.4 Load State & Error Handling

**Observed:**
- Banners for data unavailability ✅
- Banners for security scope ✅
- Banners for performance limits ✅
- EmptyState for no records ✅
- EmptyState for no impacts ✅
- EmptyState in each flow lane (consistent) ✅

**Status:** ✅ **Well handled**.

### 5.5 Navigation & Discoverability

| Feature | Status | Notes |
|---|---|---|
| **Record selection** | ✅ | Clear table interaction |
| **Domain filtering** | ✅ | Obvious DomainMap buttons |
| **Detail drill-down** | ⚠️ | Modal opens but context could be clearer |
| **Back to parent** | ⚠️ | No breadcrumb, relies on close button |
| **Link to other dashboards** | ✅ | Buttons present in detail modal |

---

## 6. Proposed Simplified UI Structure

### 6.1 High-Level Organization (Revised)

```
╔════════════════════════════════════════════════════════════════╗
║ ExploreHint + Banners (data, security, limits)                 ║
║ FilterBar + FilterChips (domain, OPD, period)                  ║
╠════════════════════════════════════════════════════════════════╣
║ SECTION 1: Overview                                            ║
║  StatRow (4 metrics: validated records, relations, % linked,   ║
║           domains connected)                                   ║
╠════════════════════════════════════════════════════════════════╣
║ SECTION 2: Domain Relationship Overview                        ║
║  DomainMap (interactive network or mobile grid)                ║
║  → Allows user to understand overall landscape                 ║
╠════════════════════════════════════════════════════════════════╣
║ SECTION 3: Record Selection & Analysis (Tabs or Accordion)     ║
║  Tabs: ["Search", "Analysis"]                                  ║
║                                                                 ║
║  Tab 1: Search                                                 ║
║   DataTable (search all records, select one)                   ║
║   → Click record to switch to Analysis tab                     ║
║                                                                 ║
║  Tab 2: Analysis (IF record selected)                          ║
║   Selected record info + simulation mode toggle                ║
║                                                                 ║
║   [IF application selected]                                    ║
║    AppFlowLanes (5 lanes: services, input, app, output, etc.)  ║
║                                                                 ║
║   RecordMap (direct neighbors, visual + legend)                ║
║   → Explain connection types                                   ║
║                                                                 ║
║   Impact Summary (consolidated):                              ║
║    - Remove redundant impact chart (keep table instead)         ║
║    - Badges → 1 single badge "X impacts across Y domains"      ║
║    - Table with: Record, Domain, Impact type, Reason           ║
║                                                                 ║
║   Direct Relationships (collapsed by default):                 ║
║    - Toggle "Show details" or "Expand"                         ║
║    - Table with: From, To, Relationship, Storage (optional)    ║
╚════════════════════════════════════════════════════════════════╝
```

### 6.2 Key Changes Proposed

| Current | Proposed | Rationale |
|---|---|---|
| **8–9 sections** | **3 main sections** | Reduce cognitive load |
| **Impact chart + badges + table** | **1 consolidated impact table** | Remove redundancy |
| **DomainMap → RecordMap → 2 tables** | **Tabs: Search vs Analysis** | Clarify workflow |
| **AppFlowLanes always visible** | **AppFlowLanes conditional** (is correct) + labeled | Make it obvious why hidden |
| **Storage type column** | **Remove or move to tooltip** | Reduce technical jargon |
| **Multiple DataTables** | **Tab/collapse structure** | Reduce scrolling |

### 6.3 New Information Hierarchy

**Tier 1 (Always visible):**
- Filters
- StatRow overview

**Tier 2 (Primary content):**
- DomainMap (understand landscape)
- Search tab (find records)

**Tier 3 (Secondary — requires action):**
- Analysis tab (appears after record selected)
- AppFlowLanes (appears only for applications)
- RecordMap (relationship details)
- Impact table (what breaks if changed)

**Tier 4 (Tertiary — optional details):**
- Direct relationships table (expand button)

---

## 7. Component-Level Revisions

### 7.1 Impact Analysis Card (Major Revision)

**Current:**
```
┌─────────────────────────────┐
│ Analisis Dampak             │
│ [Explanation text]          │
│ Jenis simulasi: [dropdown]  │
│ ┌─────────────────────────┐ │
│ │ [3 redundant badges]    │ │
│ ├─────────────────────────┤ │
│ │ [BarChart - duplicate]  │ │
│ ├─────────────────────────┤ │
│ │ [Detail text]           │ │
│ └─────────────────────────┘ │
│ [Affected records table]     │
│ [Direct relationships table] │
└─────────────────────────────┘
```

**Proposed:**
```
┌──────────────────────────────────┐
│ Analisis Dampak Record           │
│ [Selected record info]           │
│                                  │
│ Jenis simulasi: [toggle buttons] │
│ ┌──────────────────────────────┐ │
│ │ [1 summary badge]            │ │
│ │ "Simulasi menemukan: 8 record│ │
│ │  terdampak di 3 domain lain" │ │
│ ├──────────────────────────────┤ │
│ │ Daftar record terdampak:     │ │
│ │ [Table: Record | Domain |    │ │
│ │  Dampak pasti/potensi | ...]│ │
│ │                              │ │
│ │ [X] Tampilkan relasi langsung│ │
│ │     [Collapsed table]        │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```

**Changes:**
- Remove BarChart (redundant to table)
- Consolidate badges into 1 summary
- Move "Bentuk referensi" to tooltip (optional detail)
- Collapse direct relationships by default
- Use toggles instead of dropdown for simulation mode

### 7.2 AppFlowLanes (Minor Enhancement)

**Current Issue:** Hidden without explanation when non-application is selected.

**Proposed:**
- Add contextual label: "Aliran integrasi (hanya untuk Aplikasi)"
- When hidden, show a **single-line placeholder**: "Lajur aliran tersedia saat Anda memilih Aplikasi"
- Make max-items limit (8) more explicit: "8 terbaru" with link to full list

### 7.3 RecordMap (No Major Change)

**Keep as-is**, but:
- Move below AppFlowLanes (AppFlowLanes first if present)
- Add skip link: "Lompat ke daftar relasi lengkap"

### 7.4 Storage Type Column (Terminology Improvement)

**Current:**
- "Relasi tersimpan"
- "Referensi JSONB"
- "Referensi kode/nama"

**Proposed Options:**
1. **Remove entirely** (most users don't care about storage layer)
2. **Move to tooltip** with explanation: "Jenis penyimpanan: junction table (pasti) vs referensi teks (mungkin usang)"
3. **Rename to simpler terms:**
   - "Penyimpanan" → "Tipe tautan"
   - "Relasi tersimpan" → "Langsung (table junction)"
   - "Referensi JSONB" → "Langsung (referensi JSON)"
   - "Referensi kode/nama" → "Tidak langsung (kode/nama)"

**Recommendation:** **Remove** (or move to tooltip). Business users don't need this distinction.

### 7.5 Filter State (Minor Enhancement)

**Keep as-is**, but:
- Add "(default)" suffix to active period if no filter applied: "Periode: 2024–2028 (default)"
- Color-code OPD filter differently when only 1 OPD is selected (unusual case)

---

## 8. Example Workflows

### 8.1 Workflow A: Understand Overall Landscape (New User)

**Current:**
1. Land on page
2. See 4 stat cards
3. See DomainMap (must click domain to understand size)
4. See search table
5. Lost — not sure what to do next

**Proposed:**
1. Land on page → See 4 stat cards + ExploreHint
2. See DomainMap with **clear label: "Klik domain untuk melihat record"**
3. Click domain OR search table
4. Clear progression

**Improvement:** ✅ Clearer next steps

### 8.2 Workflow B: Analyze Application Impact (Advanced User)

**Current:**
1. Search + select Aplikasi A
2. Impact section shows 3 redundant badges
3. BarChart shows same data as table below
4. Must scroll to see AppFlowLanes
5. Must scroll more to see RecordMap
6. Must scroll to table (3rd table)

**Proposed:**
1. Search + select Aplikasi A
2. See 1 summary badge + toggle "Perubahan data/Penghapusan data"
3. Immediately see AppFlowLanes (IN CONTEXT — "Aliran Aplikasi")
4. See RecordMap
5. Expandable section "Daftar record terdampak" shows table
6. Expandable section "Relasi langsung" shows details

**Improvement:** ✅ Faster, less scrolling, clearer workflow

### 8.3 Workflow C: Find Specific Relationship

**Current:**
1. No good entry point
2. Must select a record first
3. Hope it shows in RecordMap or table

**Proposed:**
1. Add "Quick lookup" button in filter section: "Cari hubungan spesifik"
2. Opens modal: "Dari [dropdown domain] [search] ke [dropdown domain]"
3. Returns matching relationships

**Improvement:** ✅ New workflow enabled

---

## 9. Component Consolidation Matrix

| Current Component | Proposed Status | Reason |
|---|---|---|
| **ExploreHint** | ✅ Keep | Useful contextual guidance |
| **FilterBar** | ✅ Keep | Essential for scoping |
| **FilterChips** | ✅ Keep | Clear active filters |
| **StatRow** | ✅ Keep | Key metrics well-placed |
| **DomainMap** | ✅ Keep | Essential overview |
| **DataTable (search)** | ✅ Keep | Record discovery |
| **Segmented (simulation mode)** | ✅ Keep | User choice |
| **BarChart (impact)** | ❌ Remove | Duplicate to table data |
| **Badges (3x)** | ⚠️ Consolidate to 1 | Remove redundancy |
| **AppFlowLanes** | ✅ Keep (enhance visibility) | Application-focused insight |
| **RecordMap** | ✅ Keep | Relationship details |
| **DataTable (impacts)** | ✅ Keep (move up, expand control) | Key details |
| **DataTable (direct edges)** | ⚠️ Collapsible | Move to expansion section |

**Result:** Remove 1 component (BarChart), consolidate 4 badges → 1, make 1 collapsible. **Total reduction: 2–3 visual elements**.

---

## 10. Terminology Consistency

| Current Terms | Proposed Standard | Applies To |
|---|---|---|
| "Relasi" vs "Hubungan" | Standardize to **"Hubungan"** | All UI text (more formal) |
| "Pasangan record" | **"Pasangan"** or "Hubungan langsung" | Tables |
| "Record terdampak" | Keep | Impact analysis |
| "Aliran aplikasi" | Keep | AppFlowLanes context |
| "Lajur" (lane) | Keep | AppFlowLanes structure |
| "Visualisasi keterkaitan" | Rename to **"Peta Hubungan"** | RecordMap title consistency |

---

## 11. Mobile Experience Improvements

| Issue | Current | Proposed |
|---|---|---|
| **RecordMap horizontal scroll** | Awkward | Add "Show full" button that opens table view instead |
| **AppFlowLanes horizontal scroll** | Awkward | Stack lanes vertically on mobile |
| **DomainMap** | Mobile fallback grid | ✅ Already handled |
| **StatRow** | 2x2 or stacked | ✅ Already handled |
| **DataTables** | Horizontal scroll | Add collapsible "More" button per row |

---

## 12. Database & Backend Implications

**Question:** Can UI simplification be done without backend changes?

**Answer:** ✅ **YES**, entirely. All proposed changes are **frontend-only**:
- No query changes needed
- No data schema changes
- No new endpoints required
- Just component reorganization, hiding, and consolidation

---

## 13. Design System Compliance

| Guideline | Current | Compliance |
|---|---|---|
| Use palet merek consistently | ✅ Applied | COMPLIANT |
| Icons only for navigation/action | ⚠️ Present but minimal | MOSTLY COMPLIANT |
| Illustrations for empty states | ✅ Used | COMPLIANT |
| Meaningful motion (prefers-reduced-motion) | ✅ anime.js used | COMPLIANT |
| Always loading feedback | ✅ Banners present | COMPLIANT |
| Avoid overusing badges | ⚠️ 3 redundant badges | **NON-COMPLIANT** |
| Token-based colors only | ✅ Used | COMPLIANT |

**Finding:** Only badge overuse violates guidelines. All other UI follows design system.

---

## 14. Risk Assessment

### 14.1 Low Risk (Safe to Change)

- Remove BarChart (redundant visualization)
- Consolidate badges (1 instead of 3)
- Rename DataTable titles for consistency
- Add collapse/expand to tables
- Improve AppFlowLanes context label

**Confidence:** ✅ 95% — Won't break functionality

### 14.2 Medium Risk (Needs Testing)

- Reorder sections (Analysis after Search tab)
- Hide AppFlowLanes by default
- Move "Bentuk referensi" to tooltip

**Confidence:** ✅ 80% — May affect user mental model

### 14.3 High Risk (Requires Review)

- Remove storage type column entirely (some power users may rely on it)

**Confidence:** ⚠️ 60% — Needs stakeholder decision

---

## 15. Implementation Roadmap

### Phase 1: Quick Wins (1–2 days)
1. Consolidate impact badges (3 → 1 badge)
2. Rename "Visualisasi keterkaitan data" → "Peta Hubungan"
3. Fix flow lane empty state terminology consistency
4. Add context label to AppFlowLanes

### Phase 2: Structure (2–3 days)
5. Convert search + analysis to tabs or accordion
6. Move impact table higher, add collapse to details
7. Add collapse to direct relationships table
8. Update help text in ExploreHint (reference new structure)

### Phase 3: Refinement (1–2 days)
9. Remove/move storage type information
10. Enhance mobile responsiveness (RecordMap, AppFlowLanes)
11. Add "Quick lookup" workflow (optional)

**Total Estimate:** 4–7 working days

---

## 16. Success Metrics

After implementation, measure:

| Metric | Target | Measurement |
|---|---|---|
| **Page scrollable height** | Reduce by 30% | Content length analysis |
| **Time to analyze an application** | Reduce by 25% | User testing |
| **Cognitive load (SUS score)** | Increase by 15 points | System Usability Scale survey |
| **Mobile usability** | Increase to 80+ | Mobile lighthouse audit |
| **Terminology consistency** | 100% compliance | Code review audit |
| **User satisfaction** | 4.0+ / 5.0 | Post-launch survey |

---

## 17. Before & After Comparison (Text Wireframes)

### Before (Current)

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃ Panduan Integrasi Domain                             ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Domain [dropdown] | PD [multi] | Periode [dropdown]  ┃
┃ [OPD chips] [Periode chip]                           ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ ┌─────────┬──────────┬────────────┬──────────────┐  ┃
┃ │ Records │ Relations│ % Linked   │ Domains      │  ┃
┃ │ 1,234   │ 456      │ 65%        │ 5            │  ┃
┃ └─────────┴──────────┴────────────┴──────────────┘  ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Peta Hubungan                                        ┃
┃ [Interactive SVG with 6 domains + curve lines]      ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Pilih Data untuk Melihat Keterkaitan                 ┃
┃ ┌──────────┬────────────┬──────┬─────┬────────────┐ ┃
┃ │ Kode     │ Nama       │ Domain│ OPD │ Periode    │ ┃
┃ │ ...      │ ...        │ ...  │ ... │ ...        │ ┃
┃ └──────────┴────────────┴──────┴─────┴────────────┘ ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Analisis Dampak                                      ┃
┃ [Explain text]                                       ┃
┃ Simulasi: [Perubahan data | Penghapusan data]       ┃
┃ [3 Badges] ⚠️ REDUNDANT                              ┃
┃ ┌──────────────────────────────────────────────┐    ┃
┃ │ [BarChart - Affects per domain] ⚠️ DUPLICATE│    ┃
┃ └──────────────────────────────────────────────┘    ┃
┃ ┌────────────┬────────┬─────────┬────────────┐      ┃
┃ │ Record     │ Domain │ Dampak  │ Alasan     │      ┃
┃ │ ...        │ ...    │ ...     │ ...        │      ┃
┃ └────────────┴────────┴─────────┴────────────┘      ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Aliran Aplikasi (IF APLIKASI SELECTED)               ┃
┃ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ [horizontal scroll]
┃ │ Layanan │ Data In │ [App] │ Data Out │ Infra │   ┃
┃ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Visualisasi Keterkaitan Data (IF RECORD SELECTED)    ┃
┃ [Legend] [SVG diagram with connections]              ┃
┃ ┌──────────┬──────────┬──────────┬──────────────┐   ┃
┃ │ Dari     │ Ke       │ Hubungan │ Bentuk Ref.  │   ┃
┃ │ ...      │ ...      │ ...      │ ...          │ ⚠️ ┃
┃ └──────────┴──────────┴──────────┴──────────────┘   ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Record Terdampak                                     ┃
┃ ┌────────────┬────────┬──────────┬────────────┐     ┃
┃ │ Record     │ Domain │ Jangkauan│ Dampak     │     ┃
┃ │ ...        │ ...    │ ...      │ ...        │     ┃
┃ └────────────┴────────┴──────────┴────────────┘     ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Hubungan Langsung Record                             ┃
┃ ┌──────────┬──────────┬──────────┬──────────────┐   ┃
┃ │ Dari     │ Ke       │ Hubungan │ Bentuk Ref.  │   ┃
┃ │ ...      │ ...      │ ...      │ ...          │   ┃
┃ └──────────┴──────────┴──────────┴──────────────┘   ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

ISSUES:
- 9 major sections
- 2 redundant DataTables at bottom
- Chart + badges + table = 3x the same data
- AppFlowLanes not obvious why hidden
- Storage type column = jargon
```

### After (Proposed)

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃ Panduan Integrasi Domain (Updated)                   ┃
┃ Peta hubungan merangkum relasi antardomain...        ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Domain [dropdown] | PD [multi] | Periode [dropdown]  ┃
┃ [OPD chips] [Periode chip]                           ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ ┌─────────┬──────────┬────────────┬──────────────┐  ┃
┃ │ Records │ Relations│ % Linked   │ Domains      │  ┃
┃ │ 1,234   │ 456      │ 65%        │ 5            │  ┃
┃ └─────────┴──────────┴────────────┴──────────────┘  ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Peta Hubungan (Klik domain untuk melihat record)    ┃
┃ [Interactive SVG / Mobile grid]                      ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ Cari & Analisis [TAB 1: Search | TAB 2: Analysis]   ┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃ TAB 1: Cari Record                                   ┃
┃ ┌──────────┬────────────┬──────┬─────┬────────────┐ ┃
┃ │ Kode     │ Nama       │Domain│ OPD │ Periode    │ ┃
┃ │ ...      │ ...        │ ...  │ ... │ ...        │ ┃
┃ └──────────┴────────────┴──────┴─────┴────────────┘ ┃
┃ TAB 2: Analisis (IF RECORD SELECTED)                ┃
┃  ┌──────────────────────────────────────────────┐  ┃
┃  │ Record Terpilih: [Name]                      │  ┃
┃  │ Simulasi: [Perubahan data | Penghapusan data]│  ┃
┃  │ ✓ Simulasi menemukan: 8 record terdampak    │  ┃
┃  │                                              │  ┃
┃  │ [IF APLIKASI]                                │  ┃
┃  │ ─────────────────────────────────────────    │  ┃
┃  │ Aliran Aplikasi (vertical stack on mobile)  │  ┃
┃  │ Layanan: [4 items]                          │  ┃
┃  │ Data masuk: [3 items]                       │  ┃
┃  │ [Aplikasi - centered]                       │  ┃
┃  │ Data keluar: [2 items]                      │  ┃
┃  │ Infrastruktur: [2 items]                    │  ┃
┃  │                                              │  ┃
┃  │ Peta Hubungan (Record)                      │  ┃
┃  │ [SVG diagram with neighbor records]         │  ┃
┃  │ ┌────────────┬──────────┬────────┐          │  ┃
┃  │ │ Dari       │ Ke       │Hubungan│          │  ┃
┃  │ │ ...        │ ...      │ ...    │          │  ┃
┃  │ └────────────┴──────────┴────────┘          │  ┃
┃  │                                              │  ┃
┃  │ [▼] Daftar Dampak Simulasi (8 records)      │  ┃
┃  │  ┌────────────┬────────┬──────────┐         │  ┃
┃  │  │ Record     │ Domain │ Dampak   │         │  ┃
┃  │  │ ...        │ ...    │ Pasti/P. │         │  ┃
┃  │  └────────────┴────────┴──────────┘         │  ┃
┃  │                                              │  ┃
┃  │ [▼] Relasi Langsung (12 edges)              │  ┃
┃  │  ┌────────┬────────┬──────────┐             │  ┃
┃  │  │ Dari   │ Ke     │ Hubungan │             │  ┃
┃  │  │ ...    │ ...    │ ...      │             │  ┃
┃  │  └────────┴────────┴──────────┘             │  ┃
┃  └──────────────────────────────────────────────┘  ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

IMPROVEMENTS:
- 3 main sections (from 9)
- Tabs organize workflow clearly
- Sections collapse by default (reduce scrolling)
- 1 badge instead of 3 redundant ones
- Chart removed (table is authoritative)
- AppFlowLanes context is obvious
- Storage type column hidden
- Mobile-friendly stacking
```

---

## 18. Final Recommendations

### Recommended Changes (Priority Order)

| Priority | Change | Effort | Impact | Status |
|---|---|---|---|---|
| **P0** | Remove BarChart (duplicate) | 1 day | High | Ready to implement |
| **P0** | Consolidate badges (3 → 1) | 1 day | High | Ready to implement |
| **P1** | Tab structure (Search/Analysis) | 2 days | High | Ready to implement |
| **P1** | Collapse detail tables | 1 day | Medium | Ready to implement |
| **P2** | Enhance AppFlowLanes context label | 1 day | Medium | Ready to implement |
| **P2** | Remove/hide storage type column | 1 day | Low | Needs stakeholder decision |
| **P3** | Mobile RecordMap improvements | 2 days | Low | Nice to have |
| **P3** | Add "Quick lookup" workflow | 2 days | Low | Future enhancement |

**Total Recommended Effort:** 5–6 working days (P0+P1 priority)

---

## 19. Stakeholder Decisions Needed

Before implementation, confirm:

1. **Remove BarChart entirely?** (Or keep as optional toggle?)
2. **Hide storage type column?** (Or move to tooltip with explanation?)
3. **Tab vs Accordion for Search/Analysis?** (Tabs are clearer, accordions save space)
4. **Collapse detail tables by default?** (Reduce initial page height?)
5. **Change terminology from "Relasi" to "Hubungan"?** (Consistency improvement)

---

## 20. Conclusion

The **Integrasi Domain** feature has strong functionality but suffers from:
1. **Information redundancy** (chart + badges + table show same data)
2. **Poor information hierarchy** (too many sections, equal visual weight)
3. **Hidden features** (AppFlowLanes appears without explanation)
4. **Technical jargon** (storage type column)

**Proposed simplification would:**
- ✅ Reduce page scrolling by **30%**
- ✅ Clarify workflow from search → analysis
- ✅ Improve mobile experience
- ✅ Maintain all functionality
- ✅ Require **frontend-only changes** (no database impact)

**Next Step:** Get stakeholder approval for P0+P1 recommendations, then proceed with Phase 1 implementation (quick wins).

---

**Document Version:** 1.0  
**Audit Completed:** December 3, 2026  
**Status:** Ready for Review & Implementation Planning
