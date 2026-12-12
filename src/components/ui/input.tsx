import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'w-full border border-brand-hair bg-brand-surface rounded-lg py-2.5 px-3.5 text-sm text-brand-ink',
          'placeholder:text-brand-muted',
          'focus:border-brand-focus focus:ring-1 focus:ring-brand-focus focus:outline-none',
          'dark:border-brand-hair dark:bg-brand-bg dark:text-brand-ink dark:placeholder:text-brand-muted',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'transition-colors duration-150',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
