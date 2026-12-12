import * as React from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

export interface MobileSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}

const MobileSelect = React.forwardRef<HTMLSelectElement, MobileSelectProps>(
  (
    { className, label, error, options, placeholder = 'Select...', ...props },
    ref
  ) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-medium text-brand-ink mb-1.5">
            {label}
          </label>
        )}

        <div className="relative">
          <select
            className={cn(
              // Base styles
              'touch-target w-full rounded-lg border bg-brand-surface',
              'text-brand-ink',
              'focus:outline-none focus:ring-2 focus:ring-brand-focus',
              'transition-colors duration-200',
              'px-4 pr-10', // Extra padding for chevron
              'appearance-none', // Remove default arrow

              // Error state
              error
                ? 'border-brand-bad focus:ring-brand-bad'
                : 'border-brand-line',

              // Disabled state
              'disabled:cursor-not-allowed disabled:opacity-50',

              className
            )}
            ref={ref}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-muted pointer-events-none" />
        </div>

        {error && <p className="mt-1.5 text-sm text-brand-bad">{error}</p>}
      </div>
    );
  }
);

MobileSelect.displayName = 'MobileSelect';

// Mobile Textarea Component
export interface MobileTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  maxLength?: number;
  showCount?: boolean;
}

const MobileTextarea = React.forwardRef<
  HTMLTextAreaElement,
  MobileTextareaProps
>(
  (
    {
      className,
      label,
      error,
      maxLength,
      showCount = false,
      value = '',
      ...props
    },
    ref
  ) => {
    const [count, setCount] = React.useState(String(value).length);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setCount(e.target.value.length);
      if (props.onChange) {
        props.onChange(e);
      }
    };

    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-medium text-brand-ink mb-1.5">
            {label}
          </label>
        )}

        <div className="relative">
          <textarea
            className={cn(
              // Base styles
              'w-full rounded-lg border bg-brand-surface',
              'text-brand-ink placeholder:text-brand-muted',
              'focus:outline-none focus:ring-2 focus:ring-brand-focus',
              'transition-colors duration-200',
              'px-4 py-3',
              'min-h-[100px] resize-y',
              'mobile-scroll', // Smooth scrolling on mobile

              // Error state
              error
                ? 'border-brand-bad focus:ring-brand-bad'
                : 'border-brand-line',

              // Disabled state
              'disabled:cursor-not-allowed disabled:opacity-50',

              className
            )}
            ref={ref}
            value={value}
            onChange={handleChange}
            maxLength={maxLength}
            {...props}
          />

          {showCount && maxLength && (
            <div className="absolute bottom-2 right-2 text-xs text-brand-muted">
              {count}/{maxLength}
            </div>
          )}
        </div>

        {error && <p className="mt-1.5 text-sm text-brand-bad">{error}</p>}
      </div>
    );
  }
);

MobileTextarea.displayName = 'MobileTextarea';

// Mobile Radio Group
export interface MobileRadioOption {
  value: string;
  label: string;
  description?: string;
}

export interface MobileRadioGroupProps {
  name: string;
  label?: string;
  options: MobileRadioOption[];
  value?: string;
  onChange?: (value: string) => void;
  error?: string;
  className?: string;
}

export const MobileRadioGroup: React.FC<MobileRadioGroupProps> = ({
  name,
  label,
  options,
  value,
  onChange,
  error,
  className,
}) => {
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label className="block text-sm font-medium text-brand-ink mb-3">
          {label}
        </label>
      )}

      <div className="space-y-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex items-start gap-3 p-3 rounded-lg border border-brand-hair hover:bg-brand-bg cursor-pointer transition-colors touch-target"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange?.(option.value)}
              className="mt-0.5 w-5 h-5 text-brand-accent border-brand-line focus:ring-brand-focus"
            />
            <div className="flex-1">
              <div className="font-medium text-brand-ink">{option.label}</div>
              {option.description && (
                <div className="text-sm text-brand-muted mt-0.5">
                  {option.description}
                </div>
              )}
            </div>
          </label>
        ))}
      </div>

      {error && <p className="mt-2 text-sm text-brand-bad">{error}</p>}
    </div>
  );
};

// Mobile Checkbox
export interface MobileCheckboxProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  description?: string;
  error?: string;
}

export const MobileCheckbox = React.forwardRef<
  HTMLInputElement,
  MobileCheckboxProps
>(({ label, description, error, className, ...props }, ref) => {
  return (
    <div className={cn('w-full', className)}>
      <label className="flex items-start gap-3 cursor-pointer touch-target">
        <input
          type="checkbox"
          ref={ref}
          className="mt-0.5 w-5 h-5 text-brand-accent border-brand-line rounded focus:ring-brand-focus"
          {...props}
        />
        <div className="flex-1">
          <div className="font-medium text-brand-ink">{label}</div>
          {description && (
            <div className="text-sm text-brand-muted mt-0.5">{description}</div>
          )}
        </div>
      </label>

      {error && <p className="mt-2 text-sm text-brand-bad">{error}</p>}
    </div>
  );
});

MobileCheckbox.displayName = 'MobileCheckbox';

export { MobileSelect, MobileTextarea };
