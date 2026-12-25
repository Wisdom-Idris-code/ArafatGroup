# Project_Brain Recovery Review

**Date:** 2026-12-25
**Reviewed file:** `Project_Brain_Reconstructed.md` (762 lines)
**Sources checked:** Git commit `d945f0a`, conversation history (stored `read_files` result, lines 1-699 of 1330), current repository (migrations, services, controllers, config, vercel.json, docs).

## 1. Scope and method

This review checks the reconstructed file against available evidence. It does not modify any file. Findings are grouped by accuracy, evidence, chronology, duplicates, technical accuracy and missing history. Recommended corrections are listed at the end.

## 2. Findings

### 2.1 Part A — Recovered original sections (lines 1-23, 26-676)

- **Accurate.** Sections 1-16 are reproduced verbatim from Git commit `d945f0a`. The byte count matches (16,248 bytes / 648 lines). No edits detected.
- **Context note.** Part A reflects the original deployment target (Vercel + Render) and the original technology stack. The project later moved to Vercel + Railway (see Part C). This is a historical evolution, not an error in recovery.
- **Context note.** Section 15 (Project Decision Log) in Part A is empty (header and instructions only). Decision-log rows begin in Part B. This matches the original structure.

### 2.2 Part B — 13 recovered decision-log rows (lines 677-698)

- **Row count correct.** 13 rows: Phase 5 Step 4 (clipped tail), Steps 5, 6, 7 (attempted), 7 recovery (connectivity), 7 recovery (network isolation), 8 (migration execution), 8 (architecture planning), 8 revision, 8 final plan, 8 plan review corrections, 8 final three corrections, 8 test-database isolation.
- **Transcription mostly faithful.** Spot checks against the stored tool result show the row text matches the escaped source. Minor punctuation normalisation (backticks, quotes) is acceptable.
- **Issue: table header is inferred.** The recovered text does not include a table header or separator row. The header `| Date | Decision | Reason | Files or components affected | Approved |` and separator were added by me. The original may have used a different header or none. Mark as assumption.
- **Issue: first row is partial.** The Phase 5 Step 4 row was clipped at its start in the stored tool result. Only its tail is recovered. The row is marked `[clipped]`, which is appropriate. Its "Reason" and "Approved" values are filled as `n/a` / `Yes` from the tail only; the original values are unverified.
- **Issue: two rows marked `Pending approval`** for steps that were later superseded (revision, final plan, review corrections, final three corrections, test-database isolation). This reflects the stored text, which is correct as recovered. No correction needed, but note that later rows supersede earlier ones.

### 2.3 Part C — 13 reconstructed decision-log rows (lines 699-719)

- **Issue: incorrect file paths.** The env validation row and the appendix reference `apps/api/src/lib/env.ts` and `apps/api/src/lib/envSchema.ts`. These files do not exist. The correct paths are `apps/api/src/config/env.ts` and `apps/api/src/config/envSchema.ts`. Correction required.
- **Issue: incorrect auth service path.** The customer authentication row references `apps/api/src/services/authService.ts`. This file does not exist. The correct path is `apps/api/src/services/customerAuthService.ts`. Correction required.
- **Issue: incorrect admin auth controller path.** The admin authentication row references `apps/api/src/controllers/adminAuthController.ts`. This file does not exist. The correct path is `apps/api/src/controllers/admin/authController.ts`. Correction required.
- **Issue: unsupported claim.** The row "Shared package extended with auth, cart and order types and validation schemas" claims that `packages/shared` gained auth, cart and order types. The current `packages/shared/src/index.ts` exports only `BRAND`, `MIN_PRODUCT_PRICE_USD`, `formatUsd`, and `PublicStock` types. No auth, cart or order types exist in the shared package. Validation is API-local (`apps/api/src/validation/auth.ts`, `cart.ts`, `order.ts`). This row must be corrected or removed. Correction required.
- **Supported claims.** All other Part C rows are supported by the repository: the commerce migration (`20261225000000_commerce_foundation` with the listed tables and enums), customer/admin auth services, cart service with `mergeGuestCart`, order service, web pages (LoginPage, RegisterPage, CartPage, CheckoutPage, AccountPage, AdminOrdersPage and others), `vercel.json` rewrite order, cookies (`SameSite=Lax`, `Secure` in production), CSRF (`safeEqualString` double-submit), trust proxy 1 in production, env schema production requirements, and the Phase 11 stabilization changes (`prisma.ts` pool size, test concurrency, removed `$disconnect`). These are accurate.
- **Issue: bcrypt rounding.** The admin authentication row says "bcrypt (or constant-time plain compare)". This is accurate: admin auth uses `verifyPassword` (bcrypt, 12 rounds) when `ADMIN_PASSWORD_HASH` is set, and `safeEqualString` (constant-time) when `ADMIN_PASSWORD` is set. Customer auth uses bcrypt cost 12. Accurate.
- **Issue: missing intermediate phases.** Part C contains no entries for Phases 6-10 (catalogue implementation, admin, and so on). No docs or commits for these phases exist in the repository, so they cannot be reconstructed from evidence. This is a documented gap, not an error, but it should be stated explicitly. Currently the reconstructed file jumps from Phase 5 Step 8 (2026-12-23) to the commerce foundation (2026-12-25) with no intermediate entries.
- **Issue: approval statuses invented.** All Part C rows are marked `Reconstructed` for the approval column, which is honest. However, the "Date" column uses 2026-12-25 for all rows, which groups all commerce and Phase 11 work on one day. The actual work likely spanned several days. The date is an assumption based on the migration folder name and file timestamps. Mark as approximate.

### 2.4 Chronological consistency

- **Consistent.** Part A (2026-12-21 foundation) → Part B (2026-12-22 to 2026-12-23) → Part C (2026-12-25). Git commit dates (2026-12-21 and 2026-12-24) align with this order. No chronological contradictions found.

### 2.5 Duplicates and contradictions

- **No duplicate decisions found** between Part B and Part C.
- **One apparent contradiction, resolved.** Part A describes deployment as "Vercel + Render" while Part C describes "Vercel + Railway". This reflects a real change in deployment target during the project. It is not a contradiction in the reconstruction; Part A preserves the original text and Part C records the later decision. Recommend adding a one-line note in Part C stating that Railway replaced Render as the API host.
- **No contradictory security statements.** Cookies, CSRF, trust proxy and env validation are consistent across Part C and the appendix.

### 2.6 Technical accuracy (reconstructed claims vs current code)

| Claim in reconstructed file | Status |
|---|---|
| Pool size 2 in test mode | Accurate (`prisma.ts`) |
| `--test-concurrency=1` | Accurate (`package.json`) |
| Removed in-test `$disconnect()` | Accurate (`skuRegistry.integration.test.ts`) |
| 286/286 tests passed | Accurate (recorded in conversation) |
| `trust proxy=1` in production | Accurate (`app.ts`) |
| `SameSite=Lax`, `Secure` in prod, no `SameSite=None` | Accurate (`cookies.ts`) |
| CSRF double-submit, constant-time compare | Accurate (`csrf.ts`, `tokens.ts`) |
| Env schema production requirements | Accurate (`config/envSchema.ts`) |
| `vercel.json` rewrite order | Accurate |
| Admin bcrypt 12 rounds / constant-time plain compare | Accurate (`passwords.ts`, `adminAuthService.ts`) |
| Cart merge on login | Accurate (`cartService.ts` `mergeGuestCart`) |
| Commerce migration tables and enums | Accurate (migration SQL) |
| Web pages listed | Accurate (files exist) |
| `apps/api/src/lib/env.ts` | **Wrong path** (should be `config/env.ts`) |
| `apps/api/src/lib/envSchema.ts` | **Wrong path** (should be `config/envSchema.ts`) |
| `apps/api/src/services/authService.ts` | **Wrong path** (should be `customerAuthService.ts`) |
| `apps/api/src/controllers/adminAuthController.ts` | **Wrong path** (should be `controllers/admin/authController.ts`) |
| Shared package extended with auth/cart/order types | **Unsupported** (shared package has no such exports) |
| `Cache-Control: no-store` not set | Accurate (no Cache-Control found anywhere) |
| Option C (custom domain) as long-term target | Accurate (stated in conversation) |

### 2.7 Missing decisions and important history

1. **Phase 6-10 are absent.** The reconstructed file has no entries between Phase 5 Step 8 (2026-12-23) and the commerce foundation (2026-12-25). No docs or commits for these phases exist in the repository, so they cannot be recovered from evidence. The gap should be stated explicitly in the reconstructed file.
2. **Table header in Part B is inferred**, not recovered. Should be marked as such.
3. **Original approval statuses** for Part C rows are unknown. Marked `Reconstructed`, which is acceptable, but the reconstructed file should state this in its notice.
4. **No mention of the test reliability fix details in Part B.** The pool-size fix and `--test-concurrency=1` are recorded only in Part C and the appendix. The original may have had a separate decision-log entry. Unverifiable.
5. **No mention of the `Project_Brain.md` overwrite incident** in the reconstructed file's body. The reconstructed file's own notice covers this. Acceptable.
6. **docs/deployment.md still references Render** as the API host, while the project uses Railway. This is a pre-existing documentation inconsistency, not a reconstruction error, but worth noting.

## 3. Recommended corrections to `Project_Brain_Reconstructed.md`

Apply only after your approval. None applied yet.

1. Fix file paths in the env validation row and appendix: `apps/api/src/lib/env.ts` to `apps/api/src/config/env.ts`; `apps/api/src/lib/envSchema.ts` to `apps/api/src/config/envSchema.ts`.
2. Fix file path: `apps/api/src/services/authService.ts` to `apps/api/src/services/customerAuthService.ts`.
3. Fix file path: `apps/api/src/controllers/adminAuthController.ts` to `apps/api/src/controllers/admin/authController.ts`.
4. Correct or remove the "Shared package extended with auth, cart and order types" row. Replace with: "API-local Zod schemas added for auth, cart and order validation (`apps/api/src/validation/auth.ts`, `cart.ts`, `order.ts`); shared package unchanged."
5. Mark the Part B table header as inferred in the Part B notice.
6. Add a note in Part C stating that Phases 6-10 are not reconstructed (no evidence available) and that all Part C dates are approximate (grouped on 2026-12-25).
7. Add a one-line note in Part C stating that Railway replaced Render as the API host.
8. In Part B, mark the partial Phase 5 Step 4 row's "Reason" and "Approved" values as inferred (currently `n/a` / `Yes`).

## 4. Overall assessment

- Part A is byte-for-byte accurate.
- Part B is largely accurate, with one inferred table header and one partial (clipped) row.
- Part C contains 4 incorrect file paths and 1 unsupported claim (shared package), all of which are correctable from current repository evidence. No decisions appear to be invented.
- Chronology is consistent. No duplicate or contradictory decisions found (the Render/Railway difference is a documented evolution).
- The main gaps are the missing intermediate phases (6-10) and the inferred table header, both of which are limitations of the available evidence rather than errors.

**Recommendation:** apply the 8 corrections above, then the reconstructed file will be a faithful, clearly labelled recovery. Stop here and await approval.
