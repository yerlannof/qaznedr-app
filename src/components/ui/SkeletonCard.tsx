'use client';

export default function SkeletonCard() {
  return (
    <div className="bg-brand-surface rounded-xl border border-brand-hair overflow-hidden">
      {/* Image skeleton */}
      <div className="aspect-[4/3] relative bg-brand-hair animate-pulse">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-16 h-16 bg-brand-hair rounded-full animate-pulse" />
        </div>

        {/* Badge skeletons */}
        <div className="absolute top-3 left-3 flex gap-2">
          <div className="w-12 h-6 bg-brand-hair rounded-full animate-pulse" />
          <div className="w-20 h-6 bg-brand-hair rounded-full animate-pulse" />
        </div>
      </div>

      {/* Content skeleton */}
      <div className="p-5 space-y-4">
        {/* Title */}
        <div className="space-y-2">
          <div className="w-3/4 h-5 bg-brand-hair rounded animate-pulse" />
          <div className="w-1/2 h-4 bg-brand-hair rounded animate-pulse" />
        </div>

        {/* Metrics grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-brand-hair rounded-lg p-2.5">
            <div className="w-12 h-3 bg-brand-hair rounded animate-pulse mb-1" />
            <div className="w-16 h-4 bg-brand-hair rounded animate-pulse" />
          </div>
          <div className="bg-brand-hair rounded-lg p-2.5">
            <div className="w-12 h-3 bg-brand-hair rounded animate-pulse mb-1" />
            <div className="w-16 h-4 bg-brand-hair rounded animate-pulse" />
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <div className="w-full h-3 bg-brand-hair rounded animate-pulse" />
          <div className="w-4/5 h-3 bg-brand-hair rounded animate-pulse" />
        </div>

        {/* Price */}
        <div className="w-32 h-7 bg-brand-hair rounded animate-pulse" />

        {/* Footer */}
        <div className="flex justify-between items-center pt-3 border-t border-brand-hair">
          <div className="w-20 h-3 bg-brand-hair rounded animate-pulse" />
          <div className="w-24 h-3 bg-brand-hair rounded animate-pulse" />
        </div>

        {/* Button */}
        <div className="w-full h-10 bg-brand-hair rounded-lg animate-pulse" />
      </div>
    </div>
  );
}
