import { useEffect, useState } from 'react';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { CategoryCard } from '../ui/CategoryCard';
import { Reveal } from '../ui/Reveal';
import { cloudinaryUrl, cloudinarySrcSet, mediaAssets, MEDIA_WIDTHS } from '../../data/media';
import { apiRequest } from '../../lib/api';

type CollectionDef = {
  name: string;
  assetNumber: number;
  description: string;
};

type CollectionItem = {
  name: string;
  description: string;
  publicId: string;
  alt: string;
};

const COLLECTION_DEFS: CollectionDef[] = [
  { name: 'Living Room', assetNumber: 20, description: 'Seating and tables' },
  { name: 'Bedroom', assetNumber: 35, description: 'Beds and storage' },
  { name: 'Dining', assetNumber: 27, description: 'Tables and chairs' },
  { name: 'Office', assetNumber: 45, description: 'Desks and chairs' },
  { name: 'Accent Pieces', assetNumber: 37, description: 'Consoles and accents' },
];

function fallbackCollections(): CollectionItem[] {
  return COLLECTION_DEFS.map((def) => {
    const asset = mediaAssets.find((item) => item.number === def.assetNumber);
    if (!asset) {
      throw new Error(`Collection asset #${def.assetNumber} is missing from the media manifest.`);
    }
    return { name: def.name, description: def.description, publicId: asset.publicId, alt: asset.alt };
  });
}

export function CollectionsSection() {
  const [collections, setCollections] = useState<CollectionItem[]>(fallbackCollections());

  useEffect(() => {
    let active = true;
    apiRequest<Array<{ name: string; description: string | null; imagePublicId: string | null }>>('/collections')
      .then((result) => {
        if (!active) return;
        const mapped = result
          .filter((item) => item.imagePublicId)
          .map((item) => ({
            name: item.name,
            description: item.description ?? 'Curated pieces',
            publicId: item.imagePublicId as string,
            alt: item.name,
          }));
        if (mapped.length > 0) setCollections(mapped);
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
      id="collections"
      aria-labelledby="collections-heading"
      className="section-space bg-ivory"
    >
      <Container width="wide">
        <SectionHeading
          eyebrow="Collections"
          title="Curated by room"
          description="Explore furniture by the spaces it shapes."
        />
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 md:gap-6">
          {collections.map((item, index) => (
            <Reveal key={`${item.name}-${index}`} delay={index * 80}>
              <CategoryCard
                name={item.name}
                href="#collections"
                description={item.description}
                imageSrc={cloudinaryUrl(item.publicId, 640)}
                imageSrcSet={cloudinarySrcSet(item.publicId, MEDIA_WIDTHS.filter((w) => w <= 1024))}
                imageSizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                imageAlt={item.alt}
                aspect="3/4"
              />
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
