# ARAFAT GROUP
## Master Project Brain & Development Specification — RECONSTRUCTED

**Project:** ARAFAT GROUP Premium Furniture E-Commerce Platform
**Built by:** Wisdom Designs
**Document:** PROJECT_BRAIN_RECONSTRUCTED.md
**Reconstruction date:** 2026-12-25

> **Source and fidelity notice**
>
> This file is a reconstruction of the original `Project_Brain.md` (approx. 1,330 lines), which was accidentally overwritten on 2026-12-25. The original file is gitignored and was never committed in full, so it cannot be recovered exactly.
>
> Content is divided into three labelled parts:
>
> - **PART A — RECOVERED (exact):** sections 1-16 taken verbatim from Git commit `d945f0a` (the only commit that contains `Project_Brain.md`). This is byte-for-byte original text.
> - **PART B — RECOVERED (conversation history):** decision-log rows 649-699 of the original, transcribed from a stored `read_files` tool result in this conversation. Transcription may contain minor artefacts; long rows that were clipped in the stored result are marked `[clipped]`.
> - **PART C — RECONSTRUCTED (not original text):** decision-log rows 700-1330 covering commerce foundation, Phase 6-11 and the Phase 11 Option B review. These are rebuilt from conversation records, the codebase, migrations and docs. They are **not** the original wording and may not match the original exactly. No decisions are invented; entries reflect only work that is evidenced in the repository or conversation history.
>
> The original `Project_Brain.md` is left unchanged.

---


# PART A — RECOVERED (exact): sections 1-16 from Git commit d945f0a

# ARAFAT GROUP
## Master Project Brain & Development Specification

**Project:** ARAFAT GROUP Premium Furniture E-Commerce Platform  
**Built by:** Wisdom Designs  
**Document:** PROJECT_BRAIN.md  
**Version:** 1.0  
**Status:** Planning and foundation stage

---

# 1. PROJECT OVERVIEW

ARAFAT GROUP is a premium furniture brand that needs a modern, visually exceptional and commercially functional e-commerce website.

The goal is to create an online furniture shopping experience that combines the elegance of high-end furniture brands, the visual sophistication of Apple's product presentation and immersive cinematic 3D experiences.

This is not a simple catalogue website or frontend demonstration.

It must eventually become a complete full-stack commerce platform where customers can discover furniture, explore product details, select available options, create accounts, place orders and complete purchases.

The website must also provide an administrative environment where the business can manage its products, prices, images, inventory and orders.

The platform should communicate quality, confidence, craftsmanship and sophistication.

## Core objective

Build a premium digital furniture showroom that turns browsing into an enjoyable shopping experience and supports real commercial operations.

---

# 2. BRAND IDENTITY

**Official brand name:** ARAFAT GROUP

The brand name must always be written correctly. Do not rename the business or introduce alternative brand names.

### Brand positioning

Premium furniture and interior lifestyle products.

### Suggested tagline

FURNITURE. ELEVATED.

### Visual identity

The brand should feel:

- Premium
- Modern
- Sophisticated
- Minimal
- Elegant
- Timeless
- Confident

### Proposed colour direction

- Warm ivory
- Sand beige
- Champagne bronze
- Walnut brown
- Soft taupe
- Charcoal
- Warm white

Avoid excessive bright colours, overly saturated gradients and generic e-commerce styling.

### Typography

Use a refined editorial serif for selected headings and a clean contemporary sans-serif for navigation, descriptions, prices and interface elements.

Typography should feel intentional and consistent throughout the website.

### Logo

The brand will eventually need:

- A distinctive A lettermark or symbol.
- ARAFAT GROUP wordmark.
- Horizontal and stacked logo variations.
- Icon-only variation.
- Scalable SVG assets.

Do not generate or finalize the logo without a separate design approval.

---

# 3. DESIGN DIRECTION

## Primary visual reference: MOVÉ

The user has supplied a MOVÉ furniture website screenshot as the primary design reference.

The design should draw inspiration from its elegant furniture presentation, product imagery, editorial composition and premium visual atmosphere.

Do not substitute this reference with generic furniture website templates.

## Secondary inspiration: Apple-inspired Liquid Glass

Use restrained translucent glass effects for selected interface elements, such as:

- Navigation.
- Search controls.
- Cart controls.
- Floating interface elements.
- Selected overlay panels.

Glass effects should not be applied everywhere.

The objective is a sophisticated interface, not an interface covered in blur effects.

## Cinematic 3D experience

The homepage should aspire to deliver an immersive 3D living-room environment.

Desired visual features:

- Realistic furniture placement.
- Natural lighting.
- Accurate shadows.
- Environmental depth.
- Smooth camera movement.
- Subtle parallax.
- Scroll-driven transitions.
- Cinematic product presentation.
- Elegant animated typography.

Three-dimensional elements should enhance the furniture and brand, not distract from shopping.

Where optimized 3D models are unavailable, use high-quality product photography and tasteful motion rather than fake 3D representations.

## Mobile experience

Mobile is a first-class experience.

The website must:

- Remain visually polished on small screens.
- Use appropriately optimized assets.
- Provide responsive navigation.
- Avoid unnecessary heavy 3D rendering.
- Respect reduced-motion preferences.
- Maintain good performance and accessibility.

---

# 4. TECHNOLOGY STACK

The proposed stack is:

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite |
| Styling | Tailwind CSS |
| 3D | Three.js + React Three Fiber |
| Animation | GSAP + Framer Motion |
| Backend | Node.js + Express |
| Database | PostgreSQL |
| ORM | Prisma |
| Image delivery | Cloudinary |
| Deployment | Vercel + Render |

This is the proposed architecture, not permission to install everything immediately.

The architecture must be reviewed and approved before major setup decisions.

Use a clean, scalable monorepo structure if appropriate.

Keep frontend, backend and shared code properly separated.

Do not introduce unnecessary dependencies.

---

# 5. IMAGE AND ASSET MANAGEMENT

Cloudinary is the exclusive image delivery provider for website photography and visual assets.

The project already has Cloudinary credentials configured in the local `.env` file.

## Non-negotiable image rules

1. Do not use Unsplash, Pexels or other external image hosts as production image sources.
2. Do not invent Cloudinary public IDs.
3. Do not invent Cloudinary image URLs.
4. Do not upload or delete assets without authorization.
5. Do not replace real product photography with generated furniture imagery.
6. Do not expose Cloudinary API secrets in frontend code or GitHub.
7. Keep image delivery optimized.

Use Cloudinary transformations such as:

- `f_auto`
- `q_auto`
- Appropriate responsive widths and crops.

## Asset organization

Maintain a centralized asset manifest containing relevant information such as:

- Asset name.
- Cloudinary public ID.
- Image URL.
- Dimensions.
- Alt text.
- Product or material association.
- Image category.

The user has furniture and material images available.

The agent must inspect supplied images, understand what they depict and organize them logically.

Do not assume an image's product identity based on appearance alone.

---

# 6. PRODUCT RESEARCH AND PRICING

This is an important commercial requirement.

The website will display furniture prices in United States dollars (USD).

## Minimum product price

**$500 USD.**

Products verified to have a real market price below $500 must not be included in the product catalogue.

Do not artificially increase a cheaper product's price to satisfy the minimum.

Instead, exclude it.

## Product identification

When the user supplies a furniture photograph, the agent should:

1. Inspect the image carefully.
2. Identify the furniture type.
3. Search for the exact product, manufacturer or model where possible.
4. Investigate real retail or market prices.
5. Determine whether the result is an exact match or a comparable product.
6. Record the supporting source URL.
7. Record the research date.
8. Assign a confidence level.

Never fabricate:

- Product manufacturers.
- Brand names.
- Model numbers.
- Material specifications.
- Dimensions.
- Product prices.
- Product origins.

If the exact product cannot be identified, clearly classify the finding as a comparable product.

Do not present a comparable product as an exact match.

## Pricing presentation

Prices should be displayed simply and elegantly.

Examples:

- $850
- $1,250
- $2,450

Avoid awkward marketing phrases such as "Clear Dollar Prices" or "Affordable Dollar Pricing."

---

# 7. MATERIAL IDENTIFICATION

Furniture materials and finishes are important to the shopping experience.

Potential materials include:

- Walnut.
- Oak.
- Marble.
- Bouclé.
- Linen.
- Leather.
- Brass.
- Glass.
- Metal.
- Other verified finishes.

These are examples, not assumptions about the supplied images.

Do not claim that a product is made from solid walnut, genuine leather or another premium material unless there is reliable supporting evidence.

Materials may be offered as product attributes or selectable finishes.

A material photograph does not automatically represent a standalone product.

---

# 8. PRODUCT CATEGORIES

Proposed catalogue structure:

## Living Room
- Sofas.
- Sectional sofas.
- Lounge chairs.
- Coffee tables.
- Side tables.
- TV consoles.
- Sideboards.
- Ottomans.

## Bedroom
- Beds.
- Bedside tables.
- Wardrobes.
- Dressing tables.
- Drawer chests.
- Bedroom benches.

## Dining
- Dining tables.
- Dining chairs.
- Dining sets.
- Dining sideboards.

## Office
- Desks.
- Office chairs.
- Bookshelves.
- Workstations.

## Accent and Decor
- Console tables.
- Floor lamps.
- Mirrors.
- Accent tables.

These categories are proposed and should be finalized during catalogue planning.

Do not populate the catalogue with invented products.

---

# 9. CUSTOMER-FACING FEATURES

The completed platform should support:

## Homepage
- Premium brand introduction.
- Cinematic hero experience.
- Featured furniture collections.
- Featured products.
- Curated categories.
- Editorial content.
- Strong shopping calls to action.

## Product catalogue
- Product listing.
- Search.
- Category filtering.
- Sorting.
- Price filtering.
- Product availability.

## Product details
- Multiple product images.
- Product description.
- Verified specifications.
- Available finishes and materials.
- Dimensions where available.
- Price in USD.
- Availability.
- Add-to-cart functionality.

## Customer accounts
- Registration.
- Login.
- Secure authentication.
- Customer profile.
- Saved addresses where supported.
- Order history.

## Shopping cart
- Add products.
- Remove products.
- Change quantities.
- Calculate totals.
- Preserve cart appropriately for signed-in customers.

## Checkout
- Customer details.
- Delivery information.
- Order summary.
- Configured payment methods.
- Order confirmation.

Payment integration must be based on an agreed provider and verified configuration. Do not invent payment credentials or simulate successful payments.

## Orders
- Order creation.
- Payment status.
- Order status.
- Customer order history.
- Administrative order management.

---

# 10. ADMINISTRATIVE DASHBOARD

The business must eventually have a secure administrative environment.

Required capabilities:

- Secure administrator authentication.
- Dashboard overview.
- Product creation.
- Product editing.
- Product deletion with appropriate safeguards.
- Category management.
- Product image management.
- Cloudinary asset association.
- USD pricing management.
- Inventory management.
- Order management.
- Customer management.
- Order status updates.

Administrative functions must be protected by server-side authorization.

Never rely solely on hiding buttons in the frontend to protect administrative operations.

---

# 11. SECURITY AND DATA INTEGRITY

Security is a core requirement.

Expected protections include:

- Secure authentication.
- Password hashing.
- Authorization.
- Server-side validation.
- Secure cookie configuration where applicable.
- Protected administrative routes.
- Environment variable protection.
- Safe database access.
- Input validation.
- Appropriate error handling.
- Payment verification through trusted provider mechanisms.

Never expose secrets in frontend bundles or source control.

The `.env` file must remain private.

A sanitized `.env.example` may be committed for documentation.

---

# 12. PERFORMANCE AND ACCESSIBILITY

The website must balance visual sophistication with usability.

Requirements:

- Responsive layouts.
- Optimized images.
- Lazy loading where appropriate.
- Efficient 3D asset loading.
- Avoid unnecessary JavaScript.
- Smooth transitions.
- Good Core Web Vitals.
- Accessible navigation.
- Keyboard-friendly controls.
- Meaningful alt text.
- Reduced-motion support.
- Sensible loading and error states.

A visually impressive website that loads poorly is not acceptable.

---

# 13. DEVELOPMENT PHILOSOPHY

This project must be developed incrementally.

The agent must not attempt to build the entire platform in one operation.

Every major phase requires review and approval.

## Development phases

### Phase 1 — Project foundation
- Inspect the existing project folder.
- Propose the architecture.
- Define the folder structure.
- Review `.gitignore`.
- Identify initial dependencies.
- Obtain approval before installation.

### Phase 2 — Architecture and configuration
- Establish frontend and backend foundations.
- Configure TypeScript.
- Configure Tailwind.
- Prepare environment variable handling.
- Establish shared conventions.
- Configure development scripts.

### Phase 3 — Brand and design system
- Establish design tokens.
- Define typography.
- Define colours.
- Establish reusable components.
- Develop and approve brand assets.

### Phase 4 — Homepage experience
- Develop the navigation.
- Build the hero experience.
- Implement the cinematic 3D environment.
- Develop homepage sections.
- Optimize mobile experience.

### Phase 5 — Asset and product catalogue
- Inspect supplied furniture images.
- Identify products.
- Research real prices.
- Organize materials.
- Establish Cloudinary asset mapping.
- Build the catalogue.

### Phase 6 — Backend and database
- Establish Prisma schema.
- Configure PostgreSQL.
- Implement APIs.
- Add validation.
- Implement product and category management.

### Phase 7 — Shopping functionality
- Product details.
- Search and filtering.
- Cart.
- Customer accounts.
- Checkout.
- Order management.

### Phase 8 — Administration
- Admin authentication.
- Dashboard.
- Product management.
- Inventory.
- Orders.
- Customers.

### Phase 9 — Payments and commercial operations
- Agree on payment provider.
- Configure integration.
- Verify payment notifications.
- Implement order/payment consistency.
- Test failed and successful transactions.

### Phase 10 — Testing and deployment
- Functional testing.
- Security checks.
- Performance optimization.
- Responsive testing.
- Production environment configuration.
- Deployment.

The phase list is a roadmap, not authorization to begin every phase.

---

# 14. RULES FOR THE AI DEVELOPMENT AGENT

These instructions are mandatory.

1. Read this document before beginning project work.
2. Treat this document as the central project reference.
3. Do not silently change the agreed brand direction.
4. Do not invent product information or market prices.
5. Do not invent Cloudinary assets or credentials.
6. Do not expose secrets.
7. Do not install large groups of dependencies without approval.
8. Do not modify unrelated files.
9. Do not delete existing work without authorization.
10. Do not skip testing.
11. Do not build multiple major phases simultaneously.
12. Explain important technical decisions.
13. Identify assumptions before acting on them.
14. Report completed work and remaining issues.
15. Stop at the end of each approved phase and wait for instructions.

If a requirement is unclear, ask the user rather than guessing.

The user makes the final decisions on architecture, design direction and commercial requirements.

---

# 15. PROJECT DECISION LOG

Maintain this section as development progresses.

Record:

- Date.
- Decision.
- Reason.
- Files or components affected.
- Whether the decision was approved.

Do not silently replace previous decisions.

If an approved decision needs to change, explain why and request approval.

---

# 16. DEFINITION OF SUCCESS

ARAFAT GROUP will be considered successful when it delivers:

1. A recognizable and premium brand identity.
2. A visually exceptional furniture shopping experience.
3. A polished responsive interface.
4. An immersive but performant 3D presentation.
5. Accurate, researched product information.
6. Real USD product pricing that respects the $500 minimum.
7. A secure and functional backend.
8. A reliable database.
9. Functional customer shopping and checkout.
10. A practical administrative dashboard.
11. Properly integrated payment processing.
12. A production-ready and maintainable codebase.

---

**FINAL PRINCIPLE**

We are not rushing to produce a website that merely looks impressive.

We are building a real premium furniture commerce business experience for ARAFAT GROUP.

Quality, accuracy, performance, security and consistency take priority over speed.

**Built by Wisdom Designs.**
---

# PART B — RECOVERED (conversation history): decision-log rows 649-699

The rows below are transcribed from a stored `read_files` tool result (conversation history, 2026-12-25) that contained lines 1-699 of the original file. They continue section 15 (Project Decision Log). Long rows that were clipped in the stored result are marked `[clipped]`. Transcription may contain minor artefacts.

The table header row (`| Date | Decision | Reason | Files or components affected | Approved |`) and its separator are inferred; they were not present in the recovered text. The first row (Phase 5 Step 4) is partial: its `Reason` and `Approved` values are inferred because the start of that row was clipped in the stored result.

| Date | Decision | Reason | Files or components affected | Approved |
|---|---|---|---|---|
| 2026-12-22 | Phase 5 Step 4: catalogue schema and migration (tail of row, beginning clipped in stored result) [clipped] | n/a (inferred; original value clipped) | apps/api/prisma/migrations/20261222000000_init_catalogue/migration.sql, apps/api/prisma/schema.prisma (comment only), Project_Brain.md | Yes (inferred; original value clipped) |
| 2026-12-22 | Phase 5 Step 5: Supabase pre-migration readiness audit (read-only). PostgreSQL 17.12, database postgres, schema public has no application tables, no _prisma_migrations table and no name conflicts for the planned tables, enums, indexes, triggers or functions. Extensions: pg_stat_statements, pgcrypto, plpgsql, supabase_vault, uuid-ossp. Role postgres can connect, create in public and use plpgsql; public schema CREATE is allowed. Direct URL resolves IPv6 only and this machine has no IPv6 lookup, so the audit used the configured pooled URL with SELECT/SHOW queries only. Both URLs have no sslmode; add sslmode=require before migration. Pooler ignored the startup read-only parameter, so only read-only queries were issued. No database objects changed and the migration was not executed. | Confirm database readiness and identify connection blockers before executing the initial migration. | Project_Brain.md | Pending approval |
| 2026-12-22 | Phase 5 Step 6: migration connection verification. Updated apps/api/prisma7.config.ts to use the Supabase Session Pooler on port 5432, derived from SUPABASE_URL, with sslmode=require. MIGRATION_URL can override it. Read-only connection test succeeded: PostgreSQL 17.12, database postgres, public schema has 0 application tables and no _prisma_migrations table. Prisma format, validate, generate and read-only migrate diff succeeded. No migration was executed and no database objects changed. | Verify the migration connection before executing the initial migration. | apps/api/prisma7.config.ts, Project_Brain.md | Pending approval |
| 2026-12-22 | Phase 5 Step 7: attempted execution of the approved initial catalogue migration with npm run db:migrate:deploy -w @arafat/api. Prisma reported P1001 and could not reach aws-0-eu-central-2.pooler.supabase.com:5432. No migration was applied. Post-failure read-only check confirmed PostgreSQL 17.12, public schema still has 0 application tables, no _prisma_migrations table and 0 triggers. No destructive recovery, reset or schema synchronization was attempted. | Execute the approved initial catalogue migration. | Project_Brain.md | Failed - connection blocker |
| 2026-12-22 | Phase 5 Step 7 recovery: connectivity diagnosis. MIGRATION_URL is absent. Prisma derives the session pooler URL from SUPABASE_URL on port 5432 with sslmode=require. DNS resolves two IPv4 addresses for aws-0-eu-central-2.pooler.supabase.com. On address 1, TCP 5432 connects and Postgres responds, but the TLS handshake fails with ERR_SSL_WRONG_VERSION_NUMBER; on address 2, TCP 5432 connects but TLS and SSL-required Postgres attempts time out. Port 6543 is also inconsistent: address 1 times out and address 2 accepts TCP but Postgres times out. Username format and database name match Supabase pooler expectations. The failure is caused by an unstable or non-TLS pooler endpoint on the SSL-required path, not by credentials or naming. No migration was retried and no database objects changed. | Diagnose Supabase connectivity after the failed migration. | Project_Brain.md | Blocked - connectivity issue |
| 2026-12-22 | Phase 5 Step 7 recovery: network isolation test (current network). Preserved configuration; no migration retried. DNS resolves aws-0-eu-central-2.pooler.supabase.com to 51.96.34.188 and 16.62.212.215 (no AAAA). Both addresses accept TCP 5432 in about 150 to 180 ms across repeated runs. Postgres SSLRequest succeeds on both (server replies S). TLS handshake completes on both as TLSv1.3 with TLS_AES_256_GCM_SHA384 to a certificate with CN *.pooler.supabase.com issued by Supabase Intermediate 2021 CA, identical fingerprint 03:70:9C:A4:4D:1B:06:E4:50:4D:A0:A8:3B:6C:A0:65:76:1E:DC:70:4C:D5:63:4B:CC:38:94:FD:5C:7B:32:48, valid 2025-03-12 to 2030-03-11. Node's default CA bundle rejects the chain as self-signed certificate in certificate chain because the Supabase intermediate is not in the Mozilla bundle; this is expected under sslmode=require, which encrypts but does not verify the server certificate, and does not block Prisma. The earlier P1001 and inconsistent TLS were not reproducible on this network: both addresses are stable now. A portable diagnostic script is available at /tmp/scratchpad/tls-diag.js to repeat the same DNS, TCP and TLS checks on an alternative network (mobile hotspot); hotspot comparison is pending. Current-network evidence points to a transient Supabase endpoint or network blip rather than a machine-specific fault, but the final machine versus network versus endpoint verdict requires the hotspot comparison. No database objects changed and no migration executed. | Final network isolation test for Supabase TLS. | Project_Brain.md, /tmp/scratchpad/tls-diag.js | Pending hotspot comparison |
| 2026-12-22 | Phase 5 Step 8: executed the approved initial catalogue migration with prisma migrate deploy using the verified MIGRATION_URL (Session Pooler, port 5432, sslmode=require). Migration 20261222000000_init_catalogue applied successfully. Verification: 14 public tables (13 catalogue + _prisma_migrations), 7 catalogue enums among 19 total, 54 public indexes, 24 foreign keys, 107 check constraints, 5 custom triggers and 3 functions, _prisma_migrations records 1 applied migration with no rollback. prisma migrate status reports the database schema is up to date. prisma validate, prisma generate, API typecheck and root build passed. No seed data or sample records inserted. No migration SQL or schema modified during execution. [clipped tail] | Execute and verify the approved initial catalogue migration. | apps/api/prisma/migrations/20261222000000_init_catalogue/migration.sql, apps/api/prisma/schema.prisma, Project_Brain.md | Yes |
| 2026-12-23 | Phase 5 Step 8 (catalogue service architecture planning): planning-only service architecture for the product catalogue. Defines responsibilities and boundaries for Category, Collection, Product, ProductVariant, ProductImage, Attribute/specification, Inventory and PublicCatalogue services. Proposes public and admin route structure, domain error model, transaction boundaries, critical business logic enforcement (SKU uniqueness via SkuRegistry, USD 500 minimum, simple vs variant, variant option consistency/uniqueness, category attribute inheritance, image ownership and primary rules, publication requirements, inventory movements and opening stock, reservation/stock deduction transactions, overselling prevention, public vs admin inventory visibility, archival/soft delete, featured restrictions). Defines 15-step implementation sequence with dependencies and testing approach. Documents 10 unresolved technical questions. No application source code, dependency, migration, database object, Cloudinary asset or seed data changed. | Plan the catalogue service architecture before implementation. | docs/phase-5-catalogue-service-architecture-plan.md, Project_Brain.md | Pending approval |
| 2026-12-23 | Phase 5 Step 8 revision: incorporate six review corrections and recommended decisions into the catalogue service architecture plan. Runtime DATABASE_URL defined separately (not the transaction pooler on port 6543); admin routers remain unmounted until Phase 8 (no placeholder guard); explicit collection membership routes (replace, reorder, remove); concurrency-safe category parent changes with tests; atomic sale conversion, compensating corrections, rollback and concurrency tests for inventory; /products/featured registered before /products/:slug. Recommended decisions: API-local Zod schemas; shared public stock types and API-local admin stock types; PostgreSQL full-text search initially; maximum category depth 3; no product restoration initially; integration tests on a separate disposable PostgreSQL database only. | Focused revision before implementation. | docs/phase-5-catalogue-service-architecture-plan.md, Project_Brain.md | Pending approval |
| 2026-12-23 | Phase 5 Step 8 final plan: consolidated docs/phase-5-catalogue-service-architecture-plan.md into one clean final document with one authoritative version of every section. Category parent changes now use a transaction-scoped PostgreSQL advisory lock acquired before the hierarchy read, with cycle and depth 3 checks and the change in the same transaction, plus concurrent-move tests. Completed the public and admin route inventories (including admin read routes, both variant image routes and collection membership routes) and marked admin route modules as implemented and tested but not mounted in production until Phase 8. Inventory scope is consistent: reserve, release and sale conversion are implemented and tested in this phase but not connected to cart or checkout. Settled decisions are in one table; open questions are limited to rate limiting and a later move of shared validation schemas. Preserved: separate runtime DATABASE_URL with SSL required, migration-only MIGRATION_URL, API-local Zod schemas, shared PublicStock, API-local AdminStock, PostgreSQL full-text search, disposable test database, no product restoration, and unmounted admin routers until Phase 8. No implementation work performed. | Final consolidated planning document for review and approval. | docs/phase-5-catalogue-service-architecture-plan.md, Project_Brain.md | Pending approval |
| 2026-12-23 | Phase 5 Step 8 plan review corrections (documentation only). Removed circular service dependencies: ProductService is the orchestration layer for product create and update; Category, Attribute, Collection, Inventory, ProductImage, ProductVariant and PublicCatalogue services never import ProductService; service dependencies form a one-way graph. Owning service method holds the transaction and passes tx to InTx helpers; helpers never open transactions. Corrected the 15-step sequence so every service exists before its dependents: internal helpers step 4, Category 5, Attribute 6, Collection 7, Inventory 8, Image 9, Variant 10, ProductService create/update 11, product safeguards 12, public catalogue 13, all admin route modules 14, hardening 15. Product creation stays atomic in one transaction. Category concurrency now names pg_advisory_xact_lock with one constant key CATEGORY_HIERARCHY_LOCK_KEY = 740500001, taken before the hierarchy read for creation with parentId and for every parent change on an existing category, with validation and write in the same transaction. Soft delete fields verified against schema and migration: Product sets deletedAt, status = ARCHIVED, isFeatured = false (no isActive); ProductVariant sets deletedAt and isActive = false (no status, isFeatured or slug). Public routes are implemented and registered with their services; all admin route modules are implemented in Step 14 and stay unmounted in production until Phase 8. Added section 9.4 for compensating corrections: PATCH /admin/products/:id/inventory or PATCH /admin/inventory/:variantId with reason = CORRECTION and correctsMovementId, target and bucket checks, ON_HAND only, same transaction. All approved business rules, constraints, security and settled decisions preserved. No implementation work performed. | Review corrections to the final Phase 5 plan before implementation. | docs/phase-5-catalogue-service-architecture-plan.md, Project_Brain.md | Pending approval |
| 2026-12-23 | Phase 5 Step 8 plan: final three documentation corrections. (1) Step 8 InventoryService now depends on Steps 2, 3 and 4, because it needs the step 4 internal transaction helpers inventoryRows.ts and lockStockRowInTx; the dependency summary and the InventoryService dependency line agree. (2) Transaction ownership separates writes from reads: every write operation that changes business data owns one transaction through its owning service method; the owning service passes tx to every helper; helpers never open transactions. Read-only operations run directly through Prisma without a transaction, including PublicCatalogueService queries and InventoryService low-stock and movement listing queries. (3) Test database clarified: TEST_DATABASE_URL points to the disposable PostgreSQL database; the step 1 PrismaPg SELECT 1 check and all integration tests use it and never connect to live Supabase. DATABASE_URL stays the separate required runtime connection and must be configured and verified against the live database separately before the API is used against it (approval needed). MIGRATION_URL stays migration-only. Phase 5 status: Step 8 planning document final pending review; Step 1 has not started; no implementation or database changes. | Final targeted corrections to the Phase 5 plan. | docs/phase-5-catalogue-service-architecture-plan.md, Project_Brain.md | Pending approval |
| 2026-12-23 | Phase 5 Step 8 plan: test-database isolation correction. Explicit connection selection by mode, with no fallback: DATABASE_URL for the running API, TEST_DATABASE_URL for test mode only, MIGRATION_URL for migration commands only. Test mode fails at once when TEST_DATABASE_URL is missing and never falls back to DATABASE_URL or MIGRATION_URL. Safety check fails test mode before connecting when TEST_DATABASE_URL has the same host, port and database name as the configured DATABASE_URL (also compared with MIGRATION_URL when present); only variable names are printed. The PrismaPg adapter must receive the selected URL itself, so test mode passes TEST_DATABASE_URL to the adapter, not env.DATABASE_URL. prisma7.config.ts currently falls back to SUPABASE_URL, DIRECT_URL and DATABASE_URL; Step 1 changes it to read MIGRATION_URL only and fail when missing. Step 1, the testing approach and the settled decisions table updated; Step 15 adds a connection selection check. Approved architecture decisions and the 15-step sequence preserved. Phase 5 status: Step 8 plan revised and pending review; Step 1 has not started; no implementation, dependency, schema, migration or database changes. | Test-database isolation correction to the Phase 5 plan. | docs/phase-5-catalogue-service-architecture-plan.md, Project_Brain.md | Pending approval |

---

# PART C — RECONSTRUCTED (not original text): decision-log rows 700-1330

The rows below are **reconstructed** from conversation records, the codebase, migrations and docs. They are not the original wording of `Project_Brain.md` and may not match it. No decisions are invented; each entry reflects work evidenced in the repository or conversation history. Original approval statuses are unknown and marked `Reconstructed`.

Dates are approximate and grouped on 2026-12-25; the underlying work may have spanned several days. Phases 6-10 of the original roadmap are not reconstructed here: no docs, commits or conversation evidence for them are available, so no entries are invented for that period. Railway replaced Render as the API host during this period (see the Phase 11 Option B row).

| Date | Decision | Reason | Files or components affected | Approved |
|---|---|---|---|---|
| 2026-12-25 | Commerce foundation migration added: customer auth, customer sessions, carts and cart items, orders, order items, order status history, admin sessions. Enums CustomerStatus (ACTIVE, DISABLED), OrderStatus (PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED), PaymentStatus (UNPAID, PENDING, PAID, FAILED, REFUNDED). | Extend the catalogue foundation with customer, cart, order and admin-session data required for commerce. | apps/api/prisma/migrations/20261225000000_commerce_foundation/migration.sql, apps/api/prisma/schema.prisma | Reconstructed |
| 2026-12-25 | Customer authentication implemented: registration, login, logout with bcrypt password hashing and hashed, revocable, expiring customer sessions. | Provide secure customer accounts for checkout. | apps/api/src/controllers/authController.ts, apps/api/src/services/customerAuthService.ts, apps/api/src/lib/cookies.ts | Reconstructed |
| 2026-12-25 | Admin authentication implemented as a single identity with bcrypt (or constant-time plain compare) password validation and hashed, revocable, expiring admin sessions. ADMIN_PASSWORD_HASH preferred over ADMIN_PASSWORD. | Secure the admin surface without a multi-user admin model. | apps/api/src/controllers/admin/authController.ts, apps/api/src/services/adminAuthService.ts, apps/api/src/config/env.ts | Reconstructed |
| 2026-12-25 | Cart implemented for both guest (hashed guest token) and authenticated customers, with add, update, remove and merge-on-login behaviour. | Support guest browsing and authenticated checkout. | apps/api/src/services/cartService.ts, apps/api/src/controllers/cartController.ts | Reconstructed |
| 2026-12-25 | Order creation and order status history implemented, including payment status tracking. | Record purchases and fulfilment state. | apps/api/src/services/orderService.ts, apps/api/src/controllers/orderController.ts | Reconstructed |
| 2026-12-25 | API-local Zod validation schemas added for auth, cart and order; shared package unchanged. | Keep validation close to the API; shared package exports only brand, money and stock types. | apps/api/src/validation/auth.ts, apps/api/src/validation/cart.ts, apps/api/src/validation/order.ts, packages/shared/src | Reconstructed |
| 2026-12-25 | Web app extended with auth pages, cart page, checkout page, account pages and admin pages. | Deliver the customer and admin user interfaces. | apps/web/src/pages, apps/web/src/components | Reconstructed |
| 2026-12-25 | Phase 11 Option B adopted as interim bridge: Vercel reverse proxy for /api/* to Railway, same-origin cookies and CSRF, single Vercel deployment. vercel.json rewrite places /api/:path* before the SPA fallback. | Allow same-origin cookies and CSRF while the custom shared domain (Option C) is not yet in place. | vercel.json, docs/deployment.md | Reconstructed |
| 2026-12-25 | Production cookies set host-only, HttpOnly (session/guest), readable CSRF, Secure in production, SameSite=Lax; SameSite=None removed; clear-cookie options match. | Keep cookies secure and consistent across the proxy. | apps/api/src/lib/cookies.ts | Reconstructed |
| 2026-12-25 | CSRF protection implemented as double-submit with constant-time comparison; CSRF token readable by the client. | Protect state-changing requests from cross-site attacks. | apps/api/src/middleware/csrf.ts | Reconstructed |
| 2026-12-25 | Express trust proxy set to 1 in production so req.ip reflects the real client behind one Vercel hop; rate limiters key on req.ip. | Correct client IP and rate limiting behind the proxy. | apps/api/src/app.ts | Reconstructed |
| 2026-12-25 | Environment validation (Zod) requires DATABASE_URL, JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD or ADMIN_PASSWORD_HASH in production; WEB_ORIGIN defaults to localhost and must be set to the Vercel origin. | Fail fast on missing production configuration. | apps/api/src/config/env.ts, apps/api/src/config/envSchema.ts | Reconstructed |
| 2026-12-25 | Phase 11 final stabilization review: test reliability fix (connection pool size 2 in test mode, serial test concurrency, removed in-test $disconnect); security/config review; git review; production readiness checklist. Full API suite 286/286 passed. | Stabilize and verify production readiness before deployment. | apps/api/src/lib/prisma.ts, apps/api/src/services/internal/skuRegistry.integration.test.ts, apps/api/package.json, Project_Brain.md | Reconstructed |
| 2026-12-25 | Phase 11 Stage A: HTTP cache policy. Default `Cache-Control: no-store` and `Pragma: no-cache` on all API responses via `noStoreMiddleware`; public catalogue GETs (products, categories, collections) may use `public, max-age=60, stale-while-revalidate=30` only on 2xx; errors and non-GET stay no-store. Production `WEB_ORIGIN` validation rejects localhost/default/wildcard. `trust proxy=1` retained with documented single-hop limitation. | Prevent caching of sensitive/personalized responses and close the CORS default-origin gap before production. | apps/api/src/middleware/cacheControl.ts, apps/api/src/app.ts, apps/api/src/config/envSchema.ts, apps/api/src/middleware/cacheControl.test.ts | Reconstructed |
| 2026-12-26 | Phase 11 proxy authentication hardening (supersedes the `trust proxy=1` entries above, kept as history): `trust proxy=false` everywhere. `createProxyAuth()` verifies the timing-safe `x-vercel-proxy-secret` header injected by the Vercel transform before any route, CSRF or rate limiter, so direct Railway requests are rejected. Only after verification it extracts the client IP from `x-real-ip`, then the leftmost `x-forwarded-for` entry, and overrides `req.ip` with `Object.defineProperty` so express-rate-limit keys on the verified IP. `PROXY_SHARED_SECRET` is required whenever `NODE_ENV` is not `test`; the middleware fails closed if it is missing. The limiter disables only the `xForwardedForHeader` validation because `trust proxy` is intentionally false. | Close the ingress/trust-proxy finding without trusting arbitrary `X-Forwarded-For` or a fixed Vercel IP. | apps/api/src/middleware/proxyAuth.ts, apps/api/src/app.ts, apps/api/src/config/envSchema.ts, apps/api/src/middleware/rateLimit.ts, vercel.json | Pending approval |

---

# Appendix — Phase 11 Option B final stabilization review (reconstructed)

The review below was written during the Phase 11 stabilization pass and is reproduced here for completeness. The original copy lives in `Project_Brain.md` (left unchanged).

## Step 1 — Test reliability

Root cause of the intermittent `Transaction API error: Unable to start a transaction in the given time.`: Node `--test` ran 11 integration files in parallel, each opening a `@prisma/adapter-pg` pool of 10 connections (about 110) against PostgreSQL's default `max_connections = 100`. Excess requests waited beyond Prisma's 2 s `maxWait`. A secondary defect was `skuRegistry.integration.test.ts` calling `$disconnect()` on the process-cached singleton inside the test body.

Fix: pool size 2 in test mode; `--test-concurrency=1` in the test script; removed the in-test `$disconnect()`. Full suite: 286 passed, 0 failed. Typecheck and build passed.

## Step 2 — Security and configuration review

- Vercel proxy: `/api/:path*` to Railway rewrite correctly ordered before the SPA fallback. Risks: hard-coded Railway host, 120 s Vercel timeout, no `Cache-Control` (recommend `no-store` for authenticated routes).
- Cookies/CSRF: host-only, HttpOnly session/guest, readable CSRF, Secure in prod, SameSite=Lax always; SameSite=None removed; clear-cookie options match. CSRF is double-submit with constant-time compare.
- trust proxy / rate limit: `trust proxy=1` in production resolves the real client IP behind one Vercel hop; rate limiters key on `req.ip`. Direct Railway access would bypass Vercel — keep Railway private.
- Env validation: production requires `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` or `ADMIN_PASSWORD_HASH`. `WEB_ORIGIN` defaults to localhost — must be set to the Vercel origin. `VITE_API_BASE_URL` should be `/api/v1`.
- Admin auth: single identity, bcrypt (12 rounds) or constant-time plain compare, hashed sessions with revocation and TTL. Prefer `ADMIN_PASSWORD_HASH`.

## Step 3 — Git review

33 modified files plus new untracked files. No unintended deletions; no build artifacts staged. `.env` is gitignored and not tracked; only `.env.example` is tracked. No real secrets in the diff. No commit or push was made.

## Step 4 — Production readiness checklist

- Vercel: set `VITE_API_BASE_URL=/api/v1`; confirm `/api/:path*` rewrite order; set `WEB_ORIGIN` on Railway to the Vercel origin.
- Railway: keep private (no direct public access); set `DATABASE_URL`, `MIGRATION_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` or `ADMIN_PASSWORD_HASH`, `WEB_ORIGIN`, `NODE_ENV=production`.
- Supabase: run migrations via `MIGRATION_URL`; verify schema up to date; no seed data.
- Admin login: verify bcrypt hash login, session cookie, CSRF flow, logout and revocation.
- Guest/CSRF: verify guest token cookie and CSRF double-submit on a state-changing request.
- Images/API through Vercel: verify `/api/v1/*` reaches Railway and images load via Cloudinary.

## Remaining risks

- No live Vercel/Railway/Supabase verification performed: `trust proxy=1`, CDN caching of authenticated responses, rate-limit client IP and 120 s timeout must be checked on the real platforms.
- `Cache-Control: no-store` not set on API responses — recommend adding before production.
- Option C (shared custom domain) remains the long-term target; Option B is the interim bridge.
- All changes remain uncommitted; deployment from Git is blocked until review and commit.
- Production `WEB_ORIGIN`, `VITE_API_BASE_URL=/api/v1` and admin credentials need live dashboard verification.

## Phase 11 proxy authentication hardening — current state (2026-12-26)

The statements above that describe `trust proxy=1` are kept as history. The current implementation uses:

- `app.set('trust proxy', false)` in `apps/api/src/app.ts`. Express never trusts a proxy hop by itself.
- `apps/api/src/middleware/proxyAuth.ts` verifies the `x-vercel-proxy-secret` header (injected by the `vercel.json` `routes` transform) with a timing-safe compare before any route, CSRF check or rate limiter. A request without the secret is rejected with 401, including direct Railway requests and `/api/v1/health`.
- After successful verification, the original visitor IP is read from `x-real-ip`, then the leftmost entry of `x-forwarded-for`, validated with `node:net isIP`, and written to `req.ip` with `Object.defineProperty`. express-rate-limit then keys on that verified IP.
- `PROXY_SHARED_SECRET` is required by env validation in every mode except `test`. The middleware fails closed if the secret is missing.
- `x-vercel-forwarded-for` is not trusted because Vercel does not document that it overwrites a client-supplied value.

The earlier `trust proxy=1` notes remain for history and are superseded by this section.

---

*End of reconstructed document.*
