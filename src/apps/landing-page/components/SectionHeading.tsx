import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
}

export function SectionHeading({ eyebrow, title, description, align = 'left' }: SectionHeadingProps) {
  return (
    <div className={cn('max-w-2xl space-y-4', align === 'center' && 'mx-auto text-center')}>
      <p className="font-mono text-sm text-lp-cyan">{`// ${eyebrow}`}</p>
      <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-lp-text">{title}</h2>
      {description && <p className="text-lp-muted text-base leading-relaxed">{description}</p>}
    </div>
  );
}
