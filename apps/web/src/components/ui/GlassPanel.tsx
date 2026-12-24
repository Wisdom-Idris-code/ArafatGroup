import { createElement, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type GlassTone = 'light' | 'strong' | 'dark';
export type GlassRadius = 'md' | 'lg' | 'full';

export type GlassPanelProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'aside' | 'nav' | 'header' | 'footer' | 'figure';
  tone?: GlassTone;
  radius?: GlassRadius;
  children?: ReactNode;
};

const tones: Record<GlassTone, string> = {
  light: 'glass',
  strong: 'glass glass-strong',
  dark: 'glass glass-dark on-dark',
};

const radii: Record<GlassRadius, string> = {
  md: 'rounded-[var(--radius-md)]',
  lg: 'rounded-[var(--radius-lg)]',
  full: 'rounded-full',
};

/** Restrained warm glass surface. Use only for interface elements and overlays. */
export function GlassPanel({
  as = 'div',
  tone = 'light',
  radius = 'lg',
  className,
  children,
  ...rest
}: GlassPanelProps) {
  return createElement(
    as,
    { ...rest, className: cn(tones[tone], radii[radius], className) },
    children,
  );
}
