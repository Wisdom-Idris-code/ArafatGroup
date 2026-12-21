import { BRAND } from './brand.js';

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: BRAND.currency,
  maximumFractionDigits: 0,
});

/** Formats a USD amount for display, for example 1250 -> "$1,250". */
export function formatUsd(amount: number): string {
  return usdFormatter.format(amount);
}
