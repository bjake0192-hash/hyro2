import { Star } from 'lucide-react';

type StarRatingProps = {
  rating: number;
  totalRatings?: number;
  size?: 'sm' | 'md' | 'lg';
  showNumber?: boolean;
  subtle?: boolean; // New prop for subtle styling
  bold?: boolean; // Control bold styling for subtle mode
};

export default function StarRating({ rating, totalRatings, size = 'md', showNumber = true, subtle = false, bold = true }: StarRatingProps) {
  // Convert to numbers if they're strings (from database)
  const ratingNum = typeof rating === 'string' ? parseFloat(rating) : rating;
  const totalRatingsNum = typeof totalRatings === 'string' ? parseInt(totalRatings, 10) : totalRatings;
  
  // Don't show if rating is 0, null, undefined, NaN, or if totalRatings is 0, null, undefined, or NaN
  if (!ratingNum || ratingNum === 0 || isNaN(ratingNum) || !totalRatingsNum || totalRatingsNum === 0 || isNaN(totalRatingsNum)) {
    return null;
  }

  const sizeClasses = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  const textSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg'
  };

  // Subtle format: "4.7⭐ (6)" with larger, black text (bold by default)
  if (subtle) {
    return (
      <span className={`${textSizes[size]} ${bold ? 'font-bold' : 'font-normal'} text-slate-900`}>
        {ratingNum.toFixed(1)}⭐ ({totalRatingsNum})
      </span>
    );
  }

  return (
    <div className="flex items-center space-x-1">
      <Star className={`${sizeClasses[size]} fill-yellow-400 text-yellow-400`} />
      {showNumber && (
        <span className={`${textSizes[size]} font-semibold text-slate-700`}>
          {ratingNum.toFixed(1)}
        </span>
      )}
      {totalRatingsNum !== undefined && totalRatingsNum > 0 && (
        <span className={`${textSizes[size]} text-slate-500`}>
          ({totalRatingsNum})
        </span>
      )}
    </div>
  );
}
