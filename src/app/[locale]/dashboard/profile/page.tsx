import ProfileForm from '@/components/features/ProfileForm';
import Navigation from '@/components/layouts/Navigation';

export default function DashboardProfilePage() {
  return (
    <>
      <Navigation />
      <div className="min-h-screen bg-brand-bg pt-20">
        <div className="max-w-2xl mx-auto px-4 py-8">
          <h1 className="text-2xl font-semibold tracking-tight text-brand-ink mb-8">
            Редактировать профиль
          </h1>
          <ProfileForm />
        </div>
      </div>
    </>
  );
}
