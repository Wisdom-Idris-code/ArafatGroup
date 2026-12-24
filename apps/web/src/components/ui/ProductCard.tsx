import { cn } from '../../lib/cn';
import { Badge, type BadgeVariant } from './Badge';
import { ImageContainer } from './ImageContainer';
import { PriceDisplay } from './PriceDisplay';

export type ProductCardProps = {
  name: string;
  category?: string;
  material?: string;
  /** Price in USD. Pass a real value from catalogue data, never an invented one. */
  price: number;
  href: string;
  imageSrc?: string;
  imageAlt?: string;
  badge?: { label: string; variant?: BadgeVariant };
  placeholderLabel?: string;
  className?: string;
};

/**
 * Editorial product card. Data comes from the catalogue in later phases.
 * This card never invents names, materials, images or prices.
 */
export function ProductCard({
  name,
  category,
  material,
  price,
  href,
  imageSrc,
  imageAlt,
  badge,
  placeholderLabel,
  className,
}: ProductCardProps) {
  return (
    <a
      href={href}
      className={cn(
        'group block rounded-[var(--radius-md)] text-charcoal no-underline outline-offset-4 transition-shadow duration-[var(--duration-base)] ease-[var(--ease-gentle)] hover:shadow-[var(--shadow-md)]',
        className,
      )}
    >
      <div className="relative">
        <ImageContainer
          src={imageSrc}
          alt={imageAlt ?? name}
          aspect="4/5"
          placeholderLabel={placeholderLabel}
          className="shadow-[var(--shadow-sm)]"
          imageClassName={imageSrc ? 'group-hover:scale-[1.03]' : undefined}
        />
        {badge ? (
          <div className="absolute top-3 left-3 z-20">
            <Badge variant={badge.variant ?? 'neutral'}>{badge.label}</Badge>
          </div>
        ) : null}
      </div>
      <div className="px-1 pt-4 pb-1">
        {category ? (
          <p className="eyebrow mb-1.5 text-[10px] text-bronze-ink">{category}</p>
        ) : null}
        <h4 className="font-display text-[1.375rem] leading-snug font-semibold text-charcoal transition-colors duration-[var(--duration-fast)] group-hover:text-walnut">
          {name}
        </h4>
        {material ? <p className="mt-1 text-sm text-muted">{material}</p> : null}
        <PriceDisplay amount={price} size="sm" className="mt-3" />
      </div>
    </a>
  );
}
