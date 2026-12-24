import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type IconButtonVariant = 'ghost' | 'glass' | 'dark';

export type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'className' | 'children' | 'aria-label'
> & {
  /** Accessible name. Required because the button has no visible text. */
  label: string;
  variant?: IconButtonVariant;
  children: ReactNode;
  className?: string;
};

const variants: Record<IconButtonVariant, string> = {
  ghost: 'bg-transparent text-charcoal hover:bg-sand/60',
  glass: 'glass glass-strong text-charcoal hover:bg-warm-white/90',
  dark: 'on-dark border border-line-dark bg-charcoal text-ivory hover:bg-walnut',
};

export function IconButton({
  label,
  variant = 'glass',
  children,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      {...rest}
      className={cn(
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-gentle)] active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}
