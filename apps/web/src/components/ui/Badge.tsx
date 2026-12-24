import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeVariant =
  | 'neutral'
  | 'bronze'
  | 'dark'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
  children: ReactNode;
};

const variants: Record<BadgeVariant, string> = {
  neutral: 'bg-sand text-charcoal',
  bronze: 'border border-bronze/50 bg-transparent text-bronze-ink',
  dark: 'bg-charcoal text-ivory',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  danger: 'bg-danger/12 text-danger',
  info: 'bg-info/12 text-info',
};

export function Badge({ variant = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cn(
        'inline-flex items-center rounded-[var(--radius-xs)] px-2 py-1 font-sans text-[11px] leading-none font-medium tracking-[0.12em] uppercase',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
