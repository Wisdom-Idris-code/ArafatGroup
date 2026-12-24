import { useEffect, useState } from 'react';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { ImageContainer } from '../ui/ImageContainer';
import { Reveal } from '../ui/Reveal';
import { cloudinaryUrl, cloudinarySrcSet, mediaAssets, MEDIA_WIDTHS } from '../../data/media';
import { apiRequest } from '../../lib/api';

type Piece = {
  publicId: string;
  alt: string;
  width: number;
};

const PIECE_DEFS: { assetNumber: number }[] = [
  { assetNumber: 17 },
  { assetNumber: 35 },
  { assetNumber: 49 },
  { assetNumber: 59 },
  { assetNumber: 64 },
  { assetNumber: 70 },
];

function fallbackPieces(): Piece[] {
  return PIECE_DEFS.map((def) => {
    const asset = mediaAssets.find((item) => item.number === def.assetNumber);
    if (!asset) {
      throw new Error(`Featured piece asset #${def.assetNumber} is missing from the media manifest.`);
    }
    return { publicId: asset.publicId, alt: asset.alt, width: asset.width };
  });
}

export function FeaturedPieces() {
  const [pieces, setPieces] = useState<Piece[]>(fallbackPieces());

  useEffect(() => {
    let active = true;
    apiRequest<any>(
      '/products/featured',
      { query: { limit: 6 } },
    )
      .then((result) => {
        if (!active) return;
        const mapped = (result.items ?? [])
          .map((item: any) => item.primaryImage)
          .filter((image: any): image is { cloudinaryPublicId: string; alt: string | null; width: number | null } => Boolean(image))
          .map((image: any) => ({ publicId: image.cloudinaryPublicId, alt: image.alt ?? 'Featured piece', width: image.width ?? 640 }));
        if (mapped.length > 0) setPieces(mapped);
      })
      .catch(() => {
        // Keep the approved fallback imagery when the catalogue is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="selected-pieces"
      aria-labelledby="selected-pieces-heading"
      className="section-space bg-ivory"
    >
      <Container width="wide">
        <SectionHeading
          eyebrow="Featured"
          title="Selected Pieces"
          description="A small selection of individual pieces."
        />
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-6">
          {pieces.map((piece, index) => (
            <Reveal key={`${piece.publicId}-${index}`} delay={index * 60}>
              <figure className="group relative">
                <ImageContainer
                  src={cloudinaryUrl(piece.publicId, 640)}
                  srcSet={cloudinarySrcSet(
                    piece.publicId,
                    MEDIA_WIDTHS.filter((w) => w <= piece.width),
                  )}
                  alt={piece.alt}
                  aspect="4/5"
                  fit="contain"
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  imageClassName="group-hover:scale-[1.02]"
                  className="shadow-[var(--shadow-sm)] transition-shadow duration-[var(--duration-base)] group-hover:shadow-[var(--shadow-md)]"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-3 left-3 z-10 font-display text-sm tracking-[0.12em] text-charcoal/70"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
              </figure>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
