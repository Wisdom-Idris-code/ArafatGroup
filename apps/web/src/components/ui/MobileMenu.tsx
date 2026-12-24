import { useEffect, useRef } from 'react';
import { LogoHorizontal } from '../brand/Brand';
import { CloseIcon } from './icons';
import type { NavItem } from './NavLink';

export type MobileMenuProps = {
  open: boolean;
  onClose: () => void;
  items: NavItem[];
  currentPath?: string;
};

const focusableSelector =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Full-height glass navigation drawer with focus trap, Escape and scroll lock. */
export function MobileMenu({ open, onClose, items, currentPath }: MobileMenuProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousActive = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const focusable = dialog?.querySelectorAll<HTMLElement>(focusableSelector);
    focusable?.[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector);
      if (!nodes || nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="on-dark fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[2px]"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        className="glass glass-dark relative flex h-dvh w-[min(24rem,100%)] flex-col overflow-y-auto rounded-l-[var(--radius-lg)] p-6"
      >
        <div className="flex items-center justify-between">
          <LogoHorizontal accent="dark" size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-line-dark text-ivory transition-colors duration-[var(--duration-fast)] hover:bg-ivory/10"
          >
            <CloseIcon />
          </button>
        </div>
        <nav aria-label="Mobile" className="mt-10 flex flex-col gap-1">
          {items.map((item) => {
            const current = currentPath === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={current ? 'page' : undefined}
                className={
                  'border-b border-line-dark py-4 font-display text-3xl leading-tight text-ivory no-underline transition-colors duration-[var(--duration-fast)] hover:text-bronze'
                }
              >
                {item.label}
              </a>
            );
          })}
        </nav>
        <p className="mt-auto pt-10 font-sans text-[11px] tracking-[0.28em] text-ivory/60 uppercase">
          Furniture. Elevated.
        </p>
      </div>
    </div>
  );
}
