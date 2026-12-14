# GIT WORKFLOW & COMMIT STRATEGY

**Purpose:** Dokumentasi lengkap untuk git workflow, branching strategy, dan commit best practices.

**Audience:** Development team

---

## Branch Strategy

### Main Branches

**`main`**
- Production-ready code
- Protected: Requires PR + review + tests pass
- Deployable at any time
- Tag releases: `v0.1.0`, `v0.2.0`, etc.

**`develop`** (optional)
- Integration branch for features
- Base for feature branches
- Status: Might not be used (use `chore/upgrade-next-16.4.6`)

**`chore/upgrade-next-16.4.6`** (current)
- Base branch for all features (temporary)
- Will merge to `main` when complete
- Status: Active development

### Feature Branches

**Naming Convention:**
```
feature/scope-N-description
bugfix/issue-id-description
docs/description
```

**Examples:**
- `feature/scope-2-domain-integration`
- `feature/scope-2-phase-2-integrations`
- `bugfix/relationship-manager-modal`
- `docs/update-implementation-guide`

**Workflow:**
```
1. git checkout chore/upgrade-next-16.4.6
2. git pull origin chore/upgrade-next-16.4.6
3. git checkout -b feature/scope-2-domain-integration
4. ... make changes ...
5. git push origin feature/scope-2-domain-integration
6. Create pull request
7. After review: merge to base branch
```

---

## Commit Strategy

### Commit Message Format

**Template:**
```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

| Type | Usage | Example |
|------|-------|---------|
| `feat` | New feature | `feat: Add relationship-list component` |
| `fix` | Bug fix | `fix: Handle null relationships in detail page` |
| `docs` | Documentation | `docs: Add Phase 1 implementation guide` |
| `style` | Code style (formatting) | `style: Format relationship-list.tsx` |
| `refactor` | Code refactoring | `refactor: Extract relationship logic to hook` |
| `perf` | Performance improvement | `perf: Optimize M2M queries with index` |
| `test` | Testing | `test: Add E2E tests for relationship linking` |
| `chore` | Build, deps, etc | `chore: Update dependencies` |
| `ci` | CI/CD | `ci: Add build workflow` |

### Scope

Scope = what part of codebase affected

| Scope | Example |
|-------|---------|
| `component` | `feat(component): Add RelationshipSection` |
| `api` | `feat(api): Add /linkable-items endpoint` |
| `repo` | `feat(repo): Add getApprovedProbis query` |
| `action` | `feat(action): Add updateDomainRelationship` |
| `scope-X` | `feat(scope-2): Implement domain integration` |

### Subject

- Imperative mood: "Add" not "Added"
- No period at end
- <50 characters
- Clear & concise

### Body

- Explain WHAT & WHY, not HOW
- Wrapped at 72 characters
- Separated from subject by blank line
- Multiple paragraphs if needed

### Footer

- Reference issues: `Closes #123`, `Fixes #456`
- Breaking changes: `BREAKING CHANGE: description`
- Co-authors: `Co-authored-by: Name <email>`

### Examples

**Commit 1: Foundation Component**
```
feat(component): Add relationship-list reusable component

Add RelationshipList component to display M2M relationships
in read-only view. Supports:
- Display related items with code, name, status
- Count badge showing number of items
- Navigate to related entity detail via Link
- Custom empty state with illustration
- Domain-specific icons for visual clarity
- Support custom item rendering

Component location: components/blocks/relationship-list.tsx
Part of Scope 2 — Domain Integration Phase 1

Closes #2-foundation
```

**Commit 2: Server Action**
```
feat(action): Add server action for updating domain relationships

Implements updateDomainRelationship() server action to handle
linking/unlinking M2M relationships. Includes:
- Input validation via Zod
- Authorization check (can.edit)
- Per-domain relationship update logic (TODO: implement)
- Cache revalidation
- Error handling with descriptive messages

Part of Scope 2 — Domain Integration Phase 1

Closes #2-foundation
```

**Commit 3: Documentation**
```
docs(scope-2): Add Phase 1 foundation documentation

Document all components, server actions, API endpoints created
in Scope 2 Phase 1. Includes:
- Component architecture & props
- Usage examples
- Integration guide for Phase 2
- TODO list for remaining work
- Testing strategy

New files:
- docs/implementation/SCOPE2-PHASE1-FOUNDATION.md
- docs/implementation/SCOPE2-PHASE2-INTEGRATION-PLAN.md
- docs/implementation/TESTING-AND-DEPLOYMENT.md
- docs/implementation/GIT-WORKFLOW.md

Part of Scope 2 — Domain Integration Phase 1
```

---

## Pull Request Strategy

### PR Title Format

```
<type>: <description>
```

**Examples:**
- `feat: Domain relationship integration (Scope 2 Phase 1)`
- `fix: Handle null relationships in detail page`
- `docs: Add implementation guide for Scope 2`

### PR Description Template

```markdown
## Description

Brief description of changes.

## Scope

Which scope/feature affected:
- Scope 2 — Domain Integration
- Phase 1 — Foundation

## Changes

- [ ] Add relationship-list component
- [ ] Add relationship-section component
- [ ] Add server actions
- [ ] Add API endpoint

## Type of Change

- [ ] New feature
- [ ] Bug fix
- [ ] Documentation update
- [ ] Performance improvement
- [ ] Refactoring

## Testing

- [x] TypeScript check passes
- [x] ESLint passes
- [x] Build passes
- [x] Manual testing on localhost (describe scenarios)
- [ ] E2E tests added/updated
- [ ] Database verified

## Files Changed

- `components/blocks/relationship-list.tsx` (+140, -0)
- `components/cms/relationship-section.tsx` (+150, -0)
- `components/cms/relationship-manager.tsx` (+220, -0)
- `app/cms/actions.ts` (+100, -20)
- `app/api/cms/linkable-items/route.ts` (+90, -0)
- `docs/implementation/SCOPE2-PHASE1-FOUNDATION.md` (+500, -0)

## Breaking Changes

None

## Related Issues

Closes #scope-2-foundation
Related: #2024-domain-integration

## Deployment Notes

- No database migrations required
- No breaking changes
- Ready for production
- Requires review before merge
```

---

## Workflow Example: Scope 2 Phase 1

### Step 1: Create Branch
```bash
git checkout chore/upgrade-next-16.4.6
git pull origin chore/upgrade-next-16.4.6
git checkout -b feature/scope-2-domain-integration
```

### Step 2: Make Changes & Commit

```bash
# Change 1: Add foundation components
git add components/blocks/relationship-list.tsx
git add components/cms/relationship-section.tsx
git add components/cms/relationship-manager.tsx
git commit -m "feat(component): Add foundation components for relationship management

Add three reusable components for Scope 2 Phase 1:
- RelationshipList: Display M2M relationships in read-only view
- RelationshipSection: Integrate relationships in detail pages
- RelationshipManager: Modal dialog for link/unlink UI

Each component includes:
- Full TypeScript support
- Proper error handling
- Accessibility features
- Design system compliance

Part of Scope 2 — Domain Integration Phase 1

Closes #phase-1-foundation"

# Change 2: Add server actions & API
git add app/cms/actions.ts
git add app/api/cms/linkable-items/route.ts
git commit -m "feat(action/api): Add server actions and API for relationships

Implement server-side logic for relationship management:
- updateDomainRelationship() action for M2M updates
- fetchLinkableItems() action for available items
- GET /api/cms/linkable-items endpoint

Includes:
- Input validation & authorization checks
- OPD scoping for data security
- Error handling with descriptive messages
- TODO: Per-domain query implementation

Part of Scope 2 — Domain Integration Phase 1

Closes #phase-1-foundation"

# Change 3: Documentation
git add docs/implementation/
git commit -m "docs(scope-2): Add Scope 2 Phase 1 implementation documentation

Document complete foundation for domain integration:
- SCOPE2-PHASE1-FOUNDATION.md: Component architecture
- SCOPE2-PHASE2-INTEGRATION-PLAN.md: Next phase tasks
- TESTING-AND-DEPLOYMENT.md: Testing strategy
- GIT-WORKFLOW.md: Git best practices
- Updated IMPLEMENTATION-PROGRESS.md with daily log

Part of Scope 2 — Domain Integration Phase 1"
```

### Step 3: Push to Remote
```bash
git push origin feature/scope-2-domain-integration
```

### Step 4: Create Pull Request
```bash
gh pr create \
  --title "feat: Domain relationship integration (Scope 2 Phase 1)" \
  --body "
## Description

Implements foundation components and server actions for Scope 2
Domain Integration. Enables display and management of M2M relationships
between domain entities (Probis, Layanan, Data, Aplikasi, Infrastruktur).

## Scope

- **Scope:** Scope 2 — Domain Integration
- **Phase:** Phase 1 — Foundation Components

## Changes

- Add RelationshipList component (140 lines)
- Add RelationshipSection component (150 lines)
- Add RelationshipManager modal (220 lines)
- Add server actions: updateDomainRelationship, fetchLinkableItems
- Add API endpoint: GET /api/cms/linkable-items
- Add comprehensive documentation (1000+ lines)

## Testing

- [x] TypeScript check passes
- [x] ESLint passes
- [x] Build passes (npm run build)
- [x] Manual testing on localhost
- [x] No console errors/warnings
- [ ] E2E tests (Phase 2)
- [ ] Database verification (Phase 2)

## Files Changed

- components/blocks/relationship-list.tsx (+140)
- components/cms/relationship-section.tsx (+150)
- components/cms/relationship-manager.tsx (+220)
- app/cms/actions.ts (+100 appended)
- app/api/cms/linkable-items/route.ts (+90)
- docs/implementation/SCOPE2-PHASE1-FOUNDATION.md (+500)
- docs/implementation/SCOPE2-PHASE2-INTEGRATION-PLAN.md (+400)
- docs/implementation/TESTING-AND-DEPLOYMENT.md (+400)
- docs/implementation/IMPLEMENTATION-PROGRESS.md (updated)

## Deployment Notes

- No database schema changes
- No breaking changes
- Ready for production after Phase 2 integration testing
- Requires feature branch completion before main merge

## Related

Closes #scope-2-foundation
Related: #domain-integration-epic
" \
  --base chore/upgrade-next-16.4.6
```

### Step 5: Review & Merge
```bash
# Wait for review (GitHub)
# After approval:

git checkout chore/upgrade-next-16.4.6
git pull origin chore/upgrade-next-16.4.6
git merge feature/scope-2-domain-integration
git push origin chore/upgrade-next-16.4.6

# Or use GitHub UI merge button
```

### Step 6: Verify Merge
```bash
git log --oneline | head -10
# Should show 3 new commits from feature branch
```

---

## Common Git Commands

### View History
```bash
# Last N commits
git log --oneline -N 10

# Show specific commit details
git show <commit-hash>

# See what changed in specific file
git log --oneline -- path/to/file.tsx
```

### Undo Changes
```bash
# Undo uncommitted changes
git checkout -- path/to/file.tsx

# Undo last commit (keep changes)
git reset --soft HEAD~1

# Undo last commit (discard changes)
git reset --hard HEAD~1

# Revert a specific commit (creates new commit)
git revert <commit-hash>
```

### Rebase Strategy
```bash
# Rebase on latest develop
git rebase chore/upgrade-next-16.4.6

# If conflicts: resolve → git add → git rebase --continue
# Or cancel: git rebase --abort
```

### Cherry-Pick
```bash
# Apply specific commit to current branch
git cherry-pick <commit-hash>

# Multiple commits
git cherry-pick <hash1> <hash2> <hash3>
```

---

## Branch Protection Rules

### For `main` branch:
- [ ] Require PR review (1 reviewer)
- [ ] Require status checks to pass:
  - [ ] TypeScript check
  - [ ] ESLint
  - [ ] Build test
- [ ] Require branches to be up to date
- [ ] Restrict who can push: Admins only
- [ ] Require PR review to be dismissed before merge

### For `chore/upgrade-next-16.4.6`:
- Same as main (less strict for temp branch)

---

## Squashing Commits

**When to Squash:**
- Multiple small commits that belong together
- Fix typos/cleanup between larger changes
- Reduce noise in history

**How to Squash:**
```bash
# Squash last 3 commits into 1
git rebase -i HEAD~3

# Mark commits with 'squash' or 's' instead of 'pick'
# Example:
# pick abc123 feat: Add component
# squash def456 fix: Fix typo
# squash ghi789 style: Format code

# Then resolve any conflicts and force push
git push origin feature/branch-name --force-with-lease
```

**When NOT to Squash:**
- Keep separate logical changes separate
- Commits that belong in different PRs
- Commits already pushed to shared branch (use revert instead)

---

## Tag Strategy

**When to Tag:**
- Release versions: `v0.1.0`, `v0.2.0`
- Milestone checkpoints: `scope-1-complete`, `scope-2-phase-1-done`

**How to Tag:**
```bash
# Create annotated tag (recommended)
git tag -a v0.2.0 -m "Scope 2 Phase 1 — Domain Integration Foundation"

# Or with current commit
git tag -a scope-2-phase-1-done -m "Phase 1 foundation components completed"

# Push tags
git push origin --tags
```

---

## Troubleshooting

### Merge Conflicts
```bash
# View conflicts
git diff

# Mark as resolved
git add <file>
git commit -m "chore: Resolve merge conflicts"
```

### Accidentally Committed to Wrong Branch
```bash
# Undo last commit (keep changes)
git reset --soft HEAD~1

# Switch to correct branch & commit
git checkout feature/correct-branch
git commit -m "feat: ..."
```

### Need to Update Branch with Latest Main
```bash
git fetch origin
git rebase origin/chore/upgrade-next-16.4.6
# Resolve conflicts if any
git push origin feature/branch-name --force-with-lease
```

---

## Best Practices

✅ **DO:**
- Write clear, descriptive commit messages
- Keep commits focused on single logical change
- Pull latest before starting work
- Push regularly (at least daily)
- Review your own changes before PR
- Test locally before pushing
- Include issue references in commits

❌ **DON'T:**
- Force push to shared branches (`main`, `develop`, `chore/*`)
- Commit sensitive data (.env, passwords, tokens)
- Use `git add .` carelessly
- Write vague commit messages ("fix stuff", "update")
- Leave uncommitted changes for days
- Push broken code to shared branches
- Rewrite history of merged commits

---

**Last Updated:** 3 Desember 2026  
**Status:** 📋 READY TO USE  
**Next Step:** Follow this workflow for Phase 2 commits
