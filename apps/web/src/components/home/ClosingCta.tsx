import { Container } from '../ui/Container';
import { Button } from '../ui/Button';
import { cloudinaryUrl, cloudinarySrcSet, mediaAssets, MEDIA_WIDTHS } from '../../data/media';

const ASSET_NUMBER = 20;

export function ClosingCta() {
  const asset = mediaAssets.find((a) => a.number === ASSET_NUMBER);
  if (!asset) throw new Error(`Closing CTA asset #${ASSET_NUMBER} is missing.`);

  return (
    <section
      id="closing-cta"
      aria-labelledby="closing-cta-heading"
      className="relative overflow-hidden"
    >
      <div className="absolute inset-0">
        <img
          src={cloudinaryUrl(asset.publicId, 1280)}
          srcSet={cloudinarySrcSet(
            asset.publicId,
            MEDIA_WIDTHS.filter((w) => w <= asset.width),
          )}
          sizes="100vw"
          alt=""
          aria-hidden="true"
          width={asset.width}
          height={asset.height}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
        <div className="absolute inset-0 bg-ivory/70 backdrop-blur-[2px]" />
      </div>

      <Container width="narrow" className="relative py-24 md:py-32 lg:py-40">
        <div className="text-center">
          <p className="eyebrow mb-4 text-bronze-ink">ARAFAT GROUP</p>
          <h2
            id="closing-cta-heading"
            className="font-display text-[2.5rem] leading-[1.05] tracking-[-0.01em] text-charcoal md:text-[3.5rem]"
          >
            Make room for better living.
          </h2>
          <p className="mx-auto mt-5 max-w-[44ch] text-base leading-[1.7] text-muted md:text-[1.0625rem]">
            Explore the collections and find the pieces that shape your home.
          </p>
          <div className="mt-8 flex justify-center">
            <Button href="#collections" variant="primary" size="lg">
              Explore Collections
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}