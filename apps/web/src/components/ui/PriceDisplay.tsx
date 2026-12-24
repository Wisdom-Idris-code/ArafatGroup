import type { HTMLAttributes } from 'react';
import { formatUsd } from '@arafat/shared';
import { cn } from '../../lib/cn';

export type PriceSize = 'sm' | 'md' | 'lg';

export type PriceDisplayProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  /** Amount in USD. Always pass a real value from data, never a hardcoded product price. */
  amount: number;
  size?: PriceSize;
};

const sizes: Record<PriceSize, string> = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-2xl',
};

export function PriceDisplay({ amount, size = 'md', className, ...rest }: PriceDisplayProps) {
  return (
    <span
      {...rest}
      className={cn(
        'inline-block font-sans font-medium tracking-[-0.01em] text-charcoal tabular-nums',
        sizes[size],
        className,
      )}
    >
      {formatUsd(amount)}
    </span>
  );
}
