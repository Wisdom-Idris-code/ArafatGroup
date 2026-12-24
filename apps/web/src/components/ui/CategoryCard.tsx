import { cn } from '../../lib/cn';
import { ArrowRightIcon } from './icons';
import { ImageContainer, type ImageAspect } from './ImageContainer';

export type CategoryCardProps = {
  name: string;
  href: string;
  description?: string;
  imageSrc?: string;
  imageSrcSet?: string;
  imageSizes?: string;
  imageAlt?: string;
  aspect?: ImageAspect;
  placeholderLabel?: string;
  className?: string;
};

/** Category link card with a dark scrim at the bottom for legible text. */
export function CategoryCard({
  name,
  href,
  description,
  imageSrc,
  imageSrcSet,
  imageSizes,
  imageAlt,
  aspect = '3/4',
  placeholderLabel,
  className,
}: CategoryCardProps) {
  return (
    <a
      href={href}
      className={cn(
        'group block rounded-[var(--radius-md)] text-ivory no-underline outline-offset-4',
        className,
      )}
    >
      <ImageContainer
        src={imageSrc}
        srcSet={imageSrcSet}
        sizes={imageSizes}
        alt={imageAlt ?? name}
        aspect={aspect}
        placeholderLabel={placeholderLabel}
        imageClassName={imageSrc ? 'group-hover:scale-[1.03]' : undefined}
        className="shadow-[var(--shadow-sm)] transition-shadow duration-[var(--duration-base)] group-hover:shadow-[var(--shadow-md)]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-charcoal/75 via-charcoal/10 to-transparent"
        />
        <div className="relative flex items-end justify-between gap-3 p-5">
          <div>
            <h3 className="font-display text-2xl leading-tight font-medium text-ivory md:text-[1.75rem]">
              {name}
            </h3>
            {description ? (
              <p className="mt-1 text-sm text-ivory/80">{description}</p>
            ) : null}
          </div>
          <span
            aria-hidden="true"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-ivory/30 text-ivory transition-[transform,background-color] duration-[var(--duration-base)] ease-[var(--ease-standard)] group-hover:translate-x-1 group-hover:bg-ivory/15"
          >
            <ArrowRightIcon width={18} height={18} />
          </span>
        </div>
      </ImageContainer>
    </a>
  );
}
