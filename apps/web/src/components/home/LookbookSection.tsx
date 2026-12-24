import { useEffect, useRef } from 'react';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { cloudinaryUrl, cloudinarySrcSet, mediaAssets, MEDIA_WIDTHS } from '../../data/media';
import { gsap, registerGsap, prefersReducedMotion } from '../../lib/gsap';

type LookItem = {
  assetNumber: number;
  width: number;
  aspect: string;
  caption?: string;
  span?: string;
};

const ITEMS: LookItem[] = [
  { assetNumber: 72, width: 1280, aspect: 'aspect-[2/1]', caption: 'Living spaces' },
  { assetNumber: 38, width: 640, aspect: 'aspect-[9/16]', caption: 'Accent seating' },
  { assetNumber: 57, width: 640, aspect: 'aspect-square', caption: 'Quiet corners' },
  { assetNumber: 65, width: 640, aspect: 'aspect-[2/3]', caption: 'Considered details' },
  { assetNumber: 22, width: 640, aspect: 'aspect-square', caption: 'Soft forms' },
  { assetNumber: 54, width: 1280, aspect: 'aspect-[3/4]', caption: 'Restful rooms' },
];

export function LookbookSection() {
  const sectionRef = useRef<HTMLElement>(null);

  const items = ITEMS.map((item) => {
    const asset = mediaAssets.find((a) => a.number === item.assetNumber);
    if (!asset) throw new Error(`Lookbook asset #${item.assetNumber} is missing.`);
    return { ...item, asset };
  });

  const banner = items[0]!;
  const tallLeft = items[1]!;
  const square = items[2]!;
  const tallRight = items[3]!;
  const squareTwo = items[4]!;
  const closing = items[5]!;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    registerGsap();

    const ctx = gsap.context(() => {
      const targets = section.querySelectorAll<HTMLElement>('[data-look-reveal]');
      gsap.from(targets, {
        opacity: 0,
        y: 22,
        duration: 0.8,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 82%',
          toggleActions: 'play none none none',
        },
      });
    }, section);

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <section
      id="lookbook"
      ref={sectionRef}
      aria-labelledby="lookbook-heading"
      className="section-space bg-warm-white"
    >
      <Container width="wide">
        <SectionHeading
          eyebrow="Lookbook"
          title="The Lookbook"
          description="Rooms, pieces and the spaces between them."
        />

        <div className="mt-12 space-y-6 md:space-y-8">
          {/* Wide banner */}
          <figure data-look-reveal className="group relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
            <div className={banner.aspect}>
              <img
                src={cloudinaryUrl(banner.asset.publicId, banner.width)}
                srcSet={cloudinarySrcSet(banner.asset.publicId, MEDIA_WIDTHS.filter((w) => w <= banner.asset.width))}
                sizes="100vw"
                alt={banner.asset.alt}
                width={banner.asset.width}
                height={banner.asset.height}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
            {banner.caption && (
              <figcaption className="absolute bottom-4 left-4 rounded-full bg-charcoal/70 px-3 py-1 text-xs uppercase tracking-[0.18em] text-ivory">
                {banner.caption}
              </figcaption>
            )}
          </figure>

          {/* Three-column varied heights */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
            <figure
              data-look-reveal
              className="group relative overflow-hidden rounded-[var(--radius-md)] bg-sand"
            >
              <div className={tallLeft.aspect}>
                <img
                  src={cloudinaryUrl(tallLeft.asset.publicId, tallLeft.width)}
                  srcSet={cloudinarySrcSet(tallLeft.asset.publicId, MEDIA_WIDTHS.filter((w) => w <= tallLeft.asset.width))}
                  sizes="(min-width: 768px) 33vw, 100vw"
                  alt={tallLeft.asset.alt}
                  width={tallLeft.asset.width}
                  height={tallLeft.asset.height}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>
              {tallLeft.caption && (
                <figcaption className="absolute bottom-4 left-4 rounded-full bg-charcoal/70 px-3 py-1 text-xs uppercase tracking-[0.18em] text-ivory">
                  {tallLeft.caption}
                </figcaption>
              )}
            </figure>

            <div className="flex flex-col gap-6 md:gap-8">
              <figure data-look-reveal className="group relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
                <div className={square.aspect}>
                  <img
                    src={cloudinaryUrl(square.asset.publicId, square.width)}
                    srcSet={cloudinarySrcSet(square.asset.publicId, MEDIA_WIDTHS.filter((w) => w <= square.asset.width))}
                    sizes="(min-width: 768px) 33vw, 100vw"
                    alt={square.asset.alt}
                    width={square.asset.width}
                    height={square.asset.height}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                {square.caption && (
                  <figcaption className="absolute bottom-4 left-4 rounded-full bg-charcoal/70 px-3 py-1 text-xs uppercase tracking-[0.18em] text-ivory">
                    {square.caption}
                  </figcaption>
                )}
              </figure>

              <figure data-look-reveal className="group relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
                <div className={squareTwo.aspect}>
                  <img
                    src={cloudinaryUrl(squareTwo.asset.publicId, squareTwo.width)}
                    srcSet={cloudinarySrcSet(squareTwo.asset.publicId, MEDIA_WIDTHS.filter((w) => w <= squareTwo.asset.width))}
                    sizes="(min-width: 768px) 33vw, 100vw"
                    alt={squareTwo.asset.alt}
                    width={squareTwo.asset.width}
                    height={squareTwo.asset.height}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                {squareTwo.caption && (
                  <figcaption className="absolute bottom-4 left-4 rounded-full bg-charcoal/70 px-3 py-1 text-xs uppercase tracking-[0.18em] text-ivory">
                    {squareTwo.caption}
                  </figcaption>
                )}
              </figure>
            </div>

            <figure data-look-reveal className="group relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
              <div className={tallRight.aspect}>
                <img
                  src={cloudinaryUrl(tallRight.asset.publicId, tallRight.width)}
                  srcSet={cloudinarySrcSet(tallRight.asset.publicId, MEDIA_WIDTHS.filter((w) => w <= tallRight.asset.width))}
                  sizes="(min-width: 768px) 33vw, 100vw"
                  alt={tallRight.asset.alt}
                  width={tallRight.asset.width}
                  height={tallRight.asset.height}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>
              {tallRight.caption && (
                <figcaption className="absolute bottom-4 left-4 rounded-full bg-charcoal/70 px-3 py-1 text-xs uppercase tracking-[0.18em] text-ivory">
                  {tallRight.caption}
                </figcaption>
              )}
            </figure>
          </div>

          {/* Closing wide image */}
          <figure data-look-reveal className="group relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
            <div className={closing.aspect}>
              <img
                src={cloudinaryUrl(closing.asset.publicId, closing.width)}
                srcSet={cloudinarySrcSet(closing.asset.publicId, MEDIA_WIDTHS.filter((w) => w <= closing.asset.width))}
                sizes="100vw"
                alt={closing.asset.alt}
                width={closing.asset.width}
                height={closing.asset.height}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
            {closing.caption && (
              <figcaption className="absolute bottom-4 left-4 rounded-full bg-charcoal/70 px-3 py-1 text-xs uppercase tracking-[0.18em] text-ivory">
                {closing.caption}
              </figcaption>
            )}
          </figure>
        </div>
      </Container>
    </section>
  );
}