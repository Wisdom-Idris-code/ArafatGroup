import { HeroSection } from '../components/home/HeroSection';
import { EditorialStatement } from '../components/home/EditorialStatement';
import { CollectionsSection } from '../components/home/CollectionsSection';
import { FeaturedPieces } from '../components/home/FeaturedPieces';
import { ScrollStory } from '../components/home/ScrollStory';
import { CraftSection } from '../components/home/CraftSection';
import { LookbookSection } from '../components/home/LookbookSection';
import { ClosingCta } from '../components/home/ClosingCta';
import { SiteFooter } from '../components/ui/SiteFooter';
import { SiteHeader } from '../components/ui/SiteHeader';
import type { NavItem } from '../components/ui/NavLink';

const NAV_ITEMS: NavItem[] = [
  { label: 'Collections', href: '#collections' },
  { label: 'Our Story', href: '#our-story' },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-ivory text-charcoal">
      <SiteHeader items={NAV_ITEMS} currentPath="/" />

      <main id="main-content">
        <HeroSection />
        <EditorialStatement />
        <CollectionsSection />
        <FeaturedPieces />
        <ScrollStory />
        <CraftSection />
        <LookbookSection />
        <ClosingCta />
      </main>
      <SiteFooter
        links={[
          { label: 'Home', href: '/' },
          { label: 'Collections', href: '#collections' },
          { label: 'Our Story', href: '#our-story' },
        ]}
      />
    </div>
  );
}
