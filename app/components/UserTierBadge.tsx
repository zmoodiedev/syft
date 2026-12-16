import { UserTier } from "@/app/lib/tiers";

interface UserTierBadgeProps {
  tier: UserTier;
  showLabel?: boolean;
  className?: string;
}

export default function UserTierBadge({ 
  tier, 
  showLabel = true,
  className = ""
}: UserTierBadgeProps) {
  const tierColors = {
    'Free': 'bg-spruce/5 text-spruce',
    'Pro': 'bg-garden text-white',
    'Beta Tester': 'bg-butter text-spruce'
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${tierColors[tier]} ${className}`}>
      {showLabel && 'Tier: '}
      {tier}
    </span>
  );
} 