import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md py-1 px-2.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-line',
  {
    variants: {
      variant: {
        default: 'bg-brand-hair text-brand-muted border border-brand-hair',
        blue: 'bg-brand-accent-tint text-brand-accent border border-brand-hair',
        success: 'bg-brand-ok-tint text-brand-ok border border-brand-hair',
        warning: 'bg-brand-warn-tint text-brand-warn border border-brand-hair',
        error: 'bg-brand-bad-tint text-brand-bad border border-brand-hair',
        gold: 'bg-[rgba(200,162,75,0.12)] text-[#8a6d1f] border border-[rgba(200,162,75,0.30)] dark:text-[#e0c674] dark:border-[rgba(200,162,75,0.25)]',
        // Aliases for backward compatibility
        secondary: 'bg-brand-hair text-brand-muted border border-brand-hair',
        destructive:
          'bg-brand-bad-tint text-brand-bad border border-brand-hair',
        outline: 'bg-brand-hair text-brand-muted border border-brand-hair',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
