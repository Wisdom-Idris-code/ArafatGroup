/** WCAG 2.x contrast helpers. Used by the design system preview. */

export type Rgb = { r: number; g: number; b: number };

export function parseHex(input: string): Rgb | null {
  const value = input.trim().replace(/^#/, '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map((char) => char + char)
          .join('')
      : value;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  const linear = (value: number) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(foreground: string, background: string): number | null {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  if (!fg || !bg) return null;
  const first = relativeLuminance(fg);
  const second = relativeLuminance(bg);
  const ratio = (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
  return Math.round(ratio * 100) / 100;
}

export function readToken(name: string): string {
  if (typeof window === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export type ContrastCheck = {
  label: string;
  foreground: string;
  background: string;
  ratio: number | null;
  threshold: number;
  passes: boolean;
};

export function buildContrastChecks(pairs: Array<Omit<ContrastCheck, 'ratio' | 'passes'>>): ContrastCheck[] {
  return pairs.map((pair) => {
    const fg = readToken(pair.foreground);
    const bg = readToken(pair.background);
    const ratio = fg && bg ? contrastRatio(fg, bg) : null;
    return {
      ...pair,
      ratio,
      passes: ratio !== null && ratio >= pair.threshold,
    };
  });
}
