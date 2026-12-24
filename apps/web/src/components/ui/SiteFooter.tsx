import { cn } from '../../lib/cn';

export type FooterLink = {
  label: string;
  href: string;
};

export type SiteFooterProps = {
  links: FooterLink[];
  className?: string;
};

export function SiteFooter({ links, className }: SiteFooterProps) {
  return (
    <footer className={cn('border-t border-line bg-warm-white', className)}>
      <div className="container-page py-12 md:py-16">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-xl font-medium tracking-[0.04em] text-charcoal">
              ARAFAT GROUP
            </p>
            <p className="eyebrow mt-2 text-muted">FURNITURE. ELEVATED.</p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-sans text-sm text-charcoal no-underline transition-colors hover:text-bronze-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <p className="mt-10 text-xs text-muted">
          © ARAFAT GROUP. All rights reserved.
        </p>
      </div>
    </footer>
  );
}