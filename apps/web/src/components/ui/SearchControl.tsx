import type { FormEvent } from 'react';
import { useId } from 'react';
import { cn } from '../../lib/cn';
import { CloseIcon, SearchIcon } from './icons';

export type SearchControlProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  placeholder?: string;
  variant?: 'pill' | 'panel';
  label?: string;
  className?: string;
};

/** Glass search control. Actual search logic arrives with the catalogue. */
export function SearchControl({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search furniture',
  variant = 'pill',
  label = 'Search',
  className,
}: SearchControlProps) {
  const inputId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit?.(value.trim());
  }

  const isPanel = variant === 'panel';

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={cn(
        'glass flex w-full items-center gap-2 transition-[border-color,box-shadow] duration-[var(--duration-fast)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-bronze-ink',
        isPanel
          ? 'rounded-[var(--radius-lg)] py-2 pr-2 pl-4'
          : 'rounded-full py-1.5 pr-1.5 pl-4',
        className,
      )}
    >
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <SearchIcon className="shrink-0 text-muted" width={18} height={18} />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className={cn(
          'min-w-0 flex-1 bg-transparent font-sans text-charcoal outline-none placeholder:text-muted focus-visible:outline-none',
          isPanel ? 'min-h-11 text-base' : 'min-h-9 text-sm',
          '[&::-webkit-search-cancel-button]:hidden',
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-[var(--duration-fast)] hover:bg-sand/70 hover:text-charcoal"
        >
          <CloseIcon width={16} height={16} />
        </button>
      ) : null}
      <button
        type="submit"
        aria-label="Submit search"
        className={cn(
          'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-charcoal text-ivory transition-colors duration-[var(--duration-fast)] hover:bg-walnut',
          isPanel ? 'size-11' : 'size-9',
        )}
      >
        <SearchIcon width={isPanel ? 20 : 17} height={isPanel ? 20 : 17} />
      </button>
    </form>
  );
}
