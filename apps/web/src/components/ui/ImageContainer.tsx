import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type ImageAspect = '1/1' | '4/5' | '3/4' | '16/9';

export type ImageContainerProps = {
  /**
   * Image URL from the central asset manifest (Cloudinary, with f_auto and q_auto).
   * Leave empty to show the warm placeholder until real assets exist.
   */
  src?: string;
  srcSet?: string;
  /** Required. Use an empty string only for decorative images. */
  alt: string;
  aspect?: ImageAspect;
  sizes?: string;
  priority?: boolean;
  fit?: 'cover' | 'contain';
  placeholderLabel?: string;
  className?: string;
  imageClassName?: string;
  /** Optional overlay content (for example a category name or badge). */
  children?: ReactNode;
};

const aspects: Record<ImageAspect, string> = {
  '1/1': 'aspect-square',
  '4/5': 'aspect-[4/5]',
  '3/4': 'aspect-[3/4]',
  '16/9': 'aspect-video',
};

export function ImageContainer({
  src,
  srcSet,
  alt,
  aspect = '4/5',
  sizes,
  priority = false,
  fit = 'cover',
  placeholderLabel,
  className,
  imageClassName,
  children,
}: ImageContainerProps) {
  return (
    <div
      className={cn(
        'relative isolate overflow-hidden rounded-[var(--radius-md)] bg-sand',
        aspects[aspect],
        className,
      )}
    >
      {src ? (
        <img
          src={src}
          srcSet={srcSet}
          alt={alt}
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className={cn(
            'absolute inset-0 size-full transition-transform duration-[600ms] ease-[var(--ease-standard)]',
            fit === 'contain' ? 'object-contain' : 'object-cover',
            imageClassName,
          )}
        />
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center"
          role={alt ? 'img' : undefined}
          aria-label={alt || undefined}
        >
          {placeholderLabel ? (
            <span className="eyebrow px-3 text-center text-[10px] text-walnut/70">
              {placeholderLabel}
            </span>
          ) : null}
        </div>
      )}
      {children ? (
        <div className="absolute inset-0 z-10 flex flex-col justify-end">{children}</div>
      ) : null}
    </div>
  );
}
