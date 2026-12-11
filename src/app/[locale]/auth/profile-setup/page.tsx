import ProfileTypeSelector from '@/components/features/ProfileTypeSelector';
import Navigation from '@/components/layouts/Navigation';

export default function ProfileSetupPage() {
  return (
    <div className="min-h-screen bg-brand-bg text-brand-ink">
      <Navigation />
      <div className="pt-20">
        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="mb-8 text-center">
            <h1 className="font-serif text-3xl font-light tracking-tight text-brand-ink">
              Настройка профиля
            </h1>
            <p className="mt-2 text-sm text-brand-muted">
              Выберите тип профиля для персонализации платформы
            </p>
          </div>
          <ProfileTypeSelector />
        </div>
      </div>
    </div>
  );
}
