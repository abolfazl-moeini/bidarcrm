# Implementation Verification — First Remediation Batch (2026-11-29)

**Reviewed range:** `e36efee..e7181b4` (8 commits)
**Plan:** [`implementation-plan-2026-11-29.md`](implementation-plan-2026-11-29.md)
**Review:** [`code-review-2026-11-28.md`](code-review-2026-11-28.md)
**Verification:** [`code-review-2026-11-28-verification.md`](code-review-2026-11-28-verification.md)

## 1. Scope actually implemented

Only the first recommended batch is present in `main`:

| Task | Finding | Commit | Status |
|---|---|---|---|
| FIX-01 | H-01 framing exemptions | `d06835d` | Pass |
| FIX-02 | H-02 client amount writes | `ff3d4e2` | Pass |
| FIX-03a | M-14 Composer lock | `7025594` | Pass |
| FIX-03b | H-03/M-11 release fail-closed | `b56575d` | Pass after one fix |
| FIX-03c | M-13 `npm ci` | `e14e289` | Pass |
| FIX-04 | M-24 template entity ACL | `569ba89` | Pass |
| FIX-05 | M-25a/M-25b SMS audit/relations | `0888822` | Pass (see residual note) |
| FIX-06 | M-02 export period | `e7181b4` | Pass |

**Not implemented:** FIX-07 through FIX-41. The working tree contains only the
8 commits above; there are no pending uncommitted code changes besides this
documentation and the verification/plan docs.

## 2. Verification commands and results

| Check | Result |
|---|---|
| PHP unit suite | **328 tests, 1,880 assertions — pass** |
| Frontend suite + typecheck | **30 files, 164 tests — pass** |
| Offline E2E | **7 tests — pass** |
| Root `npm run test:all` | Pass (PHP + web + offline E2E) |
| UI-level dry run | 11 screen definitions validated |
| `composer validate --strict` | **exit 0** |
| `bash -n scripts/build-release.sh` | pass |
| `bash scripts/build-release.sh` | **pass**, `dist/bidar-crm-v1.0.5.zip` built (~37 MB) |
| Packaged runtime probe | `Morilog\Jalali\Jalalian`, `Assert\Assertion`, `jdate` all load |
| Built `.htaccess` files | `X-Frame-Options: SAMEORIGIN`, no lead-capture exemption |
| `grep -R "frame-ancestors\|lead-capture" deploy/` | no matches |
| `grep -R "syncOpportunityAmount" apps/web/src` | no matches |
| New artifact SHA-256 | `2377c2481d1c3f208e766ebb3c4aa27e49a8842799fff500072207de70b0873e` |

## 3. Fix applied during verification

### Release build removed developer dependencies

**Problem:** FIX-03b ran `composer install --no-dev` in the repository root. This
successfully made the build fail-closed, but it also removed `phpunit/phpunit`
from `vendor/`. A developer running `npm run build:release` could no longer run
the PHP test suite until `composer install` was run again.

**Fix:** `scripts/build-release.sh` now installs the release-only dependencies into
a separate cached tree:

```bash
RELEASE_VENDOR_DIR="${CACHE_DIR}/release-vendor"
COMPOSER_VENDOR_DIR="${RELEASE_VENDOR_DIR}" \
    composer install --working-dir="${ROOT_DIR}" --no-dev --prefer-dist --no-interaction
```

The Jalali/Carbon/Assert bundling now copies from `${RELEASE_VENDOR_DIR}`, not
`${ROOT_DIR}/vendor`. The Composer commands also use `--working-dir="${ROOT_DIR}"`
so the script no longer depends on the caller’s current directory.

**Proof:**
- `phpunit` was present before the build and still present after the build.
- The rebuilt ZIP still passes the packaged Jalali/Assert/`jdate` probe.
- `composer validate --strict` remains green.

## 4. Task-by-task review notes

### FIX-01 — framing exemptions
- Both Apache templates now set `X-Frame-Options: SAMEORIGIN` unconditionally in
  the first `mod_headers` block.
- The NGINX lead-capture regex and unbounded prefix locations are gone.
- No `frame-ancestors *` or lead-capture exemption remains in `deploy/`.

### FIX-02 — client amount writes
- `DealItemsPanel` no longer has `onAmountChange` or `syncOpportunityAmount`.
- Create and delete invalidate the item list, deal detail, deal list, and dashboard.
- `DealDetailPage` no longer passes an amount callback.
- The new `DealItemsPanel.test.tsx` asserts `apiClient.patch` is never called for
  add/delete and that deal queries are invalidated.

### FIX-03a — Composer lock
- `version` removed from `composer.json`; lock content hash refreshed.
- `composer validate --strict` exits 0.

### FIX-03b — release fail-closed
- Required engine checksum added in `engine.sha256` (10.1.4 archive).
- Build requires the checksum, runs Composer validation/install, hard-fails on
  missing `morilog/jalali`/`beberlei/assert`, and probes the packaged autoloader.
- Verified the build succeeds and the artifact loads Jalali/Assert/`jdate`.
- Fixed the dev-dependency side effect described in section 3.

### FIX-03c — lockfile install
- Build uses `npm ci` unconditionally; no `npm install` fallback.

### FIX-04 — template entity ACL
- `SmsCampaignService::getTemplateEntity()` resolves the template and excludes
  inactive records.
- `PostSendSms` now calls `checkEntityRead()` on the actual template before using
  its body; null ACL fails closed for template use.
- Tests cover allowed and denied templates and assert the denied body is never
  dispatched.

### FIX-05 — SMS audit/relationships
- `BidarSmsMessage` audit fields are `readOnly`.
- `PostSendSms` validates `contactId`/`opportunityId` read access for both single
  sends and every campaign recipient before dispatch.
- Tests cover read-only metadata, denied Contact, and allowed Contact.

**Residual note:** `status` still has a default of `sent`. A user with
`BidarSmsMessage` create permission can still create an otherwise-empty record
whose status defaults to `sent`. This is much narrower than the original finding
(arbitrary body/provider/relationships are blocked), but a `BeforeSave` guard or a
non-`sent` default would close it completely. Track under FIX-05 follow-up or
FIX-36.

### FIX-06 — export period
- `PeriodResolver` extracted from `GetDashboardSummary`; dashboard delegates to it.
- Export reads `period`/`jalaliPeriod`, applies `createdAt` bounds for
  `Opportunity`, orders deterministically, fetches `MAX + 1`, slices, and sets
  `X-Bidar-Export-Truncated: true`.
- Tests cover period bounds and truncation.
- The dashboard semantics are still `createdAt`-based; FIX-07 remains the
  close-date/creation-date correction.

## 5. Residual risks / next work

1. **FIX-07..FIX-41 are not implemented.** The highest-value remaining items are
   FIX-07 (period semantics), FIX-09 (fake Kanban stages), FIX-11 (silent empty
   states), FIX-12 (deep links), FIX-23 (Settings statuses), FIX-25 (rotten
   counters), FIX-31/32/34/35 (small hardening), and FIX-39 (Playwright).
2. **FIX-37 (fail-closed null ACL) is not implemented.** `PostSendSms` still
   allows non-template sends when `$acl` is null; the new relationship checks do
   fail closed, but the top-level permission check does not.
3. **M-25a residual:** the `sent` default noted above.
4. **Dev dependency advisories (S-02) remain.** Production audits are clean;
   FIX-40 is a major Vitest upgrade.
5. **The build now writes `.cache/release-vendor`.** It is ignored by Git and
   recreated per build; it is not packaged.
