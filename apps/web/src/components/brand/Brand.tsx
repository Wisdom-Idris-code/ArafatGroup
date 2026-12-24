import { cn } from '../../lib/cn';

export type LogoAccent = 'light' | 'dark' | 'mono';
export type LogoSize = 'sm' | 'md' | 'lg';

/** Architectural A lettermark draft. Crossbar accent depends on the surface. */
export function BrandSymbol({
  accent = 'light',
  className,
}: {
  accent?: LogoAccent;
  className?: string;
}) {
  const accentFill =
    accent === 'dark'
      ? 'var(--color-bronze)'
      : accent === 'mono'
        ? 'currentColor'
        : 'var(--color-bronze-ink)';

  return (
    <svg
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path fill="currentColor" d="M26 8H38L60 56H49L32 13L15 56H3L26 8Z" />
      <rect x="14" y="33" width="44" height="4" fill={accentFill} />
    </svg>
  );
}

export function BrandWordmark({
  showTagline = false,
  align = 'left',
  className,
  taglineClassName,
}: {
  showTagline?: boolean;
  align?: 'left' | 'center';
  className?: string;
  taglineClassName?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex flex-col leading-none',
        align === 'center' ? 'items-center' : 'items-start',
        className,
      )}
    >
      <span className="flex items-baseline gap-[0.38em] whitespace-nowrap">
        <span className="font-display text-[1em] leading-[0.9] font-semibold tracking-[0.08em]">
          ARAFAT
        </span>
        <span className="font-sans text-[0.37em] leading-none font-medium tracking-[0.28em]">
          GROUP
        </span>
      </span>
      {showTagline ? (
        <span
          className={cn(
            'mt-[0.65em] font-sans text-[0.3em] leading-none font-medium tracking-[0.3em] whitespace-nowrap uppercase',
            taglineClassName,
          )}
        >
          Furniture. Elevated.
        </span>
      ) : null}
    </span>
  );
}

const horizontalSizes: Record<LogoSize, { root: string; symbol: string }> = {
  sm: { root: 'text-[1.15rem]', symbol: 'w-[2em]' },
  md: { root: 'text-[clamp(1.25rem,3vw,1.45rem)]', symbol: 'w-[2em]' },
  lg: { root: 'text-[clamp(1.4rem,4.5vw,2rem)]', symbol: 'w-[2em]' },
};

export function LogoHorizontal({
  accent = 'light',
  size = 'md',
  showTagline = false,
  className,
}: {
  accent?: LogoAccent;
  size?: LogoSize;
  showTagline?: boolean;
  className?: string;
}) {
  const taglineClass = accent === 'dark' ? 'text-bronze' : accent === 'mono' ? '' : 'text-bronze-ink';
  return (
    <span
      role="img"
      aria-label="ARAFAT GROUP"
      className={cn(
        'inline-flex items-center gap-[0.85em] leading-none text-charcoal',
        horizontalSizes[size].root,
        accent === 'dark' && 'text-ivory',
        className,
      )}
    >
      <BrandSymbol accent={accent} className={cn('h-auto shrink-0', horizontalSizes[size].symbol)} />
      <BrandWordmark showTagline={showTagline} taglineClassName={taglineClass} />
    </span>
  );
}

export function LogoStacked({
  accent = 'light',
  size = 'lg',
  showTagline = true,
  className,
}: {
  accent?: LogoAccent;
  size?: LogoSize;
  showTagline?: boolean;
  className?: string;
}) {
  const sizes: Record<LogoSize, string> = {
    sm: 'text-[1.25rem]',
    md: 'text-[clamp(1.4rem,3.5vw,1.6rem)]',
    lg: 'text-[clamp(1.5rem,5vw,2rem)]',
  };
  const taglineClass = accent === 'dark' ? 'text-bronze' : accent === 'mono' ? '' : 'text-bronze-ink';
  return (
    <span
      role="img"
      aria-label="ARAFAT GROUP"
      className={cn(
        'inline-flex flex-col items-center gap-[0.9em] leading-none text-charcoal',
        sizes[size],
        accent === 'dark' && 'text-ivory',
        className,
      )}
    >
      <BrandSymbol accent={accent} className="h-auto w-[2.6em] shrink-0" />
      <BrandWordmark
        align="center"
        showTagline={showTagline}
        taglineClassName={taglineClass}
        className="text-[0.85em]"
      />
    </span>
  );
}

export function LogoIcon({
  accent = 'light',
  className,
}: {
  accent?: LogoAccent;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label="ARAFAT GROUP"
      className={cn('inline-flex text-charcoal', accent === 'dark' && 'text-ivory', className)}
    >
      <BrandSymbol accent={accent} className="size-full" />
    </span>
  );
}
