# 05 — VISUALISASI PETA INTEGRASI SISTEM

**Status:** 📋 REQUIREMENT OUTLINE  
**Date:** 3 Desember 2026  
**Agent:** Kiro (Claude Haiku 4.5)  
**Scope:** Scope 5 / Implementation Phase 5

---

## Quick Summary

**What:** Interactive graph visualization showing infrastructure component relationships and topology

**Current State:**
- ✅ 215 infrastructure_links (self-referencing, component hierarchy)
- ✅ 331 infrastructure_applications relationships
- ✅ 46 infrastructure_datasets relationships
- ✅ 74 infrastructure_process_businesses relationships
- ❌ Visualization: Text/table only (no graph)

**Goal:**
- Interactive topology graph (nodes = infrastructure, edges = relationships)
- Zoom & pan support
- Click node → detail panel
- Highlight related nodes
- Responsive layout

**Effort:** 30–50 hours (Independent of other scopes, can run in parallel)

---

## Database Foundation

### Infrastructure Relationship Tables

```sql
CREATE TABLE infrastructure_links (
  source_id UUID REFERENCES infrastructures(id),
  target_id UUID REFERENCES infrastructures(id),
  PRIMARY KEY (source_id, target_id)
);
-- 215 records (self-referencing, hierarchical)

CREATE TABLE infrastructure_applications (
  infrastructure_id UUID REFERENCES infrastructures(id),
  application_id UUID REFERENCES applications(id),
  PRIMARY KEY (infrastructure_id, application_id)
);
-- 331 records

-- Similar for datasets (46), process_businesses (74)
```

### Query Pattern

```sql
-- Get complete topology for visualization
SELECT 
  i.id, i.code, i.name, i.kind,
  json_agg(DISTINCT json_build_object('id', link.target_id, 'code', t.code)) as downstream,
  json_agg(DISTINCT json_build_object('id', a.id, 'code', a.code, 'domain', 'aplikasi')) as aplikasi,
  COUNT(DISTINCT ia.application_id) as app_count
FROM infrastructures i
LEFT JOIN infrastructure_links link ON link.source_id = i.id
LEFT JOIN infrastructures t ON t.id = link.target_id
LEFT JOIN infrastructure_applications ia ON ia.infrastructure_id = i.id
LEFT JOIN applications a ON a.id = ia.application_id
WHERE i.period_id = $1 AND i.status = 'approved'
GROUP BY i.id
```

---

## Implementation Outline

### Phase 1: Graph Library Integration (3 days)

**Goal:** Choose & integrate graph visualization library

**Options:**
1. **D3.js** (powerful, steep learning curve, 50KB)
2. **Cytoscape.js** (perfect for graphs, 200KB)
3. **Vis.js** (network visualization, 100KB)
4. **Sigma.js** (lightweight, 50KB)

**Recommendation:** Cytoscape.js (best for infrastructure topology)

**Setup:**
- Install dependency: `pnpm add cytoscape`
- Create wrapper component: `components/blocks/graph-visualization.tsx`
- Handle responsive sizing
- Handle browser compatibility

### Phase 2: Data Fetching & Transformation (3 days)

**Server Action:** `fetchTopologyData(periodId): Promise<TopologyGraph>`

**Transform DB records → Graph format:**
```typescript
type Node = {
  id: string;
  label: string;
  type: 'server' | 'platform' | 'cloud' | 'network' | ...;
  kind: InfraJenis;
  status: 'approved';
};

type Edge = {
  source: string;
  target: string;
  type: 'infra-to-infra' | 'infra-to-app' | 'infra-to-data' | ...;
};

type TopologyGraph = {
  nodes: Node[];
  edges: Edge[];
  metadata: { total_nodes; total_edges; period; };
};
```

### Phase 3: Basic Graph Rendering (5 days)

**Component:** `components/cms/infrastructure-topology-graph.tsx`

**Features:**
- Render nodes (circles, colored by kind)
- Render edges (directed arrows)
- Layout algorithm (force-directed or hierarchical)
- Zoom & pan (mouse wheel, drag canvas)
- Responsive (resize on window change)
- Legend (node types, edge types)

**Libraries Used:**
- Cytoscape.js (graph engine)
- Cytoscape.js layouts: `cose`, `dagre`, `klay`

### Phase 4: Interactivity (5 days)

**Features:**
- Click node → highlight selected + direct neighbors
- Hover node → show tooltip (code, name, app_count)
- Double-click → expand/collapse (optional)
- Right-click → context menu (view detail, link to)
- Keyboard shortcuts: 'Z' = zoom fit, '→' = navigate

**Detail Panel:** Sidebar showing selected node info:
- Code, name, kind, status
- Upstream components (depends on)
- Downstream components (supports)
- Applications (331 links)
- Data (46 links)
- Process businesses (74 links)
- Link to `/cms/infrastruktur/[id]` for full detail

### Phase 5: Performance Optimization (3 days)

**Large Graph Handling:**
- Lazy load nodes (show only tier N neighbors)
- Render only visible nodes (virtual rendering)
- Debounce pan/zoom events
- Cache graph layout
- Pre-calculate layout on server (optional)

**Tests:**
- 100 nodes: <500ms initial render
- 500 nodes: <1s initial render
- Zoom/pan: 60fps smooth

### Phase 6: Styling & Design (3 days)

**Visual Design:**
- Node colors by kind (fasilitas = blue, cloud = orange, platform = green, etc)
- Edge types: directed arrows, dashed for optional
- Highlight colors: selected = teal, related = yellow
- Dark mode support (invert colors)

**Integration with Design System:**
- Use design tokens for colors
- Responsive fonts (not just pixels)
- Accessible: ARIA labels, keyboard navigation

### Phase 7: Integration with Infrastructure Detail Page (2 days)

**Route:** `/cms/infrastruktur/[id]/page.tsx`

**Add:**
- Tab: "Topology View"
- Graph showing this infrastructure as center
- Radius-N neighbors highlighted
- Link to full topology

### Phase 8: Testing & Optimization (3 days)

**Tests:**
- Render 10 nodes: <100ms
- Render 100 nodes: <500ms
- Render 500 nodes: <2s
- Zoom/pan smooth (60fps)
- Click → detail panel opens instantly
- Keyboard navigation works
- Mobile responsive (touch zoom works)

**Edge Cases:**
- Empty topology (0 nodes) → show message
- Single node → graph shows just that node
- Circular links (A→B→C→A) → handle gracefully
- Large labels → truncate with ellipsis

---

## Implementation Checklist

- [ ] Install `cytoscape` dependency
- [ ] Component: `components/blocks/graph-visualization.tsx`
- [ ] Component: `components/blocks/graph-layout-selector.tsx` (choose algorithm)
- [ ] Component: `components/blocks/graph-legend.tsx`
- [ ] Component: `components/cms/infrastructure-topology-graph.tsx`
- [ ] Component: `components/cms/topology-detail-panel.tsx`
- [ ] Server Action: `fetchTopologyData(periodId)`
- [ ] Query function: `lib/infrastruktur/topology.ts` → complex JOIN
- [ ] Page: `/cms/infrastruktur/[id]/topology` (optional route)
- [ ] Styling: CSS modules or Tailwind (responsive, dark mode)
- [ ] Performance: Lazy loading, virtual rendering (if 500+ nodes)
- [ ] Accessibility: ARIA labels, keyboard navigation
- [ ] Testing: Performance benchmarks, edge cases
- [ ] Documentation: Usage guide for topology graph

---

## Alternative: Peta Hubungan Infrastruktur (Existing)

**Current State:**
- Simple text/table display exists (see `app/cms/infrastruktur/peta-hubungan`)
- No fancy graph visualization

**Question:** Replace existing or supplement?

**Answer:** Supplement (add new "Topology View" tab, keep text as fallback)

---

## Library Comparison

| Library | Size | Learning Curve | Features | Performance |
|---------|------|-----------------|----------|-------------|
| **D3.js** | 50KB | High | Full control, complex | Excellent |
| **Cytoscape.js** | 200KB | Medium | Perfect for graphs, layouts | Very Good |
| **Vis.js** | 100KB | Low | Good defaults, flexible | Good |
| **Sigma.js** | 50KB | Medium | Lightweight, modern | Excellent |

**Recommendation:** Cytoscape.js (sweet spot for infrastructure topology)

---

## Dependencies

- **Requires:** None (independent feature)
- **Enables:** Enhanced infrastructure dashboard
- **Impacts:** Peta Hubungan Infrastruktur page (can be integrated)

---

## Related Documentation

- Scope 2: Domain Integration (can show on graph)
- Database Audit: Section on infrastructure tables
- Design System: Colors, responsive design tokens

---

## Deployment Notes

### Bundle Impact

```
cytoscape.js: ~200KB (gzipped: ~60KB)
Graph component: ~5KB new code
Total added: ~65KB (acceptable)
```

### Performance Consideration

```
Large infrastructures (500+ nodes):
  - Initial render: May take 2–3s (acceptable for one-time load)
  - After render: <60ms for interactions
  - Zoom/pan: 60fps smooth
```

---

**Status:** OUTLINE ONLY  
**Next:** Can start parallel with Scope 2 (independent feature)

---
