import { useEffect, useRef } from 'react';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { cloudinaryUrl, cloudinarySrcSet, mediaAssets, MEDIA_WIDTHS } from '../../data/media';
import { gsap, registerGsap, prefersReducedMotion } from '../../lib/gsap';

type CraftImage = {
  assetNumber: number;
  width: number;
  aspect: string;
};

const LARGE: CraftImage = { assetNumber: 20, width: 960, aspect: 'aspect-[4/5]' };
const SMALL: CraftImage = { assetNumber: 37, width: 640, aspect: 'aspect-[4/3]' };

export function CraftSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const largeImageRef = useRef<HTMLImageElement>(null);
  const smallImageRef = useRef<HTMLImageElement>(null);

  const largeAsset = mediaAssets.find((a) => a.number === LARGE.assetNumber);
  const smallAsset = mediaAssets.find((a) => a.number === SMALL.assetNumber);
  if (!largeAsset || !smallAsset) {
    throw new Error('Craft section assets are missing from the media manifest.');
  }

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    registerGsap();

    const ctx = gsap.context(() => {
      const isDesktop = window.matchMedia('(min-width: 768px)').matches;

      gsap.from(section.querySelectorAll<HTMLElement>('[data-craft-reveal]'), {
        opacity: 0,
        y: 20,
        duration: 0.8,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 80%',
          toggleActions: 'play none none none',
        },
      });

      if (isDesktop && largeImageRef.current) {
        gsap.fromTo(
          largeImageRef.current,
                      { yPercent: -3, scale: 1.04 },
            {
              yPercent: 3,
              scale: 1.04,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          },
        );
      }
    }, section);

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <section
      id="craft"
      ref={sectionRef}
      aria-labelledby="craft-heading"
      className="section-space bg-ivory"
    >
      <Container width="wide">
        <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-12 md:gap-12 lg:gap-16">
          <div className="md:col-span-7">
            <div className="relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
              <div className={LARGE.aspect}>
                <img
                  ref={largeImageRef}
                  src={cloudinaryUrl(largeAsset.publicId, LARGE.width)}
                  srcSet={cloudinarySrcSet(
                    largeAsset.publicId,
                    MEDIA_WIDTHS.filter((w) => w <= largeAsset.width),
                  )}
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  alt={largeAsset.alt}
                  width={largeAsset.width}
                  height={largeAsset.height}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-contain"
                  style={{ transform: 'scale(1.04)' }}
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-5 md:pt-12">
            <div data-craft-reveal>
              <SectionHeading
                eyebrow="Craft"
                title="Considered to the last detail."
                description="Every piece is chosen for how it lives in a room, how it feels to use, and how it settles beside the things you already love."
              />
            </div>

            <p data-craft-reveal className="mt-6 max-w-[44ch] text-base leading-[1.7] text-muted">
              Design, comfort and proportion in quiet balance. Nothing more is needed, and nothing is
              left to chance.
            </p>

            <div data-craft-reveal className="mt-8">
              <div className="relative overflow-hidden rounded-[var(--radius-md)] bg-sand">
                <div className={SMALL.aspect}>
                  <img
                    ref={smallImageRef}
                    src={cloudinaryUrl(smallAsset.publicId, SMALL.width)}
                    srcSet={cloudinarySrcSet(
                      smallAsset.publicId,
                      MEDIA_WIDTHS.filter((w) => w <= smallAsset.width),
                    )}
                    sizes="(min-width: 1024px) 42vw, 100vw"
                    alt={smallAsset.alt}
                    width={smallAsset.width}
                    height={smallAsset.height}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}