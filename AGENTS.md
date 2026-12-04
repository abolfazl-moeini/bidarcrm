# AGENTS.md — BidarCRM

Operating contract for coding agents working in this repository.
Follow it together with the user's request; when they conflict, ask before
doing something hard to reverse.

## 1. What this project is

BidarCRM is a Persian-first, RTL B2B CRM. The product UI is Persian; code,
identifiers, tests, and commit messages are English.

- **Backend:** EspoCRM 10.1.4, frozen in `engine/` (git-ignored). Never edit
  `engine/` directly; implement through first-party extensions.
- **First-party backend modules:**
  - `extensions/bidar-sales/` — pipelines, deals, invoices, payments,
    reservations, surveys, web forms, imports/exports, dashboards.
  - `extensions/bidar-iran/` — Iran localization, Jalali dates, SMS, VoIP.
  - `extensions/bidar-brand/`, `extensions/bidar-theme/` — branding and the
    classic admin theme.
- **Frontend:** `apps/web/` — React 19, TypeScript, Vite 6, Tailwind CSS
  **3.4.15** (not v4), TanStack Query 5, Vitest + Testing Library.
- **WordPress connector:** `integrations/wordpress/bidar-connect/`.
- **E2E:** `packages/e2e/` (Node test + Playwright) and
  `packages/lydian-e2e/` (Gherkin runner with an external checkout dependency).
- **Product version:** `1.0.5` (`package.json`, `apps/web/package.json`).

## 2. Repository map

| Path | Purpose |
|---|---|
| `apps/web/src/` | Headless SPA source (`pages/`, `features/`, `components/`, `lib/`) |
| `apps/web/src/test/` | Vitest tests |
| `extensions/bidar-sales/` | Sales module (PHP, PSR-4 `Espo\Modules\BidarSales\`) |
| `extensions/bidar-iran/` | Iran module (PHP, PSR-4 `Espo\Modules\BidarIran\`) |
| `extensions/phpunit.xml` | PHPUnit configuration |
| `packages/e2e/` | Offline E2E and monitor suite |
| `packages/lydian-e2e/` | Browser feature suite; its `node_modules` is an external symlink |
| `scripts/demo-up.sh` | One-command local demo (Docker, seed, smoke checks) |
| `scripts/build-release.sh` | Shared-host release ZIP builder |
| `tests/installer/` | ZIP and clean-install smoke checks |
| `deploy/` | Apache/NGINX and container deployment templates |
| `docs/` | Product, install, demo, API, plan, and review documents |

## 3. Commands

Run the smallest sufficient gate, then the full relevant gate.

| Task | Command |
|---|---|
| Backend unit tests | `npm run test:unit` |
| Backend integration suite | `npm run test:integration` (currently no tests — see review R21) |
| Frontend typecheck + tests | `npm --prefix apps/web run test:ci` |
| Frontend tests only | `npm run test:web` |
| Offline E2E | `npm run test:e2e` |
| Configured all-in-one | `npm run test:all` (omits PHP integration and Lydian browser proof) |
| Frontend build | `npm run build:web` |
| Release ZIP | `npm run build:release` |
| Demo | `bash scripts/demo-up.sh` (`--verify`, `--reset`, `--open`) |
| ZIP structure check | `bash tests/installer/verify-zip-structure.sh <zip>` |
| Clean-install smoke | `bash tests/installer/clean-install-smoke.sh <zip>` |

Demo status and credentials are documented in `docs/DEMO_REPORT_FA.md`; the
presentation script is in `docs/DEMO_FA.md`.

## 4. Backend rules

- Use PHP 8.3+ syntax and `declare(strict_types=1);`.
- Keep PSR-4 paths: classes live directly under the module root
  (`Api/`, `Hooks/`, `Services/`, `Support/`, `Controllers/`, `Jobs/`).
- API actions implement `Espo\Core\Api\Action` with
  `process(Request $request): Response`; register the route in
  `Resources/routes.json`.
- Constructor-inject `EntityManager`, `Acl`, and `User`; return responses via
  `ResponseComposer`. Use `->setStatus(201)` for created resources —
  `ResponseComposer::json()` takes only the payload.
- Put metadata in `Resources/metadata/{entityDefs,scopes,routes,i18n}`. Hooks
  implement `BeforeSave`/`AfterSave` with the Espo signatures.
- Do not edit `engine/`, `vendor/`, `build/`, or `dist/`.
- Keep API response contracts stable. Additive fields are preferred; document
  breaking changes.
- Add an `assignedUser`/`assignedUserId` link when enabling ACL `own` on an
  entity. ACL `own` without an owner field matches nothing.
- Child records inherit the parent's owner. For parent-authorized aggregates
  (for example an invoice built from a deal's line items), authorize on the
  parent and do not require item-level ACL.
- Persist money with an explicit currency; do not silently assume IRT for a
  non-IRT amount.
- Background jobs and external providers must be idempotent where practical;
  never claim a send/payment succeeded before its state is persisted.

## 5. Frontend rules

- Use the shared API client in `apps/web/src/lib/api-client.ts` and TanStack
  Query; do not hand-roll fetch/auth headers.
- Tailwind **3.4.15** only. Do not add v4 syntax (`@theme`,
  `@import "tailwindcss"`).
- The UI is RTL by default. Use logical CSS properties (`margin-inline`,
  `inset-inline`) where direction matters.
- Format dates with `apps/web/src/lib/jalali.ts` and money with
  `apps/web/src/lib/currency.ts`. UI digits are Persian; IDs, URLs, and code
  stay Latin.
- Keep user-facing copy Persian and natural. Use «کاریز» for pipeline,
  «معامله» for deal, and «سرنخ» for lead. Never use «خط لوله».
- Keep `Resources/i18n/fa_IR/*.json` in sync when adding labels.
- Prefer accessible native controls; every input needs a programmatic label.

## 6. Testing and verification

- Behavior changes need a regression test: write the failing test first, then
  the minimal implementation.
- Backend tests: `extensions/bidar-sales/tests/Unit/`,
  `extensions/bidar-iran/tests/Unit/` (PHPUnit 11).
- Frontend tests: `apps/web/src/test/` (Vitest + Testing Library).
- Do not claim a suite is green from a filtered run that executed zero tests.
  Check the reported test count, not only the exit code.
- The PHP integration suite currently executes no tests; do not cite it as
  transaction/concurrency evidence.
- For the live demo, use `bash scripts/demo-up.sh --verify` and API smoke
  checks. The demo is local state; use `--reset` only when the user agrees to
  discard its data.
- `packages/lydian-e2e` depends on an external Lydian checkout; it is not a
  clean-checkout gate. See review R21.

## 7. Security and data rules

- Authorize every API action; never trust a client-supplied record ID, amount,
  owner, or role.
- Enforce ACL for record reads, creates, edits, deletes, fields, and links.
  Import/export paths must apply the same field-level rules as native Espo
  writes (review R06/R13).
- Treat payment, SMS, reservation, invitation, and survey state transitions as
  concurrency-sensitive. Do not claim exactly-once behavior without a
  serialized state transition and a test.
- Never commit secrets, `.env` files, provider credentials, local databases, or
  customer data. Demo credentials in demo docs/scripts are intentional.
- Preserve existing user data. Prefer additive schema changes and document
  migration/rollback.

## 8. Git rules

- Use conventional commits: `feat(scope):`, `fix(scope):`, `docs:`, `test:`,
  `chore:`.
- Do not commit `engine/`, `vendor/`, `node_modules/`, `build/`, `dist/`,
  `.cache/`, `.ui-level/`, `.phpunit.cache/`, or `.workbuddy-ai/`.
- Do not commit or push unless the user asks. When asked, stage only the
  intended scope and report what was left untouched.
- Treat unfamiliar modified/untracked files as user work. Investigate before
  deleting, overwriting, or including them in a commit.

## 9. Current status (2026-12-02)

- The demo checkpoint is committed and pushed. The demo runs from
  `bash scripts/demo-up.sh` at `http://127.0.0.1:18089/app/`.
- **Release is on hold.** The active review is
  `docs/reviews/code-review-and-fix-plan-2026-12-02.md`. Its P1 findings
  R01–R09 (currency loss, payment/booking races, invoice numbering, SMS
  dispatch, import ACL, single-use tokens, offline leads, false-green
  verification) are release blockers until fixed and exercised.
- Baseline tests at this checkpoint: **519 PHPUnit tests / 2718 assertions**
  and **392 Vitest tests**. These are lower-level tests; they do not replace
  the missing concurrency, provider, installer, and browser evidence.
- Recent fix: sales proforma creation is authorized by the parent opportunity;
  deal items carry an owner; a successful create returns `201`.
- The active product plan is
  `docs/plans/didar-gap-features-implementation-plan.md`; the API/WordPress
  plan is `docs/plans/bidar-api-key-and-wp-driver-mvp.md`.

## 10. Documentation map

| Document | Use |
|---|---|
| `README.md` | Product overview, architecture, deployment |
| `CHANGELOG.md` | Release history |
| `docs/API.md` | API contracts |
| `docs/DEMO_FA.md` | Demo scenario and talk track |
| `docs/DEMO_REPORT_FA.md` | Demo verification report and credentials |
| `docs/INSTALL_TLDR.md` | Quick install |
| `docs/INSTALL_SHARED_HOSTING_FA.md` | Detailed shared-host install |
| `docs/USER_MANUAL_FA.md` | End-user manual |
| `docs/connectors/wordpress.md` | WordPress connector |
| `docs/plans/didar-gap-features-implementation-plan.md` | Current feature plan |
| `docs/plans/bidar-api-key-and-wp-driver-mvp.md` | API key / WordPress plan |
| `docs/reviews/code-review-and-fix-plan-2026-12-02.md` | Active review and release blockers |
| `docs/reviews/implementation-plan-2026-11-29.md` | Historical remediation context |
| `docs/reviews/implementation-verification-2026-11-29.md` | Historical verification context |

Superseded review passes and old roadmap plans were removed on 2026-12-02; use
Git history if an old document is needed.

## Release & Testing Invariants (Fail-Closed)
1. **Four-Layer Separation:** Maintain `test:fast` (pure domain logic), `test:contract` (public input to real output/DB without mocking internal boundaries), `test:e2e` (critical Golden Paths on real runtime), and `release:gate` (clean-room verification of the exact packaged artifact).
2. **Version Bump Before Build-Once Gate:** Synchronize SemVer across all version files FIRST, build the release artifact ONCE, run `release:gate` against that exact artifact (verifying `artifact_digest` and `running_build_id`), and publish that exact artifact without rebuilding.
3. **Fail-Closed Release Gate:** In `release:gate` and `--strict` CI/ASF stages, zero tests collected, missing required scenario IDs, `skip`, `blocked`, or `coverage_gap` MUST fail the release.
4. **No Local-Source Consumer Coupling:** Consumer repos must test against packaged/versioned artifacts of internal tools (`lydian`, `ui-level`, `figcp`, `asf-v6`), never absolute local `src/` paths.
5. **Break the Review Echo Chamber:** Every bug fix or boundary change requires a behavior-level test that failed for the expected reason before the fix (Red-Green) and maps to a concrete scenario ID in review.
