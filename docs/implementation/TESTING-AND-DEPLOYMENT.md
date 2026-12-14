# TESTING & DEPLOYMENT WORKFLOW

**Purpose:** Dokumentasi lengkap untuk testing, validation, dan deployment implementasi 5 scope.

**Audience:** Development team, QA, DevOps

---

## Testing Strategy

### Level 1: Automated Tests (CI/CD)

#### TypeScript Check
```bash
npm run build
# atau
npx tsc --noEmit
```

**What it checks:**
- Type safety
- Interface compatibility
- Component prop types
- Server action return types
- No `any` types

**Pass criteria:** 0 errors, 0 warnings (optional)

#### ESLint
```bash
npm run lint
```

**What it checks:**
- Code style (Prettier)
- Unused imports
- React hooks usage
- Accessibility (a11y)
- No console.log in production

**Pass criteria:** 0 errors

#### Build
```bash
npm run build
```

**What it checks:**
- All imports resolvable
- All exports exist
- No runtime errors during build
- Optimizations applied

**Pass criteria:** Build succeeds, `.next` folder created

### Level 2: Manual Testing (Localhost)

#### Setup
```bash
npm run dev
# Navigate to http://localhost:3000
```

#### Browsers
- Chrome (primary)
- Firefox (secondary)
- Safari (mobile)
- Edge (optional)

#### Test Scenarios

**Scenario 1: View Probis Detail (Read-Only)**
1. Login as `operator_opd`
2. Navigate to `/cms/proses-bisnis`
3. Click on approved Probis record
4. ✅ Expected: Detail page loads, relationships section displays
5. ✅ Relationships show layanan, data, aplikasi, infrastruktur
6. ✅ No edit buttons visible (approved status)
7. ✅ Can click on related items to navigate

**Scenario 2: Edit Probis (Draft)**
1. Login as `operator_opd`
2. Create new Probis or find one in draft status
3. Open detail page
4. ✅ Expected: Edit button appears next to relationships
5. Click Edit button for "Layanan yang Didukung"
6. ✅ RelationshipManager modal opens
7. ✅ Available layanan load with search
8. Select 2–3 layanan
9. Click Simpan
10. ✅ Modal closes
11. ✅ Relationships list updates
12. ✅ Database M2M updated

**Scenario 3: Validation Rules**
1. Open Aplikasi in draft status
2. Try to save with 0 Proses Bisnis linked
3. ✅ Expected: Validation error "Wajib memiliki minimal 1 item"
4. Can't save until requirement met
5. Select 1+ approved Probis
6. ✅ Can save

**Scenario 4: OPD Scoping**
1. Login as `operator_opd` for OPD A
2. Try to link to Probis from OPD B
3. ✅ Expected: Can't see OPD B probis in linkable items
4. Only see own OPD relationships
5. Switch to `admin` role
6. ✅ Can see all OPD relationships

**Scenario 5: Cross-Domain Navigation**
1. View Probis detail
2. Click on linked Layanan
3. ✅ Navigate to `/cms/layanan/[id]`
4. See that Layanan's relationships show the Probis
5. Bidirectional linking working

**Scenario 6: Performance**
1. Open Probis with 50+ relationships
2. ✅ Page loads <1s
3. RelationshipList renders <100ms
4. RelationshipManager modal <500ms
5. Search in modal <200ms

### Level 3: Playwright E2E Tests

**Test File:** `e2e/relationship-integration.spec.ts`

```typescript
import { test, expect } from '@playwright/test';

test('can link relationships in Probis', async ({ page }) => {
  // Login
  await page.goto('/login');
  await page.fill('[name="email"]', 'operator@test.com');
  await page.fill('[name="password"]', 'password');
  await page.click('button[type="submit"]');

  // Navigate to Probis draft
  await page.goto('/cms/proses-bisnis');
  await page.click('[data-testid="probis-draft-row"]');

  // Open relationship manager
  await page.click('button:has-text("Edit")');

  // Select items
  await page.click('#item-layanan-1');
  await page.click('#item-layanan-2');

  // Save
  await page.click('button:has-text("Simpan")');

  // Verify
  await expect(page.locator('text=Layanan yang Didukung')).toContainText('2');
});

test('validates required relationships', async ({ page }) => {
  // ... similar setup ...
  
  // Try to save Aplikasi with 0 Probis
  await page.click('button:has-text("Simpan")');
  
  // Expect validation error
  await expect(page.locator('text=wajib memiliki minimal 1 item')).toBeVisible();
});
```

**Run Tests:**
```bash
npx playwright test e2e/relationship-integration.spec.ts
# or
npm run test:e2e
```

### Level 4: Database Verification

#### M2M Table Checks
```sql
-- Verify service_process_businesses
SELECT COUNT(*) FROM service_process_businesses;
-- Should have 615+ records

-- Check integrity
SELECT spb.* FROM service_process_businesses spb
LEFT JOIN services s ON s.id = spb.service_id
WHERE s.id IS NULL;
-- Should return 0 rows

-- Check foreign keys
SELECT * FROM information_schema.table_constraints
WHERE constraint_type = 'FOREIGN KEY'
AND table_name IN (
  'service_process_businesses',
  'dataset_process_businesses',
  'application_process_businesses',
  ...
);
-- Should show all FK constraints
```

#### Data Consistency
```sql
-- Verify no orphaned relationships
SELECT spb.* FROM service_process_businesses spb
WHERE spb.service_id NOT IN (SELECT id FROM services)
OR spb.process_business_id NOT IN (SELECT id FROM process_businesses);
-- Should return 0 rows
```

---

## Deployment Checklist

### Pre-Deployment (Local)
- [ ] `npm run build` passes
- [ ] `npm run lint` passes
- [ ] All manual tests pass
- [ ] No console errors/warnings
- [ ] No untracked/uncommitted files
- [ ] Git branch clean

### Pre-Deployment (Staging)
- [ ] All Automated tests pass in CI
- [ ] Code review approved
- [ ] Database backup verified (Supabase PITR)
- [ ] Deployment plan documented
- [ ] Rollback plan prepared

### Deployment Steps

#### 1. Create Feature Branch (Already done)
```bash
git checkout -b feature/scope-2-domain-integration
```

#### 2. Commit Changes
```bash
# Phase 1 components
git add components/blocks/relationship-list.tsx
git add components/cms/relationship-section.tsx
git add components/cms/relationship-manager.tsx
git commit -m "feat: Add foundation components for domain relationship management"

# Server actions & API
git add app/cms/actions.ts
git add app/api/cms/
git commit -m "feat: Add server actions and API endpoint for relationships"

# Documentation
git add docs/implementation/
git commit -m "docs: Add Scope 2 Phase 1 implementation documentation"
```

#### 3. Push to Remote
```bash
git push origin feature/scope-2-domain-integration
```

#### 4. Create Pull Request
```bash
gh pr create \
  --title "feat: Domain relationship integration (Scope 2 Phase 1)" \
  --body "
  Implements foundation for Scope 2 — Domain Integration

  ## Changes
  - Add relationship-list component (display M2M)
  - Add relationship-section component (integrate in detail pages)
  - Add relationship-manager modal (link/unlink UI)
  - Add server actions for relationship management
  - Add API endpoint for fetching linkable items

  ## Testing
  - [x] TypeScript check passes
  - [x] Build passes
  - [x] Manual testing on localhost
  - [x] No console errors

  ## Files Changed
  - components/blocks/relationship-list.tsx (+140)
  - components/cms/relationship-section.tsx (+150)
  - components/cms/relationship-manager.tsx (+220)
  - app/cms/actions.ts (+100)
  - app/api/cms/linkable-items/route.ts (+90)
  - docs/implementation/ (+2000+)

  ## Related
  - Scope 2 — Integrasi Domain
  - Base: 02-INTEGRASI-DOMAIN.md
  " \
  --base chore/upgrade-next-16.4.6
```

#### 5. Wait for CI Checks
- TypeScript check
- ESLint
- Build test
- Code review

#### 6. Merge to Base Branch
```bash
git checkout chore/upgrade-next-16.4.6
git pull origin chore/upgrade-next-16.4.6
git merge feature/scope-2-domain-integration
# or use GitHub UI merge button
```

#### 7. Deploy to Staging (if applicable)
```bash
# Deploy to Vercel Preview
# (automated via GitHub Actions)

# Or manual deploy
npm run build
# Deploy .next folder
```

#### 8. Verify on Staging
- [ ] App loads without errors
- [ ] Relationships display correctly
- [ ] Linking works end-to-end
- [ ] No database issues
- [ ] Performance acceptable

#### 9. Deploy to Production
```bash
# Option 1: GitHub release
gh release create v0.2.0 \
  --title "v0.2.0 — Scope 2 Phase 1" \
  --notes "Domain relationship integration foundation"

# Option 2: Manual deploy to Vercel
# (follow Vercel deployment docs)
```

#### 10. Post-Deployment Verification
- [ ] App running smoothly
- [ ] No new errors in logs
- [ ] Performance metrics normal
- [ ] Database backups created
- [ ] Monitoring alerts active

---

## Rollback Plan

### If Deployment Fails

#### Revert Code
```bash
git revert <commit-hash>
git push origin chore/upgrade-next-16.4.6
```

#### Restore Database
```bash
# Supabase PITR (Point-In-Time Recovery)
# 1. Go to Supabase Dashboard
# 2. Database → Backups
# 3. Select backup from before deployment
# 4. Click "Restore"
# 5. Confirm
```

#### Notify Team
- Post in #dev-incidents
- Link to incident report
- Document root cause
- Plan follow-up fixes

---

## Success Metrics

### Performance
- Page load time: <1s (CLS <0.1)
- API response: <500ms
- Modal render: <200ms
- Search/filter: <100ms

### Reliability
- Build success rate: >95%
- Zero data loss post-deployment
- Zero regressions in existing features
- API uptime: >99.9%

### Code Quality
- TypeScript errors: 0
- ESLint errors: 0
- Test coverage: >80% (if applicable)
- Code review: Approved

---

## Monitoring & Observability

### Logs to Monitor
- `app/cms/actions.ts` → relationship update errors
- `app/api/cms/linkable-items` → API errors
- Database logs → M2M table updates

### Metrics to Track
- Number of relationship updates per day
- Average query time for M2M fetches
- Modal open/close rates
- Validation error rates

### Alerts
- Build failure
- Deploy failure
- API errors (5xx)
- Database connection errors
- Relationship update failures

---

## Troubleshooting

### Issue: Build fails with TypeScript errors
**Solution:**
1. Run `npm run build` locally
2. Fix errors
3. Commit + push
4. Re-run build

### Issue: API returns empty items
**Solution:**
1. Check if repo functions are implemented
2. Query database directly to verify data
3. Check OPD scoping logic
4. Debug in browser DevTools

### Issue: Relationships not updating in DB
**Solution:**
1. Check M2M table FK constraints
2. Verify transaction log
3. Test with different user role
4. Check permission checks

### Issue: Performance degradation
**Solution:**
1. Profile with Chrome DevTools
2. Check if queries are optimized
3. Implement pagination if needed
4. Add caching if appropriate

---

## Documentation

### For Developers
- `02-INTEGRASI-DOMAIN.md` — Architecture & requirements
- `SCOPE2-PHASE1-FOUNDATION.md` — Component documentation
- `SCOPE2-PHASE2-INTEGRATION-PLAN.md` — Next phase plan
- Code comments in components

### For QA/Testers
- Testing checklist (above)
- Manual test scenarios
- Expected behavior per domain
- Known limitations

### For DevOps
- Deployment guide (above)
- Rollback procedure
- Monitoring setup
- Incident response plan

---

**Last Updated:** 3 Desember 2026  
**Status:** 📋 READY FOR IMPLEMENTATION  
**Next Phase:** Phase 2 Integration (after Phase 1 build passes)
