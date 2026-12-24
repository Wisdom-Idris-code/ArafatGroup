import { createElement, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type ContainerWidth = 'content' | 'wide' | 'narrow';
export type ContainerElement = 'div' | 'section' | 'main' | 'article' | 'footer' | 'header' | 'nav';

export type ContainerProps = HTMLAttributes<HTMLElement> & {
  as?: ContainerElement;
  width?: ContainerWidth;
  children?: ReactNode;
};

const widths: Record<ContainerWidth, string> = {
  content: 'container-page',
  wide: 'container-wide',
  narrow: 'container-narrow',
};

export function Container({
  as = 'div',
  width = 'content',
  className,
  children,
  ...rest
}: ContainerProps) {
  return createElement(as, { ...rest, className: cn(widths[width], className) }, children);
}
