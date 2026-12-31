import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './icons';

/** A button that is only an icon; its name shows on hover and is what a screen reader says. */
export function IconButton({ icon, label, tip, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; tip?: boolean }) {
  return (
    <button type="button" {...rest} className={`icon-button${className ? ` ${className}` : ''}`} aria-label={label} title={tip ? undefined : label} data-tip={tip ? label : undefined}>
      <Icon name={icon} />
    </button>
  );
}
