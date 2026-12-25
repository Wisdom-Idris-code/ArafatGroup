import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { LogoHorizontal } from '../brand/Brand';
import { IconButton } from './IconButton';
import { CartIcon, MenuIcon, SearchIcon } from './icons';
import { MobileMenu } from './MobileMenu';
import { NavLink, type NavItem } from './NavLink';
import { SearchControl } from './SearchControl';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export type SiteHeaderProps = {
  items: NavItem[];
  currentPath?: string;
  cartCount?: number;
  className?: string;
};

/**
 * Glass navigation bar. It accepts its links from the page,
 * so it contains no homepage content.
 */
export function SiteHeader({ items, currentPath, cartCount, className }: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { cart } = useCart();
  const { customer } = useAuth();
  const count = cartCount ?? cart.itemCount;

  return (
    <header className={cn('sticky top-0 z-40 px-[var(--gutter)] pt-3 pb-2', className)}>
      <div className="glass glass-strong relative mx-auto flex max-w-[1536px] items-center justify-between gap-4 rounded-full py-2 pr-2 pl-4 shadow-[var(--shadow-nav)] md:pl-6">
        <Link
          to="/"
          aria-label="ARAFAT GROUP — home"
          className="inline-flex shrink-0 rounded-sm no-underline"
        >
          <LogoHorizontal size="sm" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {items.map((item) => (
            <NavLink key={item.href} href={item.href} current={currentPath === item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 md:gap-2">
          <SearchControl
            value={query}
            onChange={setQuery}
            placeholder="Search furniture"
            className="hidden w-56 xl:flex"
          />
          <IconButton
            label="Open search"
            variant="ghost"
            className="xl:hidden"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            <SearchIcon />
          </IconButton>
          <Link
            to={customer ? '/account' : '/login'}
            className="hidden rounded-full px-3 py-2 font-sans text-sm font-medium text-charcoal no-underline hover:text-walnut sm:inline-flex"
          >
            {customer ? customer.firstName || 'Account' : 'Sign in'}
          </Link>
          <IconButton
            label={count > 0 ? `Cart, ${count} items` : 'Cart'}
            variant="ghost"
            onClick={() => navigate('/cart')}
          >
            <span className="relative inline-flex">
              <CartIcon />
              {count > 0 ? (
                <span
                  data-testid="cart-count"
                  className="absolute -top-1.5 -right-2 inline-flex min-w-4 items-center justify-center rounded-full bg-charcoal px-1 font-sans text-[10px] leading-4 font-medium text-ivory"
                >
                  {count}
                </span>
              ) : null}
            </span>
          </IconButton>
          <IconButton
            label="Open menu"
            variant="ghost"
            className="lg:hidden"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </IconButton>
        </div>

        {searchOpen ? (
          <div className="absolute top-full right-0 left-0 mt-2 xl:hidden">
            <SearchControl
              value={query}
              onChange={setQuery}
              variant="panel"
              placeholder="Search furniture"
              onSubmit={() => setSearchOpen(false)}
            />
          </div>
        ) : null}
      </div>

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={items}
        currentPath={currentPath}
      />
    </header>
  );
}
