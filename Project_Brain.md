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