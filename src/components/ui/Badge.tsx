import type { ReactNode } from 'react';
import { clsx } from '../../lib/utils';

interface BadgeProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'outline';
}

export function Badge({ children, className, variant = 'outline' }: BadgeProps) {
  return (
    <span className={clsx(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border',
      variant === 'outline' ? 'border-current/20' : 'border-transparent',
      className
    )}>
      {children}
    </span>
  );
}
