# BidarCRM Comprehensive Code Review — 2026-11-29

## Review metadata

| Item | Value |
|---|---|
| Repository | `/Users/moeini/Dev/didar` |
| Branch / commit | `main` / `e36efee` |
| Application version | BidarCRM `1.0.5` |
| Engine | EspoCRM `10.1.4` |
| Reviewed artifact | `dist/bidar-crm-v1.0.5.zip` |
| Artifact SHA-256 | `b7f630c7cbdb2c691f0a7a5d2c1d8ae3018ba46f6c057cafc9ba8bb12b34e644` |
| Review type | Read-only source, contract, security, data-integrity, test, packaging, and deployment review |
| Runtime observed | PHP `8.5.11`; Node `26.13.1`; npm `11.20.0` |
| Source changes | None; this report is the only intended deliverable |

The working tree contained an untracked prior review, `docs/reviews/code-review-2026-11-28.md`. It was used as a lead list, not as proof. Additional untracked review/plan files appeared during this review and were left untouched. This report re-checks the current tree and adds current dependency-audit and deployment evidence.

## 1. Executive summary

BidarCRM has a substantial automated-test baseline and several strong security controls. API keys are randomly generated, stored as SHA-256 hashes, scoped to owners, and constrained by expiry and optional IP allowlists. CSV export uses an entity allowlist, record-level access control, forbidden-field filtering, and formula-injection sanitization. The VoIP webhook validates HMAC signatures with a timestamp window and fails closed when secrets are absent. Frontend mutations include optimistic rollback paths.

The consolidated catalog contains **83 findings: 15 High, 52 Medium, and 16 Low**, plus 12 runtime-dependent risks requiring targeted validation. L-10 from the prior catalog is merged into H-13.

The most urgent issues are cross-layer defects rather than isolated coding mistakes:

1. **Generic API-key CRUD is still enabled.** The scope is an entity with ACL disabled, no blocking controller, and writable activation/expiry/IP fields; revoked keys can potentially be reactivated outside the custom key service.
2. **Authenticated CRM pages can be framed cross-origin.** Lead-capture framing exemptions cover paths that do not have a public lead-capture route; NGINX also exempts an unbounded prefix.
3. **The frontend can overwrite authoritative Opportunity totals.** The backend recalculates totals from line items, but the React client immediately PATCHes its own stale, capped, client-side sum back to the Opportunity.
4. **Deal-detail state leaks across deal IDs, and deal creation can persist pipeline/stage mismatches.** Both paths can display or save state belonging to the wrong record or pipeline.
5. **Opportunity/deal-item invariants are not fully server-enforced.** Opportunity totals remain directly editable, deal-item links require only parent read access, and item persistence is not atomic with recalculation.
6. **SMS authorization and durability are insufficient for a billable side effect.** Record-create permission grants arbitrary dispatch, and provider success can occur before any durable/idempotent audit record exists.
7. **Demo seeding can rewrite live financial configuration and mutate unmarked production records.** Natural-key adoption and unconditional currency/base-currency changes make the command unsafe outside an isolated demo environment.
8. **The documented PHP 8.3 release path is not installable from the committed lock.** Locked Symfony packages require PHP 8.4.1 while manifests, Docker, and installation docs declare 8.3.
9. **A clean release build can silently omit required Jalali runtime dependencies.** Composer packages are ignored, the documented release command does not install them, and the packaging script skips the Jalali bundle when the dependency is absent.
10. **The E2E Docker image can bake local secrets into image layers.** A broad `COPY . .` has no `.dockerignore` protection even though the workflow expects `.env` files.

The next tier of risk affects business correctness and operability: period analytics use creation date for won revenue, CSV export ignores the selected period, list screens silently load only the first page, failed requests are presented as empty data, Kanban invents non-existent fallback stages, rotten-deal dashboard counters cannot work through their current query path, SMS authorization and audit records are insufficiently protected, and release/test tooling can report success without exercising production-critical behavior.

Current dependency audits also fail for development tooling: the frontend test stack reports six advisories, including two critical Tinypool advisories, and the E2E package pins Playwright `1.50.0`, which has a high-severity browser-download integrity advisory. Production frontend dependencies and locked Composer dependencies reported no advisories.

## 2. Scope and methodology

### In scope

- First-party PHP modules under `extensions/bidar-sales`, `extensions/bidar-iran`, `extensions/bidar-brand`, and `extensions/bidar-theme`.
- React/TypeScript SPA under `apps/web`.
- API client, authentication store, routing, state management, forms, error handling, RTL behavior, and accessibility.
- Apache/NGINX templates, Docker configuration, release packaging, white-label installer patches, development setup, and test infrastructure.
- Generated/vendor engine code only where required to verify an EspoCRM contract, including authentication, dependency injection, transactions, ORM behavior, ACL, and read-loader behavior.
- The existing v1.0.5 ZIP structure, checksum, and clean-extraction smoke behavior.

### Method

- Traced user actions across frontend requests, PHP hooks/services, persistence, and response handling.
- Compared frontend assumptions with engine contracts instead of trusting comments or mocks.
- Inspected build scripts from a clean-clone perspective, accounting for ignored `vendor/`, `engine/`, `node_modules/`, and `dist/` directories.
- Reviewed test discovery and runner exit behavior, not just test totals.
- Ran existing offline unit, frontend, E2E, build, syntax, ZIP, installer-smoke, UI dry-run, Composer, and npm audit checks.
- Separated confirmed findings from runtime-dependent risks and rejected candidates that were not supported by engine or web-server contracts.

### Severity definitions

- **High:** Security exposure, data corruption, or a release/install failure with material user or operational impact.
- **Medium:** Significant correctness, reliability, security-hardening, development-supply-chain, or coverage defect that should be fixed before the next release.
- **Low:** Limited-impact correctness, accessibility, maintainability, or defense-in-depth issue.

Confidence describes confidence in the source-level finding. It does not imply that a live exploit or scale-dependent failure was reproduced.

## 3. Verification performed

| Check | Result |
|---|---|
| Git state | `main` at `e36efee`; only untracked review files present |
| Exact `v1.0.5` tag | Not present locally |
| Release artifact SHA-256 | Computed and recorded above |
| PHPUnit suite | Passed: 322 tests, 1,847 assertions |
| PHPUnit integration suite | `No tests executed!`, exit 0 |
| Vitest/typecheck suite | Passed: 29 files, 162 tests; React `act(...)` and jsdom navigation warnings remain |
| Offline Node E2E suite | Passed: 7 tests |
| Root `npm run test:all` | Passed; runs PHP unit, frontend, and offline E2E only |
| Frontend production build | Passed; Vite warned that the main JS chunk exceeds 500 kB |
| UI-level dry run | 11 screen definitions validated; color threshold metadata is not evaluated |
| UI-level invalid screen filter | Reproduced: warning only, exit 0 |
| Shell/first-party PHP syntax | Passed |
| ZIP structure verification | Passed |
| Clean-install smoke script | Passed for the existing artifact; not a database-backed install or live browser/API flow |
| `composer validate --no-check-publish` | Failed with exit code 2: stale lock file |
| `composer check-platform-reqs --lock` | Passed on PHP 8.5.11; locked Symfony packages nevertheless require PHP >=8.4.1 while lock metadata declares >=8.3 |
| `composer audit --locked` | No security advisories found |
| `npm --prefix apps/web audit --omit=dev` | No production dependency advisories found |
| `npm --prefix apps/web audit` | Failed: 6 advisories (3 moderate, 1 high, 2 critical) in development tooling |
| `npm --prefix packages/e2e audit --omit=dev` | Failed: 1 high-severity Playwright advisory |
| Repository-local CI workflow | None found |
| PHPStan/Psalm/PHPCS configuration | None found |

The successful test counts are baseline evidence, not proof that the findings below are covered. Several defects exist precisely because mocks and unit tests do not enforce the production contract.

## 4. Findings overview

**Consolidated total:** 83 findings — 15 High, 52 Medium, 16 Low. L-06 is merged into M-39; L-10 is merged into H-13. Confidence is source-level unless stated otherwise.

| ID | Severity | Confidence | Finding |
|---|---|---:|---|
| H-01 | High | High | Lead-capture framing exemptions expose authenticated SPA pages |
| H-02 | High | High | Client-side amount synchronization can corrupt Opportunity totals |
| H-03 | High | High | Clean release builds can omit required Jalali dependencies |
| H-04 | High | High | Deal-detail state leaks across deal routes |
| H-05 | High | High | Deal creation can persist contradictory pipeline/stage identifiers |
| H-06 | High | High | Generic API-key CRUD remains enabled and security fields are writable |
| H-07 | High | High | Composer lock conflicts with the documented PHP 8.3 floor |
| H-08 | High | High | E2E Docker builds can bake `.env` secrets and host dependencies |
| H-09 | High | High | Opportunity totals remain directly editable after items exist |
| H-10 | High | High | Deal-item CRUD can modify Opportunities the user cannot edit |
| H-11 | High | High | Deal-item persistence and Opportunity recalculation are not atomic |
| H-12 | High | High | Record-create permission grants unrestricted billable SMS dispatch |
| H-13 | High | High | SMS dispatch precedes durable logging and has no idempotency |
| H-14 | High | High | Sample-data command rewrites live branding and financial configuration |
| H-15 | High | High | Seeder adopts and mutates unmarked production records by natural key |
| M-01 | Medium | High | Dashboard period analytics filter won revenue by creation date |
| M-02 | Medium | High | CSV export ignores the selected period and can silently truncate |
| M-03 | Medium | High | Fixed first-page queries silently omit CRM records |
| M-04 | Medium | High | Kanban fabricates stages after stage API failures |
| M-05 | Medium | High | Pipeline/stage changes can retain contradictory identifiers |
| M-06 | Medium | High | API failures are presented as valid empty or zero states |
| M-07 | Medium | High | Global-search deep links do not select/filter destination records |
| M-08 | Medium | High | Advertised public lead capture has no public route |
| M-09 | Medium | High | Dashboard aggregation loads unbounded datasets |
| M-10 | Medium | High | SMS campaigns are unbounded synchronous broadcasts |
| M-11 | Medium | High | Engine archive authenticity is not mandatory |
| M-12 | Medium | High | Development setup accepts partial or stale engines |
| M-13 | Medium | High | Frontend release installation is not reliably lockfile-based |
| M-14 | Medium | High | Composer lock file is stale |
| M-15 | Medium | High | Demo import defaults on, fails non-atomically, and can reuse unrelated records |
| M-16 | Medium | High | Aggregate test gate omits production-critical suites; no repository CI |
| M-17 | Medium | High | Synthetic login uses the wrong EspoCRM authentication handshake |
| M-18 | Medium | Medium-High | E2E Docker installation requires unavailable SSH credentials |
| M-19 | Medium | High | UI regression runner is nonportable and permits partial success |
| M-20 | Medium | High | Installation/deployment documentation and configuration are stale or incomplete |
| M-21 | Medium | High | Inactive API keys/templates are shown as active and selectable |
| M-22 | Medium | High | Brand asset path resolution lacks containment checks |
| M-23 | Medium | High | Dashboard rotten counters are zero because raw ORM skips the loader |
| M-24 | Medium | High | SMS template selection checks scope but not entity access |
| M-25 | Medium | High | SMS audit records are forgeable; custom relationship links bypass authorization |
| M-26 | Medium | High | Active-goal selection mixes UTC and Tehran-local boundaries |
| M-27 | Medium | High | Opportunity activity timestamps remain stale after reparent/delete |
| M-28 | Medium | High | Calendar selection passes Jalali dates into a Gregorian-only parser |
| M-29 | Medium | High | VoIP navigation changes the URL without rendering the destination |
| M-30 | Medium | High | Mutation workflows announce success or remain dismissable before commit |
| M-31 | Medium | High | Editing selected contact/account text retains the old relationship ID |
| M-32 | Medium | High | Reports remain stale after deal mutations |
| M-33 | Medium | High | Kanban can bypass the required loss-reason flow |
| M-34 | Medium | High | Non-monetary goals are rendered as currency |
| M-35 | Medium | High | Iranian search/amount normalization is incomplete |
| M-36 | Medium | High | Frontend dev dependencies have known advisories, including critical paths |
| M-37 | Medium | High | Playwright 1.50.0 has a high-severity browser-download integrity advisory |
| M-38 | Medium | High | Release pipeline lacks provenance, atomicity, and required-input gates |
| M-39 | Medium | Medium-High | Docker defaults expose the app and use known database credentials |
| M-40 | Medium | High | Bind mount plus disabled OPcache revalidation serves stale code |
| M-41 | Medium | High | Browser tests can pass without major behavior and leak credentials |
| M-42 | Medium | High | Quick-contact creation sends a read-only field and tests codify it |
| M-43 | Medium | High | Container base images use floating tags |
| M-44 | Medium | Medium | API/persisted-session data are trusted without runtime validation |
| M-45 | Medium | High | Activity hooks bypass parent Opportunity edit authorization |
| M-46 | Medium | High | Dashboard bypasses PipelineStage record-level ACL |
| M-47 | Medium | High | Jalali activity goals compare UTC timestamp date substrings |
| M-48 | Medium | High | Overdue planned Calls and Meetings are omitted |
| M-49 | Medium | High | VoIP lookup exposes the first customer on shared phone numbers |
| M-50 | Medium | High | Installer demo action lacks stage and one-time authorization |
| M-51 | Medium | High | White-label dashboard patch uses an undefined variable |
| M-52 | Medium | High | White-label patcher is unsafe and reports unverified success |
| L-01 | Low | High | User-scoped sales goals cannot be created from the UI |
| L-02 | Low | High | Selected-state, focus, and keyboard interaction gaps remain |
| L-03 | Low | High | VoIP HMAC validation has no replay cache |
| L-04 | Low | High | Corrupt API-key expiry values fail open |
| L-05 | Low | High | Long-lived token storage and weak persisted-session validation |
| L-07 | Low | High | Release documentation and verification claims have drifted |
| L-08 | Low | High | Postal-code validation rejects valid prefix `2` |
| L-09 | Low | High | Campaign recipients ignore the `recipient` alias |
| L-11 | Low | High | SMS segment calculation is wrong at page boundaries |
| L-12 | Low | High | Loss-reason selections persist between unrelated deals |
| L-13 | Low | High | Lock metadata and duplicate verification scripts can drift |
| L-14 | Low | High | Stock macOS timeout helper silently runs without a timeout |
| L-15 | Low | Medium | ZIP exclusions and secret scanning are narrow |
| L-16 | Low | High | Calendar test hardcodes the current Persian year |
| L-17 | Low | High | Frontend build emits a large single JavaScript chunk |
| L-18 | Low | Medium | Package licensing/attribution metadata need compliance review |

## 5. Confirmed findings

### High severity

#### H-01 — Lead-capture framing exemptions expose authenticated SPA pages

**Evidence**

- `deploy/nginx.conf.template:13-35` sets `X-Frame-Options: SAMEORIGIN` globally, then exempts lead-capture paths and adds `Content-Security-Policy: frame-ancestors *;` in child locations.
- `deploy/nginx.conf.template:30` uses the unbounded prefix `location ^~ /app/lead-capture`, which also matches `/app/lead-capture-evil` and every descendant.
- `deploy/htaccess.template:13-17` and `deploy/public-htaccess.template:15-19` omit `X-Frame-Options` for `/lead-capture` and all descendants.
- `apps/web/src/App.tsx:104-148` has no public lead-capture route; unknown authenticated paths render `DashboardPage`.
- `apps/web/src/pages/SettingsPage.tsx:361-367` advertises an iframe pointing at `/lead-capture`.

**Failure/security scenario**

An attacker can frame `/app/lead-capture-evil` or `/lead-capture/anything`. For a logged-in victim, the SPA renders the dashboard because the route is unknown. NGINX's prefix location prevents regex locations from restoring `SAMEORIGIN`; its child `add_header` directives also prevent inheritance of the server-level frame protection. Apache has the same descendant exposure.

**Impact**

Clickjacking of authenticated CRM actions. Exact impact depends on what an attacker can induce the victim to click, but framing protection is deterministically absent on affected paths.

**Recommended fix**

Remove the exemptions until a real public route exists. If implemented, use exact NGINX locations and repeat all required security headers in child locations. Add effective-header tests for normal, suffix, and descendant paths.

---

#### H-02 — Client-side amount synchronization can corrupt Opportunity totals

**Evidence**

- `extensions/bidar-sales/Hooks/BidarDealItem/RecalculateOpportunityAmount.php:82-170` authoritatively recalculates the Opportunity amount after item save/remove.
- `apps/web/src/features/deals/components/DealItemsPanel.tsx:52-60` loads at most 100 items and converts fetch failures into an empty list.
- `apps/web/src/features/deals/components/DealItemsPanel.tsx:82-95` sums loaded client state and PATCHes `/Opportunity/{id}` with that total.
- `apps/web/src/features/deals/components/DealItemsPanel.tsx:121-159` performs the redundant PATCH after create and delete.

**Failure/security scenario**

The item mutation succeeds and the backend writes the correct total. The frontend then overwrites it with a total derived from stale render state. With more than 100 items the sum is incomplete; with concurrent users it can exclude another user's recent mutation. A failed item query makes the write particularly dangerous.

**Impact**

Persistent financial data corruption. The server hook does not protect against a later Opportunity PATCH that overwrites its result.

**Recommended fix**

Remove the Opportunity amount PATCH from `DealItemsPanel`. Treat line-item hooks as the single source of truth, refetch authoritative state after mutation, paginate item reads, and add regression tests for capped lists, concurrency, and failure paths.

---

#### H-03 — Clean release builds can omit required Jalali runtime dependencies

**Evidence**

- `composer.json:7-10` requires PHP `>=8.3` and `morilog/jalali`.
- `.gitignore:5-8` ignores `vendor/`, `engine/`, `build/`, and `dist/`.
- `scripts/build-release.sh:221-348` performs all Jalali/Carbon/Assert bundling only when `vendor/morilog/jalali` already exists.
- The script has no Composer validation/install step.
- `README.md:202-207` documents `npm run build:release` without a Composer prerequisite.

**Failure scenario**

On a clean clone, the script can build the SPA, extract EspoCRM, package extensions, and produce a ZIP while silently skipping the Jalali runtime block. Features using Jalali classes or helpers then fail at runtime.

**Impact**

A successful-looking release artifact can be unusable for Persian date functionality. The current v1.0.5 artifact passes because this workspace already contains the required packages; that does not prove clean-build reproducibility.

**Recommended fix**

After repairing the Composer lock, run strict Composer validation and a production install before packaging. Fail if required Jalali/Assert/Carbon packages are absent, probe the staged autoloader, and add a clean-checkout release job.

---

#### H-04 — Deal-detail state leaks across deal routes

**Evidence**

- `apps/web/src/App.tsx:107-110` renders the same `DealDetailPage` component type without a route key.
- `apps/web/src/pages/DealDetailPage.tsx:42-43` keeps `localDeal` and `localNotes` outside the query lifecycle.
- `apps/web/src/pages/DealDetailPage.tsx:106-124` syncs server data asynchronously and preserves previous local Call/Meeting/Task entries without checking their parent deal.

**Failure scenario**

Navigating from deal A to deal B reuses the mounted component. Until the new queries resolve, A's financial/stage state can render under B. A's local activities can be merged into B's stream because the preservation filter checks only activity type, not `parentId`.

**Impact**

Cross-record data exposure and misattribution. Subsequent notes or stage actions can appear to belong to the wrong deal.

**Recommended fix**

Key the page by `dealId` or synchronously reset all deal-local state when the ID changes. Preserve optimistic entries only when their `parentId` matches the active deal. Add a route-change regression test.

---

#### H-05 — Deal creation can persist contradictory pipeline and stage identifiers

**Evidence**

- `apps/web/src/pages/KanbanPage.tsx:371-379` passes the board's fixed `stages` into the modal while the modal still allows changing pipelines.
- `apps/web/src/features/kanban/components/DealCreateModal.tsx:174-185` prioritizes those fixed stages.
- `apps/web/src/features/kanban/components/DealCreateModal.tsx:335-377` computes `finalPipelineId` from `activePipeline`/`defaultPipelineId`, not the currently selected `pipelineId`, and submits the selected stage ID.
- `apps/web/src/features/kanban/components/DealCreateModal.tsx:665-673` resets the stage only when the newly selected pipeline exposes stages.
- `extensions/bidar-sales/Hooks/Opportunity/PipelineStageSync.php:28-39` returns without reconciliation when the supplied stage belongs to another pipeline.

**Failure scenario**

A user changes pipeline in the create modal. The UI can submit pipeline B with a stage from pipeline A, or ignore the selected pipeline and retain the board's stage. The backend leaves the contradictory identifiers intact.

**Impact**

Invalid pipeline state, incorrect Kanban placement/reporting, and false-success stage transitions.

**Recommended fix**

Derive stages from the currently selected pipeline, reset the stage on every pipeline change, submit the selected pipeline ID, and reject any stage that does not belong to it. Enforce the same invariant in the backend hook.

---

#### H-06 — Generic API-key CRUD remains enabled and security fields are writable

**Evidence**

- `extensions/bidar-sales/Resources/metadata/scopes/BidarUserApiKey.json:1-6` sets `entity: true`, `acl: false`, and does not set `disabled: true`.
- `extensions/bidar-sales/Resources/metadata/entityDefs/BidarUserApiKey.json:29-45` leaves `isActive`, `expiresAt`, and `allowedIpList` writable.
- `extensions/bidar-sales/Controllers/` contains no `BidarUserApiKey` controller.
- `extensions/bidar-sales/Resources/routes.json:7-26` defines custom `/BidarApiKey` endpoints but nothing that blocks generic `/BidarUserApiKey` CRUD.
- `engine/application/Espo/Core/Acl/Table/DefaultTable.php:291-315` defaults entity scopes to the highest action level; `:471-479` disables a scope only when metadata sets `disabled`.
- `extensions/bidar-sales/Authentication/BidarApiKeyLogin.php:68-92` authenticates active keys and does not independently reject a key with `revokedAt` set.

**Failure/security scenario**

An authenticated caller can use generic record endpoints to inspect key records, alter expiry/IP restrictions, or set `isActive` back to true on a revoked key. Because authentication checks `isActive` but not `revokedAt`, reactivation can restore a credential without using the custom key service.

**Impact**

Credential-management authorization bypass and potential privilege escalation across users who can reach generic entity APIs. No live HTTP exploit was executed; the route/ACL exposure is supported by source and engine defaults.

**Recommended fix**

Disable the generic scope or add a controller that rejects every generic CRUD action. Mark all security-sensitive fields read-only. Parse expirations strictly and fail closed. Add HTTP tests for all generic verbs as regular user/admin while proving the custom endpoints still work.

---

#### H-07 — Composer lock conflicts with the documented PHP 8.3 floor

**Evidence**

- `composer.json:8` declares PHP `>=8.3`.
- `composer.lock:369-386` locks `symfony/clock` v8.1.9, which requires PHP `>=8.4.1`.
- `composer.lock:614-632` locks `symfony/translation` v8.1.11, which requires PHP `>=8.4.1`.
- `composer.lock:2561-2563` nevertheless records platform PHP `>=8.3`.
- `deploy/Dockerfile:1` uses PHP 8.3.
- `docs/INSTALL_SHARED_HOSTING_FA.md:17-29` recommends PHP 8.3.
- `composer validate --no-check-publish` exits 2 because the lock is stale.

**Failure scenario**

A developer or operator follows the documented PHP 8.3 path and installs from the lock. Composer can reject the locked Symfony packages before the application or release tooling runs.

**Impact**

The documented minimum runtime is not installable from the committed dependency graph, and the clean-release dependency fix is blocked until the lock is reconciled.

**Recommended fix**

Choose one supported floor. For PHP 8.3, set `config.platform.php` and regenerate a compatible lock; otherwise raise the minimum everywhere to PHP 8.4.1. Enforce strict lock validation and platform checks in CI/release builds.

---

#### H-08 — E2E Docker builds can bake `.env` secrets and host dependencies into the image

**Evidence**

- `packages/e2e/Dockerfile:5-8` runs `npm ci` and then `COPY . .` without a preceding selective copy.
- No `packages/e2e/.dockerignore` exists.
- `packages/e2e/docker-compose.yml:6-7` expects a populated `.env` file at runtime.
- The broad copy can include `.env` and a host `node_modules` tree, overwriting the Linux dependencies installed in the previous layer.

**Failure/security scenario**

A developer or CI runner with a populated `.env` builds and pushes/shares the image. The secret remains in an image layer even if a later layer deletes it. Host dependencies can also make the image nondeterministic or incompatible.

**Impact**

Credential disclosure and unreproducible browser-test images.

**Recommended fix**

Add `.dockerignore` exclusions for `.env*`, `node_modules`, reports, logs, and `.git`; copy only required source directories; inject secrets at runtime; and run as a non-root user.

---

#### H-09 — Opportunity totals remain directly editable after deal items exist

**Evidence**

- `engine/application/Espo/Modules/Crm/Resources/metadata/entityDefs/Opportunity.json:8-14` defines `amount` as an editable currency field.
- `extensions/bidar-sales/Resources/metadata/entityDefs/Opportunity.json:1-47` does not override `amount` or `amountCurrency` with read-only/derived semantics.
- `extensions/bidar-sales/Hooks/BidarDealItem/RecalculateOpportunityAmount.php:160-170` writes the calculated total only when an item changes.

**Failure/security scenario**

Once items exist, a user with Opportunity edit access can PATCH `amount` or `amountCurrency` directly without changing any item. The mismatch persists until another item mutation triggers recalculation.

**Impact**

Persistent financial/reporting corruption and violation of the “line items are authoritative” invariant. H-02 covers the browser actively performing this overwrite; H-09 covers the missing server-side invariant.

**Recommended fix**

Make the total server-derived. At minimum use `readOnlyAfterCreate` or a `BeforeSave` guard that rejects amount/currency changes whenever related deal items exist. Add API/ORM tests for direct edits with and without items.

---

#### H-10 — Deal-item CRUD can modify Opportunities the user cannot edit

**Evidence**

- `extensions/bidar-sales/Resources/metadata/entityDefs/BidarDealItem.json:24-35` defines the Opportunity link as a normal belongs-to relationship.
- `engine/application/Espo/Core/Record/Access/LinkCheck.php:641-690` requires only foreign **read** access for belongs-to links unless a custom checker is present.
- `extensions/bidar-sales/Hooks/BidarDealItem/RecalculateOpportunityAmount.php:82-98,162-170` silently rewrites the current and old parent Opportunity through raw `EntityManager` saves.

**Failure/security scenario**

A user who can create/edit their own deal items but only read another user's Opportunity can attach or move an item to that Opportunity. The hook then changes the noneditable parent's amount.

**Impact**

Authorization bypass and unauthorized financial-state mutation.

**Recommended fix**

Add a `BidarDealItem.opportunity` link checker or pre-save authorization requiring edit access to the parent before permitting the relationship or recalculation. Test create, reparent, and delete paths.

---

#### H-11 — Deal-item persistence and Opportunity recalculation are not atomic

**Evidence**

- `extensions/bidar-sales/Resources/metadata/entityDefs/BidarDealItem.json:1-41` does not enable `transactionalSave`.
- `engine/application/Espo/ORM/Repository/RDBRepository.php:71-76,142-163` defaults `transactionalSave` to false and otherwise calls `saveInternal` directly.
- `extensions/bidar-sales/Hooks/BidarDealItem/RecalculateOpportunityAmount.php:82-107,118-177` starts its own transaction only inside the after-save/after-remove recalculation.

**Failure/security scenario**

The item insert/update/delete commits before recalculation. If recalculation throws—for example, mixed currencies at `:136-142`—the API returns an error while the item mutation remains committed and the parent total is stale.

**Impact**

Partial writes and persistent parent/item divergence on ordinary error paths.

**Recommended fix**

Enable `transactionalSave` for `BidarDealItem` so item persistence and recalculation share the outer transaction. Validate currency consistency before persistence where practical and add failure-path integration tests.

---

#### H-12 — Record-create permission grants unrestricted billable SMS dispatch

**Evidence**

- `extensions/bidar-iran/Api/PostSendSms.php:42` authorizes only `BidarSmsMessage.create`.
- `extensions/bidar-iran/Api/PostSendSms.php:86-104` accepts arbitrary single/campaign recipients and message bodies.
- `extensions/bidar-iran/Services/SmsCampaignService.php:151-205` dispatches every recipient synchronously.
- `extensions/bidar-iran/Sms/KavenegarSender.php:48-75` performs the provider request.

**Failure/security scenario**

A role intended merely to log SMS records can send arbitrary messages to arbitrary Iranian mobile numbers and consume provider credits. Large batches also tie up PHP workers.

**Impact**

Unauthorized cost-bearing side effect, abuse, and availability risk.

**Recommended fix**

Introduce an explicit send capability, per-user/service quotas and rate limits, bounded batches, recipient validation/consent rules, and asynchronous campaign processing.

---

#### H-13 — SMS dispatch precedes durable logging and has no idempotency

**Evidence**

- `extensions/bidar-iran/Services/SmsCampaignService.php:90-134` calls the provider before attempting to create the audit entity and swallows logging failures.
- `extensions/bidar-iran/Sms/KavenegarSender.php:61-75` returns provider success/message ID.
- `extensions/bidar-iran/Services/SmsCampaignService.php:197-204` counts campaign success from provider success alone.

**Failure/security scenario**

A billed SMS can have no local audit record. A client timeout/retry after an ambiguous provider response can send and bill the same SMS again.

**Impact**

Untracked delivery/audit history and duplicate charges. This consolidates prior L-10.

**Recommended fix**

Persist a pending outbox record with a unique idempotency key before dispatch. A worker should send, record the provider message ID, finalize status, and reuse the same key on retry. Expose audit-write failure separately.

---

#### H-14 — Sample-data command rewrites live branding and financial configuration

**Evidence**

- `scripts/seed-sample-data.php:59-116` unconditionally rewrites application/dashboard/language/timezone settings when `config/brand.config.json` exists.
- `scripts/seed-sample-data.php:91-115` sets `currencyList`, `defaultCurrency`, and `baseCurrency` and saves immediately.
- `scripts/seed-sample-data.php:136-166` then invokes the nontransactional seeder.

**Failure/security scenario**

An operator runs the sample-data command on an installed CRM. Global configuration changes before seeding, including base/default currency, without environment checks, dry-run, confirmation, snapshot, or migration.

**Impact**

Silent tenant-wide configuration drift and potentially invalid financial/reporting assumptions.

**Recommended fix**

Remove branding/configuration changes from the seeder. Move them to a separate explicit migration/branding command with environment checks, dry-run output, confirmation, backup, and rollback. Never change financial configuration as a side effect of demo seeding.

---

#### H-15 — Seeder adopts and mutates unmarked production records by natural key

**Evidence**

- `extensions/bidar-sales/Seed/DemoDataSeeder.php:71-78` forcibly resets the sample rotten deal's `lastActivityAt`.
- `extensions/bidar-sales/Seed/DemoDataSeeder.php:113-158` reuses pipelines/stages by name.
- `extensions/bidar-sales/Seed/DemoDataSeeder.php:232-248,315-334,504-544,597-623,758-786,908-935,1067-1083` repeats name/SKU-based adoption for accounts, contacts, opportunities, products, goals, meetings, and related records.

**Failure/security scenario**

A real customer/deal/product with a matching natural key is adopted as a demo record. Demo tasks/calls/meetings/notes/items are attached to it, existing totals can be recalculated, and later user activity on the sample deal can be overwritten.

**Impact**

Production data contamination and mutation of unrelated tenant records.

**Recommended fix**

Require an explicit demo/test environment and dedicated demo marker or deterministic demo ID namespace. Never adopt unmarked production records by natural key; update only records carrying the demo marker.

### Medium severity

#### M-01 — Dashboard period analytics filter won revenue by creation date

**Evidence:** `extensions/bidar-sales/Api/GetDashboardSummary.php:230-235` applies period bounds to `Opportunity.createdAt`; `extensions/bidar-sales/Services/DashboardSummaryService.php:82-105` classifies won/lost using `closeDate`; `apps/web/src/pages/DashboardPage.tsx:256-257` labels `wonAmount` as realized revenue.

**Impact:** Deals created before the period but closed inside it are excluded, while deals created inside the period but closed later are included. Revenue, conversion, cycle time, leaderboard, and goal metrics can be wrong.

**Fix:** Define date semantics per metric: `closeDate` for won/lost period metrics, `createdAt` for created-deal metrics, and an explicit snapshot rule for open/rotten counts. Add boundary tests.

---

#### M-02 — CSV export ignores the selected period and can silently truncate

**Evidence:** `apps/web/src/pages/ReportsPage.tsx:61-70` sends `period`; `extensions/bidar-sales/Api/BidarExportAction.php:55-64` reads only `entityType`; `:83-93` applies a 10,000-row limit without deterministic ordering or a truncation response.

**Impact:** The downloaded CSV can contradict the visible report and omit rows without telling the user.

**Fix:** Share one period-resolution service between dashboard and export, apply deterministic ordering, and explicitly signal truncation or stream the full authorized result.

---

#### M-03 — Fixed first-page queries silently omit CRM records

**Evidence:** `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:165-177`, `apps/web/src/pages/ContactsPage.tsx:55-60`, `apps/web/src/pages/AccountsPage.tsx:60-65`, `apps/web/src/pages/LeadsPage.tsx:100-106`, and `apps/web/src/pages/ActivitiesPage.tsx:78-131` request only one capped page. Selectors, settings, products, notes, and line items repeat the pattern.

**Impact:** Older records disappear from lists, search, filters, selectors, counts, and Kanban. Loaded counts are presented as totals; legacy deals without `pipelineId` can appear in every pipeline.

**Fix:** Use server-side pagination/filtering and backend `total` values. Put unassigned deals in an explicit bucket.

---

#### M-04 — Kanban fabricates stages after stage API failures

**Evidence:** `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:95-99` defines synthetic IDs; `:140-163` substitutes them after failures. `apps/web/src/pages/DealDetailPage.tsx:84-104` does the same.

**Impact:** The board renders editable columns and sends non-existent stage IDs, producing false-success moves.

**Fix:** Keep stage-query errors visible and disable dragging until real stages load. Never use fabricated persisted IDs.

---

#### M-05 — Pipeline and stage changes can retain contradictory identifiers

**Evidence:** `extensions/bidar-sales/Hooks/Opportunity/PipelineStageSync.php:22-26` ignores pipeline-only changes; `:37-39` silently returns on cross-pipeline stage IDs; `:60-103` can leave stale stage fields or assign a default pipeline without reconciling the stage.

**Impact:** Invalid pipeline state, stale Kanban placement, incorrect reporting, and false-success UI moves.

**Fix:** Treat pipeline/stage/display-name fields as one invariant. Resolve or reject every relevant change atomically and add ORM-backed tests.

---

#### M-06 — API failures are presented as valid empty or zero states

**Evidence:** `apps/web/src/features/deals/components/DealItemsPanel.tsx:55-74`, `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:142-150`, `apps/web/src/pages/DashboardPage.tsx:53-60,85-95`, `apps/web/src/pages/ActivitiesPage.tsx:85-129`, `apps/web/src/components/layout/GlobalSearchBar.tsx:108-111`, and `apps/web/src/pages/ReportsPage.tsx:46-59` convert failures into empty lists or zero summaries.

**Impact:** Users can mistake outages or permission errors for legitimate business outcomes.

**Fix:** Propagate query errors, render explicit retry states, preserve cached data where appropriate, and label partial composite-query failures.

---

#### M-07 — Global-search deep links do not select or filter destination records

**Evidence:** `apps/web/src/components/layout/GlobalSearchBar.tsx:147-168` generates query-string links; `apps/web/src/App.tsx:26-46` strips query strings; Contacts, Accounts, and Leads pages do not consume URL parameters.

**Impact:** Selecting a search result opens an unfiltered directory rather than the chosen record.

**Fix:** Preserve query parameters in routing state, apply `id`/`search` on navigation and `popstate`, and add deep-link tests.

---

#### M-08 — Advertised public lead capture has no public route

**Evidence:** `apps/web/src/pages/SettingsPage.tsx:361-367` embeds `/lead-capture`; `apps/web/src/App.tsx:100-148` has no public route and field toggles at `apps/web/src/pages/SettingsPage.tsx:83-91` are not included in the URL.

**Impact:** Embedded visitors see login/dashboard instead of a lead form, and configured fields have no effect.

**Fix:** Implement a narrowly scoped public form/endpoint with validation and abuse protection, or remove the feature and its framing exemptions until implemented.

---

#### M-09 — Dashboard aggregation loads unbounded datasets

**Evidence:** `extensions/bidar-sales/Api/GetDashboardSummary.php:206-243` loads all stages and matching Opportunities; `:282-317` loads all overdue Tasks; `:339-371` loads all held Calls/Meetings. `DashboardSummaryService` iterates these collections repeatedly.

**Impact:** Large tenants can trigger full-table materialization, high memory/CPU use, and OOM failures.

**Fix:** Push counts/sums/grouping into SQL aggregates, bound detail queries, paginate where full records are unnecessary, and cache with explicit invalidation.

---

#### M-10 — SMS campaigns are unbounded synchronous broadcasts

**Evidence:** `extensions/bidar-iran/Api/PostSendSms.php:53-89` accepts an arbitrary recipient list; `extensions/bidar-iran/Services/SmsCampaignService.php:151-212` performs provider calls and audit writes inline with no batch cap, queue, rate limit, or idempotency key.

**Impact:** One request can occupy a PHP worker, consume provider credits, and duplicate sends after retries.

**Fix:** Cap batches, enqueue campaigns, rate-limit dispatch, add idempotency keys, and expose asynchronous progress.

---

#### M-11 — Engine archive authenticity is not mandatory

**Evidence:** `scripts/build-release.sh:106-141` verifies SHA-256 only if a checksum file is supplied; no trusted checksum is tracked. `scripts/dev-setup.sh:44-66` performs no digest verification. Neither validates the internal engine version.

**Impact:** A replaced, corrupted, wrong-version, or mislabeled archive can be shipped as EspoCRM 10.1.4.

**Fix:** Pin and require the exact archive digest, validate archive root/version, verify cached/local archives too, and stage downloads atomically.

---

#### M-12 — Development setup accepts partial or stale engines

**Evidence:** `scripts/dev-setup.sh:61-77` skips extraction when either `bootstrap.php` or `command.php` exists and never compares the extracted version with `engine.version`.

**Impact:** Interrupted extraction or a changed pin leaves developers testing against a partial or wrong engine.

**Fix:** Use a completion marker, verify version/digest/completeness, extract to a temporary directory, and atomically replace the engine.

---

#### M-13 — Frontend release installation is not reliably lockfile-based

**Evidence:** `scripts/build-release.sh:356-360` runs `npm ci || npm install` only when `node_modules` is absent. Existing dependencies are reused without lock consistency checks. `apps/web/package-lock.json:2-9` still identifies version 1.0.0 while the manifest is 1.0.5.

**Impact:** Release output varies with local state; fallback installation can resolve a different graph or modify the lock.

**Fix:** Always run `npm --prefix apps/web ci`, remove the fallback, build from a clean workspace, regenerate lock metadata, and fail on drift.

---

#### M-14 — Composer lock file is stale

**Evidence:** `composer validate --no-check-publish` exits 2 and reports that the lock is not up to date with `composer.json`.

**Impact:** Dependency installation/platform checks are unreliable, and clean-release builds cannot be made lockfile-based until the lock is reconciled. H-07 covers the additional PHP-floor conflict.

**Fix:** Regenerate deliberately, run the full PHP suite, and enforce strict Composer validation in CI/release builds.

---

#### M-15 — Installer demo import defaults on, hides failures, and is non-atomic

**Evidence:** `scripts/apply-whitelabel.php:547-555` inserts the demo checkbox with `checked`; `:586-589` advances through `.always()` regardless of seeding success. `scripts/seed-sample-data.php:139-144` has no encompassing transaction. `extensions/bidar-sales/Seed/DemoDataSeeder.php:25-100,113-158,343-389,555-623` performs sequential writes with where-then-insert checks and no seed lock.

**Impact:** Partial demo data can be committed while installation reports success; concurrent runs can create duplicates. H-14 and H-15 cover the separate configuration-overwrite and natural-key adoption risks.

**Fix:** Default demo import off, handle success/failure explicitly, verify each installer patch independently, use one transaction or rollback journal, and serialize seed attempts.

---

#### M-16 — The aggregate test gate omits production-critical suites and has no repository CI

**Evidence:** `package.json:11-18` runs PHP unit, frontend, and offline E2E only. `packages/e2e/package.json:12-15` separates browser tests. `extensions/phpunit.xml:17-20` configures integration suites that contain no tests and exit 0. No repository-local CI workflow exists.

**Impact:** A green root command can coexist with broken browser flows, installer failures, invalid headers, or future ORM tests that are never run.

**Fix:** Create explicit unit/integration/browser/installer/release verification commands, fail on empty configured suites, and enforce them in CI.

---

#### M-17 — Synthetic login uses the wrong EspoCRM authentication handshake

**Evidence:** `packages/e2e/scenarios/01-health-and-login.js:24-33` sends username/password with `Espo-Authorization-By-Token: true`; production uses `Espo-Authorization-Create-Token-Secret: true` in `apps/web/src/features/auth/authStore.ts:126-133`; `engine/application/Espo/Core/Authentication/Authentication.php:872-874` treats `By-Token` as token authentication.

**Impact:** Offline mocks pass while the live scenario can fail against real EspoCRM. This does not prove production SPA login is broken.

**Fix:** Use the token-creation header for password login, reserve `By-Token` for the returned token, enforce semantics in the mock, and add a real contract test.

---

#### M-18 — E2E Docker installation requires unavailable SSH credentials

**Evidence:** `packages/e2e/package.json:17-19` includes `@wpdev/monitor-core` from GitHub; `packages/e2e/package-lock.json:18-20` resolves it through `git+ssh://`; `packages/e2e/Dockerfile:5-6` runs `npm ci` without SSH keys/agent. Project code does not import the package.

**Impact:** Clean Docker/CI builds can fail with `Permission denied (publickey)` and add unnecessary supply-chain surface.

**Fix:** Remove the unused dependency or use a controlled HTTPS source pinned to an immutable commit. Do not embed long-lived SSH keys.

---

#### M-19 — UI regression runner is nonportable and permits partial success

**Evidence:** `tests/ui-level/run-ui-checks.mjs:17` defaults to `/Users/moeini/Dev/ui-level/dist/cli.js`; `:23-35` silently falls back for invalid `BASE_URL`; `:74-81` exits 0 when no screen matches; `:128-135` skips missing references; `:145-156` does not evaluate `colorThresholdDeltaE`. The invalid-filter exit-0 behavior was reproduced.

**Impact:** Configuration mistakes or missing references can pass without testing the intended environment.

**Fix:** Require an explicit portable CLI path, fail on invalid configuration/empty filters/missing references in strict mode, and implement or remove unsupported threshold metadata.

---

#### M-20 — Installation documentation and deployment guidance are stale or incomplete

**Evidence:** `docs/INSTALL_TLDR.md:16,26-55` references v1.0.0 and a WordPress/ARM64 stack; `docs/INSTALL_SHARED_HOSTING_FA.md:3,50-58` references v1.0.4; TLDR claims PHP 8.2 support; README/shared guide advertise `/admin/install` although supplied routing sends `/admin...` to the front controller. The release does not ship the NGINX template, development Compose publishes 8080 while Vite defaults to 8089, and install/upgrade rollback plus least-privilege permission guidance are missing.

**Impact:** Operators can follow unavailable, incompatible, insecure, or nonfunctional installation steps.

**Fix:** Generate commands from current metadata, use the maintained PHP/MariaDB stack, align ports, ship/document NGINX and Apache alias requirements, correct installer URLs, and add backup/restore/staging/rollback guidance with narrow write permissions.

---

#### M-21 — Settings and send UI show inactive keys/templates as active

**Evidence:** `apps/web/src/pages/SettingsPage.tsx:523-534` hardcodes API-key status and ignores expiry; `:1094-1103` hardcodes SMS-template status. `apps/web/src/components/common/SmsModal.tsx:63-77,235-239` offers all templates without filtering `isActive`.

**Impact:** Revoked/expired credentials and disabled templates are misrepresented; inactive templates remain selectable.

**Fix:** Render actual active/expired/revoked state and offer only active templates in the send dialog. Add inactive-record tests.

---

#### M-22 — Brand asset path resolution lacks containment checks

**Evidence:** `scripts/apply-whitelabel.php:790-795` accepts absolute paths and does not canonicalize relative paths; `:744-784` copies resolved files into public/installer asset locations.

**Impact:** A malicious or malformed build-time brand configuration can copy a sensitive file into a web-accessible release path. This is build-time hardening, not a normal remote vulnerability.

**Fix:** Resolve with `realpath`, require containment under an approved asset root, reject traversal/absolute paths/symlink escapes, and validate image types.

---

#### M-23 — Dashboard rotten counters are always zero because raw ORM hydration skips their loader

**Evidence:** `extensions/bidar-sales/Resources/metadata/entityDefs/Opportunity.json:8-16` marks `isRotten`/`daysSinceLastActivity` non-storable; `extensions/bidar-sales/Resources/metadata/recordDefs/Opportunity.json:2-5` registers `RottenLoader`; `extensions/bidar-sales/Api/GetDashboardSummary.php:222-243` uses raw repository `find()` and reads `isRotten` at `:270`. `engine/application/Espo/ORM/SthCollection.php:78-95` hydrates rows without record read loaders.

**Impact:** Total and per-representative rotten counts are deterministically zero even when stale deals exist.

**Fix:** Use one domain calculator over persisted inputs in both paths, or load through a pipeline that runs read loaders. Add an ORM-backed dashboard test.

---

#### M-24 — SMS template selection checks scope access but not entity access

**Evidence:** `extensions/bidar-iran/Api/PostSendSms.php:71-81` checks only `BidarSmsTemplate` read scope; `extensions/bidar-iran/Services/SmsCampaignService.php:49-63` retrieves the caller-supplied ID and returns its body without entity-level read authorization.

**Impact:** A user with access to some templates can send the body of a restricted template to a chosen number.

**Fix:** Resolve the selected template and call `checkEntityRead()` for the acting user before reading its body. Test own/team/all/no-access roles with multiple templates.

---

#### M-25 — SMS audit records are forgeable and custom sends bypass relationship authorization

**Evidence:** `extensions/bidar-iran/Resources/metadata/entityDefs/BidarSmsMessage.json:2-48` leaves phone/body/status/provider ID/relationships/schedule writable; `status` defaults to `sent`. `extensions/bidar-iran/Api/PostSendSms.php:98-103` accepts relationship IDs; `extensions/bidar-iran/Services/SmsCampaignService.php:100-116,190-197` saves them directly through `EntityManager` without link/entity authorization.

**Impact:** Users can forge sent/audit records and attach generated audit records to Contacts/Opportunities they cannot read.

**Fix:** Make audit fields server-controlled/read-only, route creation through a privileged service that sets provider status from actual results, authorize related entities before dispatch/persistence, and add negative ACL tests.

---

#### M-26 — Active-goal selection mixes UTC dates with Tehran-local boundaries

**Evidence:** `engine/application/Espo/Core/Application.php:52-57` sets UTC; `extensions/bidar-sales/Api/GetDashboardSummary.php:373-388` computes `today` in that default and compares date strings; `extensions/bidar-iran/Support/JalaliHelper.php:112-168` returns Tehran-local boundaries. Goal candidates have no deterministic ordering.

**Impact:** Near Tehran midnight the dashboard can select an expired goal or skip a newly active one.

**Fix:** Define the business timezone explicitly, compare date-only values in it, order overlapping candidates deterministically, and add midnight/Jalali-rollover tests.

---

#### M-27 — Opportunity activity timestamps remain stale after reparenting or deletion

**Evidence:** `extensions/bidar-sales/Hooks/Common/UpdateOpportunityActivity.php:13,32-57` implements only `AfterSave`, updates only the current parent, and does not inspect the old parent or handle `AfterRemove`. `RottenLoader.php:27-33,82-85` consumes `lastActivityAt`.

**Impact:** Moving or deleting the newest activity leaves the old parent apparently recent or the new parent stale, corrupting rotten-deal classification.

**Fix:** Track old/new parents, recompute both after relevant changes, handle deletion, and add ORM-backed reparent/delete tests.

#### M-28 — Calendar selection passes Jalali dates into a Gregorian-only parser

**Evidence:** `apps/web/src/pages/ActivitiesPage.tsx:473-478` passes values such as `1405/9/1`; `apps/web/src/features/activities/components/ActivityCreateModal.tsx:22-35` recognizes only `YYYY-MM-DD` and otherwise calls `new Date(input)`; `:159-175` sends the result as the activity date.

**Impact:** V8 can interpret the value as Gregorian year 1405; other engines may reject it. Scheduled activities land centuries away or fail.

**Fix:** Convert with `jalaliToGregorian()` before opening the modal, or explicitly parse Jalali input and reject invalid dates.

---

#### M-29 — VoIP “view file” changes the URL without rendering the destination

**Evidence:** `apps/web/src/components/layout/VoipCallToast.tsx:59-67` calls `navigateWithAppPrefix()` without a navigation callback; `apps/web/src/lib/url.ts:56-65` only pushes state and dispatches an event; `apps/web/src/App.tsx:88-98` listens only for `popstate`.

**Impact:** The address bar changes while the current page remains visible, breaking navigation and Back/Forward expectations.

**Fix:** Pass the application navigation callback or consume the route-change event in `App`. Prefer one routing implementation.

---

#### M-30 — Mutation workflows announce success or remain dismissable before commit

**Evidence:** `apps/web/src/pages/ActivitiesPage.tsx:141-195` updates state and opens the completion prompt before PATCH success. `apps/web/src/features/kanban/components/DealCreateModal.tsx:381-398` swallows individual item failures and `:405-408` reports success; `:434-468` allows Escape/X close during submission. Similar dismissal behavior exists in activity/contact/account/lead create modals.

**Impact:** Failed writes can produce success prompts, partial deals, or duplicate retries after a dialog is closed while the request continues.

**Fix:** Track pending state per mutation, show success only after server acceptance, disable dismissal while submitting, and make deal+item creation atomic or expose partial failure with reconciliation.

---

#### M-31 — Editing a selected contact/account search value retains the old relationship ID

**Evidence:** `apps/web/src/features/kanban/components/DealCreateModal.tsx:538-546,601-609` clears the selected ID only when the field becomes empty; submission still uses the IDs at `:373-376`.

**Impact:** The form can display a newly typed name while silently linking the previously selected contact/account.

**Fix:** Clear the ID on every edit unless the text exactly matches the selected option, or use a controlled combobox with explicit selection semantics.

---

#### M-32 — Reports remain stale after deal mutations

**Evidence:** `apps/web/src/pages/ReportsPage.tsx:41-44` uses `['reports','summary',period]`; mutations invalidate only deals/dashboard, e.g. `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:243-244` and `apps/web/src/features/kanban/components/DealCreateModal.tsx:402-403`; `apps/web/src/lib/query-client.ts:17` sets a two-minute stale time.

**Impact:** Returning to Reports within the cache window can show pre-mutation revenue, conversion, and funnel data.

**Fix:** Add report keys to the query-key factory and invalidate them after relevant mutations, or share the dashboard summary query.

---

#### M-33 — Kanban can bypass the required loss-reason flow

**Evidence:** `apps/web/src/pages/KanbanPage.tsx:140-149` uses an ad hoc substring list; `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:38-63,68-93` recognizes additional normalized labels such as `عدم تایید` that the Kanban check misses.

**Impact:** A recognized Closed Lost move can save without the required loss reason.

**Fix:** Use `resolveEspoStageEnum()` and `targetStage.isLost` as the single loss-detection rule.

---

#### M-34 — Non-monetary goals are rendered as currency

**Evidence:** `apps/web/src/pages/SettingsPage.tsx:1014-1027` permits count/activity metrics; `:955-969` formats every target as Toman. `apps/web/src/pages/DashboardPage.tsx:312-318` and `apps/web/src/features/dashboard/components/SalesGoalWidget.tsx:68-87` also always render currency. The backend returns `metricType` in `extensions/bidar-sales/Services/DashboardSummaryService.php:389-397`.

**Impact:** Count/activity goals display incorrect units and labels.

**Fix:** Carry `metricType` through frontend types and branch labels/formatting by metric.

---

#### M-35 — Iranian input normalization is incomplete in search and amount entry

**Evidence:** `apps/web/src/lib/iran-format.ts:56-79` implements Persian/Arabic normalization, but list filters use raw `toLowerCase()` in `apps/web/src/features/contacts/components/ContactsTable.tsx:63-75`, `apps/web/src/pages/AccountsPage.tsx:77-86`, `apps/web/src/pages/LeadsPage.tsx:113-120`, `apps/web/src/pages/KanbanPage.tsx:68-73`, and `apps/web/src/pages/ActivitiesPage.tsx:221-227`. `apps/web/src/features/kanban/components/DealCreateModal.tsx:60-69,345,364-377` strips non-ASCII characters and falls back to zero.

**Impact:** Arabic Yeh/Kaf, Persian/Arabic digits, ZWNJ, and punctuation cause false “no results”; malformed or Arabic-Indic amounts can silently become zero/different values.

**Fix:** Normalize both query and stored values, reuse the existing digit/currency helpers, validate the complete amount format, and reject malformed non-empty input.

---

#### M-36 — Frontend development dependencies have known advisories, including critical Vitest/Tinypool paths

**Evidence:** `apps/web/package-lock.json:3804-3808` pins Tinypool 1.1.1; `:4034-4038` pins vite-node 2.1.9; `:4578-4582` pins Vitest 2.1.9; `:5035-5039` pins `@vitest/mocker` 2.1.9; `:5101-5105` pins nested Vite 5.4.21. `npm --prefix apps/web audit` reports six vulnerabilities: two critical, one high, three moderate. Advisories include Vitest UI arbitrary file read/execution (`GHSA-5xrq-8626-4rwp`), Tinypool RCE gadgets (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`), and Vite/esbuild dev-server issues.

**Impact:** Developer/CI machines running the test/dev stack are exposed to the advisory conditions. Production frontend dependencies reported clean, so this is development supply-chain risk rather than a shipped-runtime vulnerability.

**Fix:** Plan a tested major Vitest/toolchain upgrade, regenerate the lock, and enforce `npm audit` in CI. Do not apply a blind breaking upgrade without running the full suite.

---

#### M-37 — E2E Playwright version has a high-severity browser-download integrity advisory

**Evidence:** `packages/e2e/package.json:19` allows Playwright `^1.50.0`; `packages/e2e/package-lock.json:140-159` pins 1.50.0. `npm --prefix packages/e2e audit --omit=dev` reports `GHSA-7mvr-c777-76hp`: browser downloads/installations do not verify SSL certificate authenticity; fixed in `>=1.55.1`.

**Impact:** Test infrastructure can download browser binaries without the expected transport authenticity guarantee.

**Fix:** Upgrade Playwright and align the Docker browser image. Remove the unused SSH-only dependency first if it is not required.

---

#### M-38 — Release pipeline lacks provenance, atomicity, and required-input gates

**Evidence:** `scripts/build-release.sh:99-119` deletes shared staging/cache paths and writes downloads directly; `:161-219` substitutes placeholder manifests or skips missing modules/templates; `:385-413` deletes the prior same-version ZIP and emits no checksum/build manifest. `scripts/apply-whitelabel.php:374-531,534-722` often treats a missing pattern as success.

**Impact:** Interrupted/concurrent builds can destroy the previous artifact; deleted/renamed inputs can produce incomplete releases; operators cannot bind the ZIP to a source commit, engine digest, or dependency-lock hashes.

**Fix:** Build in unique temporary directories, write/verify/rename atomically, use a build lock, require every module/template/asset, assert each patch postcondition, and publish checksum plus a build manifest tied to a tag.

---

#### M-39 — Docker defaults expose the application and use known database credentials

**Evidence:** `deploy/docker-compose.yml:8-16` publishes the app on all interfaces; `:27-35` supplies known database password fallbacks; `docs/INSTALL_TLDR.md:46-55` publishes MySQL on all interfaces with known root credentials.

**Impact:** On a reachable, not-yet-installed deployment, a visitor may reach the installer and use the Compose database service/known credentials to create the initial administrator. Severity becomes High if this template is exposed to untrusted networks.

**Fix:** Bind local ports to `127.0.0.1`, remove unnecessary DB port publication, require secrets without fallbacks, and provide a separate production stack behind TLS/authentication.

---

#### M-40 — Production bind mount plus disabled OPcache revalidation serves stale code

**Evidence:** `deploy/php.ini:7-12` sets `opcache.validate_timestamps=0`; `deploy/docker-compose.yml:12-13` bind-mounts `./source` into the container.

**Impact:** Replacing files in `./source` does not reliably reload PHP code until restart, creating deployment/rollback ambiguity.

**Fix:** Enable timestamp revalidation for bind-mounted development/deployments or use immutable images with explicit reload/restart on every deployment.

---

#### M-41 — Browser tests can pass without major behavior and can leak credentials into diagnostics

**Evidence:** `packages/e2e/test/human-exploratory-fuzzing.spec.js:34-50` collects console errors but `:379-387` asserts only page errors; major blocks at `:148-217,229-258,266-313,327-373` are conditional. `packages/e2e/test/settings.spec.js:131-152` records full response bodies; `:248-258` prints the API-key response; `:318` attaches those logs to failure dossiers. `packages/e2e/bin/run-browser-tests.js:10-18` has no child timeout.

**Impact:** Missing controls or failed backend behavior can still report success, while CI logs/dossiers can expose live plaintext keys/tokens.

**Fix:** Require each intended control/action or fail strict CI, assert console/HTTP/persistence contracts, replace sleeps with web-first assertions, redact secrets, and add per-spec timeouts.

---

#### M-42 — Quick-contact creation still sends a read-only field and the test codifies it

**Evidence:** `CHANGELOG.md:134-139` says read-only `accountName` was removed; `apps/web/src/features/contacts/components/ContactQuickCreateModal.tsx:88-97` still sends it; `apps/web/src/test/ContactsTable.test.tsx:155-164` explicitly requires it.

**Impact:** Real EspoCRM can reject or ignore a field the mocked test treats as required, and the regression fix is not protected.

**Fix:** Remove the field from the payload and assert its absence. Add schema-driven request tests for other create modals.

---

#### M-43 — Container base images use floating tags

**Evidence:** `deploy/Dockerfile:1` uses `php:8.3-apache`; `deploy/docker-compose.yml:20,48` uses `mariadb:11.4` and `phpmyadmin:5.2-apache`; `packages/e2e/Dockerfile:1` uses `playwright:v1.50.0-noble`; `docker/Dockerfile.dev:1` also uses a floating PHP tag.

**Impact:** Rebuilding the same commit can produce different PHP/database/browser environments and invalidate reproducibility evidence.

**Fix:** Pin patch versions and preferably immutable digests, with controlled update automation.

---

#### M-44 — API and persisted-session data are trusted without runtime validation

**Evidence:** `apps/web/src/lib/api-client.ts:126-139,215-221` treats malformed successful JSON as `null` and otherwise casts responses to `T`; `apps/web/src/features/auth/authStore.ts:38-41` casts parsed localStorage data without shape checks. Components call array/string methods directly.

**Impact:** Malformed API or persisted data can white-screen the SPA or flow into writes.

**Fix:** Validate external/persisted payloads at the boundary, clear malformed auth state, and add an application error boundary.

---

#### M-45 — Activity hooks bypass parent Opportunity edit authorization

**Evidence:** `extensions/bidar-sales/Hooks/Common/UpdateOpportunityActivity.php:32-54` updates `lastActivityAt` through a raw ORM save after any Note/Call/Meeting/Task save. `engine/application/Espo/Modules/Crm/Classes/Acl/Task/LinkCheckers/ParentLinkChecker.php:51-55` requires only parent read access for new Tasks.

**Impact:** A user who can create an activity and read but not edit an Opportunity can make it appear recently active and suppress rotten-deal detection.

**Fix:** Enforce parent edit/stream authorization in a pre-save hook or custom relationship checker before activity persistence. Add read-only-parent tests for each activity type.

---

#### M-46 — Dashboard bypasses PipelineStage record-level ACL

**Evidence:** `extensions/bidar-sales/Api/GetDashboardSummary.php:201-220` fetches all stages through an unrestricted repository query. `engine/application/Espo/Classes/Acl/PipelineStage/AccessChecker.php:88-108` restricts non-admin reads by scope, pipeline availability, and team membership.

**Impact:** Users can receive names, order, thresholds, and colors for team-restricted pipelines, even when their PipelineStage scope access is disabled.

**Fix:** Query stages through `SelectBuilderFactory` with strict access control and filter each stage with `checkEntityRead`; fail closed when access cannot be established.

---

#### M-47 — Jalali activity goals compare UTC timestamp date substrings

**Evidence:** `extensions/bidar-sales/Api/GetDashboardSummary.php:319-330` reads raw activity timestamps; `extensions/bidar-sales/Services/DashboardSummaryService.php:320-331` extracts `substr($date, 0, 10)` and compares it with Jalali-derived date bounds. Espo initializes PHP in UTC at `engine/application/Espo/Core/Application.php:52-56`.

**Impact:** Activities near Tehran midnight and goals at Jalali boundaries can be counted in the wrong period or activated/deactivated late.

**Fix:** Convert timestamps to `Asia/Tehran` before date extraction, or compare UTC instants against UTC boundaries derived from the Jalali range. Add midnight/rollover tests.

---

#### M-48 — Overdue planned Calls and Meetings are omitted

**Evidence:** `extensions/bidar-sales/Services/DashboardSummaryService.php:208-214` counts `Planned` as overdue. `extensions/bidar-sales/Api/GetDashboardSummary.php:283-371` queries overdue Tasks plus **Held** Calls/Meetings and marks held activities non-overdue.

**Impact:** `overdueActivitiesCount` and follow-up lists omit planned calls/meetings whose end time has passed.

**Fix:** Query planned Calls/Meetings with `dateEnd < now` under strict ACL and include them in overdue aggregation.

---

#### M-49 — VoIP lookup exposes the first customer on shared phone numbers

**Evidence:** `extensions/bidar-iran/Api/PostVoipWebhook.php:76-96` limits the Contact lookup to one and breaks on the first match; `:149-158` returns all open deals for that contact. `extensions/bidar-iran/Services/VoipLookupService.php:39-55` accepts the first normalized match.

**Impact:** Shared company/recycled numbers can associate a caller with an arbitrary contact and disclose that contact's deal names/amounts to the integration.

**Fix:** Detect multiple matches and return ambiguous/unknown unless the number uniquely identifies a contact. Do not expose deals on ambiguous matches.

---

#### M-50 — Installer demo action lacks stage and one-time authorization

**Evidence:** `scripts/apply-whitelabel.php:540-561,608-719` defaults demo import on and generates an action that does not check `importDemoData`, expected installer step, completed admin creation, or a one-time token. `engine/install/entry.php:128-146,189-205` dispatches installer actions.

**Impact:** If the installer is reachable during setup, an unauthenticated visitor can trigger seeding; accidental installs also import demo data by default. Exploitability depends on installer exposure, hence the related R-04 routing risk.

**Fix:** Default the checkbox off. Require the expected stage, newly created admin, unguessable one-time installer token, and consumed-once marker; refuse after installation.

---

#### M-51 — White-label dashboard patch uses an undefined variable

**Evidence:** `scripts/apply-whitelabel.php:807-845` defines `$defaultTab` in the instance method, but the callback at `:842-845` is `static` and references `$defaultTab` without capturing it.

**Impact:** On upstream config containing `'My Espo'`, the patcher emits an undefined-variable warning and can replace the name with `NULL` instead of the Persian dashboard name.

**Fix:** Capture `$defaultTab` in a non-static closure or pass it explicitly; add a test against an unpatched upstream fixture.

---

#### M-52 — White-label patcher is unsafe and reports unverified success

**Evidence:** `scripts/apply-whitelabel.php:107-142,383-407,534-645,744-787,959-1002` accepts existing directories, overwrites files in place, and several methods return success merely because a file exists even when replacements matched nothing.

**Impact:** A wrong target or upstream formatting change can modify arbitrary directories and produce a broken build reported as successfully branded.

**Fix:** Preflight required engine markers, stage changes, write atomically with backups/rollback, require expected replacement counts, and syntax-check patched PHP/JSON before success.

### Low severity

#### L-01 — User-scoped sales goals cannot be created from the UI

**Evidence:** `apps/web/src/pages/SettingsPage.tsx:63-75` permits `scopeType: 'all' | 'user'`; the goal form at `:1000-1045` has no user selector and never changes the type from `all`.

**Impact:** The UI cannot create the user-scoped goals represented by its own type and backend.

**Fix:** Add an authorized user selector and submit the selected user, or remove the unsupported type.

---

#### L-02 — Selected-state, focus management, and keyboard interaction gaps remain

**Evidence:** Period buttons in `apps/web/src/pages/ReportsPage.tsx:94-107` and `apps/web/src/pages/DashboardPage.tsx:196-210` lack selected semantics. `apps/web/src/components/layout/GlobalSearchBar.tsx:45-49` blurs instead of restoring focus. Multiple dialogs lack focus trapping/restoration and some labels lack associations. `apps/web/src/features/kanban/components/DealCard.tsx:64-71`, `apps/web/src/features/kanban/components/KanbanColumn.tsx:60-74`, `apps/web/src/features/activities/components/JalaliCalendarView.tsx:173-185`, and `apps/web/src/features/activities/components/TaskKanbanBoard.tsx:126-143` rely on mouse-only click/drag patterns.

**Impact:** Keyboard and screen-reader users can lose context or cannot complete core workflows.

**Fix:** Use `aria-pressed`/tabs, shared accessible Modal/FormField primitives, native buttons/links, and keyboard-accessible move/open controls.

---

#### L-03 — VoIP HMAC validation has no replay cache

**Evidence:** `extensions/bidar-iran/Api/PostVoipWebhook.php:48-61` validates a timestamp within 300 seconds and an HMAC but does not record a nonce or accepted signature.

**Impact:** A captured valid request can be replayed during the acceptance window.

**Fix:** If required by the threat model, include a unique event ID in the signed payload and atomically reject duplicates.

---

#### L-04 — Corrupt API-key expiry values fail open

**Evidence:** `extensions/bidar-sales/Authentication/BidarApiKeyLogin.php:85-92` rejects an expiry only when `strtotime()` returns a valid past timestamp; an unparseable non-empty value is ignored.

**Impact:** A corrupted or manually altered expiry can become non-expiring. H-06 makes this more reachable through generic CRUD.

**Fix:** Reject authentication when a configured expiry cannot be parsed.

---

#### L-05 — Long-lived token storage and weak persisted-session validation increase XSS impact

**Evidence:** `apps/web/src/features/auth/authStore.ts:30-55` stores the long-lived token in `localStorage` and checks only truthiness after parsing.

**Impact:** Any future XSS can read a reusable credential; malformed persisted data can produce an invalid authenticated UI. No standalone XSS was confirmed.

**Fix:** Validate persisted data, clear malformed entries, minimize token lifetime, and evaluate HttpOnly cookie/session designs where compatible.

---

#### L-06 — Merged into M-39

The prior Docker-default finding is consolidated into M-39 because the installer exposure and known credentials share one remediation path.

---

#### L-07 — Release documentation and verification claims have drifted

**Evidence:** `README.md:172,178,184` claims 63 frontend tests, 30 PHP tests/119 assertions, and seven chain tests; observed values are 162, 322/1,847, and seven mostly offline boilerplate/simulation tests. `CHANGELOG.md:20` says 161 frontend tests. Installation guides reference old versions. `tests/installer/clean-install-smoke.sh:604-607` says “100% verified” despite no database/browser install. No local v1.0.5 tag exists.

**Impact:** Readers overestimate what was tested and can follow stale release instructions.

**Fix:** Generate counts/version references from verified outputs, tag the exact commit, and narrow smoke-test claims to their actual scope.

---

#### L-08 — Iranian postal-code validation rejects valid prefix `2`

**Evidence:** `extensions/bidar-iran/Support/IranValidators.php:68-84` accepts first-character class `[13-9]`, excluding `2`.

**Impact:** Valid ten-digit postal codes beginning with `2` are rejected.

**Fix:** Use `/^[1-9][0-9]{9}$/` and test every permitted first digit.

---

#### L-09 — Campaign recipients ignore the accepted `recipient` phone alias

**Evidence:** `extensions/bidar-iran/Api/PostSendSms.php:60-63,90-95` accepts `recipient`; `extensions/bidar-iran/Services/SmsCampaignService.php:160-175` reads only `phoneNumber`/`phone` for campaign recipients.

**Impact:** Requests matching the accepted contract fail with “Missing phone number.”

**Fix:** Normalize phone aliases in one shared helper and add single/campaign contract tests.

---

#### L-10 — Merged into H-13

The prior low-severity SMS durability finding is consolidated into H-13 because provider-before-audit ordering and missing idempotency create material billing/audit risk.

---

#### L-11 — SMS segment calculation is wrong at page boundaries

**Evidence:** `apps/web/src/components/common/SmsModal.tsx:37-45` uses `Math.ceil(charCount / 67)` after 70 characters. At 135 characters it reports three segments instead of two.

**Impact:** The UI overstates segments and can mislead users about cost/length.

**Fix:** Use `1 + Math.ceil((charCount - 70) / 67)` for the documented encoding, ideally deriving segments from actual gateway rules.

---

#### L-12 — Loss-reason selections persist between unrelated deals

**Evidence:** `apps/web/src/features/deals/components/LossReasonModal.tsx:35-49` initializes state once and never resets when reopened; parent pages keep it mounted.

**Impact:** A reason/note selected or cancelled for one deal can be submitted for the next.

**Fix:** Reset on open and key by deal identity where practical.

---

#### L-13 — Lock metadata and duplicate verification scripts can drift

**Evidence:** `apps/web/package-lock.json:2-9` remains version 1.0.0; `scripts/clean-install-smoke.sh:31` falls back to 1.0.4 while build/verifier fall back to 1.0.5; tracked scripts exist in both `scripts/` and `tests/installer/`, and root copies are not executable with incorrect non-Git fallback roots.

**Impact:** Tooling can select stale artifacts or diverge over time.

**Fix:** Regenerate lock metadata, fail on missing/invalid version instead of defaulting, and make one canonical implementation with thin wrappers.

---

#### L-14 — Stock macOS timeout helper silently runs without a timeout

**Evidence:** `scripts/build-release.sh:16-28` and `scripts/dev-setup.sh:16-28` implement `run_with_timeout` using `timeout`/`gtimeout`; neither exists by default on stock macOS.

**Impact:** Network/build operations can hang indefinitely on a documented development platform.

**Fix:** Use a portable watchdog or fail with a clear prerequisite error.

---

#### L-15 — ZIP exclusions and secret scanning are narrow

**Evidence:** `tests/installer/verify-zip-structure.sh:90-109` checks a limited, case-sensitive forbidden set. The current ZIP includes upstream test fixture `.key` files under vendor packages; these are not production secrets, but real accidental keys, dumps, `.orig`, `.sqlite`, or uppercase `Tests/` could also ship.

**Impact:** Accidental sensitive material can pass structure verification.

**Fix:** Exclude test fixtures case-insensitively, add secret/file-type scanning, and use an allowlist where practical.

---

#### L-16 — A calendar test hardcodes the current Persian year

**Evidence:** `apps/web/src/test/ActivitiesPage.test.tsx:128-129` expects `۱۴۰۵`; `apps/web/src/features/activities/components/JalaliCalendarView.tsx:37-39` derives the year from the wall clock.

**Impact:** The suite will fail at the next Persian-year boundary without a product regression.

**Fix:** Inject a fixed clock and assert relative calendar behavior.

---

#### L-17 — Frontend build emits a large single JavaScript chunk

**Evidence:** `npm --prefix apps/web run build` succeeds but Vite warns that the minified main JS chunk is approximately 613 kB, above its 500 kB warning threshold.

**Impact:** Initial download/parse cost is higher, especially on the shared-hosting/mobile target audience.

**Fix:** Route-level code splitting or manual chunks, verified with bundle analysis and real-network testing.

---

#### L-18 — Package licensing and attribution metadata need compliance review

**Evidence:** `composer.json:6` declares `Unlicense` for a package that includes AGPL-licensed backend extensions; `README.md:238-243` describes a dual boundary. White-label patches remove upstream UI attribution while a root `NOTICE.txt` is treated by smoke tests as compliance evidence.

**Impact:** Package metadata and distribution notices may not match the actual license obligations. This is a compliance risk, not a legal conclusion.

**Fix:** Split packages or correct metadata, retain required upstream attribution in an accessible legal/About view, and obtain legal review before the next distribution.

## 6. Cross-cutting observations

### Authoritative state is duplicated in the client

Opportunity amount is the clearest example, but the pattern appears in stage mapping, pipeline selection, list filtering, relationship selection, and empty fallbacks. The backend should own invariants; the client should render authoritative responses and explicit errors.

### Fixed limits are treated as complete datasets

`maxSize=50/100/200` appears across deals, contacts, accounts, leads, activities, products, notes, settings, selectors, and line items. Without pagination or visible truncation, these guards become correctness bugs.

### Error handling is optimized for a green UI rather than an honest UI

Many catches return empty lists, zero summaries, or no feedback. Outages and permission failures become indistinguishable from valid business outcomes, and mocked tests can remain green.

### Build success is not equivalent to artifact correctness

The release script has useful ZIP checks, but dependency presence, archive authenticity, patch postconditions, clean-clone reproducibility, provenance, and atomic replacement are not mandatory gates.

### Tests often assert implementation shape instead of production contracts

Metadata/source assertions, mocked APIs, handcrafted visual references, and offline auth mocks can pass while HTTP authorization, ORM persistence, browser routing, installer behavior, and concurrency remain unverified.

### Trust boundaries are inconsistent around custom ORM writes

Derived hooks and the SMS sender bypass parts of the standard record-service path. Derived writes are not automatically vulnerabilities, but custom services must explicitly enforce the authorization and audit invariants they bypass.

### Deployment security depends on templates and insecure defaults

Framing headers, private-directory protection, installer reachability, secrets, and runtime reload behavior all depend on correct web-server/container configuration that current tests do not exercise.

### Documentation and release evidence drift independently of code

Versions, test counts, install commands, support claims, and “100% verified” wording are maintained manually and no longer match the observed tree.

## 7. Runtime-dependent risks requiring confirmation

These are not counted as confirmed findings.

### R-01 — Opportunity recalculation may have a concurrent read-modify-write race

`extensions/bidar-sales/Hooks/BidarDealItem/RecalculateOpportunityAmount.php:118-170` starts a transaction, reads all items, sums them, and saves the parent without locking the parent row. Two concurrent item mutations may calculate from snapshots that exclude each other. EspoCRM nested transactions are savepoint-aware, so nesting itself is not the defect.

**Validation:** Run concurrent item create/update/delete transactions against one Opportunity and assert the final total. Serialize by locking the parent, use atomic deltas, or introduce reconciliation.

### R-02 — NGINX `/client/` alias plus `try_files` may duplicate the URI prefix

`deploy/nginx.conf.template:43-47` combines a prefix `alias` with `try_files $uri`. Depending on NGINX behavior, this can resolve `/client/css/...` as `/var/www/html/client/client/css/...`.

**Validation:** Run `nginx -t` and request representative CSS/JS/font/image assets through the actual template. Use `root` or a correctly mapped filename if duplication occurs.

### R-03 — Nullable ACL fallbacks should fail closed but no production null path was established

`extensions/bidar-iran/Api/PostSendSms.php:38-42,73` and dashboard fallbacks become less strict if ACL/select-builder injection is unavailable. Standard EspoCRM action construction normally autowires these dependencies.

**Validation:** Add container-level tests proving normal actions receive required dependencies; make required authorization dependencies non-null/fail-closed.

### R-04 — Custom installer action may rely entirely on rewrite routing for protection

`scripts/apply-whitelabel.php:647-719` and the packaged `install/core/actions/seedDemoData.php` guard installation state, but direct execution depends on web-server routing preventing access to the action file.

**Validation:** Request the action directly under Apache/LiteSpeed/NGINX with installation complete and incomplete. Add an internal installer-session/uninstalled-state guard independent of rewrite rules.

### R-05 — Shared-host Apache/LiteSpeed behavior is unverified

Templates depend on `mod_rewrite`, `mod_headers`, Apache `<If>` expressions, and suitable `AllowOverride`. Missing modules can remove security headers or private-directory protections.

**Validation:** Add deployment preflight checks and live effective-header/routing tests on supported Apache and LiteSpeed configurations.

### R-06 — Manual vendor merging is not compatibility-tested

`scripts/build-release.sh:221-276` selectively merges root packages into the engine vendor tree and deliberately keeps the engine Carbon version. Smoke checks prove class existence, not behavioral compatibility.

**Validation:** Resolve dependencies in an isolated build stage and run Jalalian conversion, Carbon, Assert, and Doctrine date-type behavior tests against the staged artifact.

### R-07 — Logout can remain indefinitely pending

`apps/web/src/features/auth/authStore.ts:168-196` waits for `/App/destroyAuthToken` before clearing local credentials/cache; `apps/web/src/lib/api-client.ts:200-206` has no timeout.

**Validation:** Simulate a stalled logout endpoint. Clear local state first, then perform best-effort server invalidation with a bounded timeout.

### R-08 — Concurrent lead conversions can duplicate side effects

`apps/web/src/pages/LeadsPage.tsx:76,125-161,342,437` tracks only one `convertingLeadId`; starting conversion B re-enables A before A completes. Duplicate records depend on backend idempotency.

**Validation:** Run concurrent conversions for one lead and assert a single set of related records or an explicit conflict.

### R-09 — Legacy opportunities without `pipelineId` can appear in every pipeline

`apps/web/src/features/kanban/hooks/useKanbanDeals.ts:175-177` includes null-pipeline records in whichever pipeline is selected. New writes are backfilled, but pre-existing rows would duplicate across boards/totals.

**Validation:** Seed a legacy null-pipeline deal and verify board/total placement. Resolve via `pipelineStageId` or an explicit uncategorized state.

### R-10 — Dashboard fallback ACL handling is incomplete

`extensions/bidar-sales/Api/GetDashboardSummary.php:237-258,294-355` handles `own` and `no` in some fallback paths but not `team`; Call/Meeting fallback queries are unscoped if `SelectBuilderFactory` is unavailable. Standard DI normally supplies the builder, but the fallback should fail closed.

**Validation:** Add container/fallback tests proving required authorization dependencies are present and that team-scoped users cannot receive unscoped rows.

### R-11 — Proxy-sensitive IP restrictions trust `REMOTE_ADDR`

`extensions/bidar-sales/Authentication/BidarApiKeyLogin.php:99-103` and `extensions/bidar-iran/Api/PostVoipWebhook.php:39-45` trust `REMOTE_ADDR`. Reverse proxies can cause false denials or incorrect allowlist decisions unless configured to preserve the real client address.

**Validation:** Test behind the supported reverse-proxy topology and document trusted-proxy handling; never trust arbitrary forwarded headers.

### R-12 — BidarSales has an undeclared cross-module dependency on BidarIran

`extensions/bidar-sales/Api/GetDashboardSummary.php:20,90-103` and `extensions/bidar-sales/Seed/DemoDataSeeder.php:53-54,679-707` require BidarIran classes/entities. BidarSales alone can fail at runtime or partially seed.

**Validation:** Install/test BidarSales without BidarIran and declare the dependency explicitly or remove the coupling.

## 8. Positive controls observed

- **API-key custom service:** 192-bit random keys, SHA-256 storage, `hash_equals`, owner validation, active/expiry/IP checks, and ownership/super-admin authorization in `BidarApiKeyService` and `BidarApiKeyLogin`. H-06 concerns the separate generic CRUD path.
- **CSV export:** entity allowlist, scope/export permission checks, strict record-level select builder, per-record read checks, forbidden-field filtering, bounded export, and formula-injection sanitization.
- **VoIP:** HMAC with `hash_equals`, timestamp window, optional IP allowlist, disabled-integration check, and fail-closed behavior for empty secrets.
- **SMS provider:** HTTPS-only cURL, timeouts, phone normalization, API-key redaction, and provider response validation.
- **Frontend mutations:** Kanban and note creation preserve previous state and roll back optimistic updates on failure, though some workflows still announce success too early.
- **URL/HTML handling:** no `dangerouslySetInnerHTML` sink was found; `safeExternalUrl()` rejects control characters, protocol-relative URLs, and non-HTTP(S) schemes; external links use `noopener noreferrer`.
- **Packaging:** final ZIP integrity verification, anchored required paths, forbidden-file exclusions, and a staged Jalali autoload probe.
- **Existing artifact:** v1.0.5 passed ZIP structure and clean-extraction smoke checks, including packaged Jalali/Assert/Carbon classes and 34 custom-module PHP files.
- **Transactions:** EspoCRM nested transaction handling is savepoint-aware.
- **Soft deletion:** ordinary ORM selects add `deleted = false`, preventing reviewed hooks/lookups from silently reusing deleted records.
- **Standard relationships:** the standard record-service link checker validates changed raw relationship IDs; the SMS exception is its custom direct-ORM path.
- **Test baseline:** 322 PHP tests/1,847 assertions, 162 frontend tests, typecheck, and seven offline Node tests pass; PHPUnit uses random order and fails on warnings/risky tests.
- **Dependency audits:** locked Composer dependencies and production frontend dependencies reported no advisories at review time.

## 9. Coverage gaps

1. No executable PHP integration tests exercise ORM persistence, hooks, ACL integration, generic CRUD routes, or concurrency; the configured integration suite is empty and exits 0.
2. No HTTP test proves generic `/BidarUserApiKey` verbs are blocked or that revoked keys cannot be reactivated through another path.
3. Browser `.spec.js` files and live API scenarios are not part of the root aggregate command or CI.
4. Installer smoke validates package contents but does not complete a database-backed installation or live API/browser workflow.
5. The offline authentication mock does not enforce EspoCRM header semantics.
6. Exploratory browser scripts conditionally skip major actions and do not assert collected console errors; diagnostics can contain secrets.
7. No clean-clone release job proves required Composer/Jalali dependencies are bundled without pre-existing local state.
8. No CI workflow enforces unit, integration, browser, release, installer, dependency-audit, or deployment checks.
9. No load, concurrency, abuse/rate-limit, or live NGINX/Apache header test was performed.
10. UI visual references are handcrafted/static rather than production-rendered with deterministic authenticated data; color thresholds are not evaluated.
11. No ORM-backed test proves raw dashboard hydration and record read loaders produce equivalent rotten-deal values.
12. SMS tests do not establish entity-level template authorization, audit-field immutability, restricted relationship linking, or durable audit retry.
13. No test covers Tehran-midnight/Jalali-boundary goal selection or activity reparent/delete recomputation.
14. Demo seeding has no transactional rollback, unrelated-name collision, or tenant-configuration preservation test.
15. No frontend test covers deal-ID route changes, calendar Jalali submission, partial item creation, report invalidation, stale relationship selection, or mutation dismissal.
16. No PHP 8.3 clean install/release test validates the committed dependency graph.
17. No Docker build test verifies `.env`/host dependency exclusion or image secret scanning.
18. No test asserts effective framing/security headers on exact, suffix, and descendant lead-capture paths.
19. No API/ORM test proves direct Opportunity total edits are rejected when items exist or that deal-item links require parent edit access.
20. No failure-path integration test proves item persistence rolls back with Opportunity recalculation.
21. No SMS test proves an explicit send capability, quota/rate limit, or idempotent outbox behavior.
22. No demo-seeding test proves live financial configuration is preserved or unmarked production records are never adopted.
23. No dashboard test covers PipelineStage record ACL, Tehran-local activity boundaries, or overdue planned Calls/Meetings.
24. No VoIP test covers shared/recycled phone-number ambiguity.
25. No installer test covers stage/one-time-token authorization or direct action exposure.
26. No white-label fixture test covers the undefined dashboard-tab variable or verifies every patch postcondition.

## 10. Limitations

- No services or containers were started.
- No live database migration, API request, browser exploit, Apache request, or NGINX request was executed.
- No external writes, publishing, or deployment occurred.
- Generated engine code was inspected only to verify contracts; this is not a full upstream EspoCRM audit.
- Dependency audits are registry/advisory snapshots, not a formal SBOM or complete CVE analysis.
- Scale-dependent performance findings are based on unbounded query/code paths, not production-volume measurements.
- Test execution used PHP 8.5.11 and Node 26.13.1, not the minimum supported PHP 8.3 runtime.

## 11. Prioritized remediation plan

### P0 — Before the next release

1. **Close generic API-key CRUD and fail closed on credential state (H-06, L-04).** Disable the generic scope or block every verb, make security fields read-only, reject corrupt expiries, and add HTTP authorization tests.
2. **Remove clickjacking exposure (H-01).** Delete lead-capture exemptions or restrict them to exact, genuinely public routes; verify effective headers in a browser/server test.
3. **Make Opportunity/deal-item/activity state server-authoritative and atomic (H-02, H-09, H-10, H-11, M-45).** Remove the client amount PATCH, reject direct total edits when items exist, require parent edit access for item/activity links, enable transactional saves, and test concurrency/failure paths.
4. **Repair deal identity and pipeline invariants (H-04, H-05, M-05, M-33).** Reset state by deal ID, derive stages from the selected pipeline, reject cross-pipeline stages, and unify loss-stage detection.
5. **Make the documented PHP 8.3 path installable (H-07, M-14).** Reconcile the Composer lock/platform floor before changing release dependency installation.
6. **Make clean release builds fail closed (H-03, M-11, M-13, M-36, M-37, M-38, M-43, M-51, M-52).** Require Composer validation/install, a pinned engine digest, `npm ci` without fallback, advisory-free supported tooling, verified patches, atomic output, checksums, and a build manifest from a clean checkout.
7. **Remove Docker secret/exposure paths (H-08, M-39, M-18).** Add `.dockerignore`, remove the unused SSH dependency, bind local ports, require secrets, and separate production configuration.
8. **Close SMS authorization, cost, and durability gaps (H-12, H-13, M-24, M-25).** Add an explicit send capability/quotas/rate limits, enforce entity-level template/relationship access, make audit fields server-controlled, and implement an idempotent outbox.
9. **Make demo seeding explicitly demo-only and non-destructive (H-14, H-15, M-15, M-50).** Separate configuration migrations, require a demo marker/environment/token, default import off, use transactions/locks, and never adopt unmarked production records.
10. **Correct reporting semantics (M-01, M-02, M-46, M-47, M-48).** Use close-date period logic for realized revenue, share the export resolver, enforce stage ACL, fix Tehran-local activity dates, and include overdue planned calls/meetings.

### P1 — Next development cycle

1. Repair data completeness and honest error states: pagination/server-side filters, real-stage-only dragging, explicit query errors, and functional global-search deep links (M-03, M-04, M-06, M-07).
2. Decide whether to implement or remove public lead capture (M-08); do not leave framing exemptions for a nonexistent route.
3. Bound dashboard work, fix rotten/goal/activity semantics, move SMS campaigns to a rate-limited asynchronous model with durable auditing, and reject ambiguous VoIP phone matches (M-09, M-10, M-23, M-26, M-27, M-49).
4. Make development setup and installer patching deterministic; isolate demo seeding in a transactional, explicitly targeted workflow (M-12, M-15).
5. Correct E2E/auth/UI/installer verification and add repository CI (M-16, M-17, M-19, M-41).
6. Replace stale deployment guidance, align ports/runtime reload behavior, and document rollback/least privilege (M-20, M-40).
7. Repair frontend date/navigation/mutation/cache/input/goal contracts and runtime payload validation (M-28 through M-35, M-42, M-44).
8. Correct Settings statuses and brand-asset containment (M-21, M-22).

### P2 — Hardening and cleanup

1. Complete user-goal selection, accessibility, replay protection, token/session hardening, and input alias/validation fixes (L-01 through L-05, L-08, L-09).
2. Fix SMS segment/state/audit durability and release/test/documentation drift (L-07, L-10 through L-16).
3. Evaluate route-level code splitting and bundle size (L-17).
4. Obtain licensing/attribution review and correct package metadata (L-18).
5. Run targeted database concurrency and real Apache/NGINX/installer tests for R-01 through R-09.

## 12. Suggested release acceptance gate

A release should not be considered verified until all of the following are true:

- Clean checkout; no reused `vendor/`, `engine/`, `node_modules/`, `.cache/`, `build/`, or `dist/` state.
- Composer lock validates on the declared minimum PHP version and required production dependencies install from it.
- Engine digest is pinned, mandatory, and verified; internal version matches `engine.version`.
- `npm ci` and frontend typecheck/tests pass without lock mutation or unresolved supported-toolchain advisories.
- PHP unit and real integration suites pass; empty configured suites fail.
- Generic API-key CRUD is proven forbidden for all relevant roles while custom key endpoints remain functional.
- Offline contract tests and live browser tests are reported separately and both pass.
- Browser tests fail on missing controls/console errors, redact secrets, and have bounded timeouts.
- Installer smoke and database-backed installation smoke pass, including demo-off/default and rollback behavior.
- E2E Docker build excludes `.env`/host dependencies, contains no scanned secrets, and builds without SSH credentials.
- Release ZIP is built atomically, checksummed, structurally verified, scanned for secrets, and probed for required runtime behavior.
- Effective Apache/NGINX security headers are tested on normal, suffix, and descendant paths.
- Opportunity totals survive more-than-100-item, concurrent-edit, and failure-path tests.
- Deal-detail navigation cannot leak state across IDs; pipeline/stage combinations are rejected atomically.
- Dashboard/export period boundaries match explicit business rules.
- ORM-backed tests prove rotten counts, reparent/delete activity timestamps, and Tehran-local active-goal selection.
- SMS ACL tests prove restricted templates cannot be selected and audit fields/relationships cannot be forged.
- SMS send capability, quotas/rate limits, and idempotent outbox behavior are proven for single and campaign sends.
- Provider-success/audit-write-failure tests produce durable reconciliation rather than an untracked delivered message.
- Opportunity totals cannot be directly overwritten when items exist; item/activity links require appropriate parent access; item mutation and recalculation roll back atomically.
- Demo seeding preserves live financial/branding configuration, refuses unmarked production records, and requires an explicit demo environment/marker.
- Dashboard tests prove PipelineStage ACL, Tehran-local activity boundaries, and overdue planned Call/Meeting inclusion.
- Shared/recycled VoIP numbers return ambiguous/unknown without deal disclosure.
- Installer demo actions require the expected stage and a consumed-once token, and remain inaccessible after installation.
- White-label patches match verified upstream fixtures, avoid undefined variables, and prove every postcondition.
- Documentation versions, test counts, support claims, install URLs, ports, permissions, and rollback steps match the shipped artifact.
