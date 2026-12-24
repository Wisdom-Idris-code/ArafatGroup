import { Button } from '../ui/Button';
import { Container } from '../ui/Container';
import {
  cloudinaryUrl,
  cloudinarySrcSet,
  mediaAssets,
  MEDIA_WIDTHS,
} from '../../data/media';

// Provisional hero asset. Replace only this number when a verified hero image is approved.
const HERO_ASSET_NUMBER = 72;

const heroAsset = mediaAssets.find((asset) => asset.number === HERO_ASSET_NUMBER);

export function HeroSection() {
  if (!heroAsset) {
    throw new Error(`Hero asset #${HERO_ASSET_NUMBER} is missing from the media manifest.`);
  }

  const heroWidths = MEDIA_WIDTHS.filter((width) => width <= heroAsset.width);

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden bg-sand"
    >
      <div className="relative aspect-[4/5] sm:aspect-[16/9] lg:aspect-[1363/676]">
        <img
          src={cloudinaryUrl(heroAsset.publicId, heroAsset.width, { quality: 'best' })}
          srcSet={cloudinarySrcSet(heroAsset.publicId, heroWidths, { quality: 'best' })}
          sizes="100vw"
          alt={heroAsset.alt}
          width={heroAsset.width}
          height={heroAsset.height}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          style={{ objectPosition: 'center 55%' }}
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-ivory/40 via-ivory/15 to-transparent"
        />

        <div className="absolute inset-0 flex items-center">
          <Container width="wide" className="w-full">
            <div className="max-w-md sm:max-w-lg lg:max-w-xl">
              <h1
                id="hero-heading"
                className="type-display text-charcoal"
              >
                Living, elevated.
              </h1>
              <div className="mt-6 md:mt-8">
                <Button href="#collections" variant="primary" size="lg">
                  Discover Your Style
                </Button>
              </div>
            </div>
          </Container>
        </div>
      </div>
    </section>
  );
}
