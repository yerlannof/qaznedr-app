'use client';

import { Loader2 } from 'lucide-react';

export function LoadingSpinner({
  size = 'default',
  className = '',
}: {
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'w-4 h-4',
    default: 'w-6 h-6',
    lg: 'w-8 h-8',
  };

  return (
    <div className={`${sizes[size]} ${className} animate-spin`}>
      <Loader2 className="w-full h-full text-brand-muted" />
    </div>
  );
}

export function LoadingDots({ className = '' }: { className?: string }) {
  return (
    <div className={`flex space-x-1 ${className}`}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="w-2 h-2 bg-brand-line rounded-full animate-pulse"
          style={{ animationDelay: `${i * 200}ms` }}
        />
      ))}
    </div>
  );
}

export function LoadingPulse({ className = '' }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="bg-brand-surface p-8 rounded-2xl border border-brand-hair">
        <LoadingDots className="justify-center" />
      </div>
    </div>
  );
}

export function LoadingOverlay({
  message = 'Загрузка...',
}: {
  message?: string;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-brand-surface p-6 rounded-2xl shadow-2xl border border-brand-hair">
        <LoadingSpinner size="lg" className="mx-auto mb-4" />
        <p className="text-brand-ink">{message}</p>
      </div>
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingPulse />
    </div>
  );
}

export function InlineLoader({ text = 'Загрузка' }: { text?: string }) {
  return (
    <div className="inline-flex items-center gap-2 text-brand-muted">
      <LoadingSpinner size="sm" />
      <span>{text}</span>
      <LoadingDots />
    </div>
  );
}
