'use client';

import { KazakhstanDeposit } from '@/lib/types/listing';
import MiningLicenseCard from './MiningLicenseCard';
import ExplorationLicenseCard from './ExplorationLicenseCard';
import MineralOccurrenceCard from './MineralOccurrenceCard';

interface ListingCardProps {
  deposit: KazakhstanDeposit;
}

export default function ListingCard({ deposit }: ListingCardProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-brand-accent-tint text-brand-accent';
      case 'PENDING':
        return 'bg-brand-hair text-brand-ink';
      case 'SOLD':
        return 'bg-brand-hair text-brand-ink';
      default:
        return 'bg-brand-hair text-brand-ink';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'Активно';
      case 'PENDING':
        return 'В ожидании';
      case 'SOLD':
        return 'Продано';
      default:
        return status;
    }
  };

  const cardProps = {
    deposit,
    getStatusColor,
    getStatusText,
  };

  switch (deposit.type) {
    case 'MINING_LICENSE':
      return <MiningLicenseCard {...cardProps} />;
    case 'EXPLORATION_LICENSE':
      return <ExplorationLicenseCard {...cardProps} />;
    case 'MINERAL_OCCURRENCE':
      return <MineralOccurrenceCard {...cardProps} />;
    default:
      return <MiningLicenseCard {...cardProps} />;
  }
}
