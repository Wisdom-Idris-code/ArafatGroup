import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type NavItem = {
  label: string;
  href: string;
};

export type NavLinkProps = {
  href: string;
  current?: boolean;
  onNavigate?: () => void;
  children: ReactNode;
  className?: string;
};

/** Inline navigation link with a bronze underline that grows on hover. */
export function NavLink({ href, current = false, onNavigate, children, className }: NavLinkProps) {
  return (
    <a
      href={href}
      aria-current={current ? 'page' : undefined}
      onClick={onNavigate}
      className={cn(
        'relative py-1 font-sans text-sm font-medium tracking-[0.02em] text-charcoal no-underline transition-colors duration-[var(--duration-fast)] hover:text-walnut',
        'after:absolute after:right-0 after:bottom-0 after:left-0 after:h-px after:origin-left after:bg-bronze-ink after:transition-transform after:duration-[var(--duration-base)] after:ease-[var(--ease-standard)]',
        current ? 'after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100',
        className,
      )}
    >
      {children}
    </a>
  );
}
