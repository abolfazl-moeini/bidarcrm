# BidarCRM Design System — Single Source of Truth (UX Overhaul 2026-12-04)

Only Tailwind **3.4.15** syntax is allowed (`@theme` / `@import "tailwindcss"` are forbidden).

## Tokens (`apps/web/src/styles/tokens.css`)
Three layers: primitive palette → semantic (`--bg-canvas`, `--bg-surface`, `--bg-subtle`,
`--bg-input`, `--border-default`, `--text-primary`, `--text-secondary`, `--accent-primary`)
→ component usage via Tailwind classes + `dark:` variants.
Dark canvas: `#090d16` / sidebar `#020617` / card `#1e293b`.
Light canvas: `#F4F6F8`.

## Density
- `modern` → `data-density="comfortable"`, grouped sidebar, progressive disclosure.
- `classic` → `data-density="compact"`, flat familiar nav for Didar migrants.
- Stored in `bidar_ui_mode`, set on `<html data-ui-mode>`.

## Rules
- RTL first, logical properties (`margin-inline`, `inset-inline`) where direction matters.
- Jalali via `lib/jalali.ts` (`Asia/Tehran`), money via `lib/currency.ts` (Persian digits in UI).
- Forms use `components/common/forms.tsx` (`FormInput/Select/Textarea`) — no raw inputs in themed pages.
- Dialogs use `components/common/ModalPortal.tsx` (body portal, `m-0`, Escape, scroll-lock, focus trap).
- Header menus use `components/common/HeaderDropdown.tsx` (explicit light/dark text, outside-click + Escape).
- Actions use `ActionToastProvider` (8s, pause on hover/focus, one Undo + one next-step).
- Empty states use `EmptyState` (one hint sentence + one primary CTA).
- Tours use `GuidedTourOverlay` (≤4 steps, <45s, skips missing targets, role-based).
- First-run sales tour (`dashboard → deals → quick-add → contacts`) once per
  browser (`bidar_tour_seen`), plus per-page `؟` help in the header.
- Lead-convert undo: 8s delayed-commit pending toast (pre-commit Undo cancels
  the timer, no request is sent). After commit, the success toast's Undo calls
  `POST /BidarLead/undoConvert`, which restores the lead to `New` and soft-deletes
  untouched records created by that conversion inside a 600s window; touched or
  progressed records return `409` and are kept.
- Kanban modern: `KanbanFilterChips` (per-chip clear) + `KanbanAdvancedFilterDrawer`
  (body portal, Escape/backdrop close) hosting the AND/OR builder.
- Dirty-check (`useDirtyGuard` + `DirtyConfirm`) on lead/activity modals:
  pristine closes at once, dirty asks «بستن بدون ذخیره / ادامه ویرایش».
- `Ctrl/Cmd+Enter` submits from description/note textareas
  (lead, activity, QuickLogBar).
