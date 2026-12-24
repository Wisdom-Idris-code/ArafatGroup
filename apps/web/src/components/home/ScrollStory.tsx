import { useEffect, useRef } from 'react';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { cloudinaryUrl, cloudinarySrcSet, mediaAssets, MEDIA_WIDTHS } from '../../data/media';
import { gsap, registerGsap, prefersReducedMotion } from '../../lib/gsap';

type StoryPanel = {
  assetNumber: number;
  eyebrow: string;
  title: string;
  body: string;
};

const PANELS: StoryPanel[] = [
  {
    assetNumber: 57,
    eyebrow: 'Living',
    title: 'Rooms that hold the way you live.',
    body: 'Furniture chosen for proportion, comfort and the way light moves through a space.',
  },
  {
    assetNumber: 65,
    eyebrow: 'Detail',
    title: 'Objects that earn their place.',
    body: 'Each piece is considered for the room it enters and the life it serves.',
  },
  {
    assetNumber: 21,
    eyebrow: 'Composition',
    title: 'Spaces composed, not decorated.',
    body: 'A calm arrangement of form, texture and light.',
  },
];

export function ScrollStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const panelRefs = useRef<(HTMLElement | null)[]>([]);
  const imageRefs = useRef<(HTMLImageElement | null)[]>([]);

  const panels = PANELS.map((panel) => {
    const asset = mediaAssets.find((item) => item.number === panel.assetNumber);
    if (!asset) {
      throw new Error(`Scroll story asset #${panel.assetNumber} is missing from the media manifest.`);
    }
    return { ...panel, asset };
  });

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    if (prefersReducedMotion()) {
      return;
    }

    registerGsap();

    const ctx = gsap.context(() => {
      const isDesktop = window.matchMedia('(min-width: 768px)').matches;

      panelRefs.current.forEach((panel, index) => {
        if (!panel) return;

        const image = imageRefs.current[index];
        const text = panel.querySelector<HTMLElement>('[data-story-text]');

        gsap.from(panel, {
          opacity: 0,
          y: 24,
          duration: 0.8,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: panel,
            start: 'top 82%',
            toggleActions: 'play none none none',
          },
        });

        if (text) {
          const children = text.querySelectorAll<HTMLElement>('[data-story-line]');
          gsap.from(children, {
            opacity: 0,
            y: 16,
            duration: 0.7,
            stagger: 0.1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: panel,
              start: 'top 78%',
              toggleActions: 'play none none none',
            },
          });
        }

        if (isDesktop && image) {
          gsap.fromTo(
            image,
            { yPercent: -4, scale: 1.05 },
            {
              yPercent: 4,
              scale: 1.05,
              ease: 'none',
              scrollTrigger: {
                trigger: panel,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            },
          );
        }
      });
    }, section);

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <section
      id="scroll-story"
      ref={sectionRef}
      aria-labelledby="scroll-story-heading"
      className="section-space bg-warm-white"
    >
      <Container width="wide">
        <SectionHeading
          eyebrow="Story"
          title="A quiet way of living"
          description="A few rooms, and the pieces that shape them."
        />
      </Container>

      <div className="mt-12 space-y-20 md:space-y-28">
        {panels.map((panel, index) => {
          const reversed = index % 2 === 1;
          return (
            <Container width="wide" key={panel.asset.number}>
              <article
                ref={(node) => {
                  panelRefs.current[index] = node;
                }}
                className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-12 lg:gap-16"
              >
                <div className={reversed ? 'md:order-2' : ''}>
                  <div className="relative overflow-hidden rounded-[var(--radius-md)] bg-sand aspect-[4/5]">
                    <img
                      ref={(node) => {
                        imageRefs.current[index] = node;
                      }}
                      src={cloudinaryUrl(panel.asset.publicId, 960)}
                      srcSet={cloudinarySrcSet(
                        panel.asset.publicId,
                        MEDIA_WIDTHS.filter((w) => w <= panel.asset.width),
                      )}
                      sizes="(min-width: 1024px) 50vw, 100vw"
                      alt={panel.asset.alt}
                      width={panel.asset.width}
                      height={panel.asset.height}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 size-full object-contain"
                      style={{ transform: 'scale(1.05)' }}
                    />
                  </div>
                </div>

                <div data-story-text className={reversed ? 'md:order-1' : ''}>
                  <p data-story-line className="eyebrow mb-3 text-bronze-ink">
                    {panel.eyebrow}
                  </p>
                  <h3
                    data-story-line
                    className="font-display text-[2rem] leading-[1.05] tracking-[-0.01em] text-charcoal md:text-[2.75rem]"
                  >
                    {panel.title}
                  </h3>
                  <p
                    data-story-line
                    className="mt-5 max-w-[46ch] text-base leading-[1.7] text-muted md:text-[1.0625rem]"
                  >
                    {panel.body}
                  </p>
                </div>
              </article>
            </Container>
          );
        })}
      </div>
    </section>
  );
}