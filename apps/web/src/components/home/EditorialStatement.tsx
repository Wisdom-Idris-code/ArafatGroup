import { Container } from '../ui/Container';
import { GlassPanel } from '../ui/GlassPanel';
import { Reveal } from '../ui/Reveal';

export function EditorialStatement() {
  return (
    <section
      id="our-story"
      aria-labelledby="editorial-heading"
      className="section-space bg-warm-white"
    >
      <Container width="narrow">
        <Reveal>
          <GlassPanel
            tone="light"
            radius="lg"
            className="px-8 py-12 md:px-12 md:py-16"
          >
            <p className="eyebrow mb-4 text-bronze-ink">Our approach</p>
            <h2
              id="editorial-heading"
              className="font-display text-[2rem] leading-[1.05] tracking-[-0.01em] text-charcoal md:text-[3rem]"
            >
              Spaces that hold the way you live.
            </h2>
            <p className="mt-6 max-w-[52ch] text-base leading-[1.7] text-muted md:text-[1.0625rem]">
              We curate furniture for rooms that feel calm, considered and complete.
              Each piece is chosen for proportion, comfort and the way light moves
              through a space.
            </p>
          </GlassPanel>
        </Reveal>
      </Container>
    </section>
  );
}