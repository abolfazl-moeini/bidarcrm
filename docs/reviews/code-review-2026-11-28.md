# BidarCRM Code Review — 2026-11-28

## Review metadata

| Item | Value |
|---|---|
| Repository | `/Users/moeini/Dev/didar` |
| Branch / commit | `main` / `e36efee` |
| Application version | BidarCRM `1.0.5` |
| Engine | EspoCRM `10.1.4` |
| Reviewed artifact | `dist/bidar-crm-v1.0.5.zip` |
| Artifact SHA-256 | `b7f630c7cbdb2c691f0a7a5d2c1d8ae3018ba46f6c057cafc9ba8bb12b34e644` |
| Review type | Read-only source, contract, test, packaging, and deployment review |
| Confirmed findings | 40: 3 High, 27 Medium, 10 Low |
| Critical findings | None confirmed |

The working tree was clean before this report was created. No application source was modified. No services or containers were started, and no external systems were written to.

## 1. Executive summary

The project has a substantial automated-test baseline and several strong security controls. API keys are generated randomly, stored as SHA-256 hashes, scoped to owners, and constrained by expiry and optional IP allowlists. CSV export uses an entity allowlist, strict record-level access control, forbidden-field filtering, and formula-injection sanitization. The VoIP webhook validates HMAC signatures with a timestamp window and fails closed when secrets are absent. Kanban and activity mutations include optimistic rollback paths.

The most urgent issues are cross-layer defects rather than isolated coding mistakes:

1. **Authenticated CRM pages can be framed cross-origin.** The lead-capture framing exemptions cover paths that do not have a public lead-capture route. NGINX additionally exempts `/app/lead-capture-evil` and arbitrary descendants through an unbounded prefix location.
2. **The frontend can overwrite authoritative Opportunity totals.** The backend recalculates totals from line items, but the React client immediately PATCHes its own stale, capped, client-side sum back to the Opportunity.
3. **A clean release build can silently omit required Jalali runtime dependencies.** Composer packages are ignored, the documented release command does not install them, and the packaging script skips the entire Jalali bundle when `vendor/morilog/jalali` is absent.

The next tier of risk affects business correctness and operability: period analytics use creation date for won revenue, CSV export ignores the selected period, list screens silently load only the first page, failed requests are presented as empty data, Kanban invents non-existent fallback stages, rotten-deal dashboard counters cannot work through their current query path, SMS authorization and audit records are insufficiently protected, and the release/test tooling can report success without exercising production-critical behavior.

No live database, browser, Apache, or NGINX exploit was executed. Findings labeled High are supported by deterministic source/configuration evidence; runtime-dependent concerns are isolated in Section 6 rather than presented as confirmed defects.

## 2. Scope and methodology

### In scope

- First-party PHP modules under `extensions/bidar-sales`, `extensions/bidar-iran`, `extensions/bidar-brand`, and `extensions/bidar-theme`.
- React/TypeScript SPA under `apps/web`.
- API client, authentication store, routing, state management, forms, error handling, RTL behavior, and accessibility.
- Apache/NGINX templates, Docker configuration, release packaging, white-label installer patches, development setup, and test infrastructure.
- Generated/vendor engine code only where required to verify an EspoCRM contract, including authentication, dependency injection, transactions, and ORM behavior.
- The existing v1.0.5 ZIP structure and checksum.

### Method

- Traced user actions across frontend requests, PHP hooks/services, persistence, and response handling.
- Compared frontend assumptions with engine contracts instead of trusting comments or mocks.
- Inspected build scripts from a clean-clone perspective, accounting for ignored `vendor/`, `engine/`, `node_modules/`, and `dist/` directories.
- Reviewed test discovery and runner exit behavior, not just test totals.
- Separated confirmed findings from candidates requiring runtime verification.
- Rejected candidates that were not supported by the engine or NGINX contracts.

### Severity definitions

- **High:** Security exposure, data corruption, or a release/install failure with material user or operational impact.
- **Medium:** Significant correctness, reliability, security-hardening, or coverage defect that should be fixed before the next release.
- **Low:** Limited-impact correctness, accessibility, maintainability, or defense-in-depth issue.

Confidence describes confidence in the source-level finding. It does not imply that a live exploit or scale-dependent failure was reproduced.

## 3. Findings overview

| ID | Severity | Confidence | Finding |
|---|---|---:|---|
| H-01 | High | High | Lead-capture framing exemptions expose authenticated SPA pages |
| H-02 | High | High | Client-side amount synchronization can corrupt Opportunity totals |
| H-03 | High | High | Clean release builds can omit required Jalali dependencies |
| M-01 | Medium | High | Dashboard period analytics filter won revenue by creation date |
| M-02 | Medium | High | CSV export ignores the selected period and can silently truncate |
| M-03 | Medium | High | Fixed first-page queries silently omit CRM records |
| M-04 | Medium | High | Kanban fabricates stages after stage API failures |
| M-05 | Medium | High | Pipeline and stage changes can silently retain contradictory identifiers |
| M-06 | Medium | High | API failures are presented as valid empty or zero states |
| M-07 | Medium | High | Global-search deep links do not select or filter destination records |
| M-08 | Medium | High | Advertised public lead capture has no public route |
| M-09 | Medium | High | Dashboard aggregation loads unbounded datasets |
| M-10 | Medium | High | SMS campaigns are unbounded synchronous broadcasts |
| M-11 | Medium | High | Engine archive authenticity is not mandatory |
| M-12 | Medium | High | Development setup accepts partial or stale engines |
| M-13 | Medium | High | Frontend release installation is not reliably lockfile-based |
| M-14 | Medium | High | Composer lock file is stale |
| M-15 | Medium | High | Demo import defaults on, fails non-atomically, and can reuse unrelated records |
| M-16 | Medium | High | The aggregate test gate omits production-critical suites and has no repo CI |
| M-17 | Medium | High | Synthetic login uses the wrong EspoCRM authentication handshake |
| M-18 | Medium | Medium-High | E2E Docker install requires unavailable SSH credentials |
| M-19 | Medium | High | UI regression runner is nonportable and permits partial success |
| M-20 | Medium | High | Installation documentation prescribes stale or incompatible deployment |
| M-21 | Medium | High | Settings displays inactive API keys and SMS templates as active |
| M-22 | Medium | High | Brand asset path resolution lacks containment checks |
| M-23 | Medium | High | Dashboard rotten counters are always zero because raw ORM hydration skips their loader |
| M-24 | Medium | High | SMS template selection checks scope access but not entity access |
| M-25 | Medium | High | SMS audit records are forgeable and custom sends bypass relationship authorization |
| M-26 | Medium | High | Active-goal selection mixes UTC dates with Tehran-local boundaries |
| M-27 | Medium | High | Opportunity activity timestamps remain stale after reparenting or deletion |
| L-01 | Low | High | User-scoped sales goals cannot be created from the UI |
| L-02 | Low | High | Selected-state and focus-management accessibility gaps remain |
| L-03 | Low | High | VoIP HMAC validation has no replay cache |
| L-04 | Low | High | Corrupt API-key expiry values fail open |
| L-05 | Low | Medium | Long-lived token storage and weak persisted-session validation increase XSS impact |
| L-06 | Low | High | Docker defaults expose the app and use known passwords |
| L-07 | Low | High | Release documentation and verification claims have drifted |
| L-08 | Low | High | Iranian postal-code validation rejects valid prefix `2` |
| L-09 | Low | High | Campaign recipients ignore the accepted `recipient` phone alias |
| L-10 | Low | High | SMS dispatch can succeed without a durable audit record |

## 4. Confirmed findings

### High severity

#### H-01 — Lead-capture framing exemptions expose authenticated SPA pages

**Evidence**

- `deploy/nginx.conf.template:16-35` sets `X-Frame-Options: SAMEORIGIN` at server level, then exempts lead-capture paths and adds `Content-Security-Policy: frame-ancestors *;` in child locations.
- `deploy/nginx.conf.template:30` uses the unbounded prefix `location ^~ /app/lead-capture`, which also matches `/app/lead-capture-evil` and every descendant.
- `deploy/htaccess.template:14-15` and `deploy/public-htaccess.template:16-17` omit `X-Frame-Options` for `/lead-capture` and all of its descendants.
- `apps/web/src/App.tsx:100-148` gates all routes on authentication and renders `DashboardPage` for unknown paths.
- `apps/web/src/pages/SettingsPage.tsx:361-367` advertises an iframe pointing at `/lead-capture`.

**Failure/security scenario**

An attacker can frame a URL such as `https://crm.example/app/lead-capture-evil` or `/lead-capture/anything`. For a logged-in victim, the SPA renders the dashboard because the route is unknown. The NGINX prefix location prevents regex locations from restoring `SAMEORIGIN`; its child `add_header` directives also prevent inheritance of the server-level frame protection. The explicit `frame-ancestors *` permits cross-origin framing. Apache has the same descendant exposure, although it correctly rejects the `-evil` suffix.

**Impact**

Clickjacking of authenticated CRM actions. Exact impact depends on what an attacker can induce the victim to click, but the browser framing protection is deterministically absent for the affected paths.

**Recommended fix**

- Remove framing exemptions until a real public lead-capture route exists.
- If the route is implemented, use exact NGINX locations: `location = /lead-capture` and `location = /app/lead-capture`.
- Do not exempt arbitrary descendants.
- Repeat every required security header in child locations because NGINX does not inherit `add_header` directives when a child defines its own.
- Add browser tests asserting the effective `X-Frame-Options` and CSP headers for normal, suffix, and descendant paths.

#### H-02 — Client-side amount synchronization can corrupt Opportunity totals

**Evidence**

- `extensions/bidar-sales/Hooks/BidarDealItem/RecalculateOpportunityAmount.php:82-170` authoritatively recalculates the Opportunity amount after item save/remove.
- `apps/web/src/features/deals/components/DealItemsPanel.tsx:52-60` loads at most 100 items and converts fetch failures into an empty list.
- `apps/web/src/features/deals/components/DealItemsPanel.tsx:82-95` sums loaded client state and PATCHes `/Opportunity/{id}` with that total.
- `apps/web/src/features/deals/components/DealItemsPanel.tsx:121-159` performs the redundant PATCH after both create and delete.
- The client duplicates line-total arithmetic at line 117 instead of consuming the server result.

**Failure/security scenario**

The item mutation succeeds and the backend writes the correct total. The frontend then overwrites it with a total derived from stale render state. With more than 100 items, the sum is necessarily incomplete. With concurrent users, one user's sum can exclude another user's recent mutation. A failed item query also looks like a valid zero-item deal, making an subsequent amount write particularly dangerous.

**Impact**

Persistent financial data corruption. The server hook does not protect against a later, legitimate Opportunity PATCH that overwrites its result.

**Recommended fix**

- Remove the Opportunity amount PATCH from `DealItemsPanel`.
- Treat line-item hooks as the single source of truth.
- Refetch the Opportunity and item list after mutation, or return the authoritative total from the backend.
- Paginate item queries and never write an amount when the item query is incomplete or failed.
- Add regression tests for more than 100 items, concurrent edits, item-create success followed by refetch failure, and delete failure.

#### H-03 — Clean release builds can omit required Jalali dependencies

**Evidence**

- `composer.json:7-10` requires PHP `>=8.3` and `morilog/jalali`.
- `.gitignore:5-15` ignores `vendor/`, `engine/`, `build/`, and `dist/`.
- `scripts/build-release.sh:221-348` performs all Jalali/Carbon/Assert bundling only when `vendor/morilog/jalali` already exists.
- The script has no Composer install or validation step.
- `README.md:202-207` documents `npm run build:release` without a Composer prerequisite.
- The downloaded/extracted engine does not contain `vendor/morilog/jalali` or `vendor/beberlei/assert` in the inspected tree.

**Failure scenario**

On a clean clone, a developer follows the documented release command. The script can build the SPA, extract EspoCRM, package the extensions, and produce a ZIP while silently skipping the Jalali runtime block. Features using Jalali classes or helpers then fail at runtime.

**Impact**

A successful-looking release artifact can be unusable for Persian date functionality. The currently inspected v1.0.5 artifact passed its Jalali packaging smoke checks, so this finding concerns clean-build reproducibility rather than proving the existing ZIP is incomplete.

**Recommended fix**

- Run `composer validate --strict` and `composer install --no-dev --prefer-dist --no-interaction` before packaging.
- Fail if `vendor/morilog/jalali` or `vendor/beberlei/assert` is missing.
- After staging, execute a PHP probe that loads the packaged autoloader and verifies representative Jalali classes/helpers.
- Add a clean-clone release job that does not reuse root `vendor/` or `apps/web/node_modules/`.

### Medium severity

#### M-01 — Dashboard period analytics filter won revenue by creation date

**Evidence**

- `extensions/bidar-sales/Api/GetDashboardSummary.php:230-235` applies `dateFrom`/`dateTo` to `Opportunity.createdAt`.
- `extensions/bidar-sales/Services/DashboardSummaryService.php:82-105` classifies won/lost state and computes sales-cycle duration using `closeDate`.
- `extensions/bidar-sales/Services/DashboardSummaryService.php:353-378` uses `closeDate` for won goals and `createdAt` for deals-created goals.
- `apps/web/src/pages/DashboardPage.tsx:256-257` labels `wonAmount` as realized revenue.

**Failure scenario**

A deal created before the selected month but closed during the month is excluded from realized revenue. A deal created during the month but closed later is included as if it were won in the selected period.

**Impact**

Incorrect revenue, conversion, sales-cycle, representative leaderboard, and goal metrics.

**Recommended fix**

Define the date semantics per metric. Use `closeDate` for won/lost period metrics, `createdAt` for created-deal metrics, and a clearly defined snapshot rule for open/rotten counts. Add boundary tests for deals crossing period edges.

#### M-02 — CSV export ignores the selected period and can silently truncate

**Evidence**

- `apps/web/src/pages/ReportsPage.tsx:61-70` sends `{ params: { period } }` to `/BidarExport/Opportunity`.
- `extensions/bidar-sales/Api/BidarExportAction.php:55-64` reads only `entityType`; it never reads `period`, `jalaliPeriod`, `dateFrom`, or `dateTo`.
- `extensions/bidar-sales/Api/BidarExportAction.php:83-93` applies a 10,000-row limit without deterministic ordering or a truncation response.

**Failure scenario**

The user selects last month, views period-specific charts, and downloads a CSV containing all accessible Opportunities up to an arbitrary first 10,000 rows.

**Impact**

Reports and exports disagree; users can make decisions from incomplete or mislabeled data.

**Recommended fix**

Share one period-resolution service between dashboard and export, accept the same query parameters, apply deterministic ordering, and explicitly signal truncation or stream the full authorized result.

#### M-03 — Fixed first-page queries silently omit CRM records

**Evidence**

- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:165-177` requests `/Opportunity?maxSize=200` and filters client-side.
- `apps/web/src/pages/ContactsPage.tsx:55-60` requests 200 contacts.
- `apps/web/src/pages/AccountsPage.tsx:60-65` requests 200 accounts.
- `apps/web/src/pages/LeadsPage.tsx:100-106` requests 200 leads.
- `apps/web/src/pages/ActivitiesPage.tsx:78-131` requests 200 tasks, 100 calls, and 100 meetings.
- `apps/web/src/pages/AccountsPage.tsx:365-368` and `apps/web/src/pages/LeadsPage.tsx:467-470` label filtered loaded counts as totals.

**Failure scenario**

Once a table exceeds its cap, older records are absent with no pagination or warning. On Kanban, records beyond the first 200 cannot be displayed or moved. Deals without `pipelineId` are included in every pipeline by the filter at `useKanbanDeals.ts:175-177`.

**Impact**

Incomplete operational views and incorrect “total” labels.

**Recommended fix**

Use server-side pagination or infinite loading, server-side pipeline/search filters, and API `total` values. Put unassigned deals in an explicit unassigned bucket rather than every pipeline.

#### M-04 — Kanban fabricates stages after stage API failures

**Evidence**

- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:95-99` defines fake IDs `stage-1`, `stage-2`, and `stage-3`.
- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:140-163` converts stage-request failures into an empty list and then returns the fake stages.
- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:227-243` PATCHes the selected `targetStageId`.

**Failure scenario**

The stage endpoint fails or returns no stages. The board still renders editable columns and sends non-existent EspoCRM IDs. The backend stage-sync hook can silently ignore an unknown ID, allowing the UI to report a move that did not occur.

**Impact**

False-success stage transitions and confusing board state.

**Recommended fix**

Keep stage-query errors visible and disable dragging until real stages load. Never use fabricated persisted IDs. If placeholder UI is desired, mark it non-interactive and use display-only keys.

#### M-05 — Pipeline and stage changes can silently retain contradictory identifiers

**Evidence**

- `extensions/bidar-sales/Hooks/Opportunity/PipelineStageSync.php:22-26` runs stage reconciliation only when `pipelineStageId` or `stage` changes; a pipeline-only change triggers neither branch.
- At lines 29-58, an unknown `pipelineStageId` is ignored. A stage belonging to another pipeline causes an immediate `return` at lines 37-39.
- At lines 60-91, a direct `stage` value that has no matching stage in the current pipeline leaves existing `pipelineStageId` and `pipelineStageName` unchanged.
- The fallback at lines 95-103 can assign a default pipeline without reconciling the retained stage to that pipeline.

**Failure scenario**

A client changes an existing Opportunity from pipeline A to pipeline B while leaving the stage fields unchanged. The Opportunity retains pipeline B with pipeline A's stage ID/name. Similarly, an unknown stage ID or an unmatched direct stage value is saved without a validation error, leaving stale identifiers that disagree with the new stage or pipeline.

**Impact**

Invalid pipeline state, stale Kanban placement, incorrect downstream filtering, and false-success UI moves. This follows directly from the hook's branch and return behavior; ORM-backed tests should still pin the persisted end state.

**Recommended fix**

Treat `pipelineId`, `pipelineStageId`, `stage`, and display-name fields as one invariant. On every relevant change, resolve a stage in the selected pipeline and update all dependent fields atomically, or reject the request. Reject unknown and cross-pipeline stage IDs. Add ORM-backed tests for pipeline-only changes, unmatched stage names, unknown IDs, and the fallback-pipeline path.

#### M-06 — API failures are presented as valid empty or zero states

**Evidence**

- `apps/web/src/features/deals/components/DealItemsPanel.tsx:55-74` returns empty item/product lists on failure.
- `apps/web/src/features/kanban/hooks/useKanbanDeals.ts:142-150` returns empty stages on failure.
- `apps/web/src/pages/DashboardPage.tsx:53-60` and `85-95` return empty users/activities on failure.
- `apps/web/src/pages/ActivitiesPage.tsx:85-129` silently drops calls and meetings on failure.
- `apps/web/src/components/layout/GlobalSearchBar.tsx:108-111` turns search errors into “no results”.
- `apps/web/src/pages/ReportsPage.tsx:46-59` substitutes zero-valued summary data while loading or after failure.

**Failure scenario**

A 403, 500, network failure, or malformed response is indistinguishable from a legitimate empty dataset. Users may believe records do not exist or that a report genuinely has zero activity.

**Impact**

Hidden outages, incorrect operational decisions, and harder support diagnosis.

**Recommended fix**

Let query errors propagate. Render explicit error states with retry actions, preserve cached data where appropriate, and never convert failures into domain-level empty results.

#### M-07 — Global-search deep links do not select or filter destination records

**Evidence**

- `apps/web/src/components/layout/GlobalSearchBar.tsx:147-168` generates `/contacts?id=...&search=...`, `/accounts?...`, and `/leads?...`.
- `apps/web/src/App.tsx:26-46` strips query strings for route matching.
- Contacts, Accounts, and Leads pages do not consume URL query parameters; they only use local search state.

**Failure scenario**

Selecting a contact search result navigates to `/contacts?id=...&search=...`, but the page remains on its previous list/filter and does not focus the selected record.

**Impact**

Broken navigation and a search feature that appears to ignore results.

**Recommended fix**

Include query parameters in router state, pass them to destination pages, and apply `id`/`search` on navigation and `popstate`. Add deep-link tests.

#### M-08 — Advertised public lead capture has no public route

**Evidence**

- `apps/web/src/pages/SettingsPage.tsx:361-367` generates an iframe for `/lead-capture?formTitle=...`.
- `apps/web/src/App.tsx:100-148` has no `/lead-capture` route and renders the login page when unauthenticated.
- The form-field toggles at `SettingsPage.tsx:83-91` are not included in the generated URL.

**Failure scenario**

A site owner embeds the generated iframe. Visitors see the CRM login page, not a lead form. Authenticated visitors see the dashboard. Field selections do not change the embed.

**Impact**

A promoted no-code acquisition feature is nonfunctional and creates unnecessary framing exemptions.

**Recommended fix**

Implement a deliberately public, narrowly scoped lead-capture route and endpoint with validation, abuse protection, and minimal Lead permissions, or remove the feature and its security exemptions until implemented.

#### M-09 — Dashboard aggregation loads unbounded datasets

**Evidence**

- `extensions/bidar-sales/Api/GetDashboardSummary.php:206-243` loads all stages and all matching Opportunities with `find()`.
- `GetDashboardSummary.php:282-317` loads all overdue Tasks.
- `GetDashboardSummary.php:339-371` loads all held Calls and Meetings.
- `DashboardSummaryService` iterates these collections for multiple metrics.

**Failure scenario**

A large tenant triggers full-table collection materialization, repeated iteration, and high PHP memory/CPU consumption on every dashboard request.

**Impact**

Slow dashboards, worker exhaustion, and OOM failures at scale.

**Recommended fix**

Push counts/sums/grouping into SQL aggregates, bound any detail queries, paginate where full records are unnecessary, and cache expensive summaries with clear invalidation.

#### M-10 — SMS campaigns are unbounded synchronous broadcasts

**Evidence**

- `extensions/bidar-iran/Api/PostSendSms.php:53-89` accepts an arbitrary recipient list and invokes the campaign synchronously.
- `extensions/bidar-iran/Services/SmsCampaignService.php:151-212` loops through every recipient and performs provider dispatch and audit writes inline.
- No maximum batch size, queue, rate limit, or idempotency key is applied.

**Failure scenario**

A single request can tie up a PHP worker for a large broadcast, consume provider credits, and duplicate sends if the client retries after a timeout.

**Impact**

Availability, cost, and delivery-consistency risk.

**Recommended fix**

Cap batch size, enqueue campaigns, rate-limit dispatch, add idempotency keys, and expose asynchronous progress. Reject oversized requests before provider calls.

#### M-11 — Engine archive authenticity is not mandatory

**Evidence**

- `scripts/build-release.sh:106-119` downloads or reuses an EspoCRM archive.
- `scripts/build-release.sh:121-141` verifies SHA-256 only if a checksum file is supplied or present.
- No tracked `engine.sha256` or cached `.sha256` file was found.

**Failure scenario**

A clean build accepts a valid ZIP whose contents were replaced or corrupted in a way that still passes ZIP integrity checks.

**Impact**

Supply-chain and release-provenance risk.

**Recommended fix**

Track a pinned digest for the exact engine version, require verification by default, fail when the digest is absent, and verify after download and before extraction.

#### M-12 — Development setup accepts partial or stale engines

**Evidence**

- `scripts/dev-setup.sh:61-77` skips extraction when either `bootstrap.php` or `command.php` exists.
- The script does not compare the extracted engine version with `engine.version`.
- It does not verify the downloaded archive digest.

**Failure scenario**

An interrupted extraction leaves one sentinel file and is treated as complete. A developer changes `engine.version`, reruns setup, and continues using the old engine.

**Impact**

Non-reproducible development environments and misleading test results.

**Recommended fix**

Extract to a temporary directory, verify checksum/version/completeness, then atomically replace the engine directory. Use a completion marker rather than either/or sentinel files.

#### M-13 — Frontend release installation is not reliably lockfile-based

**Evidence**

- `scripts/build-release.sh:356-360` runs `npm ci || npm install` only when `node_modules` is absent.
- Existing `node_modules` are reused without a lockfile consistency check.

**Failure scenario**

`npm ci` fails and `npm install` resolves a different dependency graph, or a stale local `node_modules` tree is reused despite lockfile changes.

**Impact**

Release output can vary across developer machines and CI.

**Recommended fix**

Fail on `npm ci`; do not fall back to `npm install`. Always verify lockfile consistency and build from a clean dependency directory in release CI.

#### M-14 — Composer lock file is stale

**Evidence**

`composer validate --no-check-publish` exited with code 2 and reported: `The lock file is not up to date with the latest changes in composer.json`.

**Impact**

Dependency installation and platform checks are unreliable, and the release build cannot be safely made lockfile-based until the lock is reconciled.

**Recommended fix**

Review the intended dependency change, update the lock deliberately, run the full PHP suite, and enforce `composer validate --strict` in CI and release builds.

#### M-15 — Installer demo-data failures are hidden and demo import defaults on

**Evidence**

- `scripts/apply-whitelabel.php:547-555` inserts the demo-data checkbox with `checked`.
- `scripts/apply-whitelabel.php:586-589` advances the installer through `.always()` regardless of seeding success.
- The function uses one shared `$updated` flag across five independent patches at lines 538-722; one successful marker/replacement can mask another failed patch.
- `scripts/seed-sample-data.php:139-144` calls the multi-entity seeder without an encompassing transaction, then prints a 100% success message only if `seed()` returns.
- `extensions/bidar-sales/Seed/DemoDataSeeder.php:113-127,232-248,312-335,501-545` identifies reusable pipelines, accounts, contacts, and Opportunities by human-readable names rather than a dedicated demo namespace or marker. Related activities and line items are then attached to those reused Opportunities.
- `scripts/seed-sample-data.php:91-115` overwrites global application, dashboard, language, timezone, date/currency, and notification settings whenever `config/brand.config.json` exists.
- `DemoDataSeeder.php:631-670` uses one fixed name for the monthly goal and calculates its date range only on creation, so later months reuse the old date range.

**Failure scenario**

Demo records are imported unless the installer explicitly deselects them. A mid-seed exception leaves earlier entities committed, while the installer can still advance. Running the script against a tenant with similarly named production records reuses those records and attaches demo relationships to them. The same run can silently replace tenant-wide branding and locale settings. Rerunning it in a later month does not advance the demo goal.

**Impact**

Unexpected sample data, modification of unrelated operational records, non-atomic partial setup, global configuration drift, and misleading build success.

**Recommended fix**

Default demo import off; handle `.done()`/`.fail()` explicitly; display seeding errors; and verify each required installer patch independently. Wrap the complete seed operation in one transaction, require a dedicated demo marker/namespace or an explicit demo-only target, and never reuse unrelated name matches. Separate branding from sample-data import and make configuration changes explicit and reversible. Roll the monthly goal forward or label it as a fixed historical fixture.

#### M-16 — The aggregate test gate omits production-critical suites and has no repo CI

**Evidence**

- `package.json:11-18` defines separate unit, integration, web, E2E, and release commands.
- `package.json:15` `test:all` runs PHP unit tests, frontend tests, and offline E2E only.
- `packages/e2e/package.json:12-15` separates `test:all` from `test:browser`.
- PHPUnit integration directories are configured at `extensions/phpunit.xml:17-20` but contain no executable integration tests.
- No repository-local `.github/workflows/*` files were found.

**Failure scenario**

The documented “all tests” command stays green while browser tests, installer smoke tests, release construction, artifact verification, and ORM-backed integration coverage are not run.

**Impact**

False release confidence and no automated enforcement of the documented gates.

**Recommended fix**

Create explicit `verify:local`, `verify:release`, and CI workflows. Add real integration tests before treating the integration suite as coverage. Keep offline and live/browser suites clearly separated.

#### M-17 — Synthetic login uses the wrong EspoCRM authentication handshake

**Evidence**

- `packages/e2e/scenarios/01-health-and-login.js:24-33` sends username/password with `Espo-Authorization-By-Token: true`.
- The production SPA sends `Espo-Authorization-Create-Token-Secret: true` at `apps/web/src/features/auth/authStore.ts:126-133`.
- `engine/application/Espo/Core/Authentication/Authentication.php:872-874` treats `By-Token: true` as token authentication.
- `packages/e2e/test/e2e-simulation.test.js:36-42` accepts any authorization-like header and returns a token.

**Failure scenario**

The offline mock passes, but the live scenario interprets the password as a token and fails against real EspoCRM. The test therefore validates a handshake the SPA does not use.

**Impact**

Broken live monitoring and a false sense of authentication coverage. This does not imply the production SPA login is broken; the SPA uses the correct header.

**Recommended fix**

Use `Espo-Authorization-Create-Token-Secret: true` for the password handshake. Keep `By-Token: true` only after receiving a token. Make the mock enforce header semantics and add a contract test.

#### M-18 — E2E Docker install requires unavailable SSH credentials

**Evidence**

- `packages/e2e/package.json:17-19` includes `@wpdev/monitor-core`.
- `packages/e2e/package-lock.json:18-20` resolves it through `git+ssh://git@github.com/...`.
- `packages/e2e/Dockerfile:5-6` runs `npm ci --omit=dev` without copying SSH keys or configuring an agent.
- Project code does not import the package; only documentation/comments refer to it.

**Failure scenario**

A clean Docker build attempts to fetch the Git dependency over SSH and fails with `Permission denied (publickey)`.

**Impact**

The browser-test image cannot be built reproducibly in ordinary CI. This was not executed because container use was outside the review constraints.

**Recommended fix**

Remove the unused dependency or use a public HTTPS source pinned to an immutable commit. Do not solve this by embedding long-lived SSH keys in the image.

#### M-19 — UI regression runner is nonportable and permits partial success

**Evidence**

- `tests/ui-level/run-ui-checks.mjs:17` defaults to `/Users/moeini/Dev/ui-level/dist/cli.js`.
- Lines 23-35 silently fall back to manifest URLs for invalid `BASE_URL`.
- Lines 74-81 exit 0 when a screen filter matches nothing.
- Lines 128-135 skip missing references.
- Lines 145-156 document and omit `colorThresholdDeltaE`.

**Failure scenario**

A developer-specific path breaks portability; a typo in the target URL or screen filter can pass without testing the intended environment; missing references are skipped if other screens run; color thresholds shown in the manifest are not evaluated.

**Impact**

Visual regressions can be missed while the runner reports success.

**Recommended fix**

Require an explicit portable CLI path, fail on invalid configuration and empty filter matches, fail on missing references in strict mode, and implement or clearly remove unsupported threshold metadata.

#### M-20 — Installation documentation prescribes stale or incompatible deployment

**Evidence**

- `docs/INSTALL_TLDR.md:16` references `bidar-crm-v1.0.0.zip`.
- `docs/INSTALL_TLDR.md:26-27` forces `arm64v8/wordpress` and ARM64.
- `docs/INSTALL_TLDR.md:46-55` uses MySQL with known root credentials and publishes port 3316 on all interfaces.
- `docs/INSTALL_TLDR.md:67-70` requires an external Docker network.
- `docs/INSTALL_SHARED_HOSTING_FA.md:3,50-58` still references v1.0.4.
- The documented stack differs from `deploy/docker-compose.yml` and `Dockerfile`.

**Failure scenario**

An operator follows the quick-start guide, cannot find the named artifact or external network, runs on an unsupported architecture, or exposes the database with weak credentials.

**Impact**

Failed or unsupported installation and avoidable security exposure.

**Recommended fix**

Generate installation commands from the current release metadata, use the provided PHP/MariaDB stack, remove architecture forcing, bind development ports to localhost, and require explicit secrets.

#### M-21 — Settings displays inactive API keys and SMS templates as active

**Evidence**

- `apps/web/src/pages/SettingsPage.tsx:523-534` always renders “فعال” for API keys and never reads `key.isActive`.
- `apps/web/src/pages/SettingsPage.tsx:1094-1103` always renders “فعال” for SMS templates and never reads `tpl.isActive`.

**Failure scenario**

A key is revoked or a template is disabled, but Settings continues to show it as active.

**Impact**

Misleading security and operational state; users may believe a revoked credential is still valid or overlook that a template cannot be used.

**Recommended fix**

Render status from `isActive`, include expired/revoked states where relevant, and add tests using inactive records.

#### M-22 — Brand asset path resolution lacks containment checks

**Evidence**

- `scripts/apply-whitelabel.php:790-795` accepts absolute paths and does not canonicalize relative paths.
- `scripts/apply-whitelabel.php:744-784` copies resolved files into public `client/img` and installer asset locations.

**Failure scenario**

A malicious or malformed brand configuration can specify `../../.env` or an absolute sensitive-file path. The build copies that file into a web-accessible/public release location.

**Impact**

Potential build-time secret disclosure. Exploitation requires control of the brand configuration; this is not a normal remote application vulnerability.

**Recommended fix**

Resolve paths with `realpath`, require them to remain under an approved asset root, reject traversal and absolute paths, disallow symlinks escaping the root, and validate allowed image types.

#### M-23 — Dashboard rotten counters are always zero because raw ORM hydration skips their loader

**Evidence**

- `extensions/bidar-sales/Resources/metadata/entityDefs/Opportunity.json:8-16` defines `isRotten` and `daysSinceLastActivity` as `notStorable`.
- `extensions/bidar-sales/Resources/metadata/recordDefs/Opportunity.json:2-5` registers `RottenLoader` to populate them during record reads.
- `extensions/bidar-sales/FieldProcessing/Opportunity/RottenLoader.php:27-85` computes both values in `process()`.
- `extensions/bidar-sales/Api/GetDashboardSummary.php:222-243` obtains Opportunities through direct repository `find()` calls rather than the record service, then reads `(bool) $opp->get('isRotten')` at line 270.
- `engine/application/Espo/ORM/SthCollection.php:78-95` hydrates ORM rows directly; it does not execute `recordDefs.readLoaderClassNameList`. `engine/application/Espo/Core/ORM/EntityFactory.php:79-135` likewise constructs entities without invoking those read loaders.
- `extensions/bidar-sales/Services/DashboardSummaryService.php:80-85,129-134,177-184` defaults a missing flag to false and increments total/representative rotten counters only when it is true.

**Failure scenario**

An Opportunity is genuinely inactive beyond its stage's rotten threshold and displays as rotten in a normal record read. The dashboard loads the same row through raw ORM, `isRotten` is absent, and the response reports it as false.

**Impact**

The dashboard's total rotten count and every representative rotten count are deterministically zero, even when stale deals exist. Unit tests of `RottenLoader::processData()` do not exercise this raw-ORM integration gap.

**Recommended fix**

Use the same domain calculator for both record loaders and dashboard aggregation, passing the persisted inputs explicitly. Alternatively, load records through a pipeline that runs their read loaders, at an acceptable query cost. Add an ORM-backed dashboard test containing a truly rotten open deal and assert total and per-representative counts.

#### M-24 — SMS template selection checks scope access but not entity access

**Evidence**

- `extensions/bidar-iran/Api/PostSendSms.php:71-81` checks only `$acl->check('BidarSmsTemplate', 'read')` before resolving the caller-supplied template ID.
- `extensions/bidar-iran/Services/SmsCampaignService.php:49-63` retrieves that ID with `getEntityById()` and returns its body without an entity-level read check.
- The action requires only `BidarSmsMessage` create permission for sending at `PostSendSms.php:42`.

**Failure/security scenario**

A role can read some SMS templates but not others. The user supplies the ID of a restricted active template, and the endpoint uses its body in a message sent to a chosen phone number. Scope-level template read permission is treated as permission to read every template record.

**Impact**

Entity-level access-control bypass and disclosure of restricted template content through the send operation.

**Recommended fix**

Resolve the selected template and check `checkEntityRead()` for the actual user before reading its body. Centralize this in a service that requires both the acting user and template ID, and test own/team/all/no-access roles with two templates in the same scope.

#### M-25 — SMS audit records are forgeable and custom sends bypass relationship authorization

**Evidence**

- `extensions/bidar-iran/Resources/metadata/entityDefs/BidarSmsMessage.json:2-48` leaves `phoneNumber`, `body`, `status`, `providerMessageId`, `contactId`, `opportunityId`, and `scheduledAt` writable; `status` defaults to `sent`.
- `extensions/bidar-iran/Resources/metadata/scopes/BidarSmsMessage.json:1-6` enables entity/object ACL for this record type.
- The custom send endpoint authorizes the operation using only `BidarSmsMessage` create permission at `PostSendSms.php:42`, then accepts caller-supplied relationship IDs at lines 98-103.
- `extensions/bidar-iran/Services/SmsCampaignService.php:100-116` constructs the audit entity and saves it directly through `EntityManager`, setting raw relationship IDs without link/entity authorization checks. The campaign path does the same at lines 190-197.
- Standard record-service link checking is not involved in this direct ORM save. By contrast, the standard `LinkCheck` path does inspect changed `{link}Id` attributes; this finding is specific to the custom sender.

**Failure/security scenario**

A role allowed to create SMS message records can create an audit record that claims a message was sent, with arbitrary body, provider ID, schedule, and relationship IDs. Separately, a user who can invoke SMS sending can attach the generated audit record to a Contact or Opportunity they cannot read, because the custom service trusts those IDs.

**Impact**

Untrustworthy delivery/audit history and unauthorized relationship creation. Forged `sent` records can distort reporting and operational follow-up even when no provider delivery occurred.

**Recommended fix**

Make audit fields server-controlled and read-only for ordinary CRUD. Route audit creation through a privileged, narrowly scoped service that sets provider status from the actual result. Validate `contactId` and `opportunityId` against entity-level read/link permission before dispatch and persistence. Add ACL tests for forged audit creates and restricted related records.

#### M-26 — Active-goal selection mixes UTC dates with Tehran-local boundaries

**Evidence**

- `engine/application/Espo/Core/Application.php:52-57` sets PHP's default timezone to UTC.
- `extensions/bidar-sales/Api/GetDashboardSummary.php:373-388` computes `today` with `new DateTimeImmutable('now')` in that default timezone and compares it lexically with goal date strings.
- `extensions/bidar-iran/Support/JalaliHelper.php:112-168` constructs current Jalali month boundaries in `Asia/Tehran` and returns local `start`/`end` strings by default.
- Goal candidates are queried without explicit ordering and the first active match is accepted at `GetDashboardSummary.php:391-429`.

**Failure scenario**

After Tehran passes midnight but before UTC does, the dashboard still considers the previous local date to be today. A newly started Tehran-local goal is skipped while the expired prior goal remains selected. Overlapping goal candidates also have no deterministic priority because the query has no ordering.

**Impact**

Dashboard goal progress is evaluated against the wrong period for part of each day, with stale or missing goal activation near boundaries.

**Recommended fix**

Define the business timezone explicitly, compute “today” in it, and compare date-only values in the same timezone. If timestamps are involved, convert both sides to a common instant. Add deterministic boundary tests around Tehran midnight and Jalali month rollover, including overlapping goal candidates.

#### M-27 — Opportunity activity timestamps remain stale after reparenting or deletion

**Evidence**

- `extensions/bidar-sales/Hooks/Common/UpdateOpportunityActivity.php:13,32-57` implements only `AfterSave` and updates the current parent's `lastActivityAt` to the save time.
- It does not inspect the fetched previous `parentType`/`parentId`, does not handle `AfterRemove`, and does not query remaining activities.
- `extensions/bidar-sales/Hooks/Opportunity/InitLastActivity.php` initializes missing values only; it does not repair derived activity history.
- `RottenLoader.php:27-33,82-85` uses `lastActivityAt` as an input to rotten-deal calculations.

**Failure scenario**

The newest Note, Call, Meeting, or Task is moved from Opportunity A to Opportunity B. B receives the current time, while A retains a timestamp for an activity it no longer owns. If the newest activity is deleted, its Opportunity is not updated at all. A deal can therefore appear recently active after its latest real activity is gone, or remain apparently stale after reparenting.

**Impact**

Incorrect activity KPIs and rotten-deal classification. The defect persists until some unrelated future save happens to refresh the field.

**Recommended fix**

Track the old parent and recompute both parents' latest activity timestamps after relevant changes. Add an `AfterRemove` path, or derive the value from activity records when needed. Cover reparenting, deleting the latest activity, deleting a non-latest activity, and timezone-aware ordering with ORM-backed tests.

### Low severity

#### L-01 — User-scoped sales goals cannot be created from the UI

**Evidence**

- `apps/web/src/pages/SettingsPage.tsx:63-75` permits `scopeType: 'all' | 'user'`.
- `SettingsPage.tsx:306-313` submits the form directly.
- The goal form at lines 1000-1045 has no user/assignee selector and never changes `scopeType` from `all`.

**Impact**

The UI cannot create the user-scoped goals represented by its own type and backend display.

**Recommended fix**

Add an authorized user selector and submit `scopeType: 'user'` with the selected user ID, or remove the unsupported type from the UI contract.

#### L-02 — Selected-state and focus-management accessibility gaps remain

**Evidence**

- Period buttons in `apps/web/src/pages/ReportsPage.tsx:94-107` and `DashboardPage.tsx:196-210` lack explicit selected/pressed semantics.
- `apps/web/src/components/layout/GlobalSearchBar.tsx:45-49` blurs inputs instead of restoring focus to the opener.
- Multiple Settings dialogs, including `SettingsPage.tsx:1114-1116`, use `role="dialog"` and `aria-modal="true"` without a complete focus trap/restoration pattern or explicit accessible naming.

**Impact**

Keyboard and screen-reader users can lose context or be unable to determine the selected filter.

**Recommended fix**

Use `aria-pressed` or a proper tab pattern, associate dialog titles with `aria-labelledby`, trap focus while open, and restore focus to the triggering control on close.

#### L-03 — VoIP HMAC validation has no replay cache

**Evidence**

`extensions/bidar-iran/Api/PostVoipWebhook.php:48-61` validates a timestamp within 300 seconds and an HMAC, but does not record a nonce or previously accepted signature.

**Impact**

A captured valid request can be replayed during the acceptance window. The endpoint is primarily a read-only lookup, which limits severity.

**Recommended fix**

If the integration threat model requires replay prevention, include a unique event ID in the signed payload and atomically reject duplicates.

#### L-04 — Corrupt API-key expiry values fail open

**Evidence**

`extensions/bidar-sales/Authentication/BidarApiKeyLogin.php:85-92` rejects an expiry only when `strtotime()` returns a valid past timestamp. A non-empty unparseable value is ignored.

**Impact**

A corrupted or manually altered expiry can leave a key without an effective expiration. Normal key creation validates dates, so this is a data-integrity hardening issue rather than a typical remote bypass.

**Recommended fix**

Reject authentication when a configured expiry cannot be parsed.

#### L-05 — Long-lived token storage and weak persisted-session validation increase XSS impact

**Evidence**

- `apps/web/src/features/auth/authStore.ts:30-46` casts parsed local storage directly to `StoredAuth` and checks only truthiness.
- `authStore.ts:49-55` stores the long-lived token in `localStorage`.

**Impact**

Any future XSS can read the token, and malformed persisted data can produce an invalid authenticated UI state. No standalone XSS was identified in this review.

**Recommended fix**

Validate persisted data at runtime, clear malformed entries, and evaluate HttpOnly cookie/session designs where compatible with the deployment. Keep this as defense-in-depth, not a substitute for XSS prevention.

#### L-06 — Docker defaults expose the app and use known passwords

**Evidence**

- `deploy/docker-compose.yml:8-9` publishes application port 8089 on all interfaces.
- `deploy/docker-compose.yml:29-33` supplies known database password fallbacks.
- `deploy/docker-compose.yml:50-55` binds phpMyAdmin to localhost but reuses application credentials.
- `docker-compose.dev.yml` also contains development credentials.

**Impact**

Acceptable for an isolated local demo, risky if the compose file is used as a deployment template without overrides.

**Recommended fix**

Label the stack development-only, bind the app to `127.0.0.1` by default, require secrets without fallback values, and provide a separate production compose configuration.

#### L-07 — Release documentation and verification claims have drifted

**Evidence**

- `README.md:172` says 63 frontend tests; the reviewed suite has 162.
- `README.md:178` says 30 PHP tests and 119 assertions; the reviewed suite has 322 tests and 1,847 assertions.
- Installation guides reference v1.0.0/v1.0.4 while the package is v1.0.5.
- `tests/installer/clean-install-smoke.sh:606-607` says the package is “100% verified”, although the script checks package structure/content rather than performing a database-backed install or live browser/API flow.
- No exact local `v1.0.5` tag was present at review time.

**Impact**

Users overestimate what was tested and can follow stale release instructions.

**Recommended fix**

Generate counts/version references from verified outputs, narrow smoke-test claims to their actual scope, and tag the exact reviewed commit when releasing.

#### L-08 — Iranian postal-code validation rejects valid prefix `2`

**Evidence**

`extensions/bidar-iran/Support/IranValidators.php:68-84` accepts only the first-character class `[13-9]`, excluding `2` from an otherwise ten-digit postal code.

**Impact**

Valid Iranian postal codes beginning with `2` are rejected, blocking affected addresses from passing the application's validation.

**Recommended fix**

Use `/^[1-9][0-9]{9}$/` and add boundary tests for every permitted first digit, especially `1`, `2`, and `9`.

#### L-09 — Campaign recipients ignore the accepted `recipient` phone alias

**Evidence**

- `extensions/bidar-iran/Api/PostSendSms.php:60-63` explicitly accepts and type-checks `recipient` inside each campaign recipient object.
- Lines 90-95 also support `recipient` for a single send.
- `extensions/bidar-iran/Services/SmsCampaignService.php:160-175` reads only `phoneNumber` or `phone` for campaign recipients and returns “Missing phone number” otherwise.

**Impact**

A request matching the endpoint's accepted input contract fails for those recipients instead of dispatching the SMS.

**Recommended fix**

Read the same aliases in both paths, preferably through one shared normalization helper, and add single/campaign contract tests using `recipient`.

#### L-10 — SMS dispatch can succeed without a durable audit record

**Evidence**

- `extensions/bidar-iran/Services/SmsCampaignService.php:90-120` dispatches to the provider before attempting to create the audit record.
- If persistence throws, it keeps the provider-derived `sent` status, leaves the record ID null, and adds `logError` at lines 117-134.
- `sendCampaign()` counts the result as sent solely from `success` at lines 197-204, so the campaign summary does not reflect the missing audit record.

**Impact**

The provider can deliver a message while the application permanently loses its delivery/audit trail. The per-recipient response exposes `logError`, but the aggregate campaign still reports the send as successful and offers no durable retry path.

**Recommended fix**

Persist a pending audit record before dispatch and finalize it afterward, or use a transactional outbox/reconciliation job. Expose audit-write failure separately in aggregate results and provide an idempotent retry/reconciliation mechanism.

## 5. Cross-cutting observations

### Authoritative state is duplicated in the client

The Opportunity amount is the clearest example, but the pattern appears elsewhere: client-side stage mapping, client-side list filtering, and client-side empty fallbacks duplicate server responsibilities. The safer design is for the backend to own invariants and for the client to render authoritative responses and explicit errors.

### Fixed limits are used as if they were complete datasets

The repeated `maxSize=100/200` pattern affects deals, contacts, accounts, leads, activities, products, notes, settings, and line items. These limits may be reasonable performance guards, but without pagination or visible truncation they become correctness bugs.

### Error handling is optimized for a green UI rather than an honest UI

Many catches return empty lists, zero summaries, or no feedback. This makes outages look like business outcomes and weakens tests, because a mock returning an error can still produce a “valid” screen.

### Build success is not equivalent to artifact correctness

The release script has useful ZIP integrity checks, but dependency presence, archive authenticity, installer patch completeness, and clean-clone reproducibility are not all mandatory gates. Test scripts similarly distinguish themselves poorly between “nothing was tested” and “everything passed.”

## 6. Runtime-dependent risks requiring confirmation

These are intentionally not counted as confirmed findings.

### R-01 — Opportunity recalculation has a concurrent read-modify-write race

`RecalculateOpportunityAmount.php:118-170` starts a transaction, reads all items, sums them, and saves the parent without locking the parent Opportunity row. Two concurrent item mutations can both calculate from snapshots that exclude the other’s uncommitted change; the last parent write can win with a stale total.

EspoCRM’s transaction manager does support nested savepoints, so the nested transaction itself is not the defect. A database-backed concurrency test is required to establish the exact interleaving on the supported database.

**Recommended validation:** Run two concurrent item-create/update/delete transactions against the same Opportunity and assert the final parent amount after both commit. Serialize recalculation by locking the parent row before reading items, use atomic deltas, or introduce a per-deal reconciliation queue.

### R-02 — NGINX `/client/` alias plus `try_files` may duplicate the URI prefix

`deploy/nginx.conf.template:43-47` combines:

```nginx
location ^~ /client/ {
    alias /var/www/html/client/;
    try_files $uri =404;
}
```

With prefix aliases, using the full `$uri` in `try_files` can construct a path such as `/var/www/html/client/client/css/...` instead of `/var/www/html/client/css/...`. NGINX was not available locally, so this was not runtime-confirmed.

**Recommended validation:** Request representative `/client/css/...`, `/client/custom/...`, and font/image assets through the actual template. Remove the unnecessary `try_files` or use a correctly mapped filename if the duplication is observed.

### R-03 — Nullable ACL fallbacks should be hardened but are not confirmed bypasses

`PostSendSms.php:38-42,73` and the dashboard fallback paths become less strict if ACL/select-builder injection is unavailable. Standard EspoCRM action construction uses `InjectableFactory`, and constructor dependencies are normally autowired. No reachable production path with a null ACL was established.

**Recommended hardening:** Fail closed when required authorization dependencies are unavailable, and add a container-level test proving the normal action receives them.

## 7. Rejected or qualified candidates

### Omitted explicit FastCGI header mappings do not prove headers are dropped

The NGINX template explicitly maps several custom headers but not every EspoCRM/VoIP header. This was initially suspected to drop `Espo-Authorization-By-Token`, token-creation headers, or VoIP HMAC headers.

That conclusion was rejected. NGINX documents that `fastcgi_pass_request_headers` defaults to `on` and that HTTP request header fields are passed to FastCGI as parameters. Missing explicit `fastcgi_param` lines are therefore not, by themselves, a confirmed defect. Explicit mappings may still improve clarity or portability, and a real NGINX request test would settle deployment-specific behavior.

References:

- [NGINX FastCGI module — fastcgi_pass_request_headers](https://nginx.org/en/docs/http/ngx_http_fastcgi_module.html#fastcgi_pass_request_headers)
- [NGINX core module — alias](https://nginx.org/en/docs/http/ngx_http_core_module.html#alias)

### Ordinary ORM reads automatically exclude soft-deleted records

A late candidate proposed a High finding that deleted line items remained in Opportunity totals because `RecalculateOpportunityAmount` runs after deletion and its item query has no explicit `deleted = false` condition. The same concern was raised for SMS templates, VoIP lookups, pipeline definitions, and demo-seeder reuse.

Those findings were rejected after checking the engine contract. `engine/application/Espo/ORM/QueryComposer/BaseQueryComposer.php:589-607` adds `deleted = false` to ordinary selects unless `withDeleted` is requested. `engine/application/Espo/ORM/Repository/RDBRepository.php:99-128,284-290` and `RDBSelectBuilder.php:99-107` use that ordinary select path for `find()` and `getById()`. The reviewed custom queries do not opt into `withDeleted`.

`BaseMapper.php:1531-1540` does mark an entity deleted before `AfterRemove`, but that does not make it visible to the hook's subsequent ordinary repository query. R-01's concurrent recalculation race remains valid; the proposed soft-deleted-item data-corruption finding does not.

### Raw relationship IDs are not a universal standard-CRUD ACL bypass

The standard engine link checker inspects changed `{link}Id` attributes, resolves the foreign entity, and checks foreign read access at `engine/application/Espo/Core/Record/Access/LinkCheck.php:580-690`. The confirmed M-25 relationship problem is the custom SMS sender's direct `EntityManager::saveEntity()` path, which does not pass through that service-level link check. It should not be generalized into a claim that every standard EspoCRM CRUD write accepts unauthorized raw IDs.

### Parent Opportunity writes in derived-state hooks are not a confirmed unauthorized-field-edit vulnerability

`UpdateOpportunityActivity` and the amount recalculation hook use raw ORM saves, which do not perform record-service edit ACL checks. The observed writes maintain derived `lastActivityAt` and `amount` state, and no harmful unauthorized mutation of unrelated fields was established. This is worth an explicit trust-boundary design note and tests, but it is not counted as a standalone vulnerability.

### Nested transactions are savepoint-aware

The amount recalculation hook starts a transaction inside hooks that may already run in a transaction. EspoCRM’s `TransactionManager` uses savepoints for nested starts, releases them on commit, and rolls back to them on failure. This is not itself a bug.

### The synthetic login defect does not prove production login is broken

The E2E scenario sends the wrong header, but `authStore.ts` sends the correct token-creation header. The defect is in test/monitoring fidelity, not evidence that the SPA handshake fails.

### The current release ZIP is not proven incomplete

The existing v1.0.5 artifact passed structure and clean-install smoke checks, including packaged Jalali files. H-03 concerns the ability of a clean build to produce a different, incomplete artifact.

## 8. Verification performed

| Check | Result |
|---|---|
| Git state before report | Clean `main` at `e36efee` |
| Exact `v1.0.5` tag | Not present locally |
| Release artifact SHA-256 | Computed and recorded above |
| PHPUnit suite | Passed: 322 tests, 1,847 assertions |
| Vitest suite | Passed: 29 files, 162 tests |
| Offline Node E2E suite | Passed: 7 tests in the aggregate offline run |
| Browser/contract spot checks | Previously reported 3 offline contract tests passing; kept distinct from the 7-test aggregate |
| UI-level dry run | 11 screens validated |
| Shell/PHP syntax checks | Passed |
| ZIP structure verification | Passed |
| Clean-install smoke script | Passed for the existing artifact; not a live database/browser install |
| `composer validate --no-check-publish` | Failed: stale lock file |
| Repository-local CI workflow | None found |
| PHP runtime observed | 8.5.11 |
| Node/npm observed | Node 26.13.1 / npm 11.20.0 |
| Late ORM/ACL contract checks | Verified automatic soft-delete filtering, read-loader separation, and standard versus custom link authorization |
| Report structural validation | 40 unique overview/details findings; all line-ranged file citations checked; code fences balanced |

The successful test counts are baseline evidence, not proof that the findings above are covered. Several defects exist precisely because mocks and unit tests do not enforce the production contract.

## 9. Positive controls observed

- **API keys:** 192-bit random keys, SHA-256 storage, `hash_equals`, active/expiry/IP checks, owner validation, and ownership/super-admin authorization in `BidarApiKeyLogin` and `BidarApiKeyService`.
- **CSV export:** entity allowlist, scope/export permission checks, strict record-level select builder, per-record read checks, forbidden-field filtering, bounded export, and formula-injection sanitization.
- **VoIP:** HMAC with `hash_equals`, timestamp window, optional IP allowlist, disabled-integration check, and fail-closed behavior for empty secrets.
- **SMS provider:** HTTPS-only cURL, timeouts, phone normalization, API-key redaction, and provider response validation.
- **Frontend mutations:** Kanban and activities preserve previous state and roll back optimistic updates on failure, even though user-facing error reporting is incomplete in places.
- **URL handling:** `safeExternalUrl()` rejects control characters, protocol-relative URLs, and non-HTTP(S) schemes.
- **Packaging:** final ZIP integrity verification, forbidden-file exclusions, required-path checks, and an existing artifact smoke suite.
- **Browser runner:** `packages/e2e/bin/run-browser-tests.js` enumerates browser specs and propagates child failures correctly.
- **Transactions:** EspoCRM nested transaction handling is savepoint-aware.
- **Soft deletion:** ordinary ORM selects add `deleted = false`, preventing the reviewed hooks and ID lookups from silently reusing deleted records.
- **Standard relationships:** the record-service link checker validates changed raw relationship IDs against foreign entity read access; the SMS exception is its custom direct-ORM path.

## 10. Coverage gaps

1. No executable PHP integration tests currently exercise ORM persistence, hooks, ACL integration, or concurrency.
2. Browser `.spec.js` files are not part of the root aggregate test command.
3. Installer smoke tests validate package contents but do not complete a database-backed installation or live API/browser workflow.
4. The offline authentication mock does not enforce EspoCRM header semantics.
5. Exploratory browser scripts conditionally skip major actions when controls are absent, yet still print scenario success.
6. `consoleErrors` are collected in the exploratory script but not asserted; only `pageErrors` are checked at the end.
7. No clean-clone release job proves that required Composer/Jalali dependencies are bundled without pre-existing local state.
8. No repository-local CI workflow enforces the documented gates.
9. No load, concurrency, abuse/rate-limit, or live NGINX/Apache header test was performed.
10. UI visual thresholds include metadata that the runner does not evaluate.
11. No ORM-backed test proves that raw dashboard hydration and record read loaders produce equivalent rotten-deal values.
12. SMS tests do not establish entity-level template authorization, audit-field immutability, or restricted relationship linking for the custom sender.
13. No test covers Tehran-midnight/Jalali-boundary active-goal selection or activity reparent/delete recomputation.
14. Demo seeding has no transactional rollback test, unrelated-name collision test, or tenant-configuration preservation test.

## 11. Limitations

- No services or containers were started, per the review constraints.
- No live database migration, API request, browser exploit, Apache request, or NGINX request was executed.
- No external writes, publishing, or deployment occurred.
- Generated engine code was inspected only to verify contracts; this is not a full upstream EspoCRM audit.
- No formal dependency CVE scan, SBOM analysis, secret scan, load test, or penetration test was performed.
- Scale-dependent performance findings are based on unbounded query/code paths, not production-volume measurements.
- R-01 and R-02 remain runtime-dependent and require targeted integration/deployment tests.
- Test execution used the locally observed PHP 8.5.11 and Node 26.13.1, not the minimum supported PHP 8.3 runtime.

## 12. Prioritized remediation plan

### P0 — Before the next release

1. **Remove the clickjacking exposure (H-01).** Delete lead-capture framing exemptions or restrict them to exact, genuinely public routes. Verify effective headers through a browser.
2. **Make Opportunity totals server-authoritative (H-02).** Remove the client amount PATCH and add tests for capped lists, stale state, concurrent users, and mutation/refetch failures.
3. **Make clean release builds fail closed (H-03, M-11, M-13, M-14).** Require Composer validation/install, pinned engine checksum, `npm ci`, and a packaged Jalali autoload probe. Build from a clean checkout in CI.
4. **Correct reporting semantics (M-01, M-02).** Use close-date period logic for realized revenue and apply the same resolver to CSV export.
5. **Close SMS authorization gaps (M-24, M-25).** Enforce entity-level template reads, make audit fields server-controlled, and authorize custom Contact/Opportunity links before sending.

### P1 — Next development cycle

1. Repair Kanban/data completeness: pagination, server-side filters, real-stage-only dragging, and rejection of invalid pipeline/stage combinations (M-03 through M-05).
2. Replace silent empty fallbacks with explicit error states and make global-search deep links functional (M-06, M-07).
3. Implement or remove public lead capture (M-08).
4. Bound dashboard work, fix rotten/goal/activity semantics, and move SMS campaigns to a rate-limited asynchronous job model with durable auditing (M-09, M-10, M-23, M-26, M-27).
5. Make development setup and installer patching deterministic and verifiable; isolate demo seeding in a transactional, explicitly targeted workflow (M-12, M-15).
6. Correct the E2E handshake, remove the SSH-only Docker dependency, and add integration/browser/release gates with repository CI (M-16 through M-19).
7. Replace stale installation instructions and misleading Settings statuses (M-20, M-21).
8. Add brand-asset containment checks (M-22).

### P2 — Hardening and cleanup

1. Add user-scoped goal selection or remove the unsupported UI type (L-01).
2. Complete selected-state, dialog naming, focus trap, and focus restoration (L-02).
3. Add VoIP replay protection if required by the integration threat model (L-03).
4. Fail closed on corrupt API-key expiry and malformed persisted sessions (L-04, L-05).
5. Separate development and production Docker defaults (L-06).
6. Refresh documentation, test counts, release tags, and smoke-test claims (L-07).
7. Accept all valid Iranian postal-code prefixes and align single/campaign SMS phone aliases (L-08, L-09).
8. Add durable SMS audit retry/reconciliation for provider-success/persistence-failure paths (L-10).
9. Run the targeted database concurrency and real NGINX asset/header tests for R-01 and R-02.

## 13. Suggested release acceptance gate

A release should not be considered verified until all of the following are true:

- Clean checkout; no reused `vendor/`, `engine/`, `node_modules/`, or `dist/` state.
- Composer lock validates and required production dependencies are installed from it.
- Engine digest is pinned and verified.
- `npm ci` and the frontend typecheck/tests pass.
- PHP unit and real integration suites pass.
- Offline contract tests and live browser tests are reported separately and both pass.
- Installer smoke and database-backed installation smoke pass.
- Release ZIP is built, checksummed, structurally verified, and probed for required runtime classes.
- Effective Apache/NGINX security headers are tested on normal, suffix, and descendant paths.
- Opportunity totals survive more-than-100-item, concurrent-edit, and failure-path tests.
- Report dashboard/export period boundaries match explicit business rules.
- ORM-backed tests prove rotten counts, reparent/delete activity timestamps, and Tehran-local active-goal selection.
- SMS ACL tests prove restricted templates cannot be selected and audit fields/relationships cannot be forged.
- Provider-success/audit-write-failure tests produce a durable reconciliation path rather than an untracked delivered message.
