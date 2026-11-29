# Verification — BidarCRM Code Reviews (2026-11-28 and 2026-11-29)

> **Two reports exist:**
> - `docs/reviews/code-review-2026-11-28.md` — the complete 40-finding catalog.
> - `docs/reviews/code-review-2026-11-29.md` — a later, still incomplete draft
>   (sections 4–9 and 11–12 are marked “to be completed”). It re-confirms the
>   same high-level findings and adds dependency-audit evidence.
>
> This verification uses the **complete 2026-11-28 catalog** as the finding source
> and incorporates the **2026-11-29 audit addendum**. Both refer to commit
> `e36efee`.

## 1. Verdict

All **40 confirmed findings** in the complete catalog are supported by the current
source tree. No confirmed finding was found to be a false positive.

The later 2026-11-29 draft does not add a new application-code finding, but it does
add valid **development supply-chain** evidence:

- `npm --prefix apps/web audit --omit=dev` — 0 vulnerabilities (production clean).
- `composer audit --locked` — no advisories.
- `npm --prefix apps/web audit` — 6 advisories (2 critical, 1 high, 3 moderate)
  in the development test stack (`vitest` 2.1.9 and its nested `vite` 5.4.21 /
  `tinypool` / `esbuild`).
- `npm --prefix packages/e2e audit --omit=dev` — 1 high advisory:
  `playwright` 1.50.0 (`GHSA-7mvr-c777-76hp`), fixed in `>=1.55.1`.

The remediation plan in section 12 of the 2026-11-28 report is broadly correct, but
it needs the corrections listed in section 3 below before it can be handed to a
low-cost coding model.

## 2. Verification performed

| Check | Result |
|---|---|
| Source files cited by each finding | Re-opened and traced |
| Engine contracts used by the report (ORM hydration, read loaders, ACL, hooks, transactions) | Re-checked in `engine/` |
| PHP unit suite | `322 tests, 1847 assertions` — pass |
| Frontend suite | `29 files, 162 tests` — pass |
| Offline E2E suite | `7 tests` — pass |
| `composer validate --strict` | exit `2` — stale lock file (M-14 confirmed) |
| `composer audit --locked` | 0 advisories |
| `npm --prefix apps/web audit --omit=dev` | 0 advisories |
| `npm --prefix apps/web audit` | 6 advisories in dev tooling (2 critical / 1 high / 3 moderate) |
| `npm --prefix packages/e2e audit --omit=dev` | 1 high advisory (`playwright` 1.50.0) |
| Repository CI | no `.github/workflows/` (M-16 confirmed) |
| Build/checksum state | `engine.sha256` absent; build script checksum optional (M-11 confirmed) |
| Cached engine archive | `0beeacbd3f0d6bf591038f8e6edf5b976fcb4a89dfae2c58df64f1a0672478ab` (`EspoCRM-10.1.4.zip`) |

## 3. Corrections to the remediation plan

These are the only plan changes. Items 1–9 correct the remediation plan; item 10
adds the two supply-chain findings from the later draft.

1. **R-01 and R-02 are not confirmed findings.**
   They are correctly listed under “runtime-dependent risks” in the report.
   Remove them from the confirmed remediation set. Keep them as validation tasks
   that require a database/NGINX environment. A low-cost model must not “fix” them
   by guessing.

2. **M-22 (brand asset path) should be downgraded from Medium to Low.**
   The path resolution defect is real, but the input is the repository’s own
   `config/brand.config.json`, not a runtime user input. This is build-time
   hardening, not a remotely reachable vulnerability. Keep the fix; do not
   schedule it as a security release blocker.

3. **M-25 should be split into two tasks.**
   - **M-25a:** audit fields are writable/forgeable (`BidarSmsMessage` entity defs).
   - **M-25b:** custom send path does not authorize the supplied Contact/Opportunity
     relationship IDs.
   They have different fixes and different tests.

4. **L-07 should be merged into M-20.**
   Both are documentation/release-claim drift. One documentation task should own
   versions, test counts, tag, and smoke-test wording.

5. **M-08 needs a product decision before assignment.**
   “Implement public lead capture” and “remove the advertised feature” are both
   valid. The first is a new public endpoint with abuse protection and ACL design;
   the second is a small UI/delete task. Do not give this to a low-cost model until
   the direction is chosen.

6. **M-01 and M-09 are valid but are not cheap-model tasks in full.**
   - M-01 requires explicit metric semantics (close date vs. creation date vs.
     period snapshot) and touches several dashboard metrics.
   - M-09 requires SQL aggregation/query redesign.
   Provide a design decision and tests before implementation. Do not let a
   low-cost model “just change the filter” and call it fixed.

7. **The report’s M-06 scope is slightly broader than the code.**
   `DashboardPage` already renders a full error state for the summary request.
   The silent-empty cases are the users/activities side queries, plus the other
   files listed. The finding remains valid; the implementation task should only
   touch the actual silent catches.

8. **The report’s test counts are correct for this working tree.**
   `README.md` still says 63 frontend tests and 30 PHP tests; the current suites
   are 162 and 322 respectively (L-07 confirmed).

9. **The 2026-11-29 draft is not a complete catalog.**
   Do not use its empty “confirmed findings” sections as a second list. Use the
   2026-11-28 catalog plus the two supply-chain findings below. If the draft is
   completed later, re-reconcile it.

10. **Add two supply-chain findings (from the 2026-11-29 audit evidence).**
    - **S-01 (Medium):** `packages/e2e` pins `playwright@1.50.0`, which has a
      high-severity browser-download integrity advisory; fixed in `>=1.55.1`.
      This is a direct dependency, so the fix is cheap once the unused
      `@wpdev/monitor-core` git dependency is removed.
    - **S-02 (Medium):** the frontend development test stack (`vitest` 2.1.9 and
      its nested `vite`/`tinypool`/`esbuild`) has 6 advisories, including two
      critical. Production dependencies are clean. The fix is a **major** Vitest
      upgrade (the audit suggests `vitest@5.1.2`), so it is not a low-cost-model
      task.

## 4. Finding-by-finding status

Status legend: **Valid** = reproduced from current source; **Valid (qualified)** =
real but severity/scope corrected above.

| ID | Status | Verification note |
|---|---|---|
| H-01 | Valid | NGINX regex + unbounded `^~ /app/lead-capture`; Apache conditional header; no `/lead-capture` SPA route. |
| H-02 | Valid | `DealItemsPanel` PATCHes `/Opportunity/{id}` after create/delete; backend hook is authoritative. |
| H-03 | Valid | Jalali/Carbon/Assert bundling is conditional on root `vendor/`; no Composer install in release script. |
| M-01 | Valid (qualified) | Dashboard filters `createdAt`; won/lost and goal metrics use `closeDate`. Design task. |
| M-02 | Valid | Export action reads only `entityType`; `period` is ignored; 10k limit has no truncation signal. |
| M-03 | Valid | Fixed `maxSize=200/100` queries; filtered loaded counts are labelled as totals. |
| M-04 | Valid | `DEFAULT_PIPELINE_STAGES` fabricates `stage-1..3` after stage fetch failure. |
| M-05 | Valid | Pipeline-only changes do not reconcile stage fields; unknown/cross-pipeline IDs are not rejected. |
| M-06 | Valid (qualified) | Silent catches exist in DealItemsPanel, Kanban stages, Dashboard users/activities, Activities calls/meetings, search, Reports zeros. Summary error itself is handled. |
| M-07 | Valid | `normalizePath` strips query; Contacts/Accounts/Leads never read `id`/`search`. |
| M-08 | Valid (decision) | Settings advertises `/lead-capture`; App has no route; unauthenticated visitors see login. |
| M-09 | Valid (qualified) | Dashboard uses unbounded `find()` for stages, deals, overdue tasks, held calls/meetings. |
| M-10 | Valid | Campaign loop dispatches synchronously; no cap/queue/idempotency. |
| M-11 | Valid | Engine checksum is optional; no tracked `engine.sha256`. |
| M-12 | Valid | `dev-setup.sh` treats either sentinel as complete; no version/digest check. |
| M-13 | Valid | `npm ci || npm install` only when `node_modules` is absent; existing trees reused. |
| M-14 | Valid | `composer validate --strict` exits 2; lock out of date. |
| M-15 | Valid (split) | Demo checkbox checked by default; `.always()` advances; seed not transactional; name-based reuse; global config overwrite; fixed monthly goal dates. |
| M-16 | Valid | `test:all` excludes browser/installer/release/UI; integration dirs contain only `.gitkeep`; no repo CI. |
| M-17 | Valid | E2E login sends `Espo-Authorization-By-Token: true` for a password handshake. |
| M-18 | Valid | `package-lock.json` resolves `@wpdev/monitor-core` via `git+ssh`; Dockerfile has no SSH key; package unused. |
| M-19 | Valid | Absolute macOS default CLI path; invalid `BASE_URL` fallback; empty filter exits 0; missing refs skipped; Delta-E metadata unused. |
| M-20 | Valid (merge L-07) | TL;DR still v1.0.0/ARM64/root passwords/external network; shared-host guide v1.0.4. |
| M-21 | Valid | Settings hard-codes “فعال” for API keys and SMS templates; ignores `isActive`. |
| M-22 | Valid (qualified: Low) | `resolveAssetPath` accepts absolute/traversal paths; copies into public release. |
| M-23 | Valid | `isRotten`/`daysSinceLastActivity` are `notStorable`; loader runs on record reads, not raw repository `find()`. |
| M-24 | Valid | Template selection checks only scope read; `getTemplateBody` has no entity read check. |
| M-25 | Valid (split) | Audit fields writable; status defaults to `sent`; direct ORM save trusts Contact/Opportunity IDs. |
| M-26 | Valid | `$today` is UTC; goal dates are Tehran-local Jalali boundaries; no deterministic candidate order. |
| M-27 | Valid | `UpdateOpportunityActivity` only handles `AfterSave` for the current parent; no old-parent/remove recomputation. |
| L-01 | Valid | Goal form can set `scopeType: 'user'` in state, but has no user selector and always submits `all`. |
| L-02 | Valid | Period buttons lack `aria-pressed`; search blurs instead of restoring focus; dialogs lack full focus handling/naming. |
| L-03 | Valid | HMAC timestamp window, no nonce/replay cache. |
| L-04 | Valid | Unparseable `expiresAt` is ignored; corrupt expiry fails open. |
| L-05 | Valid | Persisted auth is cast/truthiness-checked only; token in `localStorage`. |
| L-06 | Valid | App published on all interfaces; DB password fallbacks; dev compose known credentials. |
| L-07 | Valid (merge into M-20) | README counts and installer guide versions stale; smoke script overclaims. |
| L-08 | Valid | Postal regex `^[13-9]` excludes prefix `2`. |
| L-09 | Valid | Campaign recipient reader ignores the accepted `recipient` alias. |
| L-10 | Valid | Provider dispatch happens before audit persistence; aggregate still reports sent if audit write fails. |
| S-01 | Valid (new) | `playwright@1.50.0` in `packages/e2e`; high advisory `GHSA-7mvr-c777-76hp`; fix `>=1.55.1`. |
| S-02 | Valid (new) | `vitest@2.1.9` dev stack: 6 advisories (2 critical); production deps clean; fix is a major upgrade. |

## 5. Positive controls that remain true

The report’s positive controls were also re-checked and remain accurate:
API key hashing/`hash_equals`/owner checks, CSV allowlist + ACL + formula
sanitization, VoIP HMAC fail-closed behavior, SMS HTTPS/timeouts/redaction,
optimistic rollback, safe external URL handling, ZIP integrity checks, and
EspoCRM savepoint-aware nested transactions.

## 6. What this means for the remediation plan

- **Do not remove any finding as “invalid”.**
- **Do not assign R-01, R-02, M-01, M-09, M-10 (queue/rate-limit part),
  M-15 (reuse/rollover part), L-03, L-10, S-02, or the full M-02/M-07 design to a
  low-cost model without a written decision.**
- **S-01 is cheap** after the unused `@wpdev/monitor-core` git dependency is
  removed: upgrade Playwright and regenerate the lockfile.
- The companion file
  [`implementation-plan-2026-11-29.md`](implementation-plan-2026-11-29.md)
  contains the task decomposition, tags, dependencies, and per-task verification.
  It includes the S-01/S-02 tasks (FIX-39/FIX-40) and the optional bundle-size
  task (FIX-41).
