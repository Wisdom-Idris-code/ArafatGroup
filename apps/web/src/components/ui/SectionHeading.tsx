import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type SectionHeadingProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  align?: 'left' | 'center';
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
};

const titleSizes = {
  h1: 'text-[2.25rem] leading-[1.05] tracking-[-0.01em] md:text-[3.5rem] lg:text-[4rem]',
  h2: 'text-[1.875rem] leading-[1.1] md:text-[2.75rem] lg:text-[3rem]',
  h3: 'text-2xl leading-[1.15] md:text-[2rem]',
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
  as: Heading = 'h2',
  className,
}: SectionHeadingProps) {
  const centered = align === 'center';
  return (
    <div
      className={cn(
        'flex flex-col gap-5 md:flex-row md:items-end md:justify-between',
        centered && 'md:flex-col md:items-center',
        className,
      )}
    >
      <div className={cn('max-w-2xl', centered && 'mx-auto text-center')}>
        {eyebrow ? <p className="eyebrow mb-3 text-bronze-ink">{eyebrow}</p> : null}
        <Heading className={cn('font-display font-medium', titleSizes[Heading])}>{title}</Heading>
        {description ? (
          <p
            className={cn(
              'mt-4 max-w-[60ch] text-base leading-[1.65] text-muted md:text-[1.0625rem]',
              centered && 'mx-auto',
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
