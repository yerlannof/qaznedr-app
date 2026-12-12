'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { createContext, useContext } from 'react';
import { useForm, FormProvider, useFormContext } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  FileText,
  MapPin,
  Image as ImageIcon,
  Settings,
  AlertTriangle,
} from 'lucide-react';

// Simple wizard context to replace react-use-wizard
interface WizardContextType {
  activeStep: number;
  stepCount: number;
  nextStep: () => void;
  previousStep: () => void;
  isFirstStep: boolean;
  isLastStep: boolean;
}
const WizardContext = createContext<WizardContextType>({
  activeStep: 0,
  stepCount: 4,
  nextStep: () => {},
  previousStep: () => {},
  isFirstStep: true,
  isLastStep: false,
});
const useWizard = () => useContext(WizardContext);

import { depositApi } from '@/lib/api/deposits';
import { ListingType, MineralType, RegionType } from '@/lib/types/listing';
import { ImageUpload } from '@/components/ui/image-upload';

// Validation schemas for each step
const basicInfoSchema = z.object({
  title: z.string().min(1, 'Название обязательно'),
  description: z
    .string()
    .min(10, 'Описание должно содержать минимум 10 символов'),
  type: z
    .enum([
      'MINING_LICENSE',
      'EXPLORATION_LICENSE',
      'MINERAL_OCCURRENCE',
    ] as const)
    .refine((val) => val, {
      message: 'Выберите тип объявления',
    }),
  mineral: z
    .enum([
      'Нефть',
      'Газ',
      'Золото',
      'Медь',
      'Уголь',
      'Уран',
      'Железо',
    ] as const)
    .refine((val) => val, {
      message: 'Выберите полезное ископаемое',
    }),
  price: z.number().optional(),
});

const locationSchema = z.object({
  region: z
    .enum([
      'Мангистауская',
      'Атырауская',
      'Западно-Казахстанская',
      'Актюбинская',
      'Костанайская',
      'Акмолинская',
      'Павлодарская',
      'Карагандинская',
      'Восточно-Казахстанская',
      'Алматинская',
      'Жамбылская',
      'Туркестанская',
      'Кызылординская',
      'Улытауская',
    ] as const)
    .refine((val) => val, {
      message: 'Выберите регион',
    }),
  city: z.string().min(1, 'Город обязателен'),
  area: z.number().min(0.01, 'Площадь должна быть больше 0'),
  coordinates: z.tuple([z.number(), z.number()]).optional(),
});

const typeSpecificSchema = z.object({
  // Mining License
  licenseSubtype: z.string().optional(),
  licenseNumber: z.string().optional(),
  licenseExpiry: z.string().optional(),

  // Exploration License
  explorationStage: z.string().optional(),
  explorationStart: z.string().optional(),
  explorationBudget: z.number().optional(),

  // Mineral Occurrence
  discoveryDate: z.string().optional(),
  geologicalConfidence: z.string().optional(),
  estimatedReserves: z.string().optional(),
});

const finalSchema = z.object({
  images: z.array(z.string()).optional(),
});

// Combined schema
const formSchema = basicInfoSchema
  .merge(locationSchema)
  .merge(typeSpecificSchema)
  .merge(finalSchema);

type FormData = z.infer<typeof formSchema>;

const REGIONS: RegionType[] = [
  'Мангистауская',
  'Атырауская',
  'Западно-Казахстанская',
  'Актюбинская',
  'Костанайская',
  'Акмолинская',
  'Павлодарская',
  'Карагандинская',
  'Восточно-Казахстанская',
  'Алматинская',
  'Жамбылская',
  'Туркестанская',
  'Кызылординская',
  'Улытауская',
];

const MINERALS: MineralType[] = [
  'Нефть',
  'Газ',
  'Золото',
  'Медь',
  'Уголь',
  'Уран',
  'Железо',
];

// Step components
const StepIndicator = () => {
  const { activeStep, stepCount } = useWizard();

  const steps = [
    { title: 'Основное', icon: FileText },
    { title: 'Местоположение', icon: MapPin },
    { title: 'Детали', icon: Settings },
    { title: 'Изображения', icon: ImageIcon },
  ];

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isActive = index === activeStep;
          const isCompleted = index < activeStep;

          return (
            <div key={index} className="flex items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                    isCompleted
                      ? 'bg-brand-ok border-brand-ok text-brand-bg'
                      : isActive
                        ? 'bg-brand-pill border-brand-ink text-brand-pill-ink'
                        : 'bg-brand-surface border-brand-line text-brand-muted'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-6 h-6" />
                  ) : (
                    <Icon className="w-6 h-6" />
                  )}
                </div>
                <span
                  className={`text-sm mt-2 font-medium ${
                    isActive
                      ? 'text-brand-ink'
                      : isCompleted
                        ? 'text-brand-ok'
                        : 'text-brand-muted'
                  }`}
                >
                  {step.title}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-4 ${
                    isCompleted ? 'bg-brand-ok' : 'bg-brand-hair'
                  } transition-colors duration-300`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Progress bar */}
      <div className="mt-6 bg-brand-hair rounded-full h-2 overflow-hidden">
        <div
          className="h-full bg-brand-pill transition-all duration-500 ease-out"
          style={{ width: `${((activeStep + 1) / stepCount) * 100}%` }}
        />
      </div>
    </div>
  );
};

const StepNavigation = ({
  onSubmit,
  onSaveDraft,
  isLoading,
  isSavingDraft,
}: {
  onSubmit: () => void;
  onSaveDraft: () => void;
  isLoading: boolean;
  isSavingDraft: boolean;
}) => {
  const { previousStep, nextStep, activeStep, isFirstStep, isLastStep } =
    useWizard();

  return (
    <div className="flex flex-wrap justify-between items-center gap-3 pt-8 border-t border-brand-hair">
      <button
        type="button"
        onClick={previousStep}
        disabled={isFirstStep}
        className={`flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-all ${
          isFirstStep
            ? 'text-brand-muted cursor-not-allowed'
            : 'text-brand-ink border border-brand-line hover:bg-brand-bg hover:shadow-md'
        }`}
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Назад</span>
      </button>

      <div className="flex items-center gap-3">
        <span className="hidden sm:inline text-sm text-brand-muted">
          Шаг {activeStep + 1} из 4
        </span>

        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isSavingDraft || isLoading}
          className="px-5 py-3 rounded-lg font-medium text-sm text-brand-ink border border-brand-line hover:bg-brand-bg transition-colors disabled:opacity-50"
        >
          {isSavingDraft ? 'Сохранение...' : 'Сохранить черновик'}
        </button>

        <button
          type={isLastStep ? 'submit' : 'button'}
          onClick={isLastStep ? onSubmit : nextStep}
          disabled={isLoading || isSavingDraft}
          className={`flex items-center space-x-2 px-6 py-3 bg-brand-pill text-brand-pill-ink rounded-lg font-medium hover:opacity-90 transition-all ${
            isLoading ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          <span>
            {isLastStep
              ? isLoading
                ? 'Создание...'
                : 'Создать объявление'
              : 'Далее'}
          </span>
          {!isLastStep && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

// Step 2: Location Information
const LocationStep = () => {
  const {
    formState: { errors },
    register,
  } = useFormContext<FormData>();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Местоположение
        </h2>
        <p className="text-brand-muted">
          Укажите географическое расположение месторождения
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-brand-ink mb-2">
              Регион *
            </label>
            <select
              {...register('region')}
              className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all ${
                errors.region
                  ? 'border-brand-bad bg-brand-bad-tint'
                  : 'border-brand-line'
              }`}
            >
              <option value="">Выберите регион</option>
              {REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
            {errors.region && (
              <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4" />
                <span>{errors.region.message}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-brand-ink mb-2">
              Город *
            </label>
            <input
              type="text"
              {...register('city')}
              className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all ${
                errors.city
                  ? 'border-brand-bad bg-brand-bad-tint'
                  : 'border-brand-line'
              }`}
              placeholder="Город или населенный пункт"
            />
            {errors.city && (
              <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4" />
                <span>{errors.city.message}</span>
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-brand-ink mb-2">
            Площадь (км²) *
          </label>
          <input
            type="number"
            {...register('area', { valueAsNumber: true })}
            className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all ${
              errors.area
                ? 'border-brand-bad bg-brand-bad-tint'
                : 'border-brand-line'
            }`}
            placeholder="Площадь в квадратных километрах"
            min="0"
            step="0.01"
          />
          {errors.area && (
            <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
              <AlertTriangle className="w-4 h-4" />
              <span>{errors.area.message}</span>
            </p>
          )}
        </div>

        <div className="bg-brand-hair p-4 rounded-lg">
          <h4 className="text-sm font-medium text-brand-ink mb-3">
            Координаты (необязательно)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-brand-ink mb-1">
                Широта
              </label>
              <input
                type="number"
                {...register('coordinates.0', { valueAsNumber: true })}
                className="w-full border border-brand-line rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus"
                placeholder="Например: 43.238949"
                step="any"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-ink mb-1">
                Долгота
              </label>
              <input
                type="number"
                {...register('coordinates.1', { valueAsNumber: true })}
                className="w-full border border-brand-line rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus"
                placeholder="Например: 76.889709"
                step="any"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Step 3: Type-specific Information
const TypeSpecificStep = () => {
  const {
    formState: { errors },
    register,
    watch,
  } = useFormContext<FormData>();
  const watchedType = watch('type');

  const renderTypeSpecificFields = () => {
    switch (watchedType) {
      case 'MINING_LICENSE':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Подтип лицензии
                </label>
                <select
                  {...register('licenseSubtype')}
                  className="w-full border border-brand-line rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus"
                >
                  <option value="">Выберите подтип</option>
                  <option value="Добычная">Добычная</option>
                  <option value="Совмещенная">Совмещенная</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Номер лицензии *
                </label>
                <input
                  type="text"
                  {...register('licenseNumber')}
                  className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus ${
                    errors.licenseNumber
                      ? 'border-brand-bad'
                      : 'border-brand-line'
                  }`}
                  placeholder="Например: KZ1234567890"
                />
                {errors.licenseNumber && (
                  <p className="text-brand-bad text-sm mt-1">
                    {errors.licenseNumber.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Срок действия лицензии *
                </label>
                <input
                  type="date"
                  {...register('licenseExpiry')}
                  className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus ${
                    errors.licenseExpiry
                      ? 'border-brand-bad'
                      : 'border-brand-line'
                  }`}
                />
                {errors.licenseExpiry && (
                  <p className="text-brand-bad text-sm mt-1">
                    {errors.licenseExpiry.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        );

      case 'EXPLORATION_LICENSE':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Стадия разведки *
                </label>
                <select
                  {...register('explorationStage')}
                  className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus ${
                    errors.explorationStage
                      ? 'border-brand-bad'
                      : 'border-brand-line'
                  }`}
                >
                  <option value="">Выберите стадию</option>
                  <option value="Предварительная разведка">
                    Предварительная разведка
                  </option>
                  <option value="Детальная разведка">Детальная разведка</option>
                  <option value="Доразведка">Доразведка</option>
                </select>
                {errors.explorationStage && (
                  <p className="text-brand-bad text-sm mt-1">
                    {errors.explorationStage.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Период разведки *
                </label>
                <input
                  type="text"
                  {...register('explorationStart')}
                  className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus ${
                    errors.explorationStart
                      ? 'border-brand-bad'
                      : 'border-brand-line'
                  }`}
                  placeholder="Например: 3 года"
                />
                {errors.explorationStart && (
                  <p className="text-brand-bad text-sm mt-1">
                    {errors.explorationStart.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Бюджет разведки (₸)
                </label>
                <input
                  type="number"
                  {...register('explorationBudget', { valueAsNumber: true })}
                  className="w-full border border-brand-line rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus"
                  placeholder="Сумма в тенге"
                  min="0"
                />
              </div>
            </div>
          </div>
        );

      case 'MINERAL_OCCURRENCE':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Дата обнаружения *
                </label>
                <input
                  type="date"
                  {...register('discoveryDate')}
                  className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus ${
                    errors.discoveryDate
                      ? 'border-brand-bad'
                      : 'border-brand-line'
                  }`}
                />
                {errors.discoveryDate && (
                  <p className="text-brand-bad text-sm mt-1">
                    {errors.discoveryDate.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Геологическая достоверность *
                </label>
                <select
                  {...register('geologicalConfidence')}
                  className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus ${
                    errors.geologicalConfidence
                      ? 'border-brand-bad'
                      : 'border-brand-line'
                  }`}
                >
                  <option value="">Выберите уровень</option>
                  <option value="Высокая">Высокая</option>
                  <option value="Средняя">Средняя</option>
                  <option value="Низкая">Низкая</option>
                </select>
                {errors.geologicalConfidence && (
                  <p className="text-brand-bad text-sm mt-1">
                    {errors.geologicalConfidence.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-brand-ink mb-2">
                  Оценочные запасы
                </label>
                <textarea
                  {...register('estimatedReserves')}
                  rows={3}
                  className="w-full border border-brand-line rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus resize-none"
                  placeholder="Описание оценочных запасов полезного ископаемого"
                />
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-center py-12 text-brand-muted">
            <Settings className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Сначала выберите тип объявления на первом шаге</p>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Дополнительная информация
        </h2>
        <p className="text-brand-muted">
          Укажите специфические данные в зависимости от типа объявления
        </p>
      </div>

      {renderTypeSpecificFields()}
    </div>
  );
};

// Step 4: Images Upload
const ImagesStep = () => {
  const { setValue, watch } = useFormContext<FormData>();
  const images = watch('images') || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Изображения месторождения
        </h2>
        <p className="text-brand-muted">
          Добавьте фотографии, карты, схемы и другие визуальные материалы
        </p>
      </div>

      <div className="bg-brand-hair p-6 rounded-lg">
        <h4 className="font-medium text-brand-ink mb-3 flex items-center space-x-2">
          <ImageIcon className="w-5 h-5" />
          <span>Загрузка изображений</span>
        </h4>
        <p className="text-sm text-brand-ink mb-4">
          Хорошие изображения повышают интерес к объявлению. Рекомендуется
          добавить минимум 3-5 фотографий.
        </p>

        <ImageUpload
          value={images}
          onChange={(newImages) => setValue('images', newImages)}
          maxFiles={10}
          maxSize={5}
          bucket="images"
          folder="listings"
        />
      </div>

      {images.length > 0 && (
        <div className="bg-brand-ok-tint p-4 rounded-lg">
          <div className="flex items-center space-x-2 text-brand-ok">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium">
              Загружено {images.length} изображений
            </span>
          </div>
          <p className="text-sm text-brand-ok mt-1">
            Ваше объявление готово к публикации!
          </p>
        </div>
      )}
    </div>
  );
};

// Step 1: Basic Information
const BasicInfoStep = () => {
  const {
    formState: { errors },
    register,
    watch,
  } = useFormContext<FormData>();
  const watchedType = watch('type');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Основная информация
        </h2>
        <p className="text-brand-muted">
          Укажите основные данные о вашем месторождении
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-brand-ink mb-2">
            Название объявления *
          </label>
          <input
            type="text"
            {...register('title')}
            className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all ${
              errors.title
                ? 'border-brand-bad bg-brand-bad-tint'
                : 'border-brand-line'
            }`}
            placeholder="Например: Месторождение нефти в Мангистауской области"
          />
          {errors.title && (
            <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
              <AlertTriangle className="w-4 h-4" />
              <span>{errors.title.message}</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-brand-ink mb-2">
            Описание *
          </label>
          <textarea
            {...register('description')}
            rows={4}
            className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all resize-none ${
              errors.description
                ? 'border-brand-bad bg-brand-bad-tint'
                : 'border-brand-line'
            }`}
            placeholder="Подробное описание месторождения, его характеристик и особенностей"
          />
          {errors.description && (
            <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
              <AlertTriangle className="w-4 h-4" />
              <span>{errors.description.message}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-brand-ink mb-2">
              Тип объявления *
            </label>
            <select
              {...register('type')}
              className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all ${
                errors.type
                  ? 'border-brand-bad bg-brand-bad-tint'
                  : 'border-brand-line'
              }`}
            >
              <option value="">Выберите тип</option>
              <option value="MINING_LICENSE">Лицензия на добычу</option>
              <option value="EXPLORATION_LICENSE">Лицензия на разведку</option>
              <option value="MINERAL_OCCURRENCE">Рудопроявление</option>
            </select>
            {errors.type && (
              <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4" />
                <span>{errors.type.message}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-brand-ink mb-2">
              Полезное ископаемое *
            </label>
            <select
              {...register('mineral')}
              className={`w-full border rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all ${
                errors.mineral
                  ? 'border-brand-bad bg-brand-bad-tint'
                  : 'border-brand-line'
              }`}
            >
              <option value="">Выберите ископаемое</option>
              {MINERALS.map((mineral) => (
                <option key={mineral} value={mineral}>
                  {mineral}
                </option>
              ))}
            </select>
            {errors.mineral && (
              <p className="text-brand-bad text-sm mt-2 flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4" />
                <span>{errors.mineral.message}</span>
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-brand-ink mb-2">
            Цена (₸)
          </label>
          <input
            type="number"
            {...register('price', { valueAsNumber: true })}
            className="w-full border border-brand-line rounded-lg px-4 py-3 focus:outline-none focus:border-brand-focus focus:ring-1 focus:ring-brand-focus transition-all"
            placeholder="Укажите цену"
            min="0"
          />
          <p className="text-xs text-brand-muted mt-2">
            Оставьте пустым для &ldquo;По запросу&rdquo;
          </p>
        </div>
      </div>
    </div>
  );
};

interface CreateListingWizardProps {
  onCancel: () => void;
}

export default function CreateListingWizard({
  onCancel,
}: CreateListingWizardProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const stepCount = 4;

  const wizardValue: WizardContextType = {
    activeStep,
    stepCount,
    nextStep: () => setActiveStep((s) => Math.min(s + 1, stepCount - 1)),
    previousStep: () => setActiveStep((s) => Math.max(s - 1, 0)),
    isFirstStep: activeStep === 0,
    isLastStep: activeStep === stepCount - 1,
  };

  const methods = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      description: '',
      type: undefined,
      mineral: undefined,
      price: undefined,
      region: undefined,
      city: '',
      area: 0,
      coordinates: [0, 0],
      images: [],
    },
  });

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);

    try {
      const listingData: any = {
        title: data.title,
        description: data.description,
        type: data.type as ListingType,
        mineral: data.mineral as MineralType,
        region: data.region as RegionType,
        city: data.city,
        price: data.price || null,
        area: data.area,
        coordinates: data.coordinates,
        status: 'PENDING',
        verified: false,
        featured: false,
        views: 0,
        images: data.images || [],
        documents: [],

        // Type-specific fields
        ...(data.type === 'MINING_LICENSE' && {
          licenseSubtype: data.licenseSubtype || 'Добычная',
          licenseNumber: data.licenseNumber,
          licenseExpiry: data.licenseExpiry
            ? new Date(data.licenseExpiry)
            : null,
        }),

        ...(data.type === 'EXPLORATION_LICENSE' && {
          explorationStage: data.explorationStage,
          explorationStart: data.explorationStart,
          explorationBudget: data.explorationBudget,
        }),

        ...(data.type === 'MINERAL_OCCURRENCE' && {
          discoveryDate: data.discoveryDate
            ? new Date(data.discoveryDate)
            : null,
          geologicalConfidence: data.geologicalConfidence,
          estimatedReserves: data.estimatedReserves,
        }),
      };

      const newListing = await depositApi.create(listingData);
      router.push(`/listings/${newListing.id}`);
    } catch (error) {
      alert('Произошла ошибка при создании объявления. Попробуйте еще раз.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <div className="max-w-4xl mx-auto">
        <div className="bg-brand-surface rounded-2xl shadow-xl border border-brand-hair overflow-hidden">
          {/* Header */}
          <div className="bg-brand-bg px-8 py-6 border-b border-brand-hair">
            <h1 className="text-3xl font-bold text-brand-ink">
              Создать объявление
            </h1>
            <p className="text-brand-muted mt-2">
              Пошаговое создание объявления о продаже месторождения
            </p>
          </div>

          {/* Content */}
          <div className="px-8 py-8">
            <WizardContext.Provider value={wizardValue}>
              <StepIndicator />

              <AnimatePresence mode="wait">
                {activeStep === 0 && <BasicInfoStep key="step0" />}
                {activeStep === 1 && <LocationStep key="step1" />}
                {activeStep === 2 && <TypeSpecificStep key="step2" />}
                {activeStep === 3 && <ImagesStep key="step3" />}
              </AnimatePresence>

              <StepNavigation
                onSubmit={methods.handleSubmit(onSubmit)}
                onSaveDraft={async () => {
                  const data = methods.getValues();
                  if (!data.title || data.title.trim().length === 0) {
                    alert('Укажите название, чтобы сохранить черновик');
                    return;
                  }
                  setIsSavingDraft(true);
                  try {
                    const draftPayload: any = {
                      draft: true,
                      title: data.title,
                      description: data.description || undefined,
                      type: data.type || undefined,
                      mineral: data.mineral || undefined,
                      region: data.region || undefined,
                      city: data.city || undefined,
                      area: data.area || undefined,
                      price: data.price || undefined,
                      coordinates: data.coordinates,
                      images: data.images || [],
                    };
                    const res = await fetch('/api/listings', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(draftPayload),
                    });
                    if (!res.ok) {
                      const err = await res.json().catch(() => ({}));
                      throw new Error(err?.error || 'Save failed');
                    }
                    router.push('/dashboard/my-listings?tab=drafts');
                  } catch (err) {
                    alert('Не удалось сохранить черновик. Попробуйте ещё раз.');
                  } finally {
                    setIsSavingDraft(false);
                  }
                }}
                isLoading={isLoading}
                isSavingDraft={isSavingDraft}
              />
            </WizardContext.Provider>
          </div>
        </div>

        {/* Cancel button */}
        <div className="text-center mt-6">
          <button
            onClick={onCancel}
            className="text-brand-muted hover:text-brand-ink font-medium transition-colors"
          >
            Отменить создание объявления
          </button>
        </div>
      </div>
    </FormProvider>
  );
}
