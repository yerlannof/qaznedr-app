'use client';

import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Lock } from 'lucide-react';
import Navigation from '@/components/layouts/Navigation';
import CreateListingWizard from '@/components/features/CreateListingWizard';
import Link from 'next/link';

export default function CreateListingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // Loading state
  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-brand-bg">
        <Navigation />
        <div className="pt-16 flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-brand-line"></div>
        </div>
      </div>
    );
  }

  // Authentication check
  if (!session) {
    return (
      <div className="min-h-screen bg-brand-bg">
        <Navigation />
        <div className="pt-16 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <Lock className="w-12 h-12 text-brand-line mb-4 mx-auto" />
            <h1 className="text-2xl font-bold text-brand-ink mb-4">
              Необходима авторизация
            </h1>
            <p className="text-brand-muted mb-6">
              Войдите в систему, чтобы создавать объявления.
            </p>
            <Link
              href="/auth/login"
              className="bg-brand-pill text-brand-pill-ink px-6 py-3 rounded-lg font-medium hover:opacity-90 transition-colors"
            >
              Войти в систему
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navigation />

      {/* Main content with wizard */}
      <div className="pt-16 px-4 sm:px-6 lg:px-8 py-8">
        <CreateListingWizard onCancel={() => router.push('/listings')} />
      </div>
    </div>
  );
}
