import { useEffect, useState, type ReactNode } from 'react';
import { LogoHorizontal, LogoIcon, LogoStacked } from '../components/brand/Brand';
import {
  ArrowRightIcon,
  Badge,
  Button,
  CategoryCard,
  Container,
  GlassPanel,
  IconButton,
  ImageContainer,
  PriceDisplay,
  ProductCard,
  Reveal,
  SearchControl,
  SectionHeading,
  SiteHeader,
  CartIcon,
  CheckIcon,
  MenuIcon,
  SearchIcon,
  type NavItem,
} from '../components/ui';
import { buildContrastChecks, type ContrastCheck } from '../lib/contrast';

const NAV_ITEMS: NavItem[] = [
  { label: 'Design system', href: '/design-system' },
  { label: 'Collections (Phase 4)', href: '#logo' },
  { label: 'Catalogue (Phase 5)', href: '#cards' },
];

const PALETTE = [
  { token: '--color-ivory', name: 'Warm Ivory', hex: '#F7F2EA', use: 'Page background' },
  { token: '--color-warm-white', name: 'Warm White', hex: '#FDFBF7', use: 'Elevated surfaces' },
  { token: '--color-sand', name: 'Sand Beige', hex: '#EADFCF', use: 'Panels, image placeholders' },
  { token: '--color-taupe', name: 'Soft Taupe', hex: '#A89A8B', use: 'Decorative lines only' },
  { token: '--color-walnut', name: 'Walnut Brown', hex: '#5B4130', use: 'Secondary headings, hovers' },
  { token: '--color-charcoal', name: 'Charcoal', hex: '#24211E', use: 'Primary text, dark surfaces' },
  { token: '--color-bronze', name: 'Champagne Bronze', hex: '#B08D57', use: 'Accent on dark surfaces' },
  { token: '--color-bronze-ink', name: 'Bronze Ink', hex: '#7E5F35', use: 'Accent text on light surfaces' },
  { token: '--color-muted', name: 'Warm Muted', hex: '#6E6257', use: 'Secondary body text' },
  { token: '--color-success', name: 'Success', hex: '#5E6B4F', use: 'In stock, confirmed' },
  { token: '--color-warning', name: 'Warning', hex: '#805C2A', use: 'Low stock, pending' },
  { token: '--color-danger', name: 'Danger', hex: '#9C4A3A', use: 'Errors, sold out' },
  { token: '--color-info', name: 'Info', hex: '#5A6B73', use: 'Neutral notices' },
];

const CONTRAST_PAIRS: Array<Omit<ContrastCheck, 'ratio' | 'passes'>> = [
  { label: 'Charcoal text on ivory', foreground: '--color-charcoal', background: '--color-ivory', threshold: 4.5 },
  { label: 'Walnut heading on ivory', foreground: '--color-walnut', background: '--color-ivory', threshold: 4.5 },
  { label: 'Muted text on ivory', foreground: '--color-muted', background: '--color-ivory', threshold: 4.5 },
  { label: 'Bronze ink on ivory', foreground: '--color-bronze-ink', background: '--color-ivory', threshold: 4.5 },
  { label: 'Bronze ink on warm white', foreground: '--color-bronze-ink', background: '--color-warm-white', threshold: 4.5 },
  { label: 'Ivory text on charcoal', foreground: '--color-ivory', background: '--color-charcoal', threshold: 4.5 },
  { label: 'Ivory text on walnut', foreground: '--color-ivory', background: '--color-walnut', threshold: 4.5 },
  { label: 'Bronze accent on charcoal (large / UI)', foreground: '--color-bronze', background: '--color-charcoal', threshold: 3 },
  { label: 'Charcoal text on sand', foreground: '--color-charcoal', background: '--color-sand', threshold: 4.5 },
  { label: 'Success on ivory', foreground: '--color-success', background: '--color-ivory', threshold: 4.5 },
  { label: 'Warning on ivory', foreground: '--color-warning', background: '--color-ivory', threshold: 4.5 },
  { label: 'Danger on ivory', foreground: '--color-danger', background: '--color-ivory', threshold: 4.5 },
  { label: 'Info on ivory', foreground: '--color-info', background: '--color-ivory', threshold: 4.5 },
  { label: 'Taupe on ivory (decorative only, not text)', foreground: '--color-taupe', background: '--color-ivory', threshold: 3 },
];

const SPACING = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128];
const RADII = ['xs', 'sm', 'md', 'lg', 'full'];
const SHADOWS = ['sm', 'md', 'lg', 'glass'];

function PreviewSection({
  id,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-line py-14 md:py-20">
      <SectionHeading
        eyebrow={eyebrow}
        title={<span id={`${id}-title`}>{title}</span>}
        description={description}
      />
      <div className="mt-10">{children}</div>
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted">{children}</p>
  );
}

function SearchDemo() {
  const [query, setQuery] = useState('');
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <p className="eyebrow mb-4 text-bronze-ink">Pill (header)</p>
        <SearchControl value={query} onChange={setQuery} className="max-w-md" />
      </div>
      <div>
        <p className="eyebrow mb-4 text-bronze-ink">Panel (overlay)</p>
        <SearchControl
          value={query}
          onChange={setQuery}
          variant="panel"
          placeholder="Search furniture, materials, rooms"
          className="max-w-xl"
        />
      </div>
      <p role="status" className="text-sm text-muted lg:col-span-2">
        {query
          ? `Current query: "${query}". Search results arrive in Phase 5 with the catalogue.`
          : 'Type to test the clear button and keyboard focus ring. Search is not connected yet.'}
      </p>
    </div>
  );
}

function ComponentGallery() {
  const [checks, setChecks] = useState<ContrastCheck[]>([]);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);

  useEffect(() => {
    setChecks(buildContrastChecks(CONTRAST_PAIRS));
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(media.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const failedTextChecks = checks.filter(
    (check) => !check.passes && !check.label.startsWith('Taupe'),
  );

  return (
    <div className="min-h-dvh bg-ivory pb-24">
      <SiteHeader items={NAV_ITEMS} currentPath="/design-system" />

      <Container>
        <header className="py-14 md:py-20">
          <p className="eyebrow mb-4 text-bronze-ink">Phase 3 — design system</p>
          <h1 className="type-display max-w-4xl">
            Quiet <em>Gallery</em>
          </h1>
          <p className="type-lead mt-6 max-w-2xl text-muted">
            The ARAFAT GROUP design system: colour, typography, motion and reusable components.
            This page is a preview for review, not the homepage.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Badge variant="bronze">Draft for review</Badge>
            <Badge variant="neutral">No product data</Badge>
            <Badge variant="neutral">Tailwind 4 tokens</Badge>
            <Badge variant="neutral">CSS motion only</Badge>
          </div>
        </header>

        <PreviewSection
          id="vision"
          eyebrow="Direction alignment"
          title="A calm foundation for the full ARAFAT GROUP vision"
          description="Quiet Gallery is the base layer. The tokens and components support the original direction in Project_Brain.md. The experiences themselves arrive in later phases."
        >
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
              <p className="eyebrow text-bronze-ink">MOVÉ-inspired editorial</p>
              <p className="type-display mt-4 text-[2.25rem] leading-[1.05] md:text-[2.75rem]">
                Timeless <em>form</em>, considered detail.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted">
                The serif display style supports italic emphasis. Wide containers, image-led
                cards and aspect-locked image frames support editorial composition.
              </p>
            </div>
            <div className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-walnut">
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6">
                <GlassPanel tone="light" radius="full" className="px-6 py-3">
                  <span className="font-display text-xl text-charcoal">Floating glass pill</span>
                </GlassPanel>
                <GlassPanel tone="strong" radius="lg" className="w-full max-w-xs p-4">
                  <p className="text-sm text-charcoal">Panel over media</p>
                </GlassPanel>
              </div>
              <div className="p-6">
                <p className="eyebrow text-bronze">Liquid Glass, used with restraint</p>
                <p className="mt-4 text-sm leading-relaxed text-ivory/80">
                  Glass is for navigation, search, cart controls and selected overlays. Solid
                  surfaces carry the content. Glass is never the default for every component.
                </p>
              </div>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
              <p className="eyebrow text-bronze-ink">Cinematic 3D foundation</p>
              <ul className="mt-4 space-y-3 text-sm text-charcoal">
                <li>
                  <code className="text-bronze-ink">--z-base</code> to{' '}
                  <code className="text-bronze-ink">--z-modal</code>: layers for a 3D canvas
                  under floating interface.
                </li>
                <li>
                  <code className="text-bronze-ink">--duration-cinematic</code> and{' '}
                  <code className="text-bronze-ink">--ease-cinematic</code>: slow, calm camera-like
                  transitions.
                </li>
                <li>
                  <code className="text-bronze-ink">.reveal</code>: one scroll trigger today.
                  Scroll-driven scenes arrive in Phase 4.
                </li>
              </ul>
              <p className="mt-4 text-sm leading-relaxed text-muted">
                No 3D or animation libraries are installed in Phase 3. Reduced motion switches
                all of this off.
              </p>
            </div>
          </div>
        </PreviewSection>

        <PreviewSection
          id="logo"
          eyebrow="Brand identity"
          title="Architectural A — drafts for review"
          description="The lettermark is an A built like furniture: a flat apex, two tapered legs and a bronze crossbar that extends like the edge of a table. The logo is not final until you approve it."
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex min-h-56 min-w-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-line bg-warm-white p-8">
              <LogoHorizontal size="lg" />
            </div>
            <div className="flex min-h-56 min-w-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-line bg-sand p-8">
              <LogoStacked size="md" showTagline />
            </div>
            <div className="on-dark flex min-h-44 min-w-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] bg-charcoal p-8">
              <LogoHorizontal accent="dark" size="md" />
            </div>
            <div className="flex min-h-44 min-w-0 flex-wrap items-center justify-center gap-8 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-warm-white p-8">
              <LogoIcon className="size-14 text-charcoal" />
              <LogoHorizontal accent="mono" size="md" />
              <LogoIcon accent="light" className="size-8" />
            </div>
          </div>
          <Note>
            Draft SVG files: <code>arafat-logo-icon.svg</code>,{' '}
            <code>arafat-logo-horizontal-draft.svg</code>,{' '}
            <code>arafat-logo-stacked-draft.svg</code> and{' '}
            <code>arafat-logo-horizontal-reversed-draft.svg</code> in{' '}
            <code>apps/web/src/assets/brand/</code>. The wordmark in the SVG drafts uses live text.
            Final SVG assets will use outlined paths after your approval.
          </Note>
        </PreviewSection>

        <PreviewSection
          id="colour"
          eyebrow="Colour system"
          title="Warm neutrals with one bronze accent"
          description="All swatches below use the live theme tokens. Contrast checks are calculated in your browser from the same CSS variables, not copied from a table."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {PALETTE.map((color) => (
              <div
                key={color.token}
                className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-warm-white"
              >
                <div
                  className="flex h-24 items-end p-3"
                  style={{ backgroundColor: `var(${color.token})` }}
                >
                  <span className="font-sans text-[11px] font-medium tracking-[0.08em] text-charcoal/60">
                    {color.hex}
                  </span>
                </div>
                <div className="p-4">
                  <p className="font-sans text-sm font-medium text-charcoal">{color.name}</p>
                  <p className="mt-1 font-sans text-xs text-muted">{color.use}</p>
                  <code className="mt-2 block font-sans text-[11px] text-bronze-ink">
                    {color.token}
                  </code>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-warm-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h3 className="font-display text-2xl font-medium">Live contrast check (WCAG AA)</h3>
              <Badge variant={checks.length > 0 && failedTextChecks.length === 0 ? 'success' : 'warning'}>
                {checks.length === 0
                  ? 'Calculating…'
                  : failedTextChecks.length === 0
                    ? 'All text pairs pass'
                    : `${failedTextChecks.length} text pairs fail`}
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-left font-sans text-sm">
                <thead>
                  <tr className="border-b border-line text-[11px] tracking-[0.12em] text-muted uppercase">
                    <th className="px-5 py-3 font-medium">Pair</th>
                    <th className="px-5 py-3 font-medium">Ratio</th>
                    <th className="px-5 py-3 font-medium">Needs</th>
                    <th className="px-5 py-3 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {checks.map((check) => (
                    <tr key={check.label} className="border-b border-line last:border-0">
                      <td className="px-5 py-3 text-charcoal">{check.label}</td>
                      <td className="px-5 py-3 text-charcoal tabular-nums">
                        {check.ratio !== null ? `${check.ratio.toFixed(2)}:1` : 'n/a'}
                      </td>
                      <td className="px-5 py-3 text-muted tabular-nums">
                        {check.threshold.toFixed(1)}:1
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={check.passes ? 'success' : 'danger'}>
                          {check.passes
                            ? 'Pass'
                            : check.label.startsWith('Taupe')
                              ? 'Decorative only'
                              : 'Fail'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Note>
            Taupe is a decorative colour. It is not used for text or required controls. Use bronze
            ink on light surfaces and champagne bronze on charcoal.
          </Note>
        </PreviewSection>

        <PreviewSection
          id="typography"
          eyebrow="Typography"
          title="Cormorant Garamond + Inter"
          description="Self-hosted WOFF2 variable fonts from Fontsource (SIL Open Font License). No external font requests are made."
        >
          <div className="space-y-10 rounded-[var(--radius-lg)] border border-line bg-warm-white p-6 md:p-10">
            <div>
              <p className="eyebrow mb-3 text-muted">Display — Cormorant Garamond 500</p>
              <p className="font-display text-[clamp(2.75rem,7vw,5.75rem)] leading-[0.95] font-medium tracking-[-0.01em]">
                Quiet forms. Lasting presence.
              </p>
            </div>
            <div className="grid gap-8 border-t border-line pt-8 md:grid-cols-2">
              <div>
                <p className="eyebrow mb-2 text-muted">H1</p>
                <p className="font-display text-[2.25rem] leading-[1.05] font-medium tracking-[-0.01em] md:text-[3.5rem]">
                  Furniture, considered.
                </p>
              </div>
              <div>
                <p className="eyebrow mb-2 text-muted">H2</p>
                <p className="font-display text-[1.875rem] leading-[1.1] font-medium md:text-[2.75rem]">
                  A calmer way to furnish.
                </p>
              </div>
              <div>
                <p className="eyebrow mb-2 text-muted">H3 — Cormorant Garamond 600</p>
                <p className="font-display text-2xl leading-[1.15] font-semibold md:text-[2rem]">
                  Warm materials, honest lines.
                </p>
              </div>
              <div>
                <p className="eyebrow mb-2 text-muted">H4 — Inter 500</p>
                <p className="font-sans text-xl leading-snug font-medium">Interface heading</p>
              </div>
            </div>
            <div className="grid gap-8 border-t border-line pt-8 md:grid-cols-2">
              <div>
                <p className="eyebrow mb-2 text-bronze-ink">Eyebrow label</p>
                <p className="text-[1.0625rem] leading-[1.65] text-charcoal">
                  Body large. Introductions and editorial paragraphs use Inter at a relaxed line
                  height.
                </p>
              </div>
              <div>
                <p className="eyebrow mb-2 text-muted">Body, small, price</p>
                <p className="text-base leading-[1.6] text-charcoal">
                  Body text uses Inter 400. Keep lines near 68 characters for easy reading.
                </p>
                <p className="mt-2 text-sm text-muted">Small text for captions and helper notes.</p>
                <p className="mt-3">
                  <PriceDisplay amount={500} />{' '}
                  <span className="text-sm text-muted">— sample price, from formatUsd</span>
                </p>
              </div>
            </div>
          </div>
        </PreviewSection>

        <PreviewSection
          id="buttons"
          eyebrow="Controls"
          title="Buttons and interaction states"
          description="Hover, press and focus states are live. Use Tab to see the bronze-ink focus ring. Primary buttons are charcoal; bronze is rare."
        >
          <div className="space-y-8">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="bronze">Bronze</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="glass">Glass</Button>
              <Button variant="link">Text link</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button iconStart={<SearchIcon width={16} height={16} />}>With icon</Button>
              <Button variant="secondary" iconEnd={<ArrowRightIcon width={16} height={16} />}>
                Continue
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled>Disabled</Button>
              <Button loading>Loading</Button>
              <Button variant="secondary">Focus with Tab</Button>
              <Button variant="glass" iconStart={<CartIcon width={18} height={18} />}>
                Add to cart
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <IconButton label="Search">
                <SearchIcon />
              </IconButton>
              <IconButton label="Menu" variant="ghost">
                <MenuIcon />
              </IconButton>
              <IconButton label="Dark control" variant="dark">
                <CheckIcon />
              </IconButton>
              <IconButton label="Disabled control" disabled>
                <CartIcon />
              </IconButton>
            </div>
          </div>
        </PreviewSection>

        <PreviewSection
          id="glass"
          eyebrow="Surface"
          title="Glass panels"
          description="Glass is for navigation, search, cart controls and selected overlays. It is warm, with a bright hairline and one top highlight."
        >
          <div className="rounded-[var(--radius-lg)] bg-walnut p-6 md:p-10">
            <div className="grid gap-5 md:grid-cols-3">
              <GlassPanel tone="light" className="p-6">
                <p className="eyebrow text-charcoal/60">Light glass</p>
                <p className="mt-2 font-display text-2xl">Floating controls</p>
                <p className="mt-2 text-sm text-charcoal/75">
                  For light photography and open layouts.
                </p>
              </GlassPanel>
              <GlassPanel tone="strong" className="p-6">
                <p className="eyebrow text-charcoal/60">Strong glass</p>
                <p className="mt-2 font-display text-2xl">Navigation bar</p>
                <p className="mt-2 text-sm text-charcoal/75">
                  More opaque, for readable links and icons.
                </p>
              </GlassPanel>
              <GlassPanel tone="dark" className="p-6">
                <p className="eyebrow text-bronze">Dark glass</p>
                <p className="mt-2 font-display text-2xl">Overlay panel</p>
                <p className="mt-2 text-sm text-ivory/75">For menu drawers and media overlays.</p>
              </GlassPanel>
            </div>
          </div>
        </PreviewSection>

        <PreviewSection
          id="badges"
          eyebrow="Labels"
          title="Badges"
          description="Small uppercase labels. Status is never shown by colour alone; the text states it too."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Badge>Neutral</Badge>
            <Badge variant="bronze">Bronze</Badge>
            <Badge variant="dark">Dark</Badge>
            <Badge variant="success">In stock</Badge>
            <Badge variant="warning">Low stock</Badge>
            <Badge variant="danger">Sold out</Badge>
            <Badge variant="info">Made to order</Badge>
          </div>
        </PreviewSection>

        <PreviewSection
          id="search"
          eyebrow="Search"
          title="Search controls"
          description="Controlled glass search control with a clear button and keyboard focus ring. It is not connected to a backend yet."
        >
          <SearchDemo />
        </PreviewSection>

        <PreviewSection
          id="headings"
          eyebrow="Sections"
          title="Section headings"
          description="An eyebrow, a serif heading, an optional description and an optional action."
        >
          <div className="space-y-12 rounded-[var(--radius-lg)] border border-line bg-warm-white p-6 md:p-10">
            <SectionHeading
              eyebrow="Left aligned"
              title="Considered living"
              description="Optional description text sits below the heading with a comfortable line length."
              action={
                <Button variant="secondary" size="sm" iconEnd={<ArrowRightIcon width={15} height={15} />}>
                  View all
                </Button>
              }
            />
            <SectionHeading
              align="center"
              eyebrow="Centered"
              title="Quiet details matter"
              description="Centered headings work well for short editorial introductions."
            />
          </div>
        </PreviewSection>

        <PreviewSection
          id="cards"
          eyebrow="Catalogue components"
          title="Cards and price displays"
          description="These cards show layout only. Names, materials, images and prices are placeholders. Real data comes from the catalogue in Phase 5."
        >
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <ProductCard
              name="Product name placeholder"
              category="Category"
              material="Material / finish"
              price={500}
              href="#cards"
              badge={{ label: 'New', variant: 'neutral' }}
              placeholderLabel="4:5 image placeholder"
            />
            <ProductCard
              name="Product name placeholder"
              category="Category"
              price={500}
              href="#cards"
              placeholderLabel="4:5 image placeholder"
            />
            <ProductCard
              name="Product name placeholder"
              category="Category"
              price={500}
              href="#cards"
              badge={{ label: 'Sold out', variant: 'danger' }}
              placeholderLabel="4:5 image placeholder"
            />
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:max-w-3xl">
            <CategoryCard
              name="Category name"
              description="Optional short line"
              href="#cards"
              placeholderLabel="3:4 image placeholder"
            />
            <CategoryCard
              name="Category name"
              description="Optional short line"
              href="#cards"
              placeholderLabel="3:4 image placeholder"
            />
          </div>

          <div className="mt-10 flex flex-wrap items-baseline gap-8 rounded-[var(--radius-md)] border border-line bg-warm-white p-6">
            <div>
              <p className="eyebrow mb-1 text-muted">Price small</p>
              <PriceDisplay amount={500} size="sm" />
            </div>
            <div>
              <p className="eyebrow mb-1 text-muted">Price medium</p>
              <PriceDisplay amount={500} size="md" />
            </div>
            <div>
              <p className="eyebrow mb-1 text-muted">Price large</p>
              <PriceDisplay amount={500} size="lg" />
            </div>
            <p className="text-sm text-muted">All prices use formatUsd from @arafat/shared.</p>
          </div>
        </PreviewSection>

        <PreviewSection
          id="image"
          eyebrow="Media"
          title="Image containers"
          description="Fixed aspect ratios with a sand placeholder until real Cloudinary assets exist. No external image URLs are used."
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(['1/1', '4/5', '3/4', '16/9'] as const).map((aspect) => (
              <ImageContainer
                key={aspect}
                alt={`${aspect} image container placeholder`}
                aspect={aspect}
                placeholderLabel={`${aspect} placeholder`}
              />
            ))}
          </div>
        </PreviewSection>

        <PreviewSection
          id="foundations"
          eyebrow="Foundations"
          title="Spacing, radius and depth"
          description="A 4px spacing base, small radii on content and larger radii only on glass panels and pills."
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
              <h3 className="font-display text-2xl font-medium">Spacing</h3>
              <ul className="mt-4 space-y-2">
                {SPACING.map((value) => (
                  <li key={value} className="flex items-center gap-4 font-sans text-xs text-muted">
                    <span className="w-12 tabular-nums">{value}px</span>
                    <span
                      className="h-2 rounded-xs bg-charcoal"
                      style={{ width: `${Math.min(value, 128)}px` }}
                    />
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-8">
              <div className="rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
                <h3 className="font-display text-2xl font-medium">Radius</h3>
                <div className="mt-4 flex flex-wrap items-end gap-6">
                  {RADII.map((radius) => (
                    <div key={radius} className="text-center">
                      <div
                        className="size-16 border border-line-strong bg-sand"
                        style={{ borderRadius: `var(--radius-${radius})` }}
                      />
                      <p className="mt-2 font-sans text-xs text-muted">{radius}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
                <h3 className="font-display text-2xl font-medium">Shadows</h3>
                <div className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">
                  {SHADOWS.map((shadow) => (
                    <div key={shadow} className="text-center">
                      <div
                        className="h-16 rounded-[var(--radius-md)] bg-warm-white"
                        style={{ boxShadow: `var(--shadow-${shadow})` }}
                      />
                      <p className="mt-3 font-sans text-xs text-muted">{shadow}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </PreviewSection>

        <PreviewSection
          id="motion"
          eyebrow="Motion"
          title="CSS-based animation"
          description="Motion is soft and short. It uses only CSS transitions and one small IntersectionObserver for scroll reveals. No animation libraries are installed."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-2xl font-medium">Reduced motion</h3>
                <Badge variant={reducedMotion === null ? 'neutral' : reducedMotion ? 'success' : 'neutral'}>
                  {reducedMotion === null
                    ? 'Checking…'
                    : reducedMotion
                      ? 'On — motion is off'
                      : 'Off — motion is on'}
                </Badge>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Turn on “Reduce motion” in your operating system. Then reload this page. Reveals,
                hovers, spinners and transitions stop moving, and all content appears at once.
              </p>
              {reducedMotion !== null ? (
                <Button
                  className="mt-4"
                  variant="secondary"
                  size="sm"
                  onClick={() => window.location.reload()}
                >
                  Reload to test
                </Button>
              ) : null}
            </div>
            <Reveal className="rounded-[var(--radius-lg)] border border-line bg-sand p-6">
              <p className="eyebrow text-bronze-ink">Scroll reveal</p>
              <p className="mt-2 font-display text-2xl">This panel fades up once.</p>
              <p className="mt-2 text-sm text-muted">
                It uses opacity and an 18px rise, then stays still.
              </p>
            </Reveal>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-8 rounded-[var(--radius-lg)] border border-line bg-warm-white p-6">
            <div>
              <p className="eyebrow mb-3 text-muted">Skeleton</p>
              <div className="skeleton h-12 w-48 rounded-[var(--radius-sm)]" aria-hidden="true" />
            </div>
            <div>
              <p className="eyebrow mb-3 text-muted">Spinner (in Button)</p>
              <Button loading size="sm">
                Loading
              </Button>
            </div>
            <p className="max-w-sm text-sm text-muted">
              Durations: 160ms fast, 240ms base, 600ms slow, 1000ms cinematic. Easing is calm, with
              no bounce.
            </p>
          </div>
        </PreviewSection>

        <footer className="mt-8 border-t border-line pt-8 text-sm text-muted">
          <p>
            ARAFAT GROUP design system preview. Implementation details are recorded in the
            project decision log. No homepage, product pages or backend changes are included in
            Phase 3.
          </p>
        </footer>
      </Container>
    </div>
  );
}

export default function DesignSystemPage() {
  return <ComponentGallery />;
}
