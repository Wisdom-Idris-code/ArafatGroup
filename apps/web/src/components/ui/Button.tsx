import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'bronze'
  | 'ghost'
  | 'glass'
  | 'link';

export type ButtonSize = 'sm' | 'md' | 'lg';

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  className?: string;
  children?: ReactNode;
};

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & {
    href?: undefined;
  };

type ButtonAsLink = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children'> & {
    href: string;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const base =
  'inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-sans font-medium tracking-[0.02em] no-underline select-none whitespace-nowrap cursor-pointer transition-[background-color,border-color,color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-gentle)] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40';

const variants: Record<ButtonVariant, string> = {
  primary: 'border border-transparent bg-charcoal text-ivory hover:bg-walnut',
  secondary:
    'border border-line-strong bg-transparent text-charcoal hover:border-charcoal hover:bg-warm-white',
  bronze: 'border border-transparent bg-bronze-ink text-ivory hover:bg-walnut',
  ghost: 'border border-transparent bg-transparent text-charcoal hover:bg-sand/60',
  glass: 'glass glass-strong border text-charcoal hover:bg-warm-white/90',
  link: 'border-0 bg-transparent p-0 text-charcoal underline decoration-line-strong underline-offset-4 hover:text-bronze-ink hover:decoration-bronze',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-4 text-[13px]',
  md: 'min-h-11 px-6 text-sm',
  lg: 'min-h-13 px-7 text-[15px]',
};

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    iconStart,
    iconEnd,
    className,
    children,
    ...rest
  } = props;

  const isLink = typeof (rest as { href?: string }).href === 'string';
  const classes = cn(
    base,
    variants[variant],
    variant === 'link' ? 'min-h-0' : sizes[size],
    fullWidth && 'w-full',
    loading && 'cursor-wait',
    className,
  );

  const content = (
    <>
      {loading ? <Spinner /> : iconStart}
      {children}
      {iconEnd}
    </>
  );

  if (isLink) {
    const anchorProps = rest as AnchorHTMLAttributes<HTMLAnchorElement>;
    return (
      <a {...anchorProps} className={classes} aria-busy={loading || undefined}>
        {content}
      </a>
    );
  }

  const buttonProps = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      type={buttonProps.type ?? 'button'}
      {...buttonProps}
      className={classes}
      disabled={buttonProps.disabled || loading}
      aria-busy={loading || undefined}
    >
      {content}
    </button>
  );
}
