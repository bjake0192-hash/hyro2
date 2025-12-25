import { Star } from 'lucide-react';

type StarRatingProps = {
  rating: number;
  totalRatings?: number;
  size?: 'sm' | 'md' | 'lg';
  showNumber?: boolean;
  subtle?: boolean; // New prop for subtle styling
};

export default function StarRating({ rating, totalRatings, size = 'md', showNumber = true, subtle = false }: StarRatingProps) {
  if (rating === 0 || !rating) {
    return null;
  }

  const sizeClasses = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  // Subtle format: "4.7* (6)"
  if (subtle) {
    return (
      <span className={`${textSizes[size]} text-slate-500`}>
        {rating.toFixed(1)}*{totalRatings !== undefined && totalRatings > 0 ? ` (${totalRatings})` : ''}
      </span>
    );
  }

  return (
    <div className="flex items-center space-x-1">
      <Star className={`${sizeClasses[size]} fill-yellow-400 text-yellow-400`} />
      {showNumber && (
        <span className={`${textSizes[size]} font-semibold text-slate-700`}>
          {rating.toFixed(1)}
        </span>
      )}
      {totalRatings !== undefined && totalRatings > 0 && (
        <span className={`${textSizes[size]} text-slate-500`}>
          ({totalRatings})
        </span>
      )}
    </div>
  );
}
