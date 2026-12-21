import type { ComponentPropsWithRef, ElementType } from 'react';

type Props<T extends ElementType> = { as?: T } & ComponentPropsWithRef<T>;

/**
 * The shared Night glass surface (fill, hairline, blur, radius 16, top highlight); see `.glass`
 * in globals.css. Override the radius with a class (e.g. rounded-full) where a pill is wanted.
 */
export function Glass<T extends ElementType = 'div'>({ as, className = '', ...rest }: Props<T>) {
  const Tag: ElementType = as ?? 'div';
  return <Tag className={`glass ${className}`} {...rest} />;
}
