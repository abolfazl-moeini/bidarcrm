# BidarCRM — Implementation Plan for a Low-Cost Coding Model

> **Source reviews:** [`code-review-2026-11-28.md`](code-review-2026-11-28.md) (complete
> 40-finding catalog) and [`code-review-2026-11-29.md`](code-review-2026-11-29.md)
> (incomplete draft; adds dependency-audit evidence only — S-01/S-02 below).
> **Verification:** [`code-review-2026-11-28-verification.md`](code-review-2026-11-28-verification.md)
> **Base commit:** `e36efee`
> **Application version:** `1.0.5`
> **Engine:** EspoCRM `10.1.4`

This plan is deliberately split into small, single-purpose tasks. Each task is
written so a low-cost model can execute it without making product or architecture
decisions. Tasks marked **SENIOR** must not be assigned to a low-cost model
without a written decision from a stronger reviewer.

---

## 0. Rules for the executing model

1. **One task per commit/PR.** Do not combine tasks.
2. **Touch only the files listed for the task.** If another file must change, stop
   and report why.
3. **Do not refactor, rename, or reformat unrelated code.**
4. **Do not upgrade dependency versions** unless the task explicitly says so.
5. **Run the verification command for the task.** If it fails, stop and paste the
   full output. Do not try random fixes.
6. **If a task requires a product decision** (for example: remove vs. implement
   lead capture), stop and ask.
7. **Never claim a security fix without a test** that would fail before the fix.
8. **Do not modify `engine/`** (it is a downloaded upstream tree).
9. **Do not commit** `vendor/`, `node_modules/`, `engine/`, `build/`, `dist/`, or
   `.cache/`.
10. **Baseline must stay green** before each task:
    ```bash
    vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
    npm --prefix apps/web run test:ci
    npm --prefix packages/e2e run test:all
    node tests/ui-level/run-ui-checks.mjs --dry-run
    ```

### Baseline already observed (2026-11-29)

| Check | Result |
|---|---|
| PHP unit | 322 tests, 1847 assertions — pass |
| Frontend | 29 files, 162 tests — pass |
| Offline E2E | 7 tests — pass |
| `composer validate --strict` | exit 2 — stale lock |
| Repository CI | none |

---

## 1. Task tags

| Tag | Meaning |
|---|---|
| **CHEAP** | Mechanical, isolated, safe for a low-cost model. |
| **CHEAP-CAUTION** | Mechanical, but touches a security/correctness invariant; require the listed tests. |
| **SENIOR** | Needs a design decision, a DB/NGINX environment, or cross-layer reasoning. Do not assign to a low-cost model unaided. |
| **DECISION** | Blocked on a product/security decision. |

---

## 2. Task index and order

Execute in this order unless a task says otherwise. Dependencies are listed.

| Order | ID | Finding | Tag | Depends on |
|---:|---|---|---|---|
| 1 | FIX-01 | H-01 framing exemptions | CHEAP | — |
| 2 | FIX-02 | H-02 client amount write | CHEAP | — |
| 3 | FIX-03a | M-14 composer lock | CHEAP | — |
| 4 | FIX-03b | H-03/M-11 build fail-closed | CHEAP-CAUTION | FIX-03a |
| 5 | FIX-03c | M-13 `npm ci` | CHEAP | FIX-03b |
| 6 | FIX-04 | M-24 template entity ACL | CHEAP-CAUTION | — |
| 7 | FIX-05 | M-25a/M-25b SMS audit/relationships | CHEAP-CAUTION | FIX-04 |
| 8 | FIX-06 | M-02 export period | CHEAP-CAUTION | — |
| 9 | FIX-07 | M-01 dashboard period semantics | SENIOR | FIX-06 |
| 10 | FIX-08 | M-03 visible truncation/paging | CHEAP | — |
| 11 | FIX-09 | M-04 fake Kanban stages | CHEAP-CAUTION | — |
| 12 | FIX-10 | M-05 pipeline/stage invariant | SENIOR | — |
| 13 | FIX-11 | M-06 silent empty errors | CHEAP | FIX-02, FIX-09 |
| 14 | FIX-12 | M-07 search deep links | CHEAP-CAUTION | — |
| 15 | FIX-13 | M-08 lead capture | DECISION | FIX-01 |
| 16 | FIX-14 | M-09 dashboard aggregation | SENIOR | — |
| 17 | FIX-15 | M-10 SMS campaign cap | CHEAP | — |
| 18 | FIX-16 | M-12 dev-setup atomicity | CHEAP-CAUTION | FIX-03b |
| 19 | FIX-17a | M-15 demo default/advance | CHEAP | — |
| 20 | FIX-17b | M-15 seed transaction | CHEAP | — |
| 21 | FIX-17c | M-15 reuse/rollover | SENIOR | FIX-17a/b |
| 22 | FIX-18 | M-16 test gate/CI | CHEAP | FIX-19, FIX-21 |
| 23 | FIX-19 | M-17 E2E handshake | CHEAP | — |
| 24 | FIX-20 | M-18 SSH-only E2E dep | CHEAP-CAUTION | — |
| 25 | FIX-21 | M-19 UI runner | CHEAP | — |
| 26 | FIX-22 | M-20/L-07 docs | CHEAP | — |
| 27 | FIX-23 | M-21 Settings statuses | CHEAP | — |
| 28 | FIX-24 | M-22 brand path containment | CHEAP | — |
| 29 | FIX-25 | M-23 rotten dashboard counters | CHEAP-CAUTION | — |
| 30 | FIX-26 | M-26 Tehran goal dates | CHEAP | — |
| 31 | FIX-27 | M-27 activity timestamps | CHEAP-CAUTION | — |
| 32 | FIX-28 | L-01 user-scoped goals UI | CHEAP-CAUTION | — |
| 33 | FIX-29 | L-02 aria/focus | CHEAP | — |
| 34 | FIX-30 | L-03 VoIP replay cache | SENIOR | — |
| 35 | FIX-31 | L-04 API-key expiry fail-closed | CHEAP | — |
| 36 | FIX-32 | L-05 persisted auth validation | CHEAP | — |
| 37 | FIX-33 | L-06 Docker defaults | CHEAP | — |
| 38 | FIX-34 | L-08 postal code prefix | CHEAP | — |
| 39 | FIX-35 | L-09 SMS `recipient` alias | CHEAP | — |
| 40 | FIX-36 | L-10 durable SMS audit | SENIOR | FIX-05 |
| 41 | FIX-37 | R-03 fail-closed ACL dependencies | CHEAP-CAUTION | FIX-04 |
| 42 | FIX-38 | R-01/R-02 runtime validation | SENIOR | — |
| 43 | FIX-39 | S-01 Playwright advisory | CHEAP-CAUTION | FIX-20 |
| 44 | FIX-40 | S-02 Vitest/Vite dev advisories | SENIOR | — |
| 45 | FIX-41 | Bundle-size warning (optional) | CHEAP-CAUTION | — |

---

## 3. Detailed tasks

### FIX-01 — Remove lead-capture framing exemptions (H-01)

**Tag:** CHEAP

**Files**
- `deploy/nginx.conf.template`
- `deploy/htaccess.template`
- `deploy/public-htaccess.template`

**Do**
1. In `deploy/nginx.conf.template`, delete the two `location` blocks whose comment
   mentions lead-capture (the regex block and the `^~ /app/lead-capture` block).
   Keep `location ^~ /app/ { ... }`.
2. In both Apache templates, delete the `<IfModule mod_headers.c>` block containing
   the `<If "%{REQUEST_URI} !~ m#^/(app/)?lead-capture(/|$)#">` condition.
3. Add `Header always set X-Frame-Options "SAMEORIGIN"` to the first
   `<IfModule mod_headers.c>` block in each Apache template, immediately after
   `Permissions-Policy`.
4. Do not change any other header.

**Verify**
```bash
! grep -R "frame-ancestors\|lead-capture" deploy/
grep -c 'X-Frame-Options "SAMEORIGIN"' deploy/nginx.conf.template        # 1
grep -c 'X-Frame-Options "SAMEORIGIN"' deploy/htaccess.template         # 1
grep -c 'X-Frame-Options "SAMEORIGIN"' deploy/public-htaccess.template  # 1
```

**Done when**
- No lead-capture exemption remains in `deploy/`.
- Every served path receives `X-Frame-Options: SAMEORIGIN` unless a more specific
  location intentionally overrides it (none should).

---

### FIX-02 — Remove client-side Opportunity amount writes (H-02)

**Tag:** CHEAP

**Files**
- `apps/web/src/features/deals/components/DealItemsPanel.tsx`
- `apps/web/src/pages/DealDetailPage.tsx`
- One test file (see below)

**Do**
1. Remove `onAmountChange` from `DealItemsPanelProps`, from the destructuring, and
   from the `DealDetailPage` usage.
2. Delete the `syncOpportunityAmount` function.
3. In `handleAddItem`, after a successful POST:
   ```ts
   await queryClient.invalidateQueries({ queryKey: ['dealItems', dealId] });
   await queryClient.invalidateQueries({ queryKey: queryKeys.deals.detail(dealId) });
   await queryClient.invalidateQueries({ queryKey: queryKeys.deals.all });
   await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
   ```
   Do **not** call `apiClient.patch('/Opportunity/...', { amount })`.
4. In `handleDeleteItem`, do the same after DELETE.
5. Do not change the backend hook `RecalculateOpportunityAmount.php`.
6. Do not change item arithmetic; the backend owns `lineTotal` and `amount`.

**Test**
Add `apps/web/src/test/DealItemsPanel.test.tsx`:
- Mock `apiClient.get` for `/BidarDealItem` and `/BidarProduct`.
- Mock `apiClient.post`/`delete` to resolve.
- Render the panel inside a `QueryClientProvider`.
- Submit one item and delete one item.
- Assert `apiClient.patch` was **never** called.
- Assert the deal detail query was invalidated (or at least refetched).

**Verify**
```bash
npm --prefix apps/web run test:ci
! grep -R "syncOpportunityAmount" apps/web/src
```

**Done when**
- No frontend code writes `amount` to `/Opportunity`.
- The deal detail amount changes only after a server refetch.

---

### FIX-03a — Reconcile the Composer lock (M-14)

**Tag:** CHEAP

**Files**
- `composer.json`
- `composer.lock`

**Do**
1. Remove `"version": "1.0.5"` from `composer.json` (the release script reads
   `package.json`; the Composer `version` field is a Packagist warning).
2. Run:
   ```bash
   composer update --lock --no-install
   ```
3. If Composer wants to change package versions, stop and report. This task is
   only allowed to refresh the lock hash and remove the version warning.

**Verify**
```bash
composer validate --strict
```
Must exit `0` with no lock-file error.

**Done when**
- `composer.lock` matches `composer.json`.
- `composer validate --strict` exits `0`.

---

### FIX-03b — Make the release build fail closed (H-03, M-11)

**Tag:** CHEAP-CAUTION

**Files**
- `scripts/build-release.sh`
- `engine.sha256` (new)

**Do**
1. Add `engine.sha256` at the repository root with exactly:
   ```text
   0beeacbd3f0d6bf591038f8e6edf5b976fcb4a89dfae2c58df64f1a0672478ab  EspoCRM-10.1.4.zip
   ```
   Add a comment that this pins the inspected 10.1.4 archive; if EspoCRM publishes
   a different official digest, replace this file deliberately.
2. In `scripts/build-release.sh`, after `APP_VERSION` is read and before the
   archive is used:
   ```bash
   composer validate --strict
   composer install --no-dev --prefer-dist --no-interaction
   ```
3. Require a checksum. If neither `ENGINE_SHA256_FILE`, `engine.sha256`, nor
   `${SOURCE_ARCHIVE}.sha256` exists, `die "No pinned engine checksum found."`
   Do not keep SHA verification optional.
4. Replace the `if [[ -d "${ROOT_DIR}/vendor/morilog/jalali" ]]` guard with a hard
   requirement:
   ```bash
   [[ -d "${ROOT_DIR}/vendor/morilog/jalali" ]] || die "vendor/morilog/jalali is missing; run composer install."
   [[ -d "${ROOT_DIR}/vendor/beberlei/assert" ]] || die "vendor/beberlei/assert is missing; run composer install."
   ```
   Remove the now-unreachable `else die` branch inside the block.
5. After the `vendor/autoload.php` patch, add a packaged-runtime probe:
   ```bash
   php -r '
     require $argv[1];
     foreach (["Morilog\\Jalali\\Jalalian", "Assert\\Assertion"] as $class) {
       if (!class_exists($class)) { fwrite(STDERR, "missing class: $class\n"); exit(1); }
     }
     if (!function_exists("jdate")) { fwrite(STDERR, "missing helper: jdate\n"); exit(1); }
   ' "${BUILD_DIR}/vendor/autoload.php"
   ```
6. Do not change the ZIP layout or branding steps.

**Verify**
```bash
bash scripts/build-release.sh
```
The build must either complete and produce a ZIP, or fail with a clear dependency
error. A successful build must print the runtime probe success.

**Done when**
- A clean build cannot silently omit Jalali/Carbon/Assert.
- A missing or mismatched engine archive fails before extraction.

---

### FIX-03c — Make frontend installation lockfile-based (M-13)

**Tag:** CHEAP

**Files**
- `scripts/build-release.sh`

**Do**
1. Replace:
   ```bash
   if [[ ! -d "${WEB_DIR}/node_modules" ]]; then
       npm --prefix "${WEB_DIR}" ci || npm --prefix "${WEB_DIR}" install
   fi
   ```
   with:
   ```bash
   npm --prefix "${WEB_DIR}" ci
   ```
2. Do not add a fallback to `npm install`.
3. Do not delete `apps/web/node_modules` manually; `npm ci` does that.

**Verify**
```bash
bash scripts/build-release.sh
```
The frontend build must run from `package-lock.json`.

**Done when**
- The script never falls back to `npm install`.

---

### FIX-04 — Enforce entity-level SMS template access (M-24)

**Tag:** CHEAP-CAUTION

**Files**
- `extensions/bidar-iran/Services/SmsCampaignService.php`
- `extensions/bidar-iran/Api/PostSendSms.php`
- `extensions/bidar-iran/tests/Unit/SmsCampaignServiceTest.php`

**Do**
1. In `SmsCampaignService`, add:
   ```php
   public function getTemplateEntity(string $templateId): ?Entity
   ```
   It must:
   - return `null` if the entity manager is null;
   - load `BidarSmsTemplate` by ID;
   - return `null` if not found or `isActive === false`;
   - return the entity.
2. Refactor `getTemplateBody` to call `getTemplateEntity` and read `body` from it.
3. In `PostSendSms::process`, replace the direct `getTemplateBody` use with:
   ```php
   $template = $service->getTemplateEntity($templateId);
   if ($template === null) {
       throw new BadRequest('The selected SMS template does not exist or is inactive.');
   }
   if ($acl === null || !$acl->checkEntityRead($template)) {
       throw new Forbidden('Access denied to SMS template.');
   }
   $message = trim((string) $template->get('body'));
   if ($message === '') {
       throw new BadRequest('The selected SMS template is empty.');
   }
   ```
4. Keep the existing scope check (`check('BidarSmsTemplate', 'read')`).
5. Do not change the campaign body/rendering logic.

**Test**
- Add a test where two templates exist and the user can read only one.
- Assert the restricted template returns `Forbidden` and its body is not used.
- Keep the existing template-body tests passing.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

**Done when**
- Scope read is no longer treated as record read for templates.

---

### FIX-05 — Harden SMS audit records and relationships (M-25a, M-25b)

**Tag:** CHEAP-CAUTION

**Files**
- `extensions/bidar-iran/Resources/metadata/entityDefs/BidarSmsMessage.json`
- `extensions/bidar-iran/Api/PostSendSms.php`
- `extensions/bidar-iran/tests/Unit/SmsCampaignServiceTest.php` (or a new
  `PostSendSmsTest.php`)

**Do**
1. Add `"readOnly": true` to these fields in `BidarSmsMessage.json`:
   `phoneNumber`, `body`, `status`, `providerMessageId`, `contactId`,
   `opportunityId`, `scheduledAt`.
   Keep the `contact`/`opportunity` links as they are.
2. In `PostSendSms`, add a private method:
   ```php
   private function assertRelatedReadable(?Acl $acl, string $entityType, ?string $entityId): void
   ```
   Behavior:
   - empty ID: return;
   - `$acl === null` or `$this->entityManager === null`: throw `Forbidden`;
   - load the entity; if missing: throw `BadRequest`;
   - if `!$acl->checkEntityRead($entity)`: throw `Forbidden`.
3. For the single-send path, call it for `contactId` and `opportunityId` **before**
   `sendSms`.
4. For the campaign path, iterate `$recipients` and call it for each recipient’s
   `contactId`/`opportunityId` before `sendCampaign`.
5. Do not change the service’s direct `EntityManager` writes; they are the trusted
   audit path.

**Test**
- Fake ACL denies a Contact; assert `Forbidden` and no dispatch.
- Fake ACL allows; assert dispatch proceeds.
- Assert the entity defs mark the audit fields `readOnly`.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

**Done when**
- Ordinary CRUD cannot forge `status: sent` or arbitrary relationships.
- The custom sender cannot attach an audit record to an unreadable Contact/Opportunity.

---

### FIX-06 — Apply the selected period to CSV export (M-02)

**Tag:** CHEAP-CAUTION

**Files**
- `extensions/bidar-sales/Support/PeriodResolver.php` (new)
- `extensions/bidar-sales/Api/GetDashboardSummary.php`
- `extensions/bidar-sales/Api/BidarExportAction.php`
- `extensions/bidar-sales/tests/Unit/DashboardSummaryServiceTest.php`
- `extensions/bidar-sales/tests/Unit/BidarExportActionTest.php`

**Do**
1. Create `PeriodResolver` with:
   ```php
   public function resolve(?string $period, ?DateTimeImmutable $now = null, bool $toUtc = false): array
   ```
   Move the exact `current_month` / `last_month` / `current_quarter` logic from
   `GetDashboardSummary::resolveJalaliPeriod` into it.
2. Keep `GetDashboardSummary::resolveJalaliPeriod` as a thin wrapper delegating to
   `PeriodResolver` so existing tests and callers keep working.
3. In `BidarExportAction`:
   - read `period` first, then `jalaliPeriod`;
   - resolve the range with `toUtc: true`;
   - for `Opportunity` only, add `createdAt >=` / `createdAt <=` conditions
     (this matches the current dashboard filter; FIX-07 will change semantics);
   - apply `order('createdAt', 'DESC')`;
   - request `MAX_EXPORT_ROWS + 1` rows;
   - if the collection has more than `MAX_EXPORT_ROWS`, slice to the limit and add
     response header `X-Bidar-Export-Truncated: true`.
4. Keep the existing ACL allowlist and CSV formatting unchanged.

**Test**
- Update `BidarExportActionTest` for `limit(0, 10001)`.
- Add a test that sends `period=last_month` and asserts the query receives
  `createdAt` bounds.
- Add a truncation test with 10001 mocked rows and assert the header.
- Existing `resolveJalaliPeriod` tests must still pass.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

**Done when**
- Selecting a period changes the exported rows.
- The user can tell when the export was truncated.

---

### FIX-07 — Correct dashboard period semantics (M-01)

**Tag:** SENIOR

**Do not assign to a low-cost model without a decision.** Required decision:
- Which date defines “won revenue” for a period? Recommended: `closeDate`.
- Which date defines “deals created”? Recommended: `createdAt`.
- What is the open/rotten snapshot? Recommended: state as of `dateTo`, not
  “created within the period”.

Implementation outline for the senior reviewer:
1. Fetch two bounded sets: closed deals with `closeDate` in range, and open deals
   as of `dateTo`.
2. Tag each deal with which period rule matched.
3. Make `DashboardSummaryService` count won/lost/revenue/top-reps/loss reasons only
   from the `closeDate` set, and `dealsCreated` goals only from the `createdAt` set.
4. Add boundary tests: created before / closed inside, created inside / closed
   after, open before period, open at period end.
5. Do not “fix” this by changing one `where` key.

**Verify**
- New unit tests cover all boundary cases.
- Existing 322 PHP tests stay green.

---

### FIX-08 — Make record truncation visible (M-03)

**Tag:** CHEAP (interim; full server-side pagination is SENIOR)

**Files**
- `apps/web/src/pages/ContactsPage.tsx`
- `apps/web/src/pages/AccountsPage.tsx`
- `apps/web/src/pages/LeadsPage.tsx`
- `apps/web/src/pages/ActivitiesPage.tsx`
- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts`
- `apps/web/src/pages/KanbanPage.tsx` (or the board container)
- Corresponding tests

**Do**
1. For Contacts/Accounts/Leads:
   - Keep a `pageSize` state (start at 200).
   - Include `pageSize` in the query key and URL.
   - Show a footer line: `نمایش {list.length} از {data.total}`.
   - If `list.length < total`, show a “بارگذاری بیشتر” button that increases
     `pageSize` by 200 (cap at 1000).
   - Replace “تعداد کل” labels that use `filtered.length` with `data.total` and a
     separate “نمایش” count.
2. For Activities:
   - Request `Task`/`Call`/`Meeting` with the same page size.
   - If any `total` exceeds the loaded count, show a warning and a “load more”
     action.
3. For Kanban:
   - Read `dealsQuery.data.total`.
   - If `total > list.length`, show a visible warning above the board:
     “تنها {list.length} از {total} معامله بارگذاری شده است.”
   - Disable drag-and-drop while truncated, or provide a “load all up to 1000”
     button. Do not silently hide deals.
4. Do not implement server-side search/filter in this task; that is the SENIOR
   follow-up.

**Verify**
```bash
npm --prefix apps/web run test:ci
```
Add at least one test that mocks `total > list.length` and asserts the warning.

**Done when**
- No page claims a loaded page is the complete dataset.
- A user can see that more records exist.

---

### FIX-09 — Remove fabricated Kanban stages (M-04)

**Tag:** CHEAP-CAUTION

**Files**
- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts`
- `apps/web/src/pages/KanbanPage.tsx`
- `apps/web/src/features/kanban/components/KanbanBoard.tsx` (if needed)
- Tests: `KanbanBoard.test.tsx`, new hook/page test

**Do**
1. Delete `DEFAULT_PIPELINE_STAGES`.
2. `stages` must be, in order:
   - `activePipeline.stages` if non-empty;
   - `stagesQuery.data.list` if non-empty;
   - `[]`.
3. Add `isStagesError` and `stagesError` to `UseKanbanDealsReturn`.
4. In `moveDeal`, if `stages` is empty or the target ID/name is not in `stages`,
   set an error and return without PATCHing.
5. In the page/board, if `stages.length === 0`:
   - render an error panel with retry;
   - do not render editable columns;
   - do not allow drag.
6. Keep test fixtures with `stage-1` IDs; only remove the production fallback.

**Test**
- Simulate `stagesQuery` failure.
- Assert no `stage-1`/`stage-2`/`stage-3` production IDs are rendered.
- Assert no PATCH is sent.

**Verify**
```bash
npm --prefix apps/web run test:ci
! grep -R "DEFAULT_PIPELINE_STAGES" apps/web/src
```

**Done when**
- A failed stage request cannot produce a fake, editable board.

---

### FIX-10 — Enforce the pipeline/stage invariant (M-05)

**Tag:** SENIOR

**Do not assign to a low-cost model without a written invariant.** Required
behavior:
- `pipelineId`, `pipelineStageId`, `stage`, `pipelineStageName` are one invariant.
- A pipeline-only change must either resolve a valid stage in the new pipeline or
  reject the save.
- Unknown stage IDs and cross-pipeline stage IDs must be rejected, not ignored.
- The fallback-pipeline branch must reconcile the retained stage.
- Add ORM-backed tests for pipeline-only change, unmatched stage name, unknown ID,
  cross-pipeline ID, and fallback pipeline.

Files: `extensions/bidar-sales/Hooks/Opportunity/PipelineStageSync.php`,
`extensions/bidar-sales/tests/Unit/PipelineStageSyncTest.php` (new/extend).

---

### FIX-11 — Replace silent empty/zero fallbacks (M-06)

**Tag:** CHEAP (split into small commits)

**Files and behavior**

1. `apps/web/src/features/deals/components/DealItemsPanel.tsx`
   - Remove the `catch { return { list: [], total: 0 } }`.
   - Let the query error.
   - Render an error panel with a retry button.
   - Never show “0 items” when the request failed.

2. `apps/web/src/pages/DashboardPage.tsx`
   - Remove the catch-to-empty for `usersQuery`.
   - Remove the catch-to-empty for `activitiesData`.
   - Show a small inline error and retry for each; do not replace the summary
     error state (it already exists).

3. `apps/web/src/pages/ActivitiesPage.tsx`
   - Do not silently drop calls/meetings.
   - Use `Promise.allSettled`; if any request rejects, throw an `Error` with a
     clear message so the page error state is shown.
   - Do not show a partial list as complete.

4. `apps/web/src/components/layout/GlobalSearchBar.tsx`
   - Add `searchError` state.
   - On catch (non-abort), set a user-visible “جستجو ناموفق بود” message.
   - Do not convert the error into “no results”.

5. `apps/web/src/pages/ReportsPage.tsx`
   - If `isError && !data`, return the error panel only; do not render zero cards.
   - Keep the existing error banner for stale-data cases.

6. Do not touch Kanban stages here; FIX-09 owns that.

**Verify**
```bash
npm --prefix apps/web run test:ci
```
Add at least one test per file that mocks a rejected request and asserts an error
state is rendered.

**Done when**
- A 403/500/network error is visibly different from a valid empty dataset.

---

### FIX-12 — Make global-search deep links work (M-07)

**Tag:** CHEAP-CAUTION

**Files**
- `apps/web/src/App.tsx`
- `apps/web/src/pages/ContactsPage.tsx`
- `apps/web/src/pages/AccountsPage.tsx`
- `apps/web/src/pages/LeadsPage.tsx`
- `apps/web/src/test/AppRouting.test.tsx` (or new page tests)

**Do**
1. In `App.tsx`, keep `currentSearch` state initialized from
   `window.location.search`.
2. In `navigate`, after `pushState`, set both path and search from the new URL.
   `normalizePath` must remain path-only for route matching.
3. On `popstate`, update both path and search.
4. Pass `initialSearch` and `selectedId` to Contacts/Accounts/Leads pages, and
   give each page a `key` that includes the search string so a same-route query
   change remounts it.
5. In each page:
   - initialize the search input from `initialSearch`;
   - if `selectedId` is present, mark that row (for example a `data-selected` or
     highlight class);
   - do not add a router dependency.
6. Do not change the search result URL format.

**Test**
- Navigate to `/contacts?search=علی` and assert the input is pre-filled.
- Navigate to `/accounts?id=acc-1` and assert the row is selected.
- Test `popstate` by dispatching the event.

**Verify**
```bash
npm --prefix apps/web run test:ci
```

**Done when**
- A search result lands on the correct page with the filter/record applied.

---

### FIX-13 — Resolve public lead capture (M-08)

**Tag:** DECISION

**Option A — Remove the feature (recommended for the next release)**
- Remove the `lead_capture` tab and iframe snippet from
  `apps/web/src/pages/SettingsPage.tsx`.
- Remove the copied-embed state and the `iframe` markup.
- Remove any remaining `/lead-capture` strings from the frontend.
- Update `SettingsPage.test.tsx` accordingly.
- FIX-01 already removed the framing exemptions.

**Option B — Implement it**
- New public route in `App.tsx` that does not require auth.
- New backend endpoint with validation, rate limiting, abuse protection, and
  minimal Lead-create permission.
- Embed fields must be reflected in the generated URL.
- Tests: public form submit, rate limit, ACL, invalid input.
- This is **SENIOR** and requires a security review.

**Do not start Option B without approval.**

---

### FIX-14 — Bound dashboard aggregation work (M-09)

**Tag:** SENIOR

**Do not assign to a low-cost model.** Required work:
- Replace unbounded `find()` with SQL aggregates for counts/sums/groups where the
  service only needs totals.
- Bound any detail query (overdue tasks, held calls/meetings).
- Add indexes if the query plan requires them.
- Add a scale test or a query-count test.

Files: `extensions/bidar-sales/Api/GetDashboardSummary.php`,
`extensions/bidar-sales/Services/DashboardSummaryService.php`.

---

### FIX-15 — Cap synchronous SMS campaigns (M-10)

**Tag:** CHEAP (only the cap; queue/rate-limit is SENIOR)

**Files**
- `extensions/bidar-iran/Api/PostSendSms.php`
- `extensions/bidar-iran/tests/Unit/SmsCampaignServiceTest.php` or new action test

**Do**
1. Add `private const MAX_CAMPAIGN_RECIPIENTS = 200;`.
2. After validating `$recipients`, if
   `is_array($recipients) && count($recipients) > self::MAX_CAMPAIGN_RECIPIENTS`,
   throw `BadRequest('Campaign exceeds the maximum of 200 recipients.')`.
3. Add a boundary test at 200 (allowed) and 201 (rejected).
4. Do not implement a queue in this task.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-16 — Make dev setup atomic and version-checked (M-12)

**Tag:** CHEAP-CAUTION

**Files**
- `scripts/dev-setup.sh`

**Do**
1. Always extract to `TMP_EXTRACT`.
2. Verify the archive with `unzip -tq`.
3. Verify the archive SHA-256 against `engine.sha256` using the same portable
   function as `build-release.sh`.
4. After extraction, require:
   - `bootstrap.php`
   - `command.php`
   - `application/Espo/Resources/defaults/config.php`
5. Read the extracted version from `defaults/config.php` and require it to equal
   `$ESPO_VERSION`. Use PHP, not `grep`, for the parse.
6. Remove the old `ENGINE_DIR` only after all checks pass, then move/copy the
   verified tree into place.
7. Replace the “either sentinel exists” check with “a verified `.engine-ready`
   marker exists and the version matches”; or simply always verify and re-extract.
8. Do not touch the extension symlink block.

**Verify**
```bash
bash scripts/dev-setup.sh
bash scripts/dev-setup.sh
```
Both runs must succeed; the second must not accept a partial/corrupt tree.

---

### FIX-17a — Demo import defaults off and advances honestly (M-15 part 1)

**Tag:** CHEAP

**Files**
- `scripts/apply-whitelabel.php`

**Do**
1. Remove `checked` from the `importDemoData` checkbox HTML.
2. In the generated installer JS, replace the `.always(() => self.goTo(nextAction))`
   around `seedDemoData` with:
   ```js
   .done(() => self.goTo(nextAction))
   .fail((xhr) => {
       self.hideLoading();
       self.showMsg({msg: 'Demo data import failed. Check the server log.', error: true});
   });
   ```
   Keep the `showLoading()` before the AJAX call.
3. Do not advance on failure.
4. Do not change the `$updated` flag logic in this task; FIX-17c owns the
   per-patch verification.

**Verify**
```bash
php -l scripts/apply-whitelabel.php
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```
Add/extend `ApplyWhitelabelTest` to assert the generated snippet contains
`.done(` and `.fail(` and does not contain the old `.always(() =>`.

---

### FIX-17b — Make demo seeding transactional (M-15 part 2)

**Tag:** CHEAP

**Files**
- `scripts/seed-sample-data.php`

**Do**
1. Wrap the `$seeder->seed(...)` call in:
   ```php
   $tx = $em->getTransactionManager();
   $tx->start();
   try {
       $summary = $seeder->seed($adminUserId, $logger);
       $tx->commit();
   } catch (\Throwable $e) {
       $tx->rollback();
       echo "Demo seeding failed: " . $e->getMessage() . "\n";
       exit(1);
   }
   ```
2. Print the success banner only after `commit()`.
3. Do not change the seeder’s entity logic.

**Verify**
```bash
php -l scripts/seed-sample-data.php
```
Add a test if the script is covered; otherwise document that the failure path was
reviewed manually.

---

### FIX-17c — Demo reuse and goal rollover (M-15 part 3)

**Tag:** SENIOR

**Do not assign to a low-cost model.** Required work:
- Give demo records a dedicated marker/namespace (or a demo-only target) instead
  of matching human-readable names.
- Do not reuse unrelated production records.
- Separate branding/config writes from sample-data import.
- Roll the monthly goal forward or label it as a fixed historical fixture.
- Add tests for name collisions, tenant config preservation, and month rollover.

---

### FIX-18 — Add an honest test gate and CI (M-16)

**Tag:** CHEAP

**Files**
- `package.json`
- `.github/workflows/ci.yml` (new)
- `packages/e2e/package.json` (only if needed)

**Do**
1. In root `package.json`:
   ```json
   "test:offline": "npm run test:unit && npm --prefix apps/web run test:ci && npm --prefix packages/e2e run test:all && node tests/ui-level/run-ui-checks.mjs --dry-run",
   "test:all": "npm run test:offline",
   "test:browser": "npm --prefix packages/e2e run test:browser"
   ```
   Keep `test:unit`, `test:integration`, `test:web`, `test:e2e` as they are.
2. Add `.github/workflows/ci.yml`:
   - `actions/checkout`
   - PHP 8.3 with `pdo_mysql`, `mbstring`, `intl`, `zip`, `gd`, `curl`
   - `composer install --no-interaction --prefer-dist`
   - Node 22
   - `npm --prefix apps/web ci`
   - `npm --prefix packages/e2e ci`
   - `composer validate --strict`
   - `composer audit --locked`
   - `npm --prefix apps/web audit --omit=dev`
   - `npm --prefix packages/e2e audit --omit=dev` (after FIX-39)
   - `npm run test:offline`
3. Do not add a live browser/service job in this task; browser tests need a real
   server and are a separate SENIOR/ops task.
4. Add a comment in the workflow and README that the empty integration directories
   are not coverage.
5. Do not make the dev-dependency audit (`npm --prefix apps/web audit` without
   `--omit=dev`) a required gate until FIX-40 is resolved; record it as a
   non-blocking report.

**Verify**
- `npm run test:offline` locally.
- The YAML must parse (`python3 -c 'import yaml,sys; yaml.safe_load(open(".github/workflows/ci.yml"))'`
  if PyYAML is available).

---

### FIX-19 — Correct the E2E login handshake (M-17)

**Tag:** CHEAP

**Files**
- `packages/e2e/scenarios/01-health-and-login.js`
- `packages/e2e/test/e2e-simulation.test.js`
- `packages/e2e/test/core.test.js` (if it asserts headers)

**Do**
1. In `01-health-and-login.js`, change:
   ```js
   'Espo-Authorization-By-Token': 'true',
   ```
   to:
   ```js
   'Espo-Authorization-Create-Token-Secret': 'true',
   ```
2. In the offline mock (`e2e-simulation.test.js`):
   - `/api/v1/App/user` accepts a request only when
     `Espo-Authorization-Create-Token-Secret: true` is present for the password
     handshake;
   - `Espo-Authorization-By-Token: true` is treated as token auth (for later
     requests), not as the password handshake.
3. Keep cleanup requests in `index.js` on `By-Token` after a token exists.
4. Add a contract test that reads the scenario source and asserts the correct
   header is used for login.

**Verify**
```bash
npm --prefix packages/e2e run test:all
```

---

### FIX-20 — Remove the SSH-only E2E dependency (M-18)

**Tag:** CHEAP-CAUTION

**Files**
- `packages/e2e/package.json`
- `packages/e2e/package-lock.json`
- `packages/e2e/monitor.config.js` (comment only)

**Do**
1. Confirm the package is unused:
   ```bash
   grep -R "@wpdev/monitor-core" packages/e2e --exclude-dir=node_modules
   ```
   Only comments/package metadata should match.
2. Remove `"@wpdev/monitor-core"` from `dependencies`.
3. Remove the “Based on @wpdev/monitor-core” comment.
4. Regenerate the lockfile:
   ```bash
   npm --prefix packages/e2e install --package-lock-only --ignore-scripts
   ```
   If network access is unavailable, stop and report; do not hand-edit the lock.
5. Do not add SSH keys to the Dockerfile.

**Verify**
```bash
! grep -R "git+ssh" packages/e2e/package-lock.json
npm --prefix packages/e2e ci --ignore-scripts --dry-run
```

---

### FIX-21 — Make the UI regression runner portable and strict (M-19)

**Tag:** CHEAP

**Files**
- `tests/ui-level/run-ui-checks.mjs`
- `tests/ui-level/manifest.json`

**Do**
1. Replace the absolute default:
   ```js
   const UI_LEVEL_CLI = process.env.UI_LEVEL_CLI || '/Users/moeini/Dev/ui-level/dist/cli.js';
   ```
   with:
   ```js
   const UI_LEVEL_CLI = process.env.UI_LEVEL_CLI || 'ui-level';
   ```
   If the command is not found, print a clear error and exit `2`.
2. If `BASE_URL` is set but invalid, print an error and exit `2`; do not fall back
   to manifest URLs.
3. If a screen filter matches zero screens, exit `2`, not `0`.
4. Missing reference files:
   - default: exit `2`;
   - add `--allow-missing-refs` to keep the old skip behavior, and print a warning.
5. Remove `colorThresholdDeltaE` from `manifest.json` and from the dry-run log,
   or add a one-line comment that the CLI does not support it. Do not pretend it is
   enforced.
6. Keep `geometryTolerancePx` forwarding.

**Verify**
```bash
node tests/ui-level/run-ui-checks.mjs --dry-run
node tests/ui-level/run-ui-checks.mjs --screen does-not-exist; echo "exit=$?"  # 2
```

---

### FIX-22 — Refresh release/install documentation (M-20, L-07)

**Tag:** CHEAP

**Files**
- `README.md`
- `docs/INSTALL_TLDR.md`
- `docs/INSTALL_SHARED_HOSTING_FA.md`
- `tests/installer/clean-install-smoke.sh` (wording only)

**Do**
1. Replace every `v1.0.0` / `v1.0.4` release filename with `v1.0.5`.
2. `docs/INSTALL_TLDR.md`:
   - remove `image: arm64v8/wordpress` and `platform: linux/arm64/v8`;
   - remove the forced `arm64v8/mysql`;
   - bind the DB port to `127.0.0.1:3316:3306`;
   - do not publish known root credentials; use placeholders/env vars;
   - remove the mandatory external `shared_net` or make it optional;
   - point to `deploy/docker-compose.yml` and `deploy/Dockerfile` as the supported
     stack.
3. `README.md`:
   - frontend tests: `162` (not 63);
   - PHP tests: `322 tests and 1,847 assertions` (not 30/119).
4. `tests/installer/clean-install-smoke.sh`:
   - change “100% verified” to “package structure/content verified; not a live
     database-backed install”.
5. Do not invent a new release version.
6. Tagging `v1.0.5` is a manual release step; note it in the plan, do not create
   a tag in this task.

**Verify**
```bash
! grep -R "bidar-crm-v1.0.0\|bidar-crm-v1.0.4" README.md docs/ tests/installer/
grep -n "162" README.md
grep -n "322" README.md
```

---

### FIX-23 — Render real Settings statuses (M-21)

**Tag:** CHEAP

**Files**
- `apps/web/src/pages/SettingsPage.tsx`
- `apps/web/src/test/SettingsPage.test.tsx`

**Do**
1. API keys table: replace the hard-coded `فعال` with:
   ```tsx
   key.isActive === false ? 'غیرفعال' : 'فعال'
   ```
   Use a red/gray class for inactive, emerald for active.
2. SMS templates: replace the hard-coded `فعال` with the same `tpl.isActive` check.
3. Do not change the create/revoke flows.
4. Add tests with one active and one inactive record.

**Verify**
```bash
npm --prefix apps/web run test:ci
```

---

### FIX-24 — Add brand-asset path containment (M-22)

**Tag:** CHEAP

**Files**
- `scripts/apply-whitelabel.php`
- `extensions/bidar-brand/tests/ApplyWhitelabelTest.php`

**Do**
1. Rewrite `resolveAssetPath`:
   - reject empty;
   - reject absolute paths (`/`, `\`, drive letters);
   - resolve `$root = realpath($this->rootDir)`;
   - resolve `$candidate = realpath($root . '/' . ltrim($relativePath, '/\\'))`;
   - reject `false` or a candidate that does not start with `$root . DIRECTORY_SEPARATOR`;
   - return the canonical path.
2. Throw a `RuntimeException` with a clear message on rejection.
3. Do not change the copy destinations.
4. Add tests for `../../.env`, `/etc/passwd`, a valid `assets/brand/...` path, and
   a symlink escape if the test environment supports it.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
php -l scripts/apply-whitelabel.php
```

---

### FIX-25 — Fix rotten counters in the dashboard (M-23)

**Tag:** CHEAP-CAUTION

**Files**
- `extensions/bidar-sales/Api/GetDashboardSummary.php`
- `extensions/bidar-sales/Services/DashboardSummaryService.php`
- `extensions/bidar-sales/tests/Unit/DashboardSummaryServiceTest.php`

**Do**
1. In `GetDashboardSummary`, add `'lastActivityAt'` to each deal array:
   ```php
   'lastActivityAt' => (string) ($opp->get('lastActivityAt') ?? ''),
   ```
2. In `DashboardSummaryService`, keep the existing `isRotten` input when present
   (unit tests and seed data use it).
3. When `isRotten` is absent and `lastActivityAt` is non-empty:
   - resolve the stage from `$stageById[$pipelineStageId]`;
   - effective stage = stage `mappedStatus` if set, else deal `stage`;
   - `rottenDays` = stage `rottenDays` if set, else `null`;
   - call `RottenDealCalculator::calculate($effectiveStage, $rottenDays,
     new DateTimeImmutable($lastActivityAt), new DateTimeImmutable('now'))`;
   - use `isRotten()`, and set `daysSinceLastActivity` if the service uses it.
4. Closed Won / Closed Lost must never be rotten (the calculator handles this).
5. Do not change the record loader; this is the dashboard’s own computation.

**Test**
- Deal with `lastActivityAt` 20 days ago, stage `rottenDays: 10` → rotten count 1
  and per-rep rotten count 1.
- Closed Won with old activity → not rotten.
- Deal with explicit `isRotten: false` → not rotten (existing behavior).
- Empty `lastActivityAt` → not rotten.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-26 — Use Tehran-local dates for active goals (M-26)

**Tag:** CHEAP

**Files**
- `extensions/bidar-sales/Api/GetDashboardSummary.php`
- `extensions/bidar-sales/tests/Unit/DashboardSummaryServiceTest.php`

**Do**
1. Add a helper:
   ```php
   public static function todayInTehran(?DateTimeImmutable $now = null): string
   {
       $tz = new DateTimeZone('Asia/Tehran');
       return ($now !== null ? $now->setTimezone($tz) : new DateTimeImmutable('now', $tz))
           ->format('Y-m-d');
   }
   ```
2. Use it for `$today` in the goal block.
3. Add `->order('dateStart', 'DESC')` to each goal candidate query before `find()`.
4. Add boundary tests around Tehran midnight and Jalali month rollover.
5. Do not change the Jalali month range helpers.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-27 — Recompute activity timestamps on reparent/delete (M-27)

**Tag:** CHEAP-CAUTION

**Files**
- `extensions/bidar-sales/Hooks/Common/UpdateOpportunityActivity.php`
- `extensions/bidar-sales/tests/Unit/ActivityHooksTest.php`

**Do**
1. Implement `AfterRemove` in addition to `AfterSave`.
2. Add a private method `updateOpportunityActivity(string $opportunityId): void`.
   It should:
   - query `Note`, `Call`, `Meeting`, `Task` where `parentType = 'Opportunity'`
     and `parentId = $opportunityId`;
   - compute the latest timestamp from `createdAt` (and `dateStart` when present
     and later);
   - if no activity exists, use the Opportunity’s `createdAt`;
   - save `lastActivityAt` with `silent` and `skipHooks`.
3. In `afterSave`:
   - update the current parent;
   - if `parentId` or `parentType` changed, read the fetched old values and update
     the old parent too.
4. In `afterRemove`, update the current parent.
5. Do not change the `InitLastActivity` hook.

**Test**
- Reparent Note from A to B: both timestamps update.
- Delete the newest activity: parent recomputes to the previous activity.
- Delete a non-latest activity: parent timestamp stays.
- Use mocked repositories/entities; do not require a live DB.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-28 — Add a user selector to sales goals (L-01)

**Tag:** CHEAP-CAUTION

**Files**
- `apps/web/src/pages/SettingsPage.tsx`
- `apps/web/src/test/SettingsPage.test.tsx`

**Do**
1. Add a `users` state and load `/User?maxSize=50` when the goals tab is active.
2. Add a scope selector (`all` / `user`) to the goal modal.
3. When `scopeType === 'user'`, show a required user `<select>` bound to
   `assignedUserId`.
4. Submit `assignedUserId` with the goal payload; clear it when switching back to
   `all`.
5. Keep the existing `scopeType` type definition.
6. Add a test that creates a user-scoped goal and asserts the POST payload.

**Verify**
```bash
npm --prefix apps/web run test:ci
```

---

### FIX-29 — Add selected-state and dialog accessibility (L-02)

**Tag:** CHEAP (aria labels/focus restoration; full focus trap is SENIOR)

**Files**
- `apps/web/src/pages/ReportsPage.tsx`
- `apps/web/src/pages/DashboardPage.tsx`
- `apps/web/src/components/layout/GlobalSearchBar.tsx`
- `apps/web/src/pages/SettingsPage.tsx`
- Corresponding tests

**Do**
1. Period buttons in Reports and Dashboard: add
   `aria-pressed={period === p.id}`.
2. GlobalSearchBar:
   - add `aria-label="جستجوی سراسری"` to the dialog;
   - on close, restore focus to the header input (or the element that opened the
     dialog);
   - keep Escape behavior.
3. Settings dialogs:
   - give each `<h3>` title an `id`;
   - add `aria-labelledby` to the dialog container;
   - add `aria-label` where there is no visible title.
4. Do not implement a full focus trap in this task. Add a note in the code that
   full trap/restoration is a follow-up if not implemented.
5. Add tests for `aria-pressed` and focus restoration.

**Verify**
```bash
npm --prefix apps/web run test:ci
```

---

### FIX-30 — VoIP replay protection (L-03)

**Tag:** SENIOR

Requires a nonce store/cache and an atomic duplicate check. Do not assign to a
low-cost model. Add a signed event ID, reject duplicates within the timestamp
window, and test replay behavior.

---

### FIX-31 — Fail closed on corrupt API-key expiry (L-04)

**Tag:** CHEAP

**Files**
- `extensions/bidar-sales/Authentication/BidarApiKeyLogin.php`
- `extensions/bidar-sales/tests/Unit/BidarApiKeyLoginTest.php`

**Do**
Change:
```php
$expireTimestamp = is_numeric($expiresAt) ? (int) $expiresAt : strtotime((string) $expiresAt);
if ($expireTimestamp !== false && $expireTimestamp < time()) { ... }
```
to:
```php
$expireTimestamp = is_numeric($expiresAt) ? (int) $expiresAt : strtotime((string) $expiresAt);
if ($expireTimestamp === false || $expireTimestamp < time()) {
    return Result::fail(FailReason::DENIED);
}
```
Add a test with `expiresAt = 'not-a-date'`.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-32 — Validate persisted auth sessions (L-05)

**Tag:** CHEAP

**Files**
- `apps/web/src/features/auth/authStore.ts`
- `apps/web/src/test/authStore.test.ts`

**Do**
1. In `loadStoredAuth`, require:
   - `parsed` is an object;
   - `parsed.token` is a non-empty string;
   - `parsed.user` is an object;
   - `parsed.user.id` is a non-empty string;
   - `parsed.user.userName` is a non-empty string.
2. If invalid, remove the storage key and return null.
3. Do not change token storage to cookies in this task.
4. Add tests for malformed JSON, missing token, and non-object user.

**Verify**
```bash
npm --prefix apps/web run test:ci
```

---

### FIX-33 — Separate development Docker defaults (L-06)

**Tag:** CHEAP

**Files**
- `deploy/docker-compose.yml`
- `docker-compose.dev.yml`
- `.env.example` (new)

**Do**
1. `deploy/docker-compose.yml`:
   - bind the app to `127.0.0.1:8089:80`;
   - replace password fallbacks with required env vars:
     `${MYSQL_DATABASE:?set MYSQL_DATABASE}`,
     `${MYSQL_USER:?set MYSQL_USER}`,
     `${MYSQL_PASSWORD:?set MYSQL_PASSWORD}`,
     `${MYSQL_ROOT_PASSWORD:?set MYSQL_ROOT_PASSWORD}`;
   - keep phpMyAdmin bound to localhost.
2. `docker-compose.dev.yml`:
   - bind the app to `127.0.0.1:8080:80`;
   - add a comment that this file is development-only and uses known credentials.
3. Add `.env.example` with placeholders and no real secrets.
4. Do not change the application image.

**Verify**
```bash
docker compose -f deploy/docker-compose.yml config  # if docker is available
```
If Docker is unavailable, parse the YAML with a YAML parser.

---

### FIX-34 — Accept valid Iranian postal-code prefixes (L-08)

**Tag:** CHEAP

**Files**
- `extensions/bidar-iran/Support/IranValidators.php`
- `extensions/bidar-iran/tests/Unit/IranValidatorsTest.php`

**Do**
Change the regex from:
```php
'/^[13-9][0-9]{9}$/'
```
to:
```php
'/^[1-9][0-9]{9}$/'
```
Add tests for first digits `1`, `2`, `9` (valid) and `0` (invalid).

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-35 — Accept the `recipient` alias in campaigns (L-09)

**Tag:** CHEAP

**Files**
- `extensions/bidar-iran/Services/SmsCampaignService.php`
- `extensions/bidar-iran/tests/Unit/SmsCampaignServiceTest.php`

**Do**
Change:
```php
$phoneValue = $recipient['phoneNumber'] ?? $recipient['phone'] ?? '';
```
to:
```php
$phoneValue = $recipient['phoneNumber'] ?? $recipient['phone'] ?? $recipient['recipient'] ?? '';
```
Add single/campaign tests using `recipient`.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-36 — Durable SMS audit / reconciliation (L-10)

**Tag:** SENIOR

Requires a pending-record-before-dispatch workflow or an outbox/reconciliation job.
Do not assign to a low-cost model. At minimum:
- persist a pending audit record before provider dispatch;
- finalize it after dispatch;
- expose audit-write failure separately in the campaign result;
- add an idempotent retry/reconciliation path.

---

### FIX-37 — Fail closed when ACL dependencies are missing (R-03)

**Tag:** CHEAP-CAUTION

**Files**
- `extensions/bidar-iran/Api/PostSendSms.php`
- `extensions/bidar-sales/Api/GetDashboardSummary.php`
- Corresponding tests

**Do**
1. In `PostSendSms::process`, require `$acl` and `$entityManager`; if either is
   null, throw `Forbidden`. Do not proceed with `null` authorization.
2. In `GetDashboardSummary::process`, require `acl` and `entityManager` before
   data access; if either is null, throw `Forbidden`.
3. Update tests that previously constructed these actions without dependencies so
   they assert `Forbidden` instead of an empty response.
4. Do not change the `calculate()` helper path used by unit tests.

**Verify**
```bash
vendor/bin/phpunit -c extensions/phpunit.xml --testsuite unit
```

---

### FIX-38 — Runtime validation for R-01 and R-02

**Tag:** SENIOR (validation only; no code fix yet)

1. **R-01 (amount recalculation race):**
   - Run two concurrent item-create/update/delete transactions against one
     Opportunity on the supported MariaDB/MySQL version.
   - Assert the final parent amount after both commit.
   - Only then decide between parent-row locking, atomic deltas, or a reconciliation
     queue.

2. **R-02 (NGINX `/client/` alias + `try_files`):**
   - Run the actual `deploy/nginx.conf.template`.
   - Request `/client/css/...`, `/client/custom/...`, and a font/image asset.
   - Confirm whether the path is duplicated.
   - Remove the unnecessary `try_files` or map the filename correctly.

Do not change the templates based on guesswork.

---

### FIX-39 — Upgrade the vulnerable Playwright dependency (S-01)

**Tag:** CHEAP-CAUTION

**Files**
- `packages/e2e/package.json`
- `packages/e2e/package-lock.json`

**Do**
1. Complete FIX-20 first (remove the unused `@wpdev/monitor-core` git dependency).
2. Change the direct `playwright` dependency from `^1.50.0` to `^1.55.1`
   (or the latest `1.x` that the lockfile can resolve without a major bump).
3. Regenerate the lockfile:
   ```bash
   npm --prefix packages/e2e install --package-lock-only --ignore-scripts
   ```
4. If the install requires a new browser download, do not run it in this task;
   the lockfile update is enough.
5. Do not upgrade Playwright to a new major version.

**Verify**
```bash
npm --prefix packages/e2e audit --omit=dev
npm --prefix packages/e2e run test:all
```
The audit must report 0 vulnerabilities.

**Done when**
- The direct Playwright dependency is `>=1.55.1`.
- `npm audit --omit=dev` for the E2E package is clean.

---

### FIX-40 — Upgrade the frontend development test stack (S-02)

**Tag:** SENIOR

**Do not assign to a low-cost model.** The audit fix is a major Vitest upgrade
(`vitest@5.1.2`), which pulls a newer Vite and may change test configuration.
Required work:
1. Decide whether to upgrade Vitest/Vite now or accept the dev-only risk with a
   documented exception (the production frontend audit is already clean).
2. If upgrading:
   - update `vitest`, `vite`, and any related packages together;
   - regenerate `apps/web/package-lock.json`;
   - run the full frontend typecheck and test suite;
   - fix test-environment/config breakage;
   - re-run `npm --prefix apps/web audit`.
3. If deferring:
   - add a documented exception in the security notes with the advisory IDs and
     the reason production is unaffected;
   - keep the dev dependency out of production builds.

**Verify**
```bash
npm --prefix apps/web run test:ci
npm --prefix apps/web audit
npm --prefix apps/web audit --omit=dev
```
Production audit must remain clean.

---

### FIX-41 — Reduce the main frontend chunk warning (optional)

**Tag:** CHEAP-CAUTION

**Files**
- `apps/web/vite.config.ts`

**Do**
1. This is optional and only addresses the Vite `>500 kB` warning (current main
   bundle ~613 kB minified). It is not a correctness or security finding.
2. If assigned, add `build.rollupOptions.output.manualChunks` to split stable
   vendor libraries (for example React, TanStack Query/Table, date-fns, lucide)
   into separate chunks.
3. Do not use dynamic imports that change route loading behavior without tests.
4. Do not change the app’s route structure.

**Verify**
```bash
npm --prefix apps/web run build
npm --prefix apps/web run test:ci
```
The build must succeed; the warning should be reduced or the chunk split must be
visible in the output.

**Done when**
- The main JS chunk is below the warning threshold, or the split is intentional
  and documented.

---

## 4. Whole-plan definition of done

A release candidate is not ready until:

- `composer validate --strict` exits `0`.
- `composer audit --locked` reports no advisories.
- `npm --prefix apps/web audit --omit=dev` reports no advisories.
- `npm --prefix packages/e2e audit --omit=dev` reports no advisories.
- `vendor/bin/phpunit -c extensions/phpunit.xml` passes.
- `npm --prefix apps/web run test:ci` passes.
- `npm --prefix packages/e2e run test:all` passes.
- `node tests/ui-level/run-ui-checks.mjs --dry-run` passes.
- `bash scripts/build-release.sh` produces a ZIP only after:
  - the engine checksum verifies;
  - Composer dependencies are installed;
  - the packaged autoloader loads `Morilog\Jalali\Jalalian`, `Assert\Assertion`,
    and `jdate`;
  - `npm ci` is used.
- `grep -R "frame-ancestors\|lead-capture" deploy/` returns nothing.
- `grep -R "syncOpportunityAmount" apps/web/src` returns nothing.
- No page labels a capped list as the complete total.
- No Kanban board fabricates stage IDs.
- SMS tests prove restricted templates cannot be read and audit fields cannot be
  forged.
- Dashboard tests prove rotten counts, Tehran-local goal selection, and
  reparent/delete activity timestamps.
- Documentation matches the actual version, test counts, and smoke-test scope.

---

## 5. Copy-paste prompt template for the low-cost model

```text
You are implementing task <FIX-ID> in /Users/moeini/Dev/didar.

Read only these files:
- <file 1>
- <file 2>

Make exactly these changes:
<copy the "Do" section of the task>

Do not:
- change any other file;
- refactor unrelated code;
- upgrade dependencies;
- modify engine/.

Run exactly:
<copy the "Verify" section of the task>

If any command fails, stop and report the full output. Do not attempt
unrelated fixes. If the task requires a product decision, stop and ask.
```
